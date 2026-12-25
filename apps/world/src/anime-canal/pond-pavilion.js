import { GAZEBO, gazeboGroundHeight } from '../landmark-detail-layout.js';
import { polygonOverlap } from '../polygon-collision.js';
import { wallFrom } from './building-shapes.js';
import { PAVILION } from './pond-frame.js';

// The pavilion in 인경호. An aerial photograph shows it from the hall side: six sides,
// a roof of dark grey tiles with pale ridges and corners that turn up, a pale knob on
// top, dark posts and a brown railing, short pale legs in the water. The game has an
// eight-sided red one that is a quarter wider. While the look is shown the real one
// stands in its place, turned so that one side faces the shore, where the game lets
// people in; in the photograph a corner points there. How it is reached in reality no
// photograph shows: the small bridge follows the steps that people walk on in the game.
// Heights count from the water.

const { x: X, z: Z, posts: POSTS, ledge: LEDGE, eaves: EAVES, floor: FLOOR, eave: EAVE, top: TOP } = PAVILION;
const SIDES = 6, OPEN = 2;                                 // the side towards the shore
const COS = Math.cos(Math.PI / SIDES), TAN = Math.tan(Math.PI / SIDES), KNOB = .1, THICK = .1;
const WOOD = '#5d4636', BEAM = '#6d513d', RAIL = '#7d6152', BOARDS = '#a3835f', STONE = '#bdb8aa', SLAB = '#c3bfb2', TILES = '#434a50', RIDGE = '#90979a', EDGE = '#343a3f', RAFTERS = '#8d6d4e', PALE = '#d9d6cb';

const corner = (radius, k) => { const a = (k * 60 + 30) * Math.PI / 180; return { x: X + Math.cos(a) * radius, z: Z + Math.sin(a) * radius }; };
const ringOf = radius => Array.from({ length: SIDES }, (_, k) => corner(radius, k)), sideOf = (radius, k) => wallFrom(corner(radius, k), corner(radius, k + 1));
const FLOOR_RING = ringOf(LEDGE);
/** The height of the tiles: `t` from the knob to the eaves, `s` from one ridge (-1) to the next (1). Steep above, flat below, the corners turned up. */
const tilesAt = (t, s) => EAVE + (TOP - EAVE) * (.35 * (1 - t) + .65 * (1 - t) ** 1.9) + .2 * t ** 3 * Math.abs(s) ** 2.4;

/** Where the game's eight small lights under the roof hang while the look is shown: together in one square lantern, two layers of four, because its posts and its roof are elsewhere. */
export const LANTERN = Object.freeze({ y: 2.02, half: .06, layer: .026 });
export const lanternPlace = k => ({ x: X + (k & 1 ? 1 : -1) * LANTERN.half, y: LANTERN.y + (k & 4 ? 1 : -1) * LANTERN.layer, z: Z + (k & 2 ? 1 : -1) * LANTERN.half });

