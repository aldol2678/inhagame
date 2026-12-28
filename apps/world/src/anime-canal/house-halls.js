import { AGORA } from '../roadview-layout.js';
import { block, partOf } from './building-shapes.js';
import { HALL_ENDS, HALL_SEATS, HALL_TABLES, HALLS_TOWER, HALLS_YARD, porchPosts, yardAt } from './house-annexes.js';
import { FOOT, LEAF, MINT, PALE, RIM, wallsBy, WHITE } from './house-kit.js';

// 6호관 and 9호관 and the raised yard between them. Places, sizes and colours come from
// five aerial photographs. Both houses stand about nine metres further south there; the
// outlines stay the game's. Heights count from the floor of the houses.

const DARK = '#332e2a', GLASS = '#383431', white = { color: WHITE };

/** Tall dark arches between white uprights, as many as the wall has room for. */
const arches = (bays, H, style = 'six_arch') => [[.6, {}], [10.35, { style, bays }], [H, {}]];

/** An end wall: brown glass in a wide recess, before it a white shaft with one slot, on it a flat slab or a box of glass. */
function hallEnd(s, wall, H, { open: [a, b], us: [c, d], out, top, box, digit }) {
  s.front(wall, [H, H + RIM], white, [[a], [b, [[1.15, {}], [9.05, { style: 'six_bars', bays: 3, floors: 5 }]], -.3], [0]]);
  s.box(wall, [c, d], [-.3, out], [0, top], { ...white, lid: false });
  s.wall(partOf(wall, d - .42, d - .26, out + .015), 0, top - .75, { color: GLASS });
  if (box) s.box(wall, [c, d], [-.3, out], [top, box], { color: '#d9d6ce', walls: ({ length }) => [[top + .1, white], [box - .16, { color: GLASS, style: 'six_bars', bays: Math.max(1, Math.round(length)), floors: 1 }], [box, { color: '#d9d6ce' }]] });
  else s.box(wall, [c - .12, d + .12], [-.3, out + .12], [top, top + .2], { color: '#c9cbc8', under: true });
  if (digit) s.number(wall, digit[1] - .16, H - .46, .56, digit[0], { color: '#27346b', wide: .2 });
}

/** 6호관: arches on both long sides, half of the roof under a low metal vault, a white cube, plants and a terrace on the rest. */
export function hall6(s, { rings: [ring] }) {
  const H = 11, tops = [H, H + RIM], W = wallsBy(ring), court = W(0), back = W(2), [u0, u1] = HALLS_TOWER.us;
  s.plinth([ring], FOOT);
  s.core(ring, H - .1, { color: DARK });
  s.front(court, tops, white, [[.35], [18.1, arches(8, H)], [u0, { style: 'panels', bay: .55, tall: .6 }], [0]]);
  s.front(back, tops, white, [[.35], [-.35, arches(10, H)], [0]]);
  // The tower of blue glass in the corner of the yard, and the door to the yard under a green lid.
  s.box(court, [u0, u1 + .3], [-.2, HALLS_TOWER.out], [0, 10.4], { ...white, walls: () => [[AGORA.height + .3, white], [9.95, { ...white, style: 'six_link', bay: 2.6, floors: 1 }], [10.4, white]] });
  s.wall(partOf(court, 10.4, 12.6, .05), AGORA.height, AGORA.height + 2.15, { ...white, style: 'two_door', bays: 2 });
  // The door towards C호관: a white porch as wide as one arch.
  s.box(back, [12.1, 14.7], [.04, 1.6], [2.55, 2.95], { ...white, under: true, lid: { color: '#d9d6cd' } });
  for (const { before, places, half, high } of porchPosts('bldg_06')) for (const [u, v] of places) s.box(before, [u - half, u + half], [v - half, v + half], [0, high], { ...white, lid: false });
  s.wall(partOf(back, 12.45, 14.35, .03), 0, 2.4, { ...white, style: 'two_door', bays: 2 });
  hallEnd(s, W(3), H, HALL_ENDS.six); hallEnd(s, W(1), H, HALL_ENDS.sixBack);
  s.roof([ring], H, { color: PALE });
  s.box(court, [2.7, 20.7], [-6.2, -.35], [H, H + .85], { ...white, style: 'six_slit', bay: 2.25, lid: false });
  s.vault(court, [2.7, 20.7], [-6.2, -.35], H + .85, 1.4, { color: '#b9c6ce', end: '#93a3ae' });
  // From the far end: a cream terrace with a pergola, a green floor full of shrubs, the cube before a low block.
  s.level([block(back, [.4, 3.4], [-10.6, -.4])], H + .05, { color: '#ece3cf', style: 'roof' });
  for (const [us, vs] of [[[2.6, 3], [-9.6, -5.6]], [[.6, 2.6], [-6, -5.6]]]) s.box(back, us, vs, [H + 1.25, H + 1.4], { color: '#8d6237', under: true });
  s.box(back, [.4, 3.4], [-4.9, -4.75], [H, H + .4], white);
  s.level([block(back, [3.6, 9.9], [-4.6, -.4])], H + .05, { color: MINT, style: 'roof' });
  s.box(back, [9.9, 12.6], [-2.8, -.5], [H, H + .9], { color: '#e8e2d6' });
  s.box(back, [10.2, 12.7], [-5.5, -2.8], [H, H + 2.1], { ...white, lid: { color: '#f6f5f1', style: 'roof' } });
  for (const [u, v, r, color] of [[4.2, -1, .5, LEAF], [5.4, -3.6, .55, '#6f8f4a'], [6.6, -1, .65, '#7f8f4c'], [7.9, -3.2, .6, LEAF], [9.2, -1.1, .5, '#9c8f55'], [.9, -2.2, .4, '#a7ab52'], [.9, -8.4, .45, '#a7ab52']]) s.bush(back.at(u, v), H + .05, r, color);
}

