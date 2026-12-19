[![Tests](https://github.com/Nathani21/salve/actions/workflows/tests.yml/badge.svg)](https://github.com/Nathani21/salve/actions/workflows/tests.yml)

# salvē

Learn Latin by chatting with Romans in short role-play scenes, with corrections and word meanings for complete beginners.

**Try it: [salve-nathani.vercel.app](https://salve-nathani.vercel.app)**. Pick **Salvē!**, tap the suggestion *Salvē, Mārce!*, and send it. Mārcus answers in Latin; tap a word to see its meaning, when salvē knows it. You can also write in English or broken Latin.

> The chat runs on the free tier of Google's Gemini API, so the whole site shares a daily allowance of messages (see [Limits](#limits)). If Gemini is busy, wait a moment and send again: your message goes back in the box.

![The chat screen: Mārcus's lines in Latin with a word meaning open, the learner's line with a correction, suggested replies, and the Scene notes panel with the goal, words met and corrections](docs/screenshot-chat.png)

![On a phone: the chat, and the Scene notes sheet opened with the Notes button](docs/screenshot-phone.png)

## Honesty and privacy

- Replies are written by an AI, so they can contain mistakes, in the Latin too.
- Your messages are sent to Google to get each reply, on the free tier, where Google may use them to improve its products. Please don't type personal information.
- Conversations are saved only in your browser (`localStorage`). "Start over" deletes a scene's conversation.
- The server doesn't store or log what you write. To share the daily messages fairly it counts messages per visitor using a hash of the IP address (never the address itself), kept for up to a day.

## Features

- **Three scenes**, each with one goal: greet Mārcus in the Forum, buy bread from Iūlia at the market, answer the teacher's questions at school
- **Every reply in simple Latin** with macrons, built mostly from an 82-word beginner list
- **Tap a word** for its meaning, taken from that reply's own glossary or the beginner word list. A word in neither (such as *est* in the opening line) says that no meaning is saved; **Show English** always translates the whole line
- **Gentle corrections** under your line: what you wrote, a better version, and why
- **Suggested replies** to tap when you're stuck, and starter phrases for the first message
- **Scene notes**: the goal and whether you've reached it, the words you've met in the scene (those with a known meaning), and all your corrections. Beside the chat on wide screens, a sheet on phones
- **Scene complete** banner when you reach the goal, and progress badges on the scene list
- Light and dark mode; works on phones

## What a turn looks like

You write (Latin, broken Latin or English):

```text
Nomen mihi es Lucia
```

The server asks Gemini for an answer in a fixed JSON shape and checks it before the browser sees it:

```json
{
  "reply": "Salvē, Lūcia! Quōmodo valēs?",
  "translation": "Hello, Lucia! How are you?",
  "corrections": [
    { "youWrote": "Nomen mihi es", "better": "Nōmen mihi est", "why": "\"est\" means \"is\"; \"es\" means \"you are\"." }
  ],
  "glossary": [{ "word": "Quōmodo", "lemma": "quōmodo", "meaning": "how" }],
  "suggestions": [{ "latin": "Bene valeō, et tū?", "english": "I am well, and you?" }],
  "goalReached": false
}
```

## Run it locally

You need Node 26, a free [Gemini API key](https://aistudio.google.com) and the [Vercel CLI](https://vercel.com/docs/cli), which runs the site and the `api/` function together.

```bash
git clone https://github.com/Nathani21/salve.git
cd salve
npm ci
npm install --global vercel
cp .env.example .env      # then fill in GEMINI_API_KEY
vercel dev                # http://localhost:3000
```

- Rate limiting needs an [Upstash Redis](https://upstash.com) database: put its REST URL and token in `.env`. Without one, set `RATE_LIMIT=off` in `.env` for local development only; the server refuses to chat when limits aren't set up and aren't explicitly off.
- `vercel dev` asks you to log in and link a project the first time.
- On Windows, turn on Developer Mode (Settings → System → Advanced → For developers), because `vercel dev` creates symlinks.

## Run the tests

```bash
npm test          # 256 tests (Vitest)
npm run build     # type-check, then build the site into dist/
```

GitHub Actions runs the tests on every pull request and push to `main`, and [CodeRabbit](https://coderabbit.ai) reviews each pull request.

## How it works

```text
browser ──POST /api/chat──▶ Vercel function ──▶ Gemini API
  (Vite + TypeScript)       checks, rate limits       │
        ◀──── checked JSON reply ◀───────────────────┘
```

- **Frontend** (`src/ui/`, `src/lib/`): Vite and TypeScript with no framework. Pure logic lives in `src/lib/` and is unit-tested; text is only ever set with `textContent`. Each request sends the scene and the last messages, since the server keeps no state.
- **Backend** (`api/chat.ts` → `src/server/`): one Vercel Function. It checks the method, the media type, the size (32 KB, read as a stream) and the shape of the request before spending a Gemini call. Then it applies the rate limits, calls Gemini with the scene's instructions and a JSON schema, and checks the answer again. Gemini errors become friendly messages, and the key never reaches the browser.
- **Model:** `gemini-3.1-flash-lite` by default (set `GEMINI_MODEL` to change it).
- **Security headers** (`vercel.json`): a strict Content-Security-Policy (only the site's own files, requests only to `/api/chat`, no framing), plus `nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` and `Cross-Origin-Opener-Policy`.

### Limits

Counted with [Upstash Redis](https://upstash.com) to stay under Gemini's free tier:

| Limit | Value |
| --- | --- |
| Per visitor | 20 messages per 10 minutes |
| Whole site | 12 messages per minute |
| Whole site | 400 messages per day |

Only valid requests count. If Upstash is unreachable, messages are allowed, because Gemini's own caps still protect the free quota.

## Roadmap

- **Words and review:** save words from chats and review them with spaced repetition
- **Streak and daily goal**
- **More scenes**, and a strict mode for learners who want Latin only
- **Accounts**, so progress follows you between devices
- **Speaking:** a voice "call" in Latin, one day

## Credits

- Replies by [Google Gemini](https://ai.google.dev); rate limiting by [Upstash](https://upstash.com); hosted on [Vercel](https://vercel.com)
- The icon's "s" is drawn from [Crimson Text](https://fonts.google.com/specimen/Crimson+Text) (SIL Open Font License)

## License

[MIT](LICENSE)
