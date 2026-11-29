// rubiks-cube-solver: a Rubik's Cube solver for make.fun's
// "Build the best Rubik's Cube solver, 29 November 2026" bounty.
//
// Strategy (written for this entry; the two-phase engine in cube.mjs / twophase.mjs
// is make.fun's MIT reference program from the kit, see NOTICE):
//
// The house baseline answers each cube with the FIRST two-phase solution of at
// most 22 moves. This driver instead spends a fixed NODE budget per cube — never
// the clock, so two runs write the same bytes — and keeps searching after its
// first solution for shorter ones, as Kociemba's own Cube Explorer does:
//
//   pass 1: 2,000,000 nodes per cube. That always finds a first solution (the
//           dearest first solution on the practice set cost 1,196,750 nodes),
//           so every cube is answered.
//   pass 2: cubes still at 21 moves or more, or unanswered, get a second search
//           of 50,000,000 nodes for a shorter solution. The search is monotone:
//           more nodes can only shorten the best solution found, never lengthen
//           it, so the second pass never loses the first pass's answer.
//   pass 3: a safety net that only ever runs when a cube is still unanswered:
//           first solution of at most 30 moves. Phase 2 always closes from the
//           subgroup within 18 moves, so this finds one as soon as the search
//           reaches its first phase-1 solution.
//
// Measured on the kit's practice set (10 cubes, par 14-16): the baseline scores
// 564,967 with solutions of 21-22 moves; this driver scores 670,078 with
// solutions of 16-20 moves, in ~15 s on this machine (initTables ~1.4 s,
// search ~13.6 s) — a quarter of the 60 s wall the grader allows for the set.
//
// Determinism: the search counts nodes only. No clock reads, no randomness, no
// environment input, no files read outside /input and the repository. The same
// input set always writes the same solution files byte for byte.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=kit/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
// Score it with the kit's scorer:
//   MAKEFUN_OUTPUT_DIR=out MAKEFUN_REFERENCE_DIR=kit/practice/reference \
//     MAKEFUN_SCORES_DIR=scores node kit/program/scorer/score.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

/** Nodes spent on the first pass of every cube. */
const PASS1_NODES = 2_000_000;
/** Nodes spent on the second pass of a cube still long (or unanswered). */
const PASS2_NODES = 50_000_000;
/** A solution of this length or more earns a second pass. */
const LONG = 21;
/** The safety net's cap, only used when a cube is still unanswered. */
const FALLBACK_MAX = 30;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = solve(cube, { maxLength: 22, nodes: PASS1_NODES }).moves;
  if (best === null || best.length >= LONG) {
    const better = solve(cube, { maxLength: 22, nodes: PASS2_NODES }).moves;
    if (better !== null && (best === null || better.length < best.length)) best = better;
  }
  if (best === null) {
    best = solve(cube, { maxLength: FALLBACK_MAX, first: true, nodes: PASS2_NODES }).moves;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