/** The pavilion itself, stiff on the level of the water. */
export function pavilion(s) {
  for (const p of ringOf(POSTS - .15)) s.post(wallFrom(p, { x: p.x + 1, z: p.z }), 0, 0, [-.55, FLOOR - .12], .13, { sides: 6, color: STONE, lid: false });
  s.body(FLOOR_RING, FLOOR - .12, FLOOR, { color: WOOD, under: true, lid: { color: BOARDS, style: 'seam', size: [.26, 1] } });
  // Six posts, two rings of beams, and a railing on every side but the one towards the shore.
  for (const p of ringOf(POSTS)) {
    const f = wallFrom(p, { x: p.x + 1, z: p.z });
    s.post(f, 0, 0, [FLOOR, FLOOR + .1], .13, { sides: 8, color: STONE }); s.post(f, 0, 0, [FLOOR + .1, EAVE + .19], .08, { sides: 8, color: WOOD, lid: false });
  }
  for (let k = 0; k < SIDES; k++) {
    const f = sideOf(POSTS, k), beam = (low, high, half, color, from = 0) => s.box(f, [from, f.length - from], [-half, half], [low, high], { color, under: true });
    beam(EAVE - .12, EAVE + .06, .055, BEAM); beam(EAVE + .1, EAVE + .19, .045, WOOD);
    if (k === OPEN) continue;
    beam(FLOOR + .54, FLOOR + .6, .045, RAIL, .07); beam(FLOOR + .3, FLOOR + .34, .025, RAIL, .07); beam(FLOOR + .05, FLOOR + .1, .03, RAIL, .07);
    for (let n = 1; n < 8; n++) s.box(f, [f.length * n / 8 - .018, f.length * n / 8 + .018], [-.018, .018], [FLOOR + .1, FLOOR + .54], { color: RAIL, lid: false });
  }
  // The roof, one side after the other: tiles above, their edge, rafters below.
  const reach = EAVES * COS, rows = [0, .2, .42, .64, .84, 1], columns = [-1, -.62, 0, .62, 1];
  for (let k = 0; k < SIDES; k++) {
    const { along, out } = sideOf(EAVES, k), wide = (t, side) => side * (KNOB + (reach - KNOB) * t) * TAN;
    const at = (t, side, down = 0) => { const far = KNOB + (reach - KNOB) * t, w = wide(t, side); return [X + out.x * far + along.x * w, tilesAt(t, side) - down, Z + out.z * far + along.z * w]; };
    const lean = (t, side) => {
      const [t0, t1] = [Math.max(0, t - .02), Math.min(1, t + .02)], [s0, s1] = [Math.max(-1, side - .05), Math.min(1, side + .05)], a = at(t0, side), b = at(t1, side), c = at(t, s0), d = at(t, s1), u = b.map((v, i) => v - a[i]), v = d.map((n, i) => n - c[i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], long = Math.hypot(...n) * Math.sign(n[1]);
      return n.map(value => value / long);
    };
    for (let j = 1; j < rows.length; j++) for (let i = 1; i < columns.length; i++) {
      const places = [[rows[j - 1], columns[i - 1]], [rows[j], columns[i - 1]], [rows[j], columns[i]], [rows[j - 1], columns[i]]], cells = size => places.map(([t, side]) => [wide(t, side) / size, t * 2]);
      s.face(places.map(p => at(...p)), places.map(p => lean(...p)), { color: TILES, style: 'seam', cells: cells(.21), size: [.21, 1] });
      if (j > 2) s.face(places.map(p => at(...p, THICK)), places.map(p => lean(...p).map(n => -n)), { color: RAFTERS, style: 'seam', cells: cells(.3), size: [.3, 1], open: .62 });
    }
    for (let i = 1; i < columns.length; i++) {
      const [p, q] = [columns[i - 1], columns[i]], low = [at(1, p, THICK), at(1, q, THICK)], high = [at(1, q), at(1, p)];
      s.face([...low, ...high], [out.x, 0, out.z], { color: EDGE, style: 'seam', cells: [[wide(1, p) / .21, 0], [wide(1, q) / .21, 0], [wide(1, q) / .21, 1], [wide(1, p) / .21, 1]], size: [.21, THICK] });
    }
  }
  // The pale ridges along its six edges, their ends turned up a little more, and the knob.
  for (let k = 0; k < SIDES; k++) {
    const f = wallFrom({ x: X, z: Z }, corner(EAVES + .05, k)), line = [.02, .25, .5, .75, .92, 1.02].map(t => [(KNOB + (reach - KNOB) * t) / COS, tilesAt(Math.min(1, t), 1) + .03 + (t > 1 ? .05 : 0)]);
    s.plate(f, line, .045, [-.065, .065], { top: { color: RIDGE }, under: { color: RIDGE, open: .7 }, rim: { color: RIDGE } });
  }
  const middle = wallFrom({ x: X, z: Z }, { x: X + 1, z: Z });
  for (const [low, high, radius] of [[TOP - .06, TOP + .08, .17], [TOP + .08, TOP + .24, .11], [TOP + .24, TOP + .33, .05]]) s.post(middle, 0, 0, [low, high], radius, { sides: 8, color: PALE });
  // A ceiling of boards on the beams, and one lantern below it; the game's lights hang in it by night.
  s.level([ringOf(POSTS)], EAVE + .18, { up: false, color: RAFTERS, style: 'seam', size: [.3, 1], open: .8 });
  s.post(middle, 0, 0, [LANTERN.y + .08, EAVE + .18], .015, { sides: 4, color: WOOD, lid: false });
  for (const [low, high] of [[.055, .085], [-.085, -.055]]) s.box(middle, [-.15, .15], [-.15, .15], [LANTERN.y + low, LANTERN.y + high], { color: WOOD, under: true });
}

/** The little bridge from the shore, as high above the hills under it as people walk there. */
export function pavilionBridge(s) {
  const from = X + GAZEBO.entryStart + .02, threshold = X - LEDGE * COS + .2, half = GAZEBO.entryHalfWidth, across = [-half, 0, half], parts = 9, high = x => gazeboGroundHeight(x, Z) + .012;
  for (let k = 0; k < parts; k++) {
    const [a, b] = [k, k + 1].map(n => from + (threshold - from) * n / parts);
    for (let i = 1; i < across.length; i++) s.face([[a + .012, high(a), Z + across[i - 1]], [b - .012, high(b), Z + across[i - 1]], [b - .012, high(b), Z + across[i]], [a + .012, high(a), Z + across[i]]], [0, 1, 0], { color: k % 2 ? SLAB : STONE });
    for (const side of [-1, 1]) { const v = Z + side * half; s.face([[a, high(a) - .2, v], [b, high(b) - .2, v], [b, high(b), v], [a, high(a), v]], [0, 0, side], { color: STONE, open: [.7, .7, .95, .95] }); }
  }
}

/** The railings and the roof, for the player and the camera; people only come in from the shore. A railing counts a little lower than it is drawn, so that the camera looks over it when somebody stands there. */
export const pavilionSolids = () => [
  ...Array.from({ length: SIDES }, (_, k) => k).filter(k => k !== OPEN).map(k => { const f = sideOf(POSTS, k); return { id: `pavilion_rail_${k}`, polygon: [f.at(-.05, -.06), f.at(f.length + .05, -.06), f.at(f.length + .05, .06), f.at(-.05, .06)], minY: FLOOR, maxY: FLOOR + .42 }; }),
  { id: 'pavilion_roof', polygon: ringOf(EAVES), minY: EAVE, maxY: TOP }
];
/** Today's, which are wider. */
export const isOldPavilion = ({ id }) => id.startsWith('gazebo_');

/** Whoever climbs over the railing stands in the shallow water where the game has the rest of its floor, and wades back to the bridge; null everywhere else. */
export function pavilionWalk(x, z) {
  if (Math.abs(x - X) > GAZEBO.radius || Math.abs(z - Z) > GAZEBO.radius || !polygonOverlap(x, z, GAZEBO.ring) || polygonOverlap(x, z, FLOOR_RING) || x < X && Math.abs(z - Z) <= GAZEBO.entryHalfWidth) return null;
  return -.24;
}
