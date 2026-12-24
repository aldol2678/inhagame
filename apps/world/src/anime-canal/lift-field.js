import { LIFT_GRID } from './lift-shader.js';
import { finish } from './steps.js';

const { minX, minZ, columns, rows } = LIFT_GRID;
/** The largest square that may be a single leaf. */
export const LIFT_BLOCK = 64;
/** Stored heights are whole steps of this many campus units (8 mm). */
export const LIFT_STEP = 1 / 256;

const BLOCKS_X = Math.ceil((columns - 1) / LIFT_BLOCK), BLOCKS_Z = Math.ceil((rows - 1) / LIFT_BLOCK);

/**
 * Visits the leaves of the height tree in storage order. `isLeaf(i, j, size)` is
 * asked for every square larger than one unit; smaller squares are always leaves.
 */
export function walkLeaves(isLeaf, visit) {
  const step = (i, j, size) => {
    if (i >= columns - 1 || j >= rows - 1) return;
    if (size === 1 || isLeaf(i, j, size)) { visit(i, j, size); return; }
    const half = size / 2;
    step(i, j, half); step(i + half, j, half); step(i, j + half, half); step(i + half, j + half, half);
  };
  for (let j = 0; j < BLOCKS_Z; j++) for (let i = 0; i < BLOCKS_X; i++) step(i * LIFT_BLOCK, j * LIFT_BLOCK, LIFT_BLOCK);
}

/** Heights at the four corners of a square: low, along x, along z, high. */
const cornersOf = (i, j, size) => [[i, j], [i + size, j], [i, j + size], [i + size, j + size]]
  .map(([a, b]) => Math.min(b, rows - 1) * columns + Math.min(a, columns - 1));

/**
 * Fills every point from the corners of its leaf, large leaves first, so that a
 * small leaf beside a large one takes its corners from the large one's edge and
 * the surface has no gaps.
 */
export function* fillSteps(heights, leaves) {
  for (let size = LIFT_BLOCK; size >= 1; size /= 2) {
    yield;
    for (const [i, j, own] of leaves) {
      if (own !== size) continue;
      const [low, alongX, alongZ, high] = cornersOf(i, j, size).map(at => heights[at]);
      const lastI = Math.min(size, columns - 1 - i), lastJ = Math.min(size, rows - 1 - j);
      for (let b = 0; b <= lastJ; b++) for (let a = 0; a <= lastI; a++) {
        const side = a > b ? alongX : alongZ, most = Math.max(a, b) / size, least = Math.min(a, b) / size;
        heights[(j + b) * columns + i + a] = low + most * (side - low) + least * (high - side);
      }
    }
  }
  return heights;
}
export const fillLeaves = (heights, leaves) => finish(fillSteps(heights, leaves));

/** Packs a filled height field: one bit per square of the tree, then each new corner once. */
export function packLift(heights, leaves) {
  const wanted = new Set(leaves.map(([i, j, size]) => `${i},${j},${size}`));
  const bits = [], corners = [], seen = new Set();
  walkLeaves((i, j, size) => { const leaf = wanted.has(`${i},${j},${size}`); bits.push(leaf ? 1 : 0); return leaf; }, (i, j, size) => {
    for (const at of cornersOf(i, j, size)) if (!seen.has(at)) { seen.add(at); corners.push(Math.round(heights[at] / LIFT_STEP)); }
  });
  const bytes = new Uint8Array(4 + Math.ceil(bits.length / 8) + corners.length * 2), view = new DataView(bytes.buffer);
  view.setUint32(0, bits.length, true);
  bits.forEach((bit, k) => { if (bit) bytes[4 + (k >> 3)] |= 1 << (k & 7); });
  corners.forEach((value, k) => view.setInt16(4 + Math.ceil(bits.length / 8) + k * 2, value, true));
  return bytes;
}

/** The reverse of packLift(). */
export function* unpackSteps(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), count = view.getUint32(0, true);
  const heights = new Float32Array(columns * rows), leaves = [], known = new Uint8Array(columns * rows);
  let bit = 0, offset = 4 + Math.ceil(count / 8);
  walkLeaves(() => { const k = bit++; return (bytes[4 + (k >> 3)] >> (k & 7) & 1) === 1; }, (i, j, size) => {
    leaves.push([i, j, size]);
    for (const at of cornersOf(i, j, size)) if (!known[at]) { known[at] = 1; heights[at] = view.getInt16(offset, true) * LIFT_STEP; offset += 2; }
  });
  yield* fillSteps(heights, leaves);
  return { heights, leaves };
}
export const unpackLift = bytes => finish(unpackSteps(bytes));

/**
 * The height of the ground above today's flat campus, made of flat faces.
 * `heightAt` is the exact twin of acHeight() in the shader.
 */
