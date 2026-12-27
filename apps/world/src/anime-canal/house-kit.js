import { FacilityMeshBatch } from '../facility-mesh-batch.js';
import { wallFrom, wallsOf } from './building-shapes.js';

// Shared by the plans of the houses. The outlines are today's, so walls, doors and routes stay where they are; heights, bays,
// colours and roofs follow photographs. Lengths are campus units, `y` counts from the floor of the house.

export const WHITE = '#f1f3f4', MINT = '#86d3ae', LIME = '#b9de93', PALE = '#e9e8e3', METAL = '#b9c1c7', FOOT = '#c9c6bc', LEAF = '#6d9a4c';
/** How far the walls rise above a flat roof. */
export const RIM = .45;
const GLASS = new Set(['#467e89', '#29494f', '#4b6669', '#496f7a', '#b4d0cb', '#548d99']);

/** Entrances, lamps and benches that people already know: drawn by today's functions, in the look's own material, up to a height, or moved. */
export function keep(s, fill, recolor = {}, high = Infinity, by) {
  const batch = new FacilityMeshBatch();
  fill(batch);
  s.take(batch.groups, { glass: GLASS, recolor, high, by });
}

/** The steps before a door that people walk up in the game, drawn as they are walked: see NORTH_APPROACHES. */
export function doorSteps(s, wall, { u, width, height, landing, run, steps }, color) {
  for (let k = 0; k < steps; k++) s.box(wall, [u - width / 2, u + width / 2], [0, landing + run * (k + 1) / steps], [0, height * (1 - k / steps)], { color });
}

/** A light railing with two rails along a line of places. */
export function railing(s, points, y, { high = .45, step = 1.3, color = '#dbe0e1' } = {}) {
  points.slice(1).forEach((q, k) => {
    const line = wallFrom(points[k], q), many = Math.max(1, Math.round(line.length / step));
    for (const top of [high * .5, high]) s.box(line, [0, line.length], [-.015, .015], [y + top - .03, y + top], { color });
    for (let n = 0; n < many; n++) s.post(line, n * line.length / many, 0, [y, y + high], .018, { color, sides: 3, lid: false });
  });
}

/** The walls of a ring by the number of their edge in the campus data. */
export const wallsBy = (ring, hole = false) => { const walls = wallsOf(ring, { hole }); return index => walls.find(wall => wall.index === index); };
