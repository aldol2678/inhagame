import { buildDorm1EntranceDetail } from '../dorm1-detail-geometry.js';
import { arc, block, inward, partOf, wallFrom, wallsOf } from './building-shapes.js';
import { DORM_BUSHES, DORM_LINKS, NABI_FLIGHT, NABI_LINK, NABI_STAIR, NABI_TREE, WEST_BRIDGE, WEST_HALL, WEST_PORCH } from './house-annexes.js';
import { FOOT, keep, LEAF, PALE, RIM, wallsBy, WHITE } from './house-kit.js';

// 서호관, 나빌레관, 학군단, 평생교육관, 제1생활관.

const CONCRETE = '#d9d2c3', SOFFIT = Object.freeze({ color: '#fff4f0', open: 1 });      // what looks down is lit by the ground alone

/**
 * 서호관: white, with four rows of wide windows in pairs between thin uprights over
 * pale pink panels, a gabled stair with a strip of green glass, a low hall with a
 * shop and the entrance before it and a roof full of solar panels. Places and
 * heights come from five aerials, those of the front and of the hall from the
 * clearest of them.
 */
export function westHall(s, { rings: [ring] }) {
  const H = 8.85, EDGE = H + RIM, LOW = .735, TALL = 1.9, LAST = LOW + 4 * TALL, W = wallsBy(ring), front = W(4), side = W(3);
  const white = { color: WHITE }, panel = '#efd8cf', lined = { color: '#cbb3a9', style: 'west_row' };     // the colour of the wall is that of the thin line below every row
  s.plinth([ring], '#c9bdb4');
  s.core(ring, H - .1);
  /** Windows in `many` columns with an upright after every second one, the first of them after column `first`. */
  const run = (wall, from, to, many, first) => {
    for (let k = first; k < many; k += 2) { const u = from + (to - from) * k / many; s.box(wall, [u - .15, u + .15], [-.05, .1], [0, LAST], { ...white, lid: false }); }
    return [to, [[LOW, white], [LOW + 3 * TALL, { ...lined, bays: many, floors: 3 }], [LAST, { ...lined, color: panel, bays: many }]]];
  };
  const tops = [LAST, EDGE], strip = { ...white, style: 'west_strip' }, corner = [[2.45, white], [7.85, { ...strip, bays: 1, floors: 14 }], [EDGE, white]];
  s.front(front, tops, white, [[.45], run(front, .45, 15.55, 9, 1), [15.75], [19.65, null], [19.9], run(front, 19.9, 37.05, 9, 2), [39.65], [0, corner]]);
  // A thin ledge below the two upper storeys throws a line of shade.
  for (const [from, to] of [[.45, 15.55], [19.9, 37.05]]) for (const k of [2, 3]) s.box(front, [from, to], [0, .07], [LOW + k * TALL - .06, LOW + k * TALL + .02], { ...white, under: true });
  const pane = { ...white, style: 'sixty_grey' };
  s.front(side, tops, white, [[1.05, corner], [1.75], [2.4, [[5.3, white], [6, pane], [7.1, white], [7.8, pane], [EDGE, white]]], [3.4], run(side, 3.4, side.length - .4, 10, 2), [0]]);
  for (const [i, many] of [[0, 16], [1, 6], [2, 5]]) s.front(W(i), tops, white, [[.4], run(W(i), .4, W(i).length - .4, many, 2), [0]]);
  // The end towards 비룡주차장: two blank fields, a row of stair windows and the name of the university.
  const end = W(5), plain = { color: '#e3d0cb' };
  s.front(end, [7.4, EDGE], white, [[.5], [3.1, plain], [3.4], [4.9, { ...plain, style: 'west_gable', bays: 1, floors: 4 }], [5.2], [-.5, plain], [0]]);
  s.word(end, 1.5, 8.95, 1.2, '인하대학교', { step: [1.62, 0] });

  // The stair: rows of dark glass, a pale green one at every floor, a low gable over both; the block behind it crosses the whole house.
  s.box(front, [15.75, 19.65], [-.9, .17], [0, 9.75], { ...white, lid: false });
  s.gable(inward(front, 19.65, .17, -.9), [0, 1.07], [-3.9, 0], 9.75, .75, { color: '#e9ebea', end: WHITE, over: .04, style: 'plain' });
  const glass = partOf(front, 16.7, 18.9, .19), bright = { ...white, style: 'west_floor', bays: 2 }, dark = { ...strip, bays: 2 };
  s.rows(glass, 2.9, [[3.28, dark], [3.72, bright], [5.18, { ...dark, floors: 4 }], [5.62, bright], [7.08, { ...dark, floors: 4 }], [7.52, bright], [9.02, { ...dark, floors: 4 }]]);
  s.shape(front, [[16.7, 9.02], [18.9, 9.02], [18.9, 9.3], [17.8, 9.8], [16.7, 9.3]], { ...strip, bay: 1.1, out: .19 });
  s.box(front, [16.2, 21.6], [-9.8, -.9], [H, 10.5], { ...white, lid: { color: '#e4e5e2', style: 'roof' } });
  s.wall(partOf(wallFrom(front.at(21.6, -.9), front.at(21.6, -9.8)), 1.4, 2.3, .01), H + .55, H + 1.15, { ...white, style: 'sixty_grey' });

  westEntrance(s, front);
  // To 5호관 people cross a bridge below a round roof of green glass.
  const { us: [b0, b1], out, floor: [low, base], sill, crown } = WEST_BRIDGE, over = inward(side, b1, .02, out);
  s.box(side, [b0, b1], [.02, out], [low, base], { color: CONCRETE, under: SOFFIT });
  s.box(side, [b0, b1], [.02, out], [base, sill], { ...white, style: 'west_shop', bay: .62, lid: false });
  s.vault(over, [0, over.length], [0, b1 - b0], sill, crown - sill, { color: '#69a898', end: '#4d8b7d', segments: 8 });

  s.roof([ring], H, { color: '#e2e3e0', cap: WHITE });
  // Fields of solar panels, one sheet each; the strip along 5호관 stays free.
  for (const [us, from, many, deep = 2.75] of [[[1, 14.6], -9.8, 3, 2.9], [[22, 40], -3.1, 1], [[31.4, 39.6], -6.3, 1], [[22, 38.2], -9.75, 1], [[30.4, 38.4], -12.9, 1, 2.9], [[30.4, 38.2], -16.4, 1, 2.9], [[30.6, 37.8], -22.7, 2, 2.9]])
    s.solar(front, us, [from, from + many * (deep + .25)], H, { deep, step: deep + .25, tilt: .12, lift: .38 });
  s.coolers(front, [23.4, 29.4], [-6.5, -3.4], H);
}

