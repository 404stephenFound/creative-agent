# Creative Agent: write-up

## The problems I focused on

Someone who opens an AI creative tool for the first time has three worries:

1. **"What do I type?"** A blank box is hard to start from.
2. **"Is it working?"** Videos can take minutes, and silence looks like failure.
3. **"What is this costing me?"** Every attempt uses money, and mistakes are easy.

## What I built, and why

| Version 1 feature | The problem it solves |
| --- | --- |
| Example prompts that fill the box but don't send | A quick start, without spending by accident |
| Streamed replies, with images and videos in the thread | You can see it working and get the result in place |
| A canvas with every version beside the chat | You can compare results and change the one you like |
| Progress cards, a timer and a Stop button | A slow task doesn't look stuck, and you can end it |
| Recovery after a refresh or lost connection | You never lose or pay twice for work already running |
| Questions and approvals as forms and buttons | The agent can check before it guesses or spends |
| Attachments by choosing, dropping, pasting or linking | Many people want to change a photo they already have |
| A menu of image models | You can choose between cost and quality, or leave it to the agent |
| A shared login | The app can be online without strangers spending the credit |
| Conversation history | You can return to earlier work and continue it |

I spent the most effort on recovery. A demo works without it, but a paid product that
charges twice after a dropped connection loses people's trust.

## What I left for Version 2, in priority order

1. **Personal accounts with a spending limit:** history on any device, and safe to share widely.
2. **Saved skills:** repeat a good result in one click.
3. **Audio and 3D:** more formats, once images and video work well.

Using one shared login instead of personal accounts was the biggest trade-off. History only
lives in one browser, and everyone shares the same credit. In return there is no database to
run, and a reviewer can start the app with one key. Because visitors share one fal account,
I signed every conversation ID so that nobody can open someone else's work by guessing it.

## What I learned

- **Check access before building on an alpha product.** The fal guide asks for an "AGENT"
  key preset that my dashboard didn't show, and that took several attempts to get past.
- **Show the real reason for an error.** My app first blamed the key for every refusal.
  That hid fal's actual message, "Account is locked", until I read the server log.
- **A simulation helps, but it isn't proof.** Testing against a fake fal let me check
  failures that are hard to cause on purpose, such as dropped connections and expired
  questions. It can't show that the real service behaves the same way.

## Where it stands

The core flow works on the real fal service: I asked for an image twice, and both came back
in the chat. The second run is the demo in the README. My credit is limited, so I have only
tested the rest of Version 1 against a simulated service. The next real test is one photo edit. The app can also ask for video,
but my key only includes image models, so that needs a different key to test.

I used an AI coding tool throughout, as the brief allows.