/** A low roof with two slopes and a white floor sunk into the first of them; `well` is [from, to] along the ridge and [from, to] down from it. */
function wellRoof(s, wall, [u0, u1], [v0, v1], y, rise, color, { us: [a, b], vs: [c, d], deep }) {
  const middle = (v0 + v1) / 2, half = v1 - middle, high = v => y + rise * (1 - Math.abs(v - middle) / half), lean = Math.hypot(rise, half), { out, along } = wall;
  const place = (u, v, up = high(v)) => { const p = wall.at(u, v); return [p.x, up, p.z]; };
  const slope = ([p, q], [r, t], side) => {
    const corners = [[p, r], [q, r], [q, t], [p, t]];
    s.face(corners.map(([u, v]) => place(u, v)), [out.x * side * rise / lean, half / lean, out.z * side * rise / lean], { color, style: 'seam', cells: corners.map(([u, v]) => [u / .55, v]), size: [.55, 1] });
  };
  slope([u0, u1], [v0, middle], -1);
  for (const [us, vs] of [[[u0, a], [middle, v1]], [[b, u1], [middle, v1]], [[a, b], [middle, c]], [[a, b], [d, v1]]]) slope(us, vs, 1);
  s.face([place(a, d, deep), place(b, d, deep), place(b, c, deep), place(a, c, deep)], [0, 1, 0], { color: '#eef0f0', style: 'roof' });
  const inner = { color: '#4d9bd8', open: .8 }, up = [out.x, 0, out.z], side = [along.x, 0, along.z], minus = n => n.map(k => -k);
  s.face([place(a, c, deep), place(b, c, deep), place(b, c), place(a, c)], up, inner); s.face([place(b, d, deep), place(a, d, deep), place(a, d), place(b, d)], minus(up), inner);
  s.face([place(a, d, deep), place(a, c, deep), place(a, c), place(a, d)], side, inner); s.face([place(b, c, deep), place(b, d, deep), place(b, d), place(b, c)], minus(side), inner);
  s.face([place(u0, v0, y), place(u0, v1, y), place(u0, middle)], minus(side), { color: '#1f66b0' }); s.face([place(u1, v1, y), place(u1, v0, y), place(u1, middle)], side, { color: '#1f66b0' });
  s.face([[u0, .16], [u1, .16], [u1, -.16], [u0, -.16]].map(([u, v]) => place(u, middle + v, y + rise + .02)), [0, 1, 0], { color: '#a9d6f2' });
}

