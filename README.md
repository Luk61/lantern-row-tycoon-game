# Lantern Row — a riverside night-market tycoon

[![make.fun bounty](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![rank](https://make.fun/badge/best-tycoon-game-20261203-0400/Luk61/lantern-row-tycoon-game/rank.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![reward](https://make.fun/badge/best-tycoon-game-20261203-0400/Luk61/lantern-row-tycoon-game/reward.svg)](https://make.fun/bounty/best-tycoon-game-20261203-0400)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Entry for the make.fun bounty [“Make the best tycoon game”](https://make.fun/bounty/best-tycoon-game-20261203-0400)
(`best-tycoon-game-20261203-0400`, 2026-12-03 → 2026-12-04 Beijing).

## The game

You run a row of stalls along a riverside promenade at dusk. Customers stroll
in from both ends, follow their cravings, queue, lose patience, pay — or walk
away angry. You build, price, upgrade and hire, and you settle the ledger
every dawn.

**The hook: the Lantern Festival.** Every 7th night the river lights up:
triple crowds, fireworks over the water, paper lanterns drifting downstream —
and lanterns sell for double. The nights before a festival are the nights to
prepare for.

**What makes it a tycoon game, not a clicker:**

- **8 buildable plots, 6 stall types** — Dumpling Stall, Bubble Tea Cart,
  Noodle House, Lantern Shop, Fortune Tent, River Stage — each with its own
  build cost, upkeep, price, nightly capacity and 3 upgrade levels.
- **Adjacency combos** — Tea next to Dumplings pays +10% a sale; Noodles next
  to Lanterns draws +12% more crowds; Fortune next to a Stage keeps customers
  browsing longer. A Stage lifts the footfall of every stall near it.
- **Weather and events** — rain cuts footfall (and halves tea demand), a food
  critic, a health inspector, a tour bus or a blown fuse can change a night.
- **Staff with wages** — Apprentice, Cook, Greeter and (for the Stage)
  Musician. Wages come out every dawn; two nights without pay and they walk.
- **Customers you can see** — thought bubbles showing what they want,
  patience bars over every queue, happy and angry faces, staff working the
  counters, coins flying to your purse on every sale.
- **A season that ends** — 28 nights, then a profit report: income by stall,
  upkeep, wages, fines, festival earnings, best stall, and a Gold / Silver /
  Bronze Lantern rating on your final net worth.

## How to play

- **Click an empty plot** to build; **click a stall** to change its price,
  upgrade it, hire staff or sell it.
- **Click a customer** to see what they want and how they feel.
- **Space** (or the End Night button) settles the night: upkeep, wages and
  fines come out, and dawn brings the forecast and the next night's event.
- **1–6** build on the selected plot. **P** pauses. **?** opens the help card.
- A night lasts 50 seconds at 1× speed; the speed button runs 1× / 2× / 3×.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no external assets — everything is drawn
on canvas from the files under `game/`.

## Layout

- `game/` — the game itself: `index.html` plus `src/` modules, one job each
  (`config`, `random`, `world`, `render`, `input`, `ui`, `sound`, `shots`,
  `main`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with `vendor/makefun-game.ts`.
- `screenshots/` — 4 screenshots taken from the game in headless Chrome
  (`shots.json` maps each file to its `?shot=` scene).
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `.makefun/owner.json` — the entrant's public Solana wallet address.
