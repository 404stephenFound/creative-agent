# Creative Agent

Describe an image in a chat, and an AI agent makes it. Add your own photo and it can edit
that instead. Built with Next.js, TypeScript and the
[fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk) for the GoStudio Product
Engineering assignment. The reasoning behind it is in the [write-up](WRITEUP.md).

## Version 1: what is built

1. **Chat to image.** Type a request, watch the reply arrive, and keep asking for changes.
2. **Canvas.** On a computer, results appear large beside the chat with every version
   below. Edit one, try another, or download it. On a phone, they appear in the chat.
3. **Live progress.** See each task run, stop it, or refresh without losing it or paying
   twice.
4. **Questions and approvals.** Answer the agent with options, text, or Approve and
   Decline buttons.
5. **Attachments.** Choose, drop or paste images and videos, or add a link.
6. **Image model menu.** Let the agent choose, or pick FLUX schnell, FLUX dev,
   Nano Banana 2.1 or GPT Image 2.
7. **Conversation history.** Reopen and continue past conversations.
8. **Login.** One shared ID and password keeps strangers from using the fal credit.

## Version 2: what comes next, in priority order

1. **Personal accounts with a spending limit.** Your history follows you to any device, and
   one person can't use up everyone's credit.
2. **Saved skills.** Repeat a result you liked in one click.
3. **Audio and 3D.** More formats, once images and video work well.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 and a [fal](https://fal.ai) key that can use the
fal Agent.

```bash
git clone https://github.com/404stephenFound/creative-agent.git
cd creative-agent
npm install
cp .env.example .env.local
```

Put your key after `FAL_KEY=` in `.env.local`, then start the app:

```bash
npm run dev
```

Open [localhost:3000](http://localhost:3000) and pick an example to try it. `npm install`
may show `ERESOLVE` warnings about ESLint plugins, which you can ignore.

### Environment variables

| Name | Required | What it does |
| --- | --- | --- |
| `FAL_KEY` | Yes | Your fal key. Only the server reads it. |
| `APP_USERNAME` | When hosted | The ID visitors log in with. |
| `APP_PASSWORD` | When hosted | The password visitors log in with. |
| `APP_SECRET` | Recommended | Any long random text, used to sign logins and conversation IDs. Without it, changing `FAL_KEY` logs everyone out and breaks their history. |

With `npm run dev`, the login is optional. A production build stays closed until both login
values are set.

## Host it on Vercel

1. In [Vercel](https://vercel.com/new), import this repository.
2. Add all four environment variables.
3. Deploy, then open the link in a private window to check that the login page appears.

## How it works

```
Browser  ──►  Next.js server (holds the key)  ──►  fal Agent
         ◄──  one line of JSON per update     ◄──
```

- **Each update is the whole reply so far.** The page replaces what it shows, so
  reconnecting can't repeat or lose text.
- **A request is sent once.** If the connection drops, the app reconnects to the same reply
  and never sends the request again without being asked.
- **There is no database.** fal stores the conversations, and the browser keeps a list of
  the ones it started.
- **IDs are signed.** Everyone shares one fal account, so the server refuses any
  conversation ID it didn't give out.
- **The agent is told which image models to use.** This guides it but can't force it, so
  the key's own limits are the real safeguard.

| File | What it does |
| --- | --- |
| `src/proxy.ts`, `src/lib/session.ts` | Check the login before every page and API route |
| `src/app/api/` | Sends requests, answers and files to fal, and loads past conversations |
| `src/lib/models.ts` | Lists the image models and the rules sent to the agent |
| `src/lib/turn-view.ts` | Turns fal's response into what the page draws |
| `src/lib/chat-client.ts` | Reads the reply in the browser and reconnects |
| `src/components/canvas.tsx` | Shows the selected picture and every version |
| `src/components/use-thread.ts` | Holds the open conversation and its actions |

## What has been tested, and known limits

- **Tested on the real fal service:** one image request, from prompt to picture. To save
  credit, the other fal features were tested against a simulated fal service.
- **Making videos needs a key that includes video models.** The key used here only includes
  images, so expect the agent to offer an image instead.
- History stays in one browser, and clearing browser data removes it.
- Everyone who has the login shares the same fal credit, and there is no spending limit.
- Files can be up to 4 MB. They are stored on fal, where anyone with the link may be able
  to open them.
- In a reopened conversation, only the latest reply shows whether it failed or was stopped.
