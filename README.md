[![Tests](https://github.com/Nathani21/salut/actions/workflows/tests.yml/badge.svg)](https://github.com/Nathani21/salut/actions/workflows/tests.yml)

# salut

Get your French back by chatting in short role-play scenes in Paris, with corrections and word meanings. Made for people who learned some French at school and forgot most of it.

**Try it: [salut-nathani.vercel.app](https://salut-nathani.vercel.app)**. Pick **Au café**, tap the suggestion *Bonjour ! Je voudrais un café, s'il vous plaît.*, and send it. Camille answers in French; tap a word to see its meaning, when salut knows it. You can also write in English or broken French.

> The chat runs on the free tier of Google's Gemini API, so the whole site shares a daily allowance of messages (see [Limits](#limits)). If Gemini is busy, wait a moment and send again: your message goes back in the box.

![The chat screen: Camille's lines in French with a word meaning open, the learner's line with a correction, suggested replies, and the Scene notes panel with the goal, words met and corrections](docs/screenshot-chat.png)

![On a phone: the chat, and the Scene notes sheet opened with the Notes button](docs/screenshot-phone.png)

## Honesty and privacy

- Replies are written by an AI, so they can contain mistakes, in the French too.
- Your messages are sent to Google to get each reply, on the free tier, where Google may use them to improve its products. Please don't type personal information.
- Conversations are saved only in your browser (`localStorage`). "Start over" deletes a scene's conversation. The words you tap are saved there too, until you remove them.
- Listen uses a voice on your device when there is one. If your browser only has online French voices, it sends the line to the company that makes them.
- The server doesn't store or log what you write. To share the daily messages fairly it counts messages per visitor using a hash of the IP address (never the address itself), kept for up to a day.

## Features

- **Ten scenes**, each with one goal: meet Inès in a park, order at a café, buy bread, shop at the market, have lunch at a restaurant, ask for directions, go to the pharmacy, find your way in the metro, get through passport control, check in at a hotel
- **Every reply in simple French** (level A1 to A2), built mostly from a 185-word everyday list. Friends say *tu*; everyone else says *vous*
- **Tap a word** for its meaning, taken from that reply's own glossary or the word list. Forms lead to their word (*voudrais* to *vouloir*), *l'addition* is two words, and nouns on the list show their gender (*une baguette*). A word in neither place says that no meaning is saved; **Show English** translates the whole line
- **Your words**: tap a word with a known meaning and it's saved in your browser with the line it came from, on the Words page
- **Review** your words as flashcards. A new word asks what it means; once you've remembered it, you get the English and type the French (accents are forgiven, articles are not). Say how well you remembered, and each word comes back just before you'd forget it (spaced repetition, based on SM-2)
- **Daily goal and streak**: 10 points a day keep your streak going. A message that gets a reply is a point, and so is a word you review and remember
- **Listen** to any of the character's lines, or hear it **Slowly**, with the French voices built into your browser or device (free, no API)
- **Gentle corrections** under your line: what you wrote, a better version, and why
- **Suggested replies** to tap when you're stuck, and starter phrases for the first message
- **Scene notes**: the goal and whether you've reached it, the words you've met in the scene (those with a known meaning), and all your corrections. Beside the chat on wide screens, a sheet on phones
- **Scene complete** banner when you reach the goal, and progress badges on the scene list
- Light and dark mode; works on phones

## What a turn looks like

You write (French, broken French or English):

```text
Je veux un baguette
```

The server asks Gemini for an answer in a fixed JSON shape and checks it before the browser sees it:

```json
{
  "reply": "Très bien, une baguette. Et avec ça ?",
  "translation": "Very good, a baguette. Anything else?",
  "corrections": [
    { "youWrote": "un baguette", "better": "une baguette", "why": "Baguette is feminine, so it takes une." }
  ],
  "glossary": [{ "word": "bien", "lemma": "bien", "meaning": "well, good" }],
  "suggestions": [{ "french": "C'est tout, merci !", "english": "That's all, thank you!" }],
  "goalReached": false
}
```

## Run it locally

You need Node 26, a free [Gemini API key](https://aistudio.google.com) and the [Vercel CLI](https://vercel.com/docs/cli), which runs the site and the `api/` function together.

```bash
git clone https://github.com/Nathani21/salut.git
cd salut
npm ci
npm install --global vercel
cp .env.example .env      # then fill in GEMINI_API_KEY
vercel dev                # http://localhost:3000
```

- Rate limiting needs an [Upstash Redis](https://upstash.com) database: put its REST URL and token in `.env`. Without one, set `RATE_LIMIT=off` in `.env` for local development only; the server refuses to chat when limits aren't set up and aren't explicitly off.
- Sign-in is optional and not open yet: the link only shows on `localhost`. It needs a [Neon](https://neon.com) database with the scripts in `db/` run on it, in order, and a Google OAuth client (type: Web application) with exactly `http://localhost:3000/api/auth/callback` under **Authorized redirect URIs**. `.env.example` lists the settings.
- `vercel dev` asks you to log in and link a project the first time.
- On Windows, turn on Developer Mode (Settings → System → Advanced → For developers), because `vercel dev` creates symlinks.

## Run the tests

```bash
npm test          # 664 tests (Vitest)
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
- **Backend** (`api/chat.ts` → `src/server/`): a Vercel Function. It checks the method, the media type, the size (32 KB, read as a stream) and the shape of the request before spending a Gemini call. Then it applies the rate limits, calls Gemini with the scene's instructions and a JSON schema, and checks the answer again. Gemini errors become friendly messages, and the key never reaches the browser.
- **Model:** `gemini-3.1-flash-lite` by default (set `GEMINI_MODEL` to change it).
- **Sign-in** (`api/auth/` → `src/server/auth-handler.ts`, not open yet): Google's authorization code flow with PKCE, asking only for `openid`, so no name or email. The browser gets a random session token in an `HttpOnly` cookie; the database keeps only its hash.
- **Saving** (`api/save.ts` → `src/server/save-handler.ts`, not used by the page yet): words and progress for the signed-in account, never conversations. Each save has a version, and a device can only write over the version it has read.
- **Security headers** (`vercel.json`): a strict Content-Security-Policy (only the site's own files, requests only to its own `api/`, no framing), plus `nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy` and `Cross-Origin-Opener-Policy`.

### Limits

Counted with [Upstash Redis](https://upstash.com) to stay under Gemini's free tier:

| Limit | Value |
| --- | --- |
| Per visitor | 20 messages per 10 minutes |
| Whole site | 12 messages per minute |
| Whole site | 400 messages per day |

Only valid requests count. If Upstash is unreachable, messages are allowed, because Gemini's own caps still protect the free quota.

## Roadmap

- **More scenes**, and a strict mode for learners who want French only
- **Accounts** (sign-in is being built), so progress follows you between devices
- **Speaking:** a voice "call" in French, one day

## Credits

- salut began as **salvē**, the same idea for Latin. That version is the [v1.0 release](https://github.com/Nathani21/salut/releases/tag/v1.0)
- Replies by [Google Gemini](https://ai.google.dev); rate limiting by [Upstash](https://upstash.com); hosted on [Vercel](https://vercel.com)
- The icon's "s" is drawn from [Crimson Text](https://fonts.google.com/specimen/Crimson+Text) (SIL Open Font License)

## License

[MIT](LICENSE)