/**
 * The hall before 서호관: the shop with its tall windows under two blue awnings, a
 * dark opening at the northern end, and at the southern end the porch, where stairs
 * of red brick climb into the house between a sloping parapet and a white wall. A
 * screen of open brickwork closes the porch towards 5호관.
 */
function westEntrance(s, front) {
  const { corners, top, roof } = WEST_HALL, { us, lintel, risers, rise, run } = WEST_PORCH, white = { color: WHITE }, hall = corners.map(([u, v]) => front.at(u, v));
  const [face, tail, , slant] = hall.map((p, k) => wallFrom(p, hall[(k + 1) % 4])), first = corners[0][0], [left, right] = us.map(u => u - first), shop = { ...white, style: 'west_shop', bays: 6 };
  const show = [[.85, white], [1.2, shop], [1.7, shop], [2.02, { ...shop, bays: 6 }], [top, white]];
  s.front(face, [top, top, -1], white, [[.2], [3.1, [[-.6, white], [.95, { ...white, style: 'west_shop', bays: 2, floors: 4 }]]], [4.25], [7.8, show], [8.1], [11.75, show], [left], [right, null], [0]]);
  const awning = { color: '#2a7edb' };
  for (const [a, b] of [[4.25, 7.8], [8.1, 11.75]]) s.plate(inward(face, b, .02, .47), [[0, 2.4], [.45, 1.98]], .02, [0, b - a], { top: awning, under: { color: '#2b6cb3', open: .8 }, rim: awning });

  // The porch: a landing nine steps up, dark doors behind it.
  const porch = partOf(face, left, right), wide = porch.length, back = .3 - corners[0][1], dim = { color: '#e6e3df', open: .62 };
  s.wall(porch, lintel, top, white); s.wall(porch, -1, 0, { color: '#b9705a' });
  for (let k = 0; k < risers; k++) {
    const v = -k * run, y = (k + 1) * rise;
    s.wall(partOf(porch, 0, wide, v), y - rise, y, { color: '#ad6552', open: .92 - k * .02 });
    s.level([block(porch, [0, wide], [k < risers - 1 ? v - run : back, v])], y, { color: '#c78672', open: .98 - k * .03 });
  }
  s.rows(partOf(porch, 0, wide, back), risers * rise, [[2.2, { ...dim, style: 'two_door', bays: 4 }], [lintel, dim]]);
  s.wall(inward(porch, 0, 0, back), 0, lintel, { ...dim, open: .8 });
  s.level([block(porch, [0, wide], [back, 0])], lintel, { up: false, ...SOFFIT });
  // Its side towards 5호관: the pier with a blue band, a gap, the parapet that rises with the steps and the screen above it, then plain wall.
  const thick = face.length - right, screen = { color: '#d2714c', style: 'slabs', bay: .32, tall: .16 }, inner = inward(porch, wide, back, 0), turned = points => points.map(([u, y]) => [inner.length - u, y]).reverse();
  s.front(tail, [top, top, -1], white, [[thick], [2.2, null], [0]]); s.wall(partOf(tail, thick, 2.2), lintel, top, white); s.wall(partOf(tail, thick, 2.2), -1, 0, white);
  for (const [points, look] of [[[[thick, 0], [2.2, 0], [2.2, 1.46], [thick, .66]], white], [[[.9, .86], [2.2, 1.46], [2.2, lintel], [.9, lintel]], screen]]) { s.shape(tail, points, look); s.shape(inner, turned(points), look === screen ? { ...screen, color: '#ff9c6e' } : { ...look, open: .9 }); }
  s.wall(partOf(inner, 0, inner.length - 2.2), 0, lintel, { ...dim, open: .75 }); s.wall(partOf(inner, inner.length - thick, inner.length), 0, lintel, white);
  s.wall(wallFrom(face.at(face.length, -thick), face.at(right, -thick)), 0, lintel, white);
  s.box(face, [right - .01, face.length + .01], [-thick - .01, .01], [1.05, 1.2], { color: '#4a86b8', lid: false });

  // Above: a parapet with pale tiles on it, the skylight over the landing and a shaft beside it.
  s.rows(slant, -1, [[top, white]]);
  s.level([hall], roof, { color: '#d8d5cd', style: 'roof' }); s.shades([hall], top);
  for (const wall of [face, tail, slant]) { s.box(wall, [0, wall.length], [-.36, .05], [top, top + .09], { color: '#dcd3c1', lid: { color: '#e4dccb', style: 'slabs', size: [1.1, 1.1] } }); s.wall(wallFrom(wall.at(wall.length, -.34), wall.at(0, -.34)), roof, top, { ...white, open: .9 }); }
  s.body([[34.67, 1.07], [36.57, 1.47], [36.92, .69], [35.58, .05]].map(([u, v]) => front.at(u, v)), roof, roof + .4, { ...white, lid: { color: '#e6eeec', style: 'skylight', size: [.6, .6] } });
  s.box(front, [37.4, 38.05], [.75, 2.1], [roof, roof + .16], { ...white, lid: { color: '#565d5f' } });
}

