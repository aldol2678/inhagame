// Tree and building shadows painted straight onto the ground from their real
// shapes and the current sun. Phones draw no shadow map, so this is what gives
// them shade; the edge is stored soft and sharpened again in the shader.

const clamp01 = value => Math.min(1, Math.max(0, value));
const LONGEST = 3.4;

/** Horizontal shadow travel per unit of height for a campus-space light direction. */
export function shadowTravel([x, y, z]) {
  const flat = Math.hypot(x, z) || 1;
  const reach = Math.min(LONGEST, flat / Math.max(.05, y));
  return { x: -x / flat * reach, z: -z / flat * reach, reach };
}

/**
 * A picture to paint on: `columns` x `rows` points `step` apart from the corner
 * `minX`, `minZ`; the bytes of one point lie `stride` apart, ours is `channel`.
 */
export const shadeCanvas = ({ data, columns, rows = columns, step, minX, minZ, stride = 1, channel = 0 }) => ({ data, columns, rows, step, minX, minZ, stride, channel });

function stampEllipse({ data, columns, rows, step, minX, minZ, stride, channel }, cx, cz, along, across, dirX, dirZ) {
  const radius = Math.max(along, across) + step * 3;
  const i0 = Math.max(0, Math.floor((cx - radius - minX) / step)), i1 = Math.min(columns - 1, Math.ceil((cx + radius - minX) / step));
  const j0 = Math.max(0, Math.floor((cz - radius - minZ) / step)), j1 = Math.min(rows - 1, Math.ceil((cz + radius - minZ) / step));
  const soft = Math.min(along, across) / (step * 2.2);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = minX + (i + .5) * step - cx, dz = minZ + (j + .5) * step - cz;
    const u = (dx * dirX + dz * dirZ) / along, v = (-dx * dirZ + dz * dirX) / across;
    const cover = clamp01(.5 + (1 - Math.sqrt(u * u + v * v)) * soft);
    const k = (j * columns + i) * stride + channel, value = Math.round(cover * 255);
    if (value > data[k]) data[k] = value;
  }
  return i1 >= i0 && j1 >= j0;
}

/**
 * Adds one polygon. An edge that runs almost along a texel row is widened by its
 * slope, so it fades instead of climbing in steps. Neighbouring polygons add up
 * to full shade along the edge they share.
 */
function fillPolygon({ data, columns, rows, step, minX, minZ, stride, channel }, ring) {
  let low = Infinity, high = -Infinity;
  for (const { z } of ring) { low = Math.min(low, z); high = Math.max(high, z); }
  const j0 = Math.max(0, Math.floor((low - minZ) / step)), j1 = Math.min(rows - 1, Math.ceil((high - minZ) / step));
  for (let j = j0; j <= j1; j++) {
    const z = minZ + (j + .5) * step, cuts = [];
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      const p = ring[a], q = ring[b];
      if ((p.z > z) === (q.z > z)) continue;
      const slope = (q.x - p.x) / (q.z - p.z);
      cuts.push({ at: (p.x + slope * (z - p.z) - minX) / step - .5, wide: Math.max(1, Math.abs(slope)) });
    }
    cuts.sort((m, n) => m.at - n.at);
    for (let c = 0; c + 1 < cuts.length; c += 2) {
      const from = cuts[c], to = cuts[c + 1];
      for (let i = Math.max(0, Math.floor(from.at - from.wide / 2)); i <= Math.min(columns - 1, Math.ceil(to.at + to.wide / 2)); i++) {
        const cover = clamp01(Math.min((i - from.at) / from.wide, (to.at - i) / to.wide) + .5), k = (j * columns + i) * stride + channel;
        data[k] = Math.min(255, data[k] + Math.round(cover * 255));
      }
    }
  }
}

/**
 * Paints the shade in small steps, so a moving sun never costs one long frame.
 * `direction` points to the light in campus coordinates; pads are ellipsoids
 * {x,y,z,r,v}, y above the ground; prisms are {ring,height} building outlines.
 */
export function* shadeSteps(canvas, { direction, pads = [], prisms = [] }) {
  const { data, columns, rows, step, minX, minZ, stride, channel } = canvas;
  if (stride === 1) data.fill(0); else for (let k = channel; k < data.length; k += stride) data[k] = 0;
  if (!(direction[1] > .02)) return;
  const travel = shadowTravel(direction), flat = Math.hypot(travel.x, travel.z) || 1;
  const dirX = travel.x / flat, dirZ = travel.z / flat;
  let stamped = 0;
  for (const { x, y, z, r, v } of pads)
    if (stampEllipse(canvas, x + travel.x * y, z + travel.z * y, Math.hypot(r, v * travel.reach), r, dirX, dirZ) && ++stamped % 24 === 0) yield;
  const maxX = minX + columns * step, maxZ = minZ + rows * step;
  for (const { ring, height } of prisms) {
    const sx = travel.x * height, sz = travel.z * height, top = ring.map(p => ({ x: p.x + sx, z: p.z + sz }));
    const all = [...ring, ...top];
    if (all.every(p => p.x < minX) || all.every(p => p.x > maxX) || all.every(p => p.z < minZ) || all.every(p => p.z > maxZ)) continue;
    fillPolygon(canvas, ring);
    fillPolygon(canvas, top);
    yield;
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
      fillPolygon(canvas, [ring[b], ring[a], top[a], top[b]]);
      if (a % 4 === 3) yield;
    }
  }
}

/** The same picture in one go. */
export function paintShade(canvas, scene) {
  const steps = shadeSteps(canvas, scene);
  while (!steps.next().done);
  return canvas.data;
}
