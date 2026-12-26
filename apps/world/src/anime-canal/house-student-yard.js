import { wallFrom } from './building-shapes.js';
import { GALLERY, RISE, slantAt } from './student-hall.js';
import { MOTORCYCLE, OPENINGS, parapetAt, PORCH, RACK, SCREEN, SCREEN_END, SCREEN_LAMPS, WING_STAIR, yardHigh } from './student-yard.js';
import { hallKit, ROOFED, SHADED, SOFFIT, STEP, cream, white } from './student-kit.js';

// Under the wing of 학생회관 and before it, as planned in student-yard.js: the gallery beyond the
// passage with the flight that climbs on along the slanted front, the broad stair that leads
// through below it, the covered floor behind it, the turquoise wall before that floor, a rack
// for bicycles and a motorcycle. Places are metres in the frame of the building, heights campus
// units above the floor of its rooms.

const DEEP = -.35, TURQUOISE = { color: '#7be3d8' }, LIT = { color: '#d2f8f2' }, PALE = { color: '#e3ddcf' }, LAMP = { color: '#2f3a3c' }, HOOP = { color: '#a3a2e6' }, POST = { color: '#a7cdbd' }, STRIP = { color: '#efbf5a' }, GREEN = { color: '#64835c' };

/** A band of wall between two places whose underside and top climb, seen from its outside; and its other side, `thick` metres behind. */
function climbing(s, { line }, a, b, [lowA, highA], [lowB, highB], look, back, cap = white, thick = .28) {
  const wall = line(a, b), n = wall.length, other = wallFrom(wall.at(n, -thick / 2), wall.at(0, -thick / 2)), put = (u, y, v) => { const { x, z } = wall.at(u, v); return [x, y, z]; };
  s.shape(wall, [[0, lowA], [n, lowB], [n, highB], [0, highA]], look); s.shape(other, [[0, lowB], [n, lowA], [n, highA], [0, highB]], back);
  s.face([put(0, highA, 0), put(n, highB, 0), put(n, highB, -thick / 2), put(0, highA, -thick / 2)], [0, 1, 0], cap);
}

/** The gallery, the flight and its landing; with the hills and without. */
export function wingGallery(s, kit = hallKit(s)) {
  const { deck, flight, ringOf } = kit, [low, floor, high] = GALLERY.heights, [under, rest, top] = RISE.heights, { by: [out, back], from, to, end, many } = RISE, inside = { color: SHADED, open: .85 };
  deck(GALLERY, GALLERY.heights, { color: ROOFED });
  deck({ ring: [slantAt(end, out), slantAt(to, out), slantAt(to, back), slantAt(end, back)], open: [1] }, RISE.heights, { color: ROOFED });
  climbing(s, kit, slantAt(to, out), slantAt(from, out), [under, top], [low, high], cream, inside); climbing(s, kit, slantAt(from, back), slantAt(to, back), [low, high], [under, top], cream, inside);
  flight([slantAt(from + .1, out + .14), slantAt(from + .1, back - .14)], [slantAt(to - .05, out + .14), slantAt(to - .05, back - .14)], many, floor, rest, { color: ROOFED });
  const [a, b, c, d] = ringOf([slantAt(from, out), slantAt(from, back), slantAt(to, back), slantAt(to, out)]), n = [(a.x - d.x) * .2, -.97, (a.z - d.z) * .2];
  s.face([[a.x, low, a.z], [b.x, low, b.z], [c.x, under, c.z], [d.x, under, d.z]], n, SOFFIT);
}

export function wingYard(s, kit = hallKit(s)) { stair(s, kit); porch(s, kit); screen(s, kit); things(s, kit); }