/**
 * 나빌레관: open galleries in three storeys around a court, white before pale yellow
 * walls, with a lime green roof behind a high parapet. Across the gallery of the
 * western wing stands a bright blue wall with a white stair that winds round it; a
 * long flight on white columns climbs along the eastern wing, which ends in a tall
 * blank block. From one photograph out of the court and four aerials.
 */
export function nabille(s, { rings: [ring] }) {
  const STOREY = 1.7, LAST = 3 * STOREY, EDGE = 5.45, DECK = 4.75, W = wallsBy(ring), white = { color: WHITE }, cream = { color: '#f2e9d8' }, tops = [LAST, EDGE], tile = { color: '#c9c5ba', style: 'slabs' }, below = { color: '#fff4ee', style: 'slabs' };
  s.plinth([ring], '#767d81');
  s.core(ring, DECK - .1, { in: 1.3 });
  const open = bays => [[STOREY, { ...white, style: 'arcade', bays }], [LAST, { ...white, style: 'gallery', bays, floors: 2 }]], small = (bays, look = white) => ({ ...look, style: 'small', bays, floors: 3 });
  for (const [i, bays] of [[4, 7], [5, 3], [6, 4]]) s.front(W(i), tops, white, [[0, open(bays)]]);
  for (const [i, bays] of [[0, 2], [2, 7], [11, 5]]) s.front(W(i), tops, white, [[.5], [-.5, small(bays)], [0]]);
  for (const i of [1, 3]) s.front(W(i), tops, white, [[0]]);
  s.front(W(7), tops, { color: '#efe8dc' }, [[0]]); s.front(W(9), tops, cream, [[0]]); s.front(W(10), tops, cream, [[0]]);
  const TALL = 4.9, side = W(8); s.front(side, tops, white, [[.3], [2.6, small(2)], [TALL, [[EDGE, { color: '#d3cabd' }]]], [0, [[EDGE, cream]]]]);
  s.roof([ring], DECK, { color: '#b7d95c', cap: WHITE, rim: EDGE - DECK, wide: .2 });
  // What stands above the roof: the blank block, a small green porch on its side, and a white one behind the court.
  s.box(side, [TALL, side.length], [-4.35, 0], [EDGE, 7.25], { ...cream, lid: { color: PALE, style: 'roof' } });
  s.box(side, [5.5, 6.6], [-5, -4.35], [6.3, 6.38], { color: '#8fcfa6', under: true });
  const back = [[5.6, white], [6.15, { ...white, style: 'tech_low', bays: 1 }]], loft = [[-.4, 5.6], [-5.5, -1.3]];
  s.box(W(5), ...loft, [DECK, 6.7], { ...white, walls: wall => wall.index ? {} : null, lid: { color: PALE, style: 'roof' } });
  s.front(partOf(W(5), -.4, 5.6, -1.3), [6.7, 6.7, DECK], white, [[.5], [1.1, back], [4.9], [5.5, back], [0]]);

  // --- the blue wall and the stair around it: up along its end, back behind it, out before it, round and back again
  const { u, half, from, to, wide, reach, foot, end, high } = NABI_STAIR, court = W(4), P = (along, out) => court.at(along, out), STEP = STOREY / 2;
  const south = d => wallFrom(P(u - d, 0), P(u - d, 3)), north = d => wallFrom(P(u + d, 3), P(u + d, 0)), blue = { color: '#2f9fcb' }, front = south(half), rear = north(half), t = v => 3 - v;
  s.body([P(u - half, from), P(u + half, from), P(u + half, to), P(u - half, to)], 0, high - .5, { ...blue, lid: false });
  s.shape(front, [[from, high - .5], [to, high - .5], [to - .36, high], [from, high]], blue); s.shape(rear, [[t(to), high - .5], [t(from), high - .5], [t(from), high], [t(to - .36), high]], blue);
  s.sheet(front, [[from, high], [to - .36, high], [to, high - .5]], [-2 * half, 0], blue);
  s.shape(front, arc(.95, high - .5, .17, 0, 315, 7), { ...white, out: .01 });
  // First flight: five steps between solid cheeks to a landing beside the wall.
  const first = foot + 1.5, cheeks = [[to - .06, to + .06], [reach - .12, reach]];
  s.sheet(court, Array.from({ length: 5 }, (_, k) => { const a = foot + 1.5 * k / 5, y = STEP * k / 5; return [[a, y], [a, y + STEP / 5]]; }).flat().concat([[first, STEP]]), [to + .06, reach - .12], { color: '#c3beb2' });
  for (const [v0, v1] of cheeks) {
    const line = [[foot, .3], [first, STEP + .32], [end, STEP + .32]], outline = [[foot, 0], [end, 0], ...[...line].reverse()], turned = wallFrom(P(end, v0), P(foot, v0));
    s.shape(court, outline, { ...white, out: v1 }); s.shape(turned, outline.map(([a, y]) => [end - a, y]).reverse(), white); s.sheet(court, line, [v0, v1], white);
    s.wall(wallFrom(P(foot, v0), P(foot, v1)), 0, .3, white);
  }
  s.box(court, [first, end], [.1, reach], [0, STEP], { ...white, lid: tile }); s.box(court, [end - .1, end], [.1, reach], [STEP, STEP + .32], white);
  // The other three flights, each a slab with a parapet on its outer side; `y` at the gallery and at the outer end.
  const flight = (frame, d, line, [a, b]) => {
    const wall = frame(d), inner = wallFrom(wall.at(3), wall.at(0)), shift = by => line.map(([v, y]) => [v, y + by]);
    s.sheet(wall, line, [a, b], tile); s.sheet(wall, [...shift(-.22)].reverse(), [a, b], below);
    const rail = shift(.46), low = shift(0); s.shape(wall, [...shift(-.22), ...[...rail].reverse()], white); s.sheet(wall, rail, [-.1, 0], white);
    s.shape({ ...inner, at: (v, out = 0) => inner.at(v, out + .1) }, [...low.map(([v, y]) => [3 - v, y]).reverse(), ...rail.map(([v, y]) => [3 - v, y])], { color: '#e3e2dc' });
  };
  flight(north, end - u - .1, [[t(to), STEP], [t(0), STOREY]], [-.95, 0]);
  flight(south, wide, [[0, STOREY], [to, STOREY + STEP]], [half - wide, 0]);
  flight(north, wide, [[t(to), STOREY + STEP], [t(0), 2 * STOREY]], [half - wide, 0]);
  // The upper landing swings around the end of the wall in half a circle.
  const LAND = STOREY + STEP, ringOf = r => Array.from({ length: 9 }, (_, k) => { const a = k * Math.PI / 8; return { n: [-Math.cos(a), Math.sin(a)], p: P(u - r * Math.cos(a), to + (reach - to) * (r / wide) * Math.sin(a)) }; }), rim = ringOf(wide), within = ringOf(wide - .1);
  const lean = ({ n: [a, v] }, by) => [(court.along.x * a + court.out.x * v) * by, 0, (court.along.z * a + court.out.z * v) * by], put = ({ p }, y) => [p.x, y, p.z];
  for (let k = 1; k < rim.length; k++) {
    const [a, b, c, d] = [rim[k - 1], rim[k], within[k], within[k - 1]];
    s.face([put(a, LAND - .22), put(b, LAND - .22), put(b, LAND + .46), put(a, LAND + .46)], [lean(a, 1), lean(b, 1), lean(b, 1), lean(a, 1)], white);
    s.face([put(c, LAND), put(d, LAND), put(d, LAND + .46), put(c, LAND + .46)], [lean(c, -1), lean(d, -1), lean(d, -1), lean(c, -1)], { color: '#e3e2dc' });
    s.face([put(a, LAND + .46), put(b, LAND + .46), put(c, LAND + .46), put(d, LAND + .46)], [0, 1, 0], white);
  }
  const deck = rim.map(({ p }) => p); s.level([deck], LAND, tile); s.level([deck], LAND - .22, { up: false, ...below });

  // --- the long flight along the eastern wing: from its middle floor up to the third, on three columns with black feet
  const E = W(6), [near, far] = [.5, 1.32], grey = { color: '#93a5af' }, slope = [[0, 2 * STOREY], [.75, 2 * STOREY], [3.6, STOREY], [NABI_FLIGHT.us[1], STOREY]], above = by => slope.map(([a, y]) => [a, y + by]);
  s.plate(E, above(-.09), .09, [near, far], { top: tile, under: below, rim: white });
  for (const [us, y] of [[[0, .75], 2 * STOREY], [[3.6, NABI_FLIGHT.us[1]], STOREY]]) s.box(E, us, [0, near], [y - .18, y], { ...white, lid: tile, under: true });
  for (const by of [.1, .5]) s.band({ ...E, at: (a, out = 0) => E.at(a, out + far - .03) }, above(by), .024, [-.05, 0], grey);
  const heightAt = a => { const k = slope.findIndex(([b]) => b > a), [[a0, y0], [a1, y1]] = [slope[k - 1], slope[k]]; return y0 + (y1 - y0) * (a - a0) / (a1 - a0); };
  for (const a of [.1, .75, 1.35, 1.95, 2.55, 3.15, 3.75, 4.5]) s.post(E, a, far - .05, [heightAt(a), heightAt(a) + .5], .024, { ...grey, sides: 3, lid: false });
  for (const a of [.95, 2.2, 3.45]) {
    s.box(E, [a - .1, a + .1], [far, far + .2], [.14, heightAt(a) + .5], white); s.box(E, [a - .115, a + .115], [far - .015, far + .215], [0, .14], { color: '#3c4246' });
  }
  // The bench around the maple, slats in green and white.
  const seat = P(NABI_TREE.u, NABI_TREE.out), spot = (k, r) => { const a = k * Math.PI / 4; return [seat.x + Math.cos(a) * r, .26, seat.z + Math.sin(a) * r]; };
  for (let k = 0; k < 8; k++) {
    const look = { color: k % 2 ? '#f6f4ea' : '#5f9a5c' }, [a, b] = [spot(k, NABI_TREE.bench), spot(k + 1, NABI_TREE.bench)], [c, d] = [spot(k + 1, .4), spot(k, .4)], m = (k + .5) * Math.PI / 4;
    s.face([a, b, c, d], [0, 1, 0], look); s.face([[a[0], .1, a[2]], [b[0], .1, b[2]], b, a], [Math.cos(m), 0, Math.sin(m)], look);
  }

  // The low house that closes the gap to 서호관: two rows of windows over a blank foot.
  const pale = { color: '#e9ecec' }, link = W(NABI_LINK.wall), rows = [[1.05, pale], [4.35, { ...pale, style: 'school_frames', bays: 4, floors: 2 }], [NABI_LINK.top, white]];
  s.box(link, NABI_LINK.us, [0, NABI_LINK.out], [0, NABI_LINK.top], { ...pale, walls: wall => wall.index === 3 ? rows : {}, lid: { color: PALE, style: 'roof' } });
  s.shades([block(W(5), ...loft)], 6.7); s.shades([block(side, [TALL, side.length], [-4.35, 0])], 7.25); s.shades([block(link, NABI_LINK.us, [0, NABI_LINK.out])], NABI_LINK.top);
}

