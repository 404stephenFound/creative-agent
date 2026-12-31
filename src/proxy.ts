import { NextResponse, type NextRequest } from "next/server";
import { getLoginMode, isValidSession, SESSION_COOKIE } from "@/lib/session";

/** Runs before every page and API route, and stops anyone not logged in. */
export function proxy(request: NextRequest) {
  const mode = getLoginMode();
  if (mode === "off") return NextResponse.next();
  if (mode === "missing") {
    return new NextResponse(
      "Set APP_USERNAME and APP_PASSWORD, then restart the app.",
      { status: 503 },
    );
  }

  const { pathname } = request.nextUrl;
  if (
    pathname === "/login" ||
    isValidSession(request.cookies.get(SESSION_COOKIE)?.value)
  ) {
    return NextResponse.next();
  }
  if (pathname.startsWith("/api/")) {
    return NextResponse.json(
      { type: "error", message: "Your login has ended. Refresh the page." },
      { status: 401 },
    );
  }
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // The login page needs these files before anyone has logged in.
  matcher: "/((?!_next/static|_next/image|icon\\.svg).*)",
};
