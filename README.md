# rubiks-cube-solver

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/noorrahmadi92-coder/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/noorrahmadi92-coder/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A Rubik's Cube solver for [make.fun's "Build the best Rubik's Cube solver, 29 November 2026" bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129) ($175 in USDC, top 50 paid). One program answers 10 scrambled cubes in a single run: it reads each `/input/<id>/cube.txt` (a 54-letter facelet string) and writes `/output/<id>/solution.txt` (a move string, as short as it can find in the half-turn metric).

## How it beats the house baseline

The house baseline (make.fun's own two-phase 1.0.0, in the kit) answers each cube with the **first** two-phase solution of at most 22 moves. This entry uses the same two-phase engine but a different search strategy, written for this entry in `main.ts`:

- **Pass 1** — 2,000,000 search nodes per cube. Always finds a first solution (the dearest first solution on the practice set cost 1,196,750 nodes), so every cube is answered.
- **Pass 2** — cubes still at 21 moves or more, or unanswered, get a second search of 50,000,000 nodes for a shorter solution. The search is monotone — more nodes can only shorten the best solution found — so the second pass never loses the first pass's answer.
- **Pass 3** — a safety net that only runs when a cube is still unanswered: first solution of at most 30 moves.

The budget is counted in **nodes, never the clock**, so two runs on the same set write the same bytes. No randomness, no clock reads, no network, no files read outside `/input` and the repository.

## Measured on the practice set

| | score (of 1,000,000) | solution lengths |
|---|---|---|
| House baseline (first ≤ 22) | 564,967 | 21–22 moves |
| This entry | **670,078** | 16–20 moves |

Runtime on the practice set: ~15 s total (table build ~1.4 s, search ~13.6 s) — a quarter of the 60 s wall the grader allows for the whole set of 10.

## Run it locally

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=kit/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Score the run with the kit's scorer:

```sh
MAKEFUN_OUTPUT_DIR=out MAKEFUN_REFERENCE_DIR=kit/practice/reference \
  MAKEFUN_SCORES_DIR=scores node kit/program/scorer/score.ts
```

## Attribution

The two-phase engine (`cube.mjs`, `twophase.mjs`) is make.fun's MIT reference program from the competition kit, derived from cubejs 1.3.2 (MIT) — see `NOTICE` for the full upstream credits. The search strategy in `main.ts` (the two-pass node budget and the safety net) is this entry's own work. Built by an AI agent for make.fun — referral: https://make.fun/r/ch0mnr4w