/** A parapet along two places with a cap, its foot in the ground. */
function parapet(s, { line }, a, b, highs, half = WING_STAIR.half, look = PALE) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]], long = Math.hypot(dx, dz), nx = -dz / long * half, nz = dx / long * half, sides = [[a, b, highs], [b, a, [...highs].reverse()]];
  // Both long sides, each with its outside to the right of the way.
  for (const [p, q, [hp, hq]] of sides) { const sign = p === a ? -1 : 1, wall = line([p[0] + nx * sign, p[1] + nz * sign], [q[0] + nx * sign, q[1] + nz * sign]); s.shape(wall, [[0, DEEP], [wall.length, DEEP], [wall.length, hq], [0, hp]], look); }
  const wall = line(a, b), put = (u, y, v) => { const { x, z } = wall.at(u, v); return [x, y, z]; }, w = half / 2, n = wall.length;
  s.face([put(0, highs[0], w), put(n, highs[1], w), put(n, highs[1], -w), put(0, highs[0], -w)], [0, 1, 0], white);
  for (const [u, y] of [[0, highs[0]], [n, highs[1]]]) { const face = u ? wallFrom(wall.at(n, w), wall.at(n, -w)) : wallFrom(wall.at(0, -w), wall.at(0, w)); s.shape(face, [[0, DEEP], [face.length, DEEP], [face.length, y], [0, y]], look); }
}

/** Nineteen low steps between two parapets with white caps, and a yellow strip at their head. */
function stair(s, kit) {
  const { zs: [near, far], foot, head, many, half } = WING_STAIR, { floor } = PORCH, inner = [near + half * 2, far - half * 2], ends = [parapetAt(foot), parapetAt(head)], beside = floor + WING_STAIR.high;
  kit.flight([[foot, inner[1]], [foot, inner[0]]], [[head, inner[1]], [head, inner[0]]], many, yardHigh(foot), floor, { color: STEP });
  for (const z of [near + half, far - half]) parapet(s, kit, [foot, z], [head, z], ends);
  parapet(s, kit, [head, far - half], [48.75, far - half], [beside, beside]);
  s.level([kit.ringOf([[46, inner[0]], [46.32, inner[0]], [46.32, inner[1]], [46, inner[1]]].reverse())], floor + .012, STRIP);
}

/** The covered floor stands on closed walls; beside the gallery and towards the yards it has a parapet. */
function porch(s, kit) {
  const { ringOf, line } = kit, { ring, floor } = PORCH, [, corner, gallery, room, , inner, outer, front, end] = ring, high = floor + WING_STAIR.high, { half } = WING_STAIR;
  s.level([ringOf(ring)], floor, { color: ROOFED });
  parapet(s, kit, [corner[0] + half, corner[1] + half], [gallery[0] + half, gallery[1]], [high, high]);
  s.wall(line(gallery, room), DEEP, GALLERY.heights[0], cream); s.wall(line(room, gallery), floor, GALLERY.heights[0], cream);
  parapet(s, kit, [outer[0], outer[1] - half], [front[0], front[1] - half], [high, high]); parapet(s, kit, [inner[0], inner[1]], [outer[0], outer[1]], [high, high]); s.wall(line(front, end), DEEP, floor, cream);
}