/** 9호관: a bar under a low blue roof with a sunken court, and a wing with wider arches that reaches 6호관. */
export function hall9(s, { rings: [ring] }) {
  const H = 11, tops = [H, H + RIM], W = wallsBy(ring), long = W(6), wing = W(7), L = long.length;
  s.plinth([ring], FOOT);
  s.core(ring, H - .1, { color: DARK });
  s.front(long, tops, white, [[.35], [-.35, arches(8, H)], [0]]);
  s.front(W(4), tops, white, [[.35], [-.35, arches(10, H)], [0]]);
  s.front(wing, tops, white, [[1.5], [-.35, arches(7, H, 'six_wing')], [0]]);
  // Its uprights stand in pairs, with a joint between them up to the roof.
  for (let k = 0, each = (wing.length - 1.85) / 7; k < 8; k++) s.wall(partOf(wing, 1.47 + each * k, 1.53 + each * k, .012), 0, H + RIM, { color: '#a9afb2' });
  hallEnd(s, W(5), H, HALL_ENDS.nine);
  s.front(W(1), tops, white, [[.35], [-.35, arches(7, H)], [0]]);
  s.front(W(3), tops, white, [[1], [-1, { style: 'six_back', bays: 4, floors: 4 }], [0]]);
  for (const i of [0, 2]) s.front(W(i), tops, white, [[0]]);
  // The doors to the yard: one at the end of each arm of the path, one in the wing under a lid with grass on it.
  s.wall(partOf(long, 8.6, 10.8, .05), AGORA.height, AGORA.height + 2.15, { ...white, style: 'two_door', bays: 2 });
  s.wall(partOf(wing, 11, 13.4, .05), AGORA.height, AGORA.height + 2.15, { ...white, style: 'two_door', bays: 2 });
  s.box(wing, [10.2, 13.8], [.04, 1], [AGORA.height + 2.3, AGORA.height + 2.6], { ...white, under: true, lid: { color: '#7fae62' } });
  s.roof([ring], H, { color: PALE });
  wellRoof(s, long, [-2.5, L - .2], [-11.9, -.6], H + RIM - .05, .6, '#3f9be4', { us: [5.5, 12.2], vs: [-4.5, -1.7], deep: H + .1 });
  for (const [u, v] of [[L - 1.2, -7], [3, -4.6], [-.3, -4.9]]) s.post(long, u, v, [H + .6, H + 1.6], .13, { color: '#2f5f8f', sides: 6 });
  for (const [from, to] of [[3, 7.2], [8.2, 12.4], [13.4, 16.3]]) s.coolers(wing, [from, to], [-2.4, -1.2], H, { step: 1.4, size: 1.15, high: 1 });
  s.coolers(wing, [18, 25.6], [-3.6, -1], H, { step: 1.5, size: 1.25, high: .5, color: '#8b9092' });
}

const GREEN = '#46997a', CONCRETE = '#dedacf', WOOD = '#9c4a33', EDGE = '#efede6', POST = '#e4e5e2', STRIP = '#767b79';