/** 학군단: a low white house with a pale flat roof. */
export function rotc(s, { rings: [ring] }) {
  const H = 5, tops = [H, H + RIM], white = { color: WHITE }, W = wallsBy(ring);
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  for (const wall of wallsOf(ring)) s.front(wall, tops, white, wall.length > 3 ? [[.5], [-.5, { style: 'ribbon', bay: 2.3, floors: 2 }], [0]] : [[0]]);
  s.roof([ring], H, { color: PALE, cap: WHITE });
  s.box(W(2), [3, 6], [-4, -1.4], [H, H + 1.1], white);
}

/**
 * 평생교육관: three storeys in white, two parts with a gap between them. Rows of wide windows with nine narrow
 * panes, slits beside the gaps, a pointed stair of brown glass at the front and another at the back, and blocks that
 * stand up from the flat roof where the parts meet. Places and heights come from four aerials; its outline is that of
 * the open map, about four metres deeper than the house on them.
 */
export function continuing(s, { rings: [ring] }) {
  const H = 6, EDGE = H + RIM, HIGH = 7.5, tops = [H, EDGE], white = { color: '#f0f0ec' }, W = wallsBy(ring), back = W(5), rear = W(1), end = W(0);
  const wide = { ...white, style: 'ever_row', bays: 1, floors: 3 }, green = { ...wide, style: 'ever_green' }, stair = { ...white, style: 'ever_stair', bays: 1, floors: 1 };
  s.plinth([ring], FOOT);
  s.core(ring, H - .1);
  const slits = (wall, u, rows) => { for (const y of rows) s.wall(partOf(wall, u - .17, u + .17, .015), y, y + .86, { color: '#39434a' }); };
  const plain = [2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 17, 18, 19, 20, 21];
  for (const i of plain) s.wall(W(i), 0, EDGE, white);
  // The front, from the pointed stair to the west: two windows on every floor, slits, the gap, a block with the western door, three windows.
  s.front(W(22), tops, white, [[2.2], [5.4, green], [6], [8.3, green], [8.95], [11.15, green], [0]]);
  s.front(W(16), tops, white, [[.35], [2.6, wide], [3], [5.25, wide], [0]]);
  s.front(W(11), tops, white, [[.2], [2, wide], [2.3], [4.1, wide], [0]]);
  s.front(W(14), tops, white, [[.3], [-.3, [[.95, white], [5.85, stair], [EDGE, white]]], [0]]);
  s.front(W(15), tops, white, [[.35], [1.75, [[1.5, { ...white, style: 'two_door', bays: 1 }], [EDGE, white]]], [0]]);
  s.box(W(15), [.2, 1.95], [0, .8], [1.62, 1.78], { ...white, under: true });
  slits(W(18), .8, [1.25, 3.2, 5.12]); slits(W(9), .95, [1.05, 2.95, 4.85]); slits(W(22), .55, [2.35, 4.2]);
  s.wall(partOf(W(22), -.02, 1.75, .02), 0, 1.5, { ...white, style: 'two_door', bays: 2 });
  for (const [y0, y1] of [[1.5, 1.66], [2, 2.14]]) s.box(W(22), [-.1, 1.9], [0, .95], [y0, y1], { color: '#f6f6f3', under: true });
  s.box(W(11), [-.1, 4.35], [.3, .42], [-.1, .52], { color: '#dfe2dd', lid: { color: '#c7cbc6' } });
  // The back: the same windows, those of the upper floors; the second stair; a small door in the western end.
  s.front(back, tops, white, [[.2], [2.1, wide], [2.7], [4.9, wide], [6.05], [7.45, [[.9, white], [5.85, stair], [EDGE, white]]], [8], [10.1, wide], [11], [13.2, wide], [0]]);
  s.word(back, 10.45, 6.2, .46, '평생교육원', { step: [.56, 0], color: '#3b3f43', wide: .15, out: .04 });
  s.front(rear, tops, white, [[.45], [2.6, green], [3.1], [5.3, green], [5.9], [8.7, green], [9.6], [11, wide], [0]]);
  s.front(end, tops, white, [[.5], [-.5, { ...white, style: 'ever_small', bay: 1.9, floors: 3 }], [0]]);
  s.box(end, [4.3, 5.5], [0, .85], [2.1, 2.24], { ...white, under: true });
  s.box(W(8), [2.4, 4], [0, .5], [0, 1.9], { color: '#e2e2dc', walls: ({ index }) => index === 0 ? { style: 'two_door', bays: 1 } : {} });
  s.roof([ring], H, { color: '#e3e6e7', cap: WHITE });
  // What stands on the roof. `spot` counts along the back and from it towards the car park.
  const spot = ([u, n]) => back.at(u, -n), shut = { lid: { color: '#e9ebea', style: 'roof' } };
  s.box(back, [-4.55, -2.5], [-9.8, -.1], [H, HIGH], { ...white, ...shut, walls: ({ index }) => index === 2 ? [[H + .4, white], [H + 1.25, { ...white, style: 'ever_row', bays: 1 }], [HIGH, white]] : {} });
  s.body([[5.95, 6.1], [5.95, 9.95], [7.47, 11.4], [9.3, 9.95], [8.6, 6.1]].map(spot), H, HIGH, { ...white, ...shut });
  s.box(back, [7.05, 7.5], [-9.6, -7.2], [HIGH - .02, HIGH + .04], { color: '#4a5052' });
  s.body([[5.5, 3], [7.3, 3], [8.1, 1.4], [7.45, .1], [6.05, .1]].map(spot), H, HIGH + .25, { ...white, ...shut });
  s.box(back, [-10.2, -5.4], [-6.3, -6.12], [H, H + .3], { color: '#8d4a40' }); s.coolers(back, [-9.9, -5.6], [-7.3, -6.4], H, { step: .86, size: .72, high: .74 });
  s.coolers(back, [-.4, 3.6], [-4.7, -2.7], H, { step: .8, size: .66, high: .72 }); s.coolers(back, [10.2, 13.7], [-.95, -.35], H, { step: .68, size: .52, high: .62 });
}

