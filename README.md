# poker-solver

A personal web app for learning poker. This first version is a No-Limit Texas
Hold'em table: you play against five computer players, everyone starts with
100 BB, and the app decides who wins each pot.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Checks types and builds to `dist` |
| `npm test` | Runs the unit tests |
| `npm run test:coverage` | Runs the unit tests and checks for 80% coverage |
| `npm run test:e2e` | Plays a hand in a real browser (run `npx playwright install chromium` once first) |

## Code

- `src/engine`: poker rules with no UI code. Amounts are whole chips, 10 chips to 1 BB.
- `src/bots`: how the computer players decide. They only see what a real player would.
- `src/ui`: the React table.
- `docs/plans`: feature plans.