/** The yard itself: green turf on both sides of a pale path, a white wall towards the road, stairs, tables under red-brown roofs. */
export function hallsYard(s) {
  const { height: Y, run, steps } = AGORA, { length: L, deep: D, stairs: [open, shut], bed: [bedLeft], path: [left, right], at } = HALLS_YARD;
  const ring = places => places.map(([u, d]) => { const [x, z] = yardAt(u, d); return { x, z }; }), lay = (places, color, y = Y) => s.level([ring(places)], y, { color });
  const kerb = (u0, u1, d0, d1, y0, y1, look) => s.body(ring([[u0, d0], [u1, d0], [u1, d1], [u0, d1]]), y0, y1, look);
  // Three depths: the turf ends at the arms of the path, begins again behind them and ends at a dark strip along the wing.
  const [front, back, strip] = [10.2, 12.8, 17.25], cut = 1.1, wide = .45;
  lay([[left, 0], [right, 0], [right, front - cut], [right + cut, front], [L + wide, front], [L + wide, back], [right + cut, back], [right, back + cut], [right, D + .5], [left, D + .5], [left, back + cut], [left - cut, back], [-wide, back], [-wide, front], [left - cut, front], [left, front - cut]], CONCRETE);
  for (const [near, far, sign] of [[left, -wide, -1], [right, L + wide, 1]]) {
    lay([[near, 0], [far, 0], [far, front], [near + sign * cut, front], [near, front - cut]], GREEN);
    lay([[near, back + cut], [near + sign * cut, back], [far, back], [far, strip], [near, strip]], GREEN);
    lay([[near, strip], [far, strip], [far, D + .5], [near, D + .5]], STRIP);
    const foot = sign < 0 ? [.1, .3] : [L - .3, L - .1];
    for (const [a, b] of [[.4, front], [back, D]]) kerb(...foot, a, b, Y - .05, Y + .16, { color: EDGE });
    // The ramps before the doors of both houses.
    const [a, b] = sign < 0 ? [-wide, 2] : [L + wide, L - 2], [p, q, r, t] = ring([[a, front + .1], [b, front + .1], [b, back - .1], [a, back - .1]]), slab = [[p.x, Y + .2, p.z], [q.x, Y + .01, q.z], [r.x, Y + .01, r.z], [t.x, Y + .2, t.z]];
    s.face(slab, [0, 1, 0], { color: '#a7a5a8' });
    for (const d of [front, back - .1]) kerb(Math.min(a, b), Math.max(a, b), d, d + .1, Y - .05, Y + .3, { color: EDGE });
  }
  // The wall towards the road, a bench of brown wood let into its top.
  for (const [a, b] of [[-.1, open], [shut, L + .1]]) {
    kerb(a, b, -.12, .4, -.35, Y + .5, { color: EDGE, style: 'slabs', bays: Math.round((b - a) / 1.55), tall: 1.05, lid: { style: 'plain' } });
    const parts = Math.round((b - a) / 2.7), each = (b - a) / parts;
    for (let k = 0; k < parts; k++) lay([[a + each * k + .1, .04], [a + each * (k + 1) - .1, .04], [a + each * (k + 1) - .1, .26], [a + each * k + .1, .26]], WOOD, Y + .515);
  }
  // The stairs between two sloping white walls.
  const origin = at(0, 0), reach = at(0, 1), next = at(1, 0), out = [reach.x - origin.x, 0, reach.z - origin.z], along = [next.x - origin.x, 0, next.z - origin.z], put = (u, v, y) => { const { x, z } = at(u, v); return [x, y, z]; }, deep = run / steps;
  for (let k = 0; k < steps; k++) {
    const y = Y * (1 - k / steps), low = k + 1 < steps ? Y * (1 - (k + 1) / steps) : -.2, a = k * deep, b = a + deep;
    s.face([put(open, b, y), put(shut, b, y), put(shut, a, y), put(open, a, y)], [0, 1, 0], { color: '#dfdace' });
    s.face([put(open, b, low), put(shut, b, low), put(shut, b, y), put(open, b, y)], out, { color: '#c3bdae', open: .86 });
  }
  const cheek = out => Y * (1 - out / run) + .45;
  for (const [u0, u1] of [[open - .22, open], [shut, shut + .22]]) {
    for (const [u, sign] of [[u0, -1], [u1, 1]]) s.face([put(u, 0, -.3), put(u, run + .1, -.3), put(u, run + .1, cheek(run)), put(u, 0, cheek(0))], along.map(k => k * sign), { color: EDGE });
    s.face([put(u0, run + .1, cheek(run)), put(u1, run + .1, cheek(run)), put(u1, 0, cheek(0)), put(u0, 0, cheek(0))], [0, 1, 0], { color: '#f6f5f0' });
    s.face([put(u0, run + .1, -.3), put(u1, run + .1, -.3), put(u1, run + .1, cheek(run)), put(u0, run + .1, cheek(run))], out, { color: EDGE });
  }
  // Beside the stairs a low bed with two round bushes, on their other side a clipped one on a grey block.
  kerb(bedLeft, open - .22, -run, -.12, -.3, .28, { color: '#cfccc2', lid: { color: '#8f8a63' } });
  for (const [u, v, r, y] of [[bedLeft + 1.35, 1.3, .8, .28], [bedLeft + 1.45, 3.3, .95, .28], [shut + 1.3, 3.8, .72, .4]]) s.bush(at(u, v), y, r, '#5f7a3c');
  kerb(shut + .3, shut + 2.4, -4.6, -2.9, -.3, .4, { color: '#c3c0b8' });
  for (const [u0, u1, d0, d1] of HALL_SEATS) {
    const top = Y + 1.3;
    for (const u of [u0 + .05, u1 - .05]) for (const d of [d0 + .05, d1 - .05]) kerb(u - .05, u + .05, d - .05, d + .05, Y, top - .1, { color: POST, lid: false });
    kerb(u0, u1, d0, d1, top - .1, top, { color: POST, under: true }); lay([[u0 + .12, d0 + .12], [u1 - .12, d0 + .12], [u1 - .12, d1 - .12], [u0 + .12, d1 - .12]], '#7b3f30', top + .012);
    table(kerb, (u0 + u1) / 2, (d0 + d1) / 2, Y);
  }
  for (const [u, d] of HALL_TABLES) table(kerb, u, d, Y);
  // The porch of 6호관: a white slab with a green lid on two posts.
  kerb(L - 1.5, L + wide, front, back, Y + 2.2, Y + 2.45, { color: '#f2f1ec', under: true, lid: { color: '#9fbf68' } });
  for (const d of [front + .15, back - .15]) kerb(L - 1.42, L - 1.24, d - .09, d + .09, Y, Y + 2.2, { color: '#f2f1ec', lid: false });
}

/** A wooden table with a bench on either side, along the houses' long walls. */
function table(kerb, u, d, y) {
  kerb(u - .2, u + .2, d - .72, d + .72, y + .37, y + .43, { color: WOOD, under: true }); kerb(u - .06, u + .06, d - .5, d + .5, y, y + .37, { color: '#6f3526', lid: false });
  for (const side of [-.46, .46]) kerb(u + side - .11, u + side + .11, d - .72, d + .72, y + .12, y + .24, { color: WOOD });
}