/**
 * 제1생활관: three white wings with five rows of small square windows, brick in the
 * middle of the front, and two glazed stairs under low round roofs that run right
 * through the house. Heights come from three aerials (within half a unit).
 */
export function dorm1(s, { rings: [ring] }) {
  const H = 9.8, EDGE = H + RIM, STAIR = 10.4, SILLS = 1.35, TALL = 1.7, LAST = SILLS + 5 * TALL, W = wallsBy(ring);
  const white = { color: WHITE }, base = { color: '#d5cabb' }, brick = { color: '#b88f84' }, pink = { color: '#cba79c' }, stone = { color: '#dccfb8' }, green = '#5fa48c';
  const blank = (top = EDGE, low = base, high = .5) => [[high, low], [top, white]], small = { style: 'dorm_small' };
  const rows = (bays, top = EDGE) => [[.5, base], [SILLS, white], [LAST, { ...white, ...small, bays, floors: 5 }], [top, white]];
  s.plinth([ring], '#bcae9c');
  s.core(ring, H - .1);

  // The front: two white ends, two bays with a strip of green glass, and brick over a ground floor of pale stone.
  const middle = W(5), wide = [1.75, middle.length - 1.75], hall = partOf(middle, ...wide), door = hall.length / 2, one = hall.length / 6;
  s.rows(W(9), 0, rows(6));
  s.front(W(1), [EDGE, EDGE], white, [[1.67, rows(1, EDGE + .6)], [0, rows(5)]]);
  s.front(middle, [EDGE, EDGE], white, [[wide[0], rows(1, EDGE + .6)], [wide[1], null], [0, rows(1)]]);
  s.front(hall, [SILLS + TALL, SILLS + TALL], stone, [[one, [[SILLS, stone], [SILLS + TALL, { ...stone, ...small, bays: 1 }]]], [-one, [[.1, base], [2.45, { style: 'two_door', bays: 5 }]]], [0, [[SILLS, stone], [SILLS + TALL, { ...stone, ...small, bays: 1 }]]]]);
  s.rows(hall, SILLS + TALL, [[SILLS + 4 * TALL, { ...brick, style: 'dorm_brick', bays: 6, floors: 3 }], [LAST, { ...white, ...small, bays: 6 }], [EDGE, white]]);
  for (const wall of [W(1), middle]) s.box(wall, [0, 1.6], [-.3, 0], [EDGE, EDGE + .6], white);
  // Its pale canopy, bowed towards the street.
  const reach = 3.3, bow = Array.from({ length: 9 }, (_, k) => hall.at(door - reach + reach * k / 4, .95 + .75 * Math.sin(Math.PI * k / 8)));
  s.body([hall.at(door - reach), ...bow, hall.at(door + reach)], 2.5, 2.95, { color: '#ece2cb', under: true });

  // Towards the courts: one storey of pink brick along the middle wing, plain ends to the south.
  const court = (wall, bays) => s.front(wall, [EDGE, EDGE], white, [[.6, blank()], [-.6, rows(bays)], [0, blank()]]);
  court(W(26), 6); court(W(12), 8); court(W(10), 11); court(W(25), 1); court(W(17), 1);
  for (const i of [18, 20]) s.front(W(i), [EDGE, EDGE], white, [[.6, blank(EDGE, pink, 3)], [-.6, [[SILLS, pink], [SILLS + TALL, { ...pink, ...small, bays: 8 }], [LAST, { ...white, ...small, bays: 8, floors: 4 }]]], [0, blank(EDGE, pink, 3)]]);
  for (const i of [11, 13, 19, 21, 28]) s.rows(W(i), 0, blank());
  s.rows(W(27), 0, blank(EDGE, pink, 2.4));
  // Towards 정문: a joint in the wall, then narrow windows. The dark letters beside the joint cannot be read in any picture.
  s.front(W(0), [EDGE, EDGE], white, [[2.3, blank()], [2.5, { color: '#7d8280' }, -.12], [-1.5, rows(6)], [0, blank()]]);
  s.rows(W(29), 0, [[.5, base], [SILLS, white], [LAST, { ...white, ...small, bays: 2, floors: 5 }], [EDGE, white]]);

  // The stairs: glass to the street and to the court, and the roof over both.
  for (const [out, back, sides] of [[7, 15, [8, 6, 16, 14]], [3, 23, [4, 2, 24, 22]]]) {
    const bay = W(out), rear = W(back), half = 1.25, deep = 6.4;
    for (const i of sides) s.rows(W(i), 0, blank(STAIR));
    s.front(bay, [STAIR, STAIR], white, [[bay.length / 2 - half, blank(STAIR)], [bay.length / 2 + half, [[.5, base], [9.7, { style: 'dorm_stair', bays: 2, floors: 11 }]]], [0, blank(STAIR)]]);
    s.front(rear, [STAIR, STAIR], white, [[rear.length / 2 - half, blank(STAIR)], [rear.length / 2 + half, [[.25, white], [9.5, { style: 'dorm_court', bays: 2, floors: 6 }]]], [0, blank(STAIR)]]);
    s.box(bay, [0, bay.length], [-deep, 0], [H, STAIR], { ...white, lid: false });
    s.vault(inward(bay, bay.length, 0, -deep), [0, deep], [-bay.length, 0], STAIR, .9, { color: '#c6bdb0', end: WHITE, segments: 8, over: .2, style: 'plain' });
  }
  // One low storey joins either stair with the wing beside it.
  const { out, top } = DORM_LINKS;
  for (const [k, color] of [green, '#a88f86'].entries()) {
    const wall = W(DORM_LINKS.walls[k]), wide = wall.length;
    s.box(wall, [0, wide], [0, out], [0, top - .25], { ...white, lid: false, walls: ({ index }) => index === 0 ? [[.25, base], [1.75, { ...white, style: 'two_door', bays: 3 }], [top, white]] : null });
    s.level([block(wall, [0, wide], [0, out - .1])], top - .25, { color, style: 'roof' }); s.box(wall, [0, wide], [out - .12, out], [top - .25, top], white);
  }

  s.roof([ring], H, { color: '#8fd0c4', cap: '#f4f6f5' });
  // Dark strokes of an older coat of paint, vents and cooling units.
  const mark = (wall, us, vs) => s.level([block(wall, us, vs)], H + .04, { color: green, style: 'roof' });
  [[1, 2.6, -2.2, -1.3], [2.9, 3.3, -5.6, -2], [6.6, 6.9, -6.2, -4.6], [9.2, 9.5, -3.4, -1.3], [11, 11.3, -5.6, -3.4]].forEach(([a, b, c, d]) => mark(W(0), [a, b], [c, d]));
  [[2, 2.3, -5.8, -1.6], [4.4, 5.6, -2.4, -1.4], [6.8, 7.1, -4.6, -1.4], [9.4, 9.7, -6, -3], [12.3, 12.6, -4, -1.4]].forEach(([a, b, c, d]) => mark(W(18), [a, b], [c, d]));
  [[2.5, 2.8, -5.4, -1.6], [7, 7.3, -5.8, -3], [11, 11.3, -4, -1.6]].forEach(([a, b, c, d]) => mark(W(10), [a, b], [c, d]));
  const vent = (wall, u, v) => { s.post(wall, u, v, [H, H + .75], .26, { color: '#e9ecec', sides: 6 }); s.post(wall, u, v, [H + .75, H + 1.1], .46, { color: '#f4f6f6', sides: 7 }); };
  vent(W(0), 4, -3.6); vent(W(0), 11.6, -3.4); vent(W(18), 2.2, -3.6); vent(W(18), 14, -3.4); vent(W(10), 5, -3.6);
  s.coolers(W(0), [5.2, 9.4], [-4.6, -3.2], H); s.coolers(W(10), [12, 18], [-5.4, -2.2], H);

  // White steel stairs in the notch at the south-western corner.
  const notch = W(29), steel = { color: '#e8ecee' }, step = { top: steel, under: { color: '#c3cacd' }, rim: steel };
  for (const [u, v] of [[.3, 1.75], [3, 1.75], [.3, .3], [3, .3]]) s.post(notch, u, v, [0, LAST], .07, { ...steel, sides: 4 });
  for (let k = 0; k < 5; k++) {
    const y = k * TALL + .4, left = k % 2 === 0;
    s.box(notch, left ? [2.2, 3.1] : [.2, 1.1], [.2, 1.85], [y + TALL - .08, y + TALL], { ...steel, under: true });
    s.plate(notch, left ? [[1, y], [2.3, y + TALL - .04]] : [[1, y + TALL - .04], [2.3, y]], .05, left ? [1.1, 1.8] : [.25, .95], step);
  }

  // The door people know, with its apron and fence; its flat stair bays, canopy and square hedge give way to the real ones.
  keep(s, batch => { buildDorm1EntranceDetail(batch, 'NEAR'); buildDorm1EntranceDetail(batch, 'DETAIL'); }, { '#b4d0cb': null, '#607d78': null, '#727e7c': null, '#827b70': null, '#b8a783': null, '#58784a': null }, 4);
  DORM_BUSHES.places.forEach(([u, v, r], k) => s.bush(middle.at(middle.length / 2 + u, v), .02, r, k % 3 === 1 ? '#628f45' : LEAF));
}
