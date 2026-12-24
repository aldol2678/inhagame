import { LIFT_BLOCK, LIFT_STEP, fillLeaves } from '../src/anime-canal/lift-field.js';
import { LIFT_GRID } from '../src/anime-canal/lift-shader.js';

const { columns, rows } = LIFT_GRID;
const at = (i, j) => Math.min(rows - 1, j) * columns + Math.min(columns - 1, i);

/** Height inside a square whose corners are given, split from low to high like the shader. */
function faceHeight([low, alongX, alongZ, high], size, a, b) {
  const side = a > b ? alongX : alongZ;
  return low + (Math.max(a, b) / size) * (side - low) + (Math.min(a, b) / size) * (high - side);
}

/**
 * Turns a smooth height per point into few large flat faces. `tolerance(k)` says how
 * far a point may move; 0 keeps it exactly, which level ground under a house needs.
 */
export function simplifyLift(smooth, tolerance) {
  const goal = Float32Array.from(smooth, value => Math.round(value / LIFT_STEP) * LIFT_STEP);
  const leaves = [];
  const fits = (i, j, size) => {
    const corners = [goal[at(i, j)], goal[at(i + size, j)], goal[at(i, j + size)], goal[at(i + size, j + size)]];
    for (let b = 0; b <= size && j + b < rows; b++) for (let a = 0; a <= size && i + a < columns; a++) {
      const k = at(i + a, j + b);
      if (Math.abs(faceHeight(corners, size, a, b) - goal[k]) > tolerance(k) + 1e-6) return false;
    }
    return true;
  };
  const visit = (i, j, size) => {
    if (i >= columns - 1 || j >= rows - 1) return;
    if (size === 1 || fits(i, j, size)) { leaves.push([i, j, size]); return; }
    const half = size / 2;
    visit(i, j, half); visit(i + half, j, half); visit(i, j + half, half); visit(i + half, j + half, half);
  };
  for (let j = 0; j < rows - 1; j += LIFT_BLOCK) for (let i = 0; i < columns - 1; i += LIFT_BLOCK) visit(i, j, LIFT_BLOCK);
  return { heights: fillLeaves(goal, leaves), leaves };
}
