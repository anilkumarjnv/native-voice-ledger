# Native Voice Ledger

A household expense book you speak to in Telugu. Built first for Amma.

## Architecture (built for low running cost and low maintenance)

```
Phone (Expo, Android)                         Cloudflare Worker (stateless)
  on-device Google speech → Telugu text  ──▶  POST /parse
  SQLite = the only database             ◀──  text → [{type, amount, category, item, date}]
  summaries computed on device                 per-device daily quota in KV
```

- `shared/`: the contract (categories with Telugu labels, request/response schemas), used by the app and the Worker.
- `worker/`: the `/parse` endpoint plus the parser lab (`eval/`).
- `app/`: the Expo app (phase 2).

## Commands

```bash
npm install
npm test            # unit tests
npm run typecheck
npm run eval        # compare parser models on worker/eval/fixtures.json (calls real APIs, costs cents)
npm run dev -w worker
```

Local secrets go in `worker/.dev.vars` (gitignored): `APP_KEY`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`.

## Improving the parser

Add real sentences to `worker/eval/fixtures.json`, run `npm run eval`, change the prompt in
`worker/src/parse.ts`, and run it again. Ship a prompt change only if the score doesn't drop.
