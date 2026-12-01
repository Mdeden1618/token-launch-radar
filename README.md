# Token Radar — pre-token protocols ranked by implied launch value

[![Token Radar](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/Mdeden1618/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/Mdeden1618/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A token launch radar built for the make.fun bounty [Build the best token launch radar](https://make.fun/bounty/token-radar-01). It reads a sealed DefiLlama snapshot of 758 protocols (as of 2026-11-14), ranks 226 pre-token protocols — all 40 on the watchlist plus the 186 rankable early finds below the $50M floor — by implied launch value, and hands in a static dashboard with a board, a detail view per protocol, and a concrete farm plan for each one.

## The model

Implied value = TVL × category multiple × growth multiplier × maturity multiplier.

- **Category multiple**: the median market-cap/TVL ratio of the protocols in the same category that already trade (144 of them in the snapshot), clamped to 0.02–2.50. A category with no traded peer falls back to the global median (0.169). The multiple is fitted from the snapshot itself at run time — no protocol name is ever special-cased.
- **Growth multiplier**: 1 + clamp(7-day TVL change, −60%, +120%) × 0.5.
- **Maturity multiplier**: 0.6 + min(age in days, 1095) / 1095 × 0.4; a protocol with no listing date counts as 365 days.
- **Held-out check**: fitting the multiples on one half of the traded protocols and predicting the other half gives a median error of 1.04 log units, against 1.28 for a flat 0.25× multiple — the calibration earns its keep.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path to snapshot.json>
```

Node 22.18 or later, standard library only, no network. The program writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and `dossier.json` into the output directory, and runs deterministically: two runs write identical bytes.

## Layout

- `main.ts` — the program: reads the snapshot, builds the board, writes the outputs.
- `lib/model.ts` — the calibration, the value model, the farm plans, the board build.
- `vendor/makefun-board.ts` — make.fun's dossier library, verbatim from the kit.
- `dashboard/` — the static page (`index.html`, `app.css`, `app.js`). No network.
- `screenshots/` — the board, a protocol detail view, and a filtered view.

## Notes

- "Records no token" means DefiLlama's record carries no token for the protocol — it is not proof that none exists.
- The board's implied values are this entry's own claim, never a prediction that a token will be issued or what it will be worth.

License: MIT.
