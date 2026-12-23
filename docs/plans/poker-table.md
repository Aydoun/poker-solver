# Plan: poker table, first playable hand

## Goal

A browser app where one person plays No-Limit Texas Hold'em against computer
players. The table sits in the middle of the page, a hand can be played from the
deal to the end, and the app works out who wins the pot. Everyone starts with 100 BB.

## Decisions

| Topic | Choice | Why |
|---|---|---|
| Table | 6 seats: you and 5 computer players | The most common online format |
| Blinds | 0.5 / 1 BB, no ante, no rake | Every amount on screen is in BB |
| Stacks | 100 BB at the start, carried between hands | A player who goes broke is topped back up to 100 BB |
| Chips | Whole numbers, 1 BB = 10 chips | Avoids rounding errors when pots are split |
| UI | React, plain CSS | The table is a view of one state object |
| Rules engine | Pure TypeScript, no UI imports | Testable alone, and reusable for a solver later |
| Hand ranking | Written here | The npm option (`pokersolver`) is untyped and string based |

## Phases

1. **Cards and hand ranking** (`src/engine/cards.ts`, `evaluator.ts`): best five of seven cards, ties, readable names.
2. **Hand engine** (`src/engine/hand.ts`, `betting.ts`, `pots.ts`): blinds, legal actions, minimum raises, streets, all-ins, side pots, split pots.
3. **Computer players** (`src/bots/`): starting-hand score before the flop, estimated winning chance against pot odds after it. They only use what they could see at a real table.
4. **Table UI** (`src/ui/`): seats, board, pot, bets, action bar, result, hand log. Desktop and phone.
5. **Checks**: unit tests, thousands of simulated hands, and a browser test that plays a hand.

## Risks

| Risk | Mitigation |
|---|---|
| Side pot or split pot errors | Simulated hands assert that no chip is created or lost |
| Short all-in raises wrongly reopening betting | Dedicated tests |
| Computer players seeing hidden cards | Test that their choice does not change when hidden cards do |

## Not in this version

Solver output, advice or ranges, hand history storage, adjustable table size, tournaments, accounts.
