# Creative Agent

A chat app where you describe an image or video and an agent makes it. Built with
Next.js and the [fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk) (alpha)
for the GoStudio Product Engineering assignment.

> **Status:** the core flow works on the real fal service: one request in, one image
> back. To save credit, everything else below has only been tested against a simulated
> fal service, including video, photo edits, and questions and approvals.

## Version 1: what is built

1. **Prompt to image or video.** Type a request, watch the reply arrive, and get the
   result in the thread. Follow-ups continue the same conversation.
2. **Live progress.** See each running task, stop it, and refresh or lose the
   connection without losing the work or paying for it twice.
3. **Questions and approvals.** Answer the agent with options, text, or Approve and
   Decline buttons.
4. **Attachments.** Choose, drop or paste images and videos, or add a link.
5. **Image model menu.** Let the agent choose, or pick FLUX schnell, FLUX dev,
   Nano Banana 2.1 or GPT Image 2.
6. **Conversation history.** Reopen and continue past conversations.
7. **Clear errors.** Every failure says what happened and what to do next.

## Version 2: what comes next, in priority order

1. **Login with a spending limit.** History follows you to any device, and the app can
   be shared without one person using up the credit.
2. **Saved skills.** Repeat a result you liked in one click.
3. **Audio and 3D.** Useful, but not what most people come for first.

## Run it

You need [Node.js](https://nodejs.org) 24 (the version this was built with) and a fal
account with credit.

1. Install the packages:

   ```bash
   npm install
   ```

   You may see `ERESOLVE` warnings about ESLint plugins. They don't stop the install.

2. Create a key at [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys) with the
   **AGENT** permission preset. Other presets are refused. If your dashboard doesn't
   show it, ask fal support.

3. Copy the example settings, then paste your key into `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

4. Start the app and open [localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

For a production build, run `npm run build` and then `npm start`.

### Environment variables

| Name | Required | What it does |
| --- | --- | --- |
| `FAL_KEY` | Yes | Your fal key. Only the server reads it. |
| `APP_SECRET` | No | Any long random text, used to sign saved conversation IDs. Without it, changing `FAL_KEY` means past conversations can't be reopened. |

### What it costs

fal charges for each image or video at that model's price (see
[the price list](https://fal.ai/pricing)). To test cheaply, choose **FLUX schnell** in the
menu and ask for one image.

Every request tells the agent to use only the image models listed in
`src/lib/models.ts`. This guides the agent but can't force it, so the key's own limits are
the real safeguard.

## How it works

```
Browser  ──►  Next.js server (holds the key)  ──►  fal Agent
         ◄──  one line of JSON per update     ◄──
```

- **Each update is the whole reply so far.** The page replaces what it shows instead of
  adding to it, so reconnecting can't duplicate or lose text.
- **A request is sent once.** If the connection drops, the app reconnects to the same
  reply by its ID. It never sends the request again without being asked.
- **There is no database.** fal stores the conversations, and the browser keeps a list of
  the ones it started.
- **IDs are signed.** All visitors share one fal account, so the server signs every ID it
  sends to the browser and refuses any it didn't sign.

### Where to look

| File | What it does |
| --- | --- |
| `src/app/api/chat/` | Sends requests and answers, reconnects to replies and stops them |
| `src/app/api/upload/`, `src/app/api/conversations/` | Uploads files and loads past conversations |
| `src/lib/models.ts` | Lists the image models and tells the agent which to use |
| `src/lib/turn-view.ts` | Turns fal's response into what the page draws |
| `src/lib/chat-client.ts` | Reads the stream in the browser and reconnects |
| `src/lib/signed-id.ts` | Signs and checks IDs |
| `src/components/use-thread.ts` | Holds the open conversation and its actions |

## Known limits

- **Don't publish it as it is.** There is no login or spending limit, so anyone with the
  link could use your fal credit.
- History stays in one browser, and clearing browser data removes it.
- When you reopen a conversation, only its latest reply shows whether it failed or was
  stopped.
- Files can be up to 25 MB, and some hosts allow less. Uploads go to fal, where anyone
  with the link may be able to open them.
- **Video needs a key that includes video models.** The key used for development only
  includes images, so making a video hasn't been tested on the real service.
- fal's docs don't say whether the agent accepts uploaded videos, so that still needs a
  live test.