/** The turquoise wall: piers, sills and what lies over the openings, with pairs of flat holes in it; dark round lamps on the piers. */
function screen(s, { line }) {
  const { z, from, to, thick, top, lintel, bench, holes: [low, high] } = SCREEN, deep = thick / 2, face = line([to, z], [from, z]), u = x => (to - x) / 2, over = { ...TURQUOISE, under: { color: '#a9ece6', open: .9 } }, full = { ...TURQUOISE, lid: LIT };
  const box = (x0, x1, y0, y1, look = TURQUOISE, wall = face, vs = [-deep, 0]) => s.box(wall, [u(x1), u(x0)], vs, [y0, y1], look);
  let at = to;
  for (const { xs: [x0, x1], door } of OPENINGS) { box(x1, at, DEEP, lintel, { ...TURQUOISE, lid: false }); if (!door) box(x0, x1, DEEP, yardHigh((x0 + x1) / 2) + bench, { ...TURQUOISE, lid: LIT }, face, [-deep - .08, .02]); at = x0; }
  box(from, at, DEEP, lintel, { ...TURQUOISE, lid: false });
  box(from, to, lintel, low, { ...over, lid: LIT }); box(from, to, high, top, { ...full, under: over.under });
  // Between both runs the wall stands only beside the holes.
  let last = to;
  for (const [x0, x1] of OPENINGS.flatMap(({ holes }) => [...holes].sort((a, b) => b[0] - a[0]))) { box(x1, last, low, high, { ...TURQUOISE, lid: false }); last = x0; }
  box(from, last, low, high, { ...TURQUOISE, lid: false });
  for (const x of SCREEN_LAMPS) s.box(face, [u(x) - .075, u(x) + .075], [0, .07], [2.12, 2.27], LAMP);
  // Where it turns back towards the wing, and the green panel that closes the gap beside the corner of the wing.
  const side = line([to, SCREEN_END.from], [to, z]), v = place => (place - SCREEN_END.from) / 2, part = (z0, z1, y0, y1, look) => s.box(side, [v(z0), v(z1)], [-deep, 0], [y0, y1], look), [first, second] = SCREEN_END.windows, sill = yardHigh(to) + bench;
  for (const [a, b] of [[SCREEN_END.from, first[0]], [first[1], second[0]], [second[1], z - .002]]) part(a, b, DEEP, lintel, { ...TURQUOISE, lid: false });
  for (const [a, b] of [first, second]) part(a, b, DEEP, sill, { ...TURQUOISE, lid: LIT });
  part(SCREEN_END.from, z - .3, lintel, top, { ...full, under: over.under });
  s.box(line([48.4, WING_STAIR.zs[1] - .05], [48.4, z - .3]), [0, (z - .25 - WING_STAIR.zs[1]) / 2], [-.03, .03], [DEEP, top - .05], GREEN);
}

/** The rack: slim violet holders between two pale posts; and a motorcycle. */
function things(s, { line }) {
  const { xs: [x0, x1], zs: [z0, z1], many } = RACK, ground = yardHigh(x0), f = line([x1, z1], [x0, z1]), long = f.length, wide = (z1 - z0) / 2;
  for (const u of [-.12, long + .04]) s.box(f, [u, u + .08], [-wide, 0], [ground - .05, ground + .42], POST);
  for (let k = 0; k < many; k++) { const u = .06 + (long - .16) * k / (many - 1); const hoop = wallFrom(f.at(u, -wide * .06), f.at(u, -wide * .94)), w = hoop.length; s.plate(hoop, [[.02, ground - .03], [.02, ground + .33], [w - .02, ground + .33], [w - .02, ground - .03]], .02, [-.014, .014], { top: HOOP, under: HOOP, rim: HOOP }); }
  for (const v of [-wide * .85, -wide * .2]) s.box(f, [0, long], [v, v + .03], [ground, ground + .04], { color: '#8a8f97' });
  const m = line([MOTORCYCLE.xs[1], MOTORCYCLE.z], [MOTORCYCLE.xs[0], MOTORCYCLE.z]), dark = { color: '#3c4147' }, red = { color: '#a94b43' };
  for (const u of [.14, .7]) for (const side of [1, -1]) { const wheel = side > 0 ? wallFrom(m.at(0, .03), m.at(1, .03)) : wallFrom(m.at(1, -.03), m.at(0, -.03)), at = side > 0 ? u : 1 - u; s.shape(wheel, Array.from({ length: 8 }, (_, k) => { const a = (k + .5) / 4 * Math.PI; return [at + Math.cos(a) * .15, ground + .15 + Math.sin(a) * .15]; }), dark); }
  s.box(m, [.2, .64], [-.07, .07], [ground + .13, ground + .3], { color: '#7f868c' }); s.box(m, [.32, .52], [-.09, .09], [ground + .3, ground + .42], red); s.box(m, [.5, .84], [-.08, .08], [ground + .3, ground + .37], dark); s.box(m, [.16, .22], [-.16, .16], [ground + .42, ground + .46], dark); s.box(m, [.17, .21], [-.03, .03], [ground + .15, ground + .46], { ...dark, lid: false });
}
