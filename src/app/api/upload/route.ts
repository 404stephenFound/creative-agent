import { ApiError } from "@fal-ai/client";
import {
  errorResponse,
  getFal,
  missingKeyResponse,
} from "@/lib/agent-server";
import { getFileType, MAX_FILE_BYTES, MAX_FILE_MB } from "@/lib/attachment";

const TOO_LARGE = `This file is over ${MAX_FILE_MB} MB. Choose a smaller one.`;

/**
 * Stores a file on fal and returns its link, which the agent can then open.
 * Anyone who has that link can open the file.
 */
export async function POST(request: Request) {
  // Refuse a huge upload before reading it. The form itself adds a little.
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_FILE_BYTES + 10_000) return errorResponse(TOO_LARGE, 413);

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return errorResponse("This file is empty or couldn't be read.", 400);
  }
  if (file.size > MAX_FILE_BYTES) return errorResponse(TOO_LARGE, 413);

  const type = getFileType(file);
  if (!type) {
    return errorResponse(
      "Use a JPG, PNG, WebP, GIF, MP4, WebM or MOV file.",
      415,
    );
  }

  const fal = getFal();
  if (!fal) return missingKeyResponse();

  try {
    const url = await fal.storage.upload(new File([file], file.name, { type }));
    return Response.json({ url });
  } catch (error) {
    console.error("fal upload failed:", error);
    if (error instanceof ApiError && [401, 403].includes(error.status)) {
      return errorResponse(
        "fal refused this upload. Check your account and key on fal.ai.",
        502,
      );
    }
    return errorResponse("This file couldn't be uploaded. Try again.", 502);
  }
}
