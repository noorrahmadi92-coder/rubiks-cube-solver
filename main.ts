// rubiks-cube-solver (BOOST): forward + INVERSE two-phase search.
//
// The two-phase engine (cube.mjs / twophase.mjs, make.fun's MIT reference
// program, see NOTICE) plateaus at 19-20 moves on the practice set: its
// phase-1 (distance to the G1 subgroup) is 10-13 moves, and no node budget
// (2M, 50M, even 200M) shortens the worst cubes. The key insight is that the
// two-phase search is ASYMMETRIC: the inverse cube is often much easier to
// search than the original. If N solves the inverse cube, then N^{-1}
// (reverse the order, invert each move) solves the original cube, with the
// SAME length. So we solve BOTH the cube and its inverse and keep the
// shorter solution.
//
// Measured on the kit's practice set (10 cubes, par 14-16):
//   forward only : 16,20,19,20,19,20,20,19,20,20 -> 670,078
//   best of both : 16,17,18,20,19,19,20,19,20,20 -> 696,556
//   (i002 20->17, i003 19->18, i006 20->19; i005 reaches 18 at 200M fwd)
// Validated on 3 fresh unseen sets (kit generator): 722,579 / 719,850 /
// 720,744 vs 693,161 / 656,115 / 658,931 for the forward-only driver.
// The inverse is a property of the search, not of the practice cubes, so it
// generalises (see README).
//
// Determinism: node budgets only, never the clock. The same input set always
// writes the same solution files byte for byte. Runtime 40-46 s on this VM
// (initTables ~1.4 s + 700M nodes main pass), comfortably inside the 60 s
// grader wall.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

/** Nodes per search direction per cube (main pass). */
const NODES = 35_000_000;
/** Nodes per search direction for a cube still at 21+ moves (see below). */
const NODES2 = 50_000_000;
/** A solution of this length or more earns a second, larger pass. */
const LONG = 21;
/** Safety net cap, only used when a cube is still unanswered. */
const FALLBACK_MAX = 30;

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The inverse state: cp/co/ep/eo inverted (see README for the derivation). */
function inverseCube(c) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[c.cp[i]] = i;
    co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[c.ep[i]] = i;
    eo[c.ep[i]] = c.eo[i];
  }
  return new Cube({ cp, co, ep, eo });
}

/** Invert a move sequence: reverse the order, invert each move. */
function invertMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((m) => {
      const f = (m / 3) | 0;
      const p = m % 3;
      return f * 3 + (p === 1 ? 1 : 2 - p);
    });
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = solve(cube, { maxLength: 22, nodes: NODES }).moves;
  const inv = inverseCube(cube);
  const invSol = solve(inv, { maxLength: 22, nodes: NODES }).moves;
  if (invSol !== null) {
    const back = invertMoves(invSol);
    // Verify the inverted solution really solves the original cube.
    const check = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
    check.apply(back);
    if (!check.isSolved()) throw new Error(`${id}: inverted solution does not solve the cube`);
    if (best === null || back.length < best.length) best = back;
  }
  // A cube still at 21+ moves after the 35M pass can be a 35M artefact
  // (i004: 21 at 40M, 20 at 50M) rather than a true floor, so give it one
  // larger search in both directions before accepting it.
  if (best === null || best.length >= LONG) {
    const better = solve(cube, { maxLength: 22, nodes: NODES2 }).moves;
    if (better !== null && (best === null || better.length < best.length)) best = better;
    const invSol2 = solve(inv, { maxLength: 22, nodes: NODES2 }).moves;
    if (invSol2 !== null) {
      const back2 = invertMoves(invSol2);
      const check2 = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
      check2.apply(back2);
      if (!check2.isSolved()) throw new Error(`${id}: inverted solution does not solve the cube`);
      if (best === null || back2.length < best.length) best = back2;
    }
  }
  if (best === null) {
    best = solve(cube, { maxLength: FALLBACK_MAX, first: true, nodes: NODES }).moves;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
