<p align="center">
  <img src="docs/banner.jpg" alt="Creative Agent. Describe it. See it. Keep changing it." width="100%">
</p>

<h1 align="center">Creative Agent</h1>

<p align="center">
  An AI creative agent that turns a conversation into images.<br>
  Describe what you want or attach a photo, and the agent does the work beside the chat.
</p>

<p align="center">
  <a href="https://creative-agent-gamma.vercel.app"><img src="https://img.shields.io/badge/Live_app-Open-2446d8?style=for-the-badge" alt="Open the live app"></a>
  <a href="WRITEUP.md"><img src="https://img.shields.io/badge/Write--up-Read-ffd84a?style=for-the-badge" alt="Read the write-up"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-17233c" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-17233c" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-17233c" alt="TypeScript 5">
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-17233c" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/fal_Agent_SDK-alpha-17233c" alt="fal Agent SDK, alpha">
</p>

Built for the GoStudio Product Engineering assignment with the
[fal Agent SDK](https://fal.ai/docs/documentation/agent/sdk). Login details for the live app
are in the submission email.

## Demo

<p align="center">
  <img src="docs/demo.gif" alt="A user picks FLUX schnell and asks for a ceramic mug on wet slate. The agent shows its progress, then the finished image appears on the canvas." width="100%">
</p>

<p align="center">
  <em>One real request on the live fal service, shown at its actual speed. The image in the banner is its result.</em><br>
  <a href="https://github.com/404stephenFound/creative-agent/raw/main/docs/demo.mp4">Download the captioned video (MP4, 32 seconds, no sound)</a>
</p>

## Scope

### Version 1: live now

| Feature | What users can do |
| --- | --- |
| Chat to image | Describe an image, watch the reply arrive, and keep asking for changes |
| Canvas | Compare every version, then edit one, try another or download it |
| Live progress | Follow each task, stop it, or refresh without losing or repeating it |
| Questions and approvals | Answer the agent with options or text, and approve or decline its requests |
| Attachments | Choose, drop or paste images and videos, or add a link |
| Model selection | Let the agent choose, or pick one of four image models |
| Conversation history | Reopen and continue past conversations |
| Login | Enter with a shared ID and password, which protects the fal credit |

### Version 2: next, in priority order

1. **Personal accounts with a spending limit:** history on any device, and no single person
   can use up the credit.
2. **Saved skills:** repeat a good result in one click.
3. **Audio and 3D:** more formats, once images and video work well.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 24
- A [fal](https://fal.ai) API key with access to the fal Agent

### Installation

```bash
git clone https://github.com/404stephenFound/creative-agent.git
cd creative-agent
npm install
cp .env.example .env.local
```

Set `FAL_KEY` in `.env.local`, then start the development server:

```bash
npm run dev
```

The app runs at [localhost:3000](http://localhost:3000). During `npm install`, `ERESOLVE`
warnings about ESLint plugins are expected and safe to ignore.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `FAL_KEY` | Yes | Authenticates with fal. Only the server reads it. |
| `APP_USERNAME` | In production | Login ID for visitors |
| `APP_PASSWORD` | In production | Password for visitors |
| `APP_SECRET` | Recommended | Long random text that signs logins and IDs. Without it, changing `FAL_KEY` logs everyone out and makes past conversations unavailable. |

Login is optional in development. A production build stays closed until both login values
are set.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production build |
| `npm run lint` | Check the code with ESLint |

### Deployment

Import the repository into [Vercel](https://vercel.com/new), add the four environment
variables, and deploy.

## Architecture

```mermaid
flowchart LR
  Browser -->|request| Server[Next.js server]
  Server -->|FAL_KEY| Agent[fal Agent]
  Agent -->|reply so far| Server
  Server -->|one JSON line per update| Browser
```

### Design decisions

- **Full snapshots instead of fragments.** Each update holds the whole reply so far, so
  reconnecting can't repeat or lose content.
- **Requests are sent once.** After a dropped connection, the app reconnects to the
  existing reply. It never resends a paid request unless the user asks.
- **No database.** fal stores the conversations, and the browser keeps a list of its own.
- **Signed IDs.** All visitors share one fal account, so the server only accepts
  conversation IDs it has signed.
- **Guided model choice.** Each request tells the agent which image models to use. This is
  an instruction and not a hard block, so the key's own limits remain the safeguard.

### Project structure

```
src/
├── app/
│   ├── api/            Chat, upload and conversation routes
│   └── login/          Login page
├── components/         Chat, canvas, message box and history
│   └── use-thread.ts   State and actions for the open conversation
├── lib/
│   ├── chat-client.ts  Reads replies in the browser and reconnects
│   ├── models.ts       Image models and the rules sent to the agent
│   ├── session.ts      Login checks and session cookies
│   ├── signed-id.ts    Signs and verifies IDs
│   └── turn-view.ts    Converts fal's responses for the page
└── proxy.ts            Checks the login before every page and API route
```

## Testing status

The core flow, from one request to one image, has been confirmed on the live fal service.
To limit cost, the other fal features were tested by hand against a simulated fal service.
The project has no automated test suite yet.

## Known limitations

- Video generation needs a fal key that includes video models. The key used for this
  project covers images only.
- Conversation history is saved per browser and is lost when browser data is cleared.
- Everyone who logs in shares the same fal credit, with no spending limit.
- Uploads are limited to 4 MB. Files are stored on fal and may be open to anyone who has
  their link.
- In a reopened conversation, only the latest reply shows whether it failed or was stopped.