export function* liftFieldSteps({ heights, leaves }) {
  const cells = columns * rows;
  // Which flat face covers each half of a cell. Halves of the same plane share a
  // number wherever they lie, so level ground counts as one face.
  const faces = new Int32Array(cells * 2), sizes = new Uint8Array(cells), names = new Map();
  const faceOf = (a, b, c) => {
    const key = `${a.toFixed(5)},${b.toFixed(5)},${c.toFixed(3)}`;
    if (!names.has(key)) names.set(key, names.size);
    return names.get(key);
  };
  for (const [n, [i, j, size]] of leaves.entries()) {
    if (n % 1024 === 1023) yield;
    const [low, alongX, alongZ, high] = cornersOf(i, j, size).map(at => heights[at]);
    const plane = (a, b) => faceOf(a, b, low - a * i - b * j);
    const wide = plane((alongX - low) / size, (high - alongX) / size), tall = plane((high - alongZ) / size, (alongZ - low) / size);
    for (let b = 0; b < size && j + b < rows; b++) for (let a = 0; a < size && i + a < columns; a++) {
      const cell = (j + b) * columns + i + a;
      sizes[cell] = size;
      faces[cell * 2] = a >= b ? wide : tall;       // the half nearer the x side
      faces[cell * 2 + 1] = a > b ? wide : tall;
    }
  }
  yield;
  // Squares of eight that lie on one face, so that large areas are checked quickly.
  const COARSE = 8, wideColumns = Math.ceil(columns / COARSE), coarse = new Int32Array(wideColumns * Math.ceil(rows / COARSE)).fill(-1);
  for (let j = 0; j < rows; j += COARSE) for (let i = 0; i < columns; i += COARSE) {
    const face = faces[(j * columns + i) * 2];
    let same = true;
    for (let b = 0; same && b < COARSE && j + b < rows; b++) for (let a = 0; same && a < COARSE && i + a < columns; a++) {
      const cell = ((j + b) * columns + i + a) * 2;
      same = faces[cell] === face && faces[cell + 1] === face;
    }
    if (same) coarse[(j / COARSE) * wideColumns + i / COARSE] = face;
  }
  const clampI = v => Math.min(columns - 2, Math.max(0, Math.floor(v))), clampJ = v => Math.min(rows - 2, Math.max(0, Math.floor(v)));

  function heightAt(x, z) {
    const u = Math.min(columns - 1, Math.max(0, x - minX)), v = Math.min(rows - 1, Math.max(0, z - minZ));
    const i = Math.min(columns - 2, Math.floor(u)), j = Math.min(rows - 2, Math.floor(v)), a = u - i, b = v - j;
    const at = j * columns + i, low = heights[at], high = heights[at + columns + 1], side = heights[a > b ? at + 1 : at + columns];
    return low + Math.max(a, b) * (side - low) + Math.min(a, b) * (high - side);
  }

  /** True when one flat face covers the whole rectangle, given in grid units. */
  function oneFace(u0, v0, u1, v1) {
    // A rectangle that ends exactly on a line does not reach into the next cell.
    const i0 = clampI(u0 + 1e-4), j0 = clampJ(v0 + 1e-4), i1 = Math.max(i0, clampI(u1 - 1e-4)), j1 = Math.max(j0, clampJ(v1 - 1e-4));
    const face = faces[(j0 * columns + i0) * 2];
    for (let j = j0; j <= j1; j = Math.floor(j / COARSE) * COARSE + COARSE) {
      const lastJ = Math.min(j1, Math.floor(j / COARSE) * COARSE + COARSE - 1);
      for (let i = i0; i <= i1; i = Math.floor(i / COARSE) * COARSE + COARSE) {
        if (coarse[Math.floor(j / COARSE) * wideColumns + Math.floor(i / COARSE)] === face) continue;
        const lastI = Math.min(i1, Math.floor(i / COARSE) * COARSE + COARSE - 1);
        for (let b = j; b <= lastJ; b++) for (let a = i; a <= lastI; a++) {
          const cell = (b * columns + a) * 2;
          if (faces[cell] !== face || faces[cell + 1] !== face) return false;
        }
      }
    }
    return true;
  }

  yield;
  // Lowest and highest ground in squares of 4, 8, 16 … units, for boxes the camera may see.
  const spans = [];
  for (let size = 4; size <= 512; size *= 2) {
    const wide = Math.ceil(columns / size), tall = Math.ceil(rows / size), span = new Float32Array(wide * tall * 2);
    const finer = spans[spans.length - 1];
    for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
      let low = Infinity, high = -Infinity;
      if (finer) {
        for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          if (i * 2 + a >= finer.wide || j * 2 + b >= finer.tall) continue;
          const k = ((j * 2 + b) * finer.wide + i * 2 + a) * 2;
          low = Math.min(low, finer.span[k]); high = Math.max(high, finer.span[k + 1]);
        }
      } else {
        for (let b = 0; b <= size && j * size + b < rows; b++) for (let a = 0; a <= size && i * size + a < columns; a++) {
          const h = heights[(j * size + b) * columns + i * size + a];
          low = Math.min(low, h); high = Math.max(high, h);
        }
      }
      span[(j * wide + i) * 2] = low; span[(j * wide + i) * 2 + 1] = high;
    }
    spans.push({ size, wide, tall, span });
  }

  /** Lowest and highest ground under a rectangle in campus units; never too narrow. */
  function rangeOver(x0, z0, x1, z1, out) {
    const reach = Math.max(x1 - x0, z1 - z0), { size, wide, tall, span } = spans.find(level => level.size >= reach) ?? spans[spans.length - 1];
    const cell = (value, last) => Math.min(last, Math.max(0, Math.floor(value / size)));
    const i0 = cell(x0 - minX, wide - 1), i1 = cell(x1 - minX, wide - 1), j0 = cell(z0 - minZ, tall - 1), j1 = cell(z1 - minZ, tall - 1);
    let low = Infinity, high = -Infinity;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = (j * wide + i) * 2;
      if (span[k] < low) low = span[k]; if (span[k + 1] > high) high = span[k + 1];
    }
    out[0] = low; out[1] = high;
    return out;
  }

  const sizeAt = (i, j) => sizes[clampJ(j) * columns + clampI(i)];
  return Object.freeze({ origin: { minX, minZ }, heights, heightAt, rangeOver, oneFace, sizeAt, faces: names.size, leaves: leaves.length });
}
export const createLiftField = plan => finish(liftFieldSteps(plan));
