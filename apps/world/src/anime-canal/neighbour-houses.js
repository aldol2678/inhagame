import { block as area, inward, keepsShape, moved, partOf, wallFrom, wallsOf } from './building-shapes.js';

// The houses around the campus: small apartment houses, shops, schools, blocks of
// flats, towers. Where they stand, their outlines and some of their floors are
// real; how they look is made up from what such houses look like here. A house
// costs some fifty triangles, so there is nothing on it that is not seen from the street.

const VILLA = ['#b96c54', '#c78466', '#ddc9a2', '#e8dfca', '#cfccc4', '#ece7da', '#a87d64', '#dfbca8', '#d3c3ac', '#c9d0cf'];
const BLOCK = ['#d9d6cc', '#c6cbcb', '#e9e4d8', '#b9a58f', '#c98668', '#aab4b6', '#dccfb8'];
// Green waterproof paint is what most flat roofs of the quarter wear.
const FLAT = ['#58a483', '#4f9d78', '#62ab8b', '#56a07f', '#a7aaa5', '#bcb8ac', '#93a39c', '#6c95b0'];
const TILED = ['#4a83b8', '#b95a46', '#64707a', '#cf7d4c', '#4f9075', '#3f6f9f'];
const FAR_FLATS = ['#efece2', '#e6e4de', '#ece5d4', '#dfe3e2'];
const SIGNS = ['#d8584a', '#3f7fb5', '#e0a93c', '#4b9b78', '#6b5c93', '#e8e4d8', '#40505a', '#cf6f8c', '#2f8f9a'];
const STONE = ['#b7b1a4', '#a9a79f', '#c4baa6', '#9c958a'], DOOR = ['#5f6f76', '#7a5a48', '#4d5b57', '#8b9296'], TANK = ['#4b86c4', '#e3bd4d', '#d9dcdb'];

/** Numbers that belong to a place: the same house looks the same every time. */
const dice = (x, z) => k => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
const pick = (list, chance) => list[Math.min(list.length - 1, Math.floor(chance * list.length))];
const sizeOf = ring => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0)) / 2;
const isBox = walls => walls.length === 4 && walls.every((wall, i) => Math.abs(wall.along.x * walls[(i + 1) % 4].along.x + wall.along.z * walls[(i + 1) % 4].along.z) < .2);
const longest = walls => walls.reduce((best, wall) => wall.length > best.length ? wall : best);

/** One face from below the ground up to `y1`; the rows of windows are counted from the floor of the house. */
function skin(s, wall, low, y0, y1, { color, style, bay = 2.4, floors = 1, least = 1.5, ...rest }) {
  const a = wall.at(0), b = wall.at(wall.length), across = Math.max(1, Math.round(wall.length / bay)), size = [wall.length / across, (y1 - y0) / floors], foot = (low - y0) / size[1];
  s.face([[a.x, low, a.z], [b.x, low, b.z], [b.x, y1, b.z], [a.x, y1, a.z]], [wall.out.x, 0, wall.out.z], {
    color, style: wall.length < least ? 'plain' : style, cells: [[0, foot], [across, foot], [across, floors], [0, floors]], size, many: [across, floors],
    seed: Math.round(Math.abs(a.x * 13.7 + a.z * 21.1 + y0 * 3.3)) % 61, ...rest
  });
}

/** A flat roof whose rim is the top of the walls, which end at `y`. */
function flat(s, ring, y, color, { rim = .32, wide = .2, cap = '#e9e5da' } = {}) {
  if (rim && keepsShape(ring, moved(ring, -wide - .1))) s.roof([ring], y - rim, { color, rim, wide, cap, shade: 0 });
  else { s.level([ring], y, { color, style: 'roof' }); s.shades([ring], y); }
}
/** What stands on it: the head of the stairs and a water tank. */
function upstairs(s, front, deep, y, color, d) {
  if (front.length < 3 || deep < 3) return;
  const right = d(21) < .5, u = right ? front.length - .5 : .5, wide = 1.5 + d(22) * .5, us = right ? [u - wide, u] : [u, u + wide], v = -deep * .5 - .2;
  s.box(front, us, [v - .85, v + .85], [y, y + 1.15], { color, lid: { color: '#c9c6bb' } });
  if (d(23) < .55 && front.length > 4.2) { const at = right ? 1.1 : front.length - 1.1; s.box(front, [at - .38, at + .38], [v - .38, v + .38], [y + .12, y + .9], { color: pick(TANK, d(24)) }); }
}
/** Something flat on a wall: a board, a roof over a door, a cooling unit. Its back is left out. */
function bump(s, wall, [u0, u1], out, [y0, y1], { color, under = true }) {
  const lid = area(wall, [u0, u1], [0, out]);
  s.wall(partOf(wall, u0, u1, out), y0, y1, { color });
  s.wall(inward(wall, u0, 0, out), y0, y1, { color }); s.wall(inward(wall, u1, out, 0), y0, y1, { color });
  s.level([lid], y1, { color });
  if (under) s.level([lid], y0, { up: false, color, open: .55 });
}
const deepOf = (ring, front) => ring.reduce((most, { x, z }) => { const p = front.at(0); return Math.max(most, (p.x - x) * front.out.x + (p.z - z) * front.out.z); }, 0);

/** A door in its frame with a small roof over it. */
function door(s, front, u, d, { high = 1.12, roof = true } = {}) {
  const [a, b] = [Math.max(.05, u - .5), Math.min(front.length - .05, u + .5)];
  s.wall(partOf(front, a, b, .02), -.05, high + .09, { color: '#e9e5da' });
  s.wall(partOf(front, a + .08, b - .08, .035), -.05, high, { color: pick(DOOR, d(12)) });
  if (roof) bump(s, front, [Math.max(0, u - .8), Math.min(front.length, u + .8)], .6, [high + .2, high + .31], { color: '#a9b1b1' });
}

const PILLAR = .3, DOORWAY = 1.9;
const turn = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
const crosses = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
/** Where a small apartment house stands on pillars with room for cars below: the stretch of its front, how deep and how high it is. */
function carsBelow({ look, ring, walls, front, floors, busy, solid = false, high, d }) {
  const deep = look === 'villa' && !busy && !solid && floors > 2 && front.length > 4.6 ? deepOf(ring, front) : 0;
  if (deep <= 3.6 || d(8) >= .55) return null;
  const part = d(3) < .5 ? [DOORWAY, front.length] : [0, front.length - DOORWAY], back = -Math.min(deep - .6, 3);
  // It has to lie inside the house: no other wall may come near its back or its sides.
  const free = [part[0] || .2, (part[0] + part[1]) / 2, part[1] === front.length ? part[1] - .2 : part[1]].every(u => {
    const p = front.at(u, back - .3), q = front.at(u, -.1);
    return walls.every(wall => wall === front || !crosses(p, q, wall.at(0), wall.at(wall.length)));
  });
  return free ? { part, back, high: high / floors } : null;
}
/** The pillars before it: one at the end of the house, one in the middle when it is wide. */
const pillarsOf = ([u0, u1]) => [u0 > 0 ? u1 - PILLAR : u0, ...(u1 - u0 > 4.8 ? [(u0 + u1 - PILLAR) / 2] : [])];

/** Room for cars under a house, open to the street. */
function parking(s, front, { part: [u0, u1], back }, low, y) {
  const wide = PILLAR, grey = { color: '#8a8f8e', open: .5 };
  s.wall(partOf(front, u0, u1, back), low, y, grey);
  s.wall(inward(front, u0, 0, back), low, y, grey); s.wall(inward(front, u1, back, 0), low, y, grey);
  s.level([area(front, [u0, u1], [back, 0])], y, { up: false, color: '#b5b4ab', open: .5 });
  const stone = { color: '#cfcabd' };
  for (const u of pillarsOf([u0, u1])) {
    s.wall(partOf(front, u, u + wide), low, y, stone);
    s.wall(inward(front, u, -wide, 0), low, y, stone); s.wall(inward(front, u + wide, 0, -wide), low, y, stone);
  }
}

/** The ground floor of a front without a shop: a door near one end, beside it windows or room for cars. */
function entry(s, front, low, y, d, { color, style, bay, cars = null }) {
  const long = front.length, half = Math.min(.85, long / 2), atLeft = d(3) < .5, u = long < 3.4 ? long / 2 : atLeft ? half + .2 : long - half - .2, a = Math.max(0, u - half), b = Math.min(long, u + half);
  const put = (from, to, look) => { if (to - from > .05) skin(s, partOf(front, from, to), low, 0, y, { color, ...look }); };
  put(a, b, { style: 'plain' });
  if (cars) { if (atLeft) put(0, a, { style: 'plain' }); else put(b, long, { style: 'plain' }); parking(s, front, cars, low, y); }
  else { put(0, a, { style, bay }); put(b, long, { style, bay }); }
  door(s, front, u, d);
}

/** The ground floor of a shop: glass, a board above it, sometimes an awning. `sign` keeps the board where the game hangs its lettering. */
function shop(s, front, low, color, d, sign = null) {
  const [y0, y1, out] = sign ?? [1.72, 2.12, .14], board = sign?.[3] ?? pick(SIGNS, d(31));
  skin(s, front, low, 0, y0, { color, style: 'shop', bay: 2.1 });
  bump(s, front, [.12, front.length - .12], out, [y0, y1], { color: board });
  if (!sign && d(32) < .3) {
    const a = front.at(.3), b = front.at(front.length - .3), c = front.at(front.length - .3, .75), e = front.at(.3, .75), n = [front.out.x * .5, .86, front.out.z * .5];
    s.face([[a.x, y0, a.z], [b.x, y0, b.z], [c.x, y0 - .4, c.z], [e.x, y0 - .4, e.z]], n, { color: pick(SIGNS, d(33)) });
  }
  return y1;
}

/** A small apartment house of one to five floors. */
function villa(s, h) {
  const { ring, walls, front, floors, low, busy, d, high } = h, color = h.color ?? pick(VILLA, d(1)), size = sizeOf(ring), deep = deepOf(ring, front), tiled = !h.sign && floors <= 2 && isBox(walls) && size < 34 && d(2) < .62;
  // Many wear stone on the ground floor; the newer ones stand on pillars, with cars below.
  const y1 = tiled ? high - .3 : high, first = floors > 1 ? y1 / floors : y1, above = floors - 1, foot = floors > 2 && d(9) < .5 ? pick(STONE, d(10)) : color, cars = carsBelow(h);
  for (const wall of walls) {
    if (wall === front && busy) {
      const y = shop(s, front, low, color, d, h.sign);
      if (y1 - y > .9) skin(s, front, y, y, y1, { color, style: 'home', bay: 1.9, floors: Math.max(1, Math.round((y1 - y) / 1.55)) });
      else skin(s, front, y, y, y1, { color, style: 'plain' });
      continue;
    }
    const style = wall === front ? 'home' : 'home_small';
    if (wall === front) entry(s, front, low, first, d, { color: foot, style, bay: 2.1, cars });
    else if (foot !== color) skin(s, wall, low, 0, first, { color: foot, style, bay: 2.3 });
    else { skin(s, wall, low, 0, y1, { color, style, bay: 2.3, floors }); continue; }
    if (above) skin(s, wall, first, first, y1, { color, style, bay: 2.3, floors: above });
  }
  // A cooling unit beside a window.
  if (above && !tiled && d(13) < .6) {
    const wall = d(14) < .45 ? front : walls[(walls.indexOf(front) + 1) % walls.length], u = wall.length * (.5 - (Math.round(wall.length / 2.3) % 2 ? .5 / Math.max(1, Math.round(wall.length / 2.3)) : 0));
    if (wall.length > 3.6) bump(s, wall, [u - .28, u + .28], .3, [first * (1 + Math.floor(d(15) * above)) + .3, first * (1 + Math.floor(d(15) * above)) + .72], { color: '#dfe2df' });
  }
  if (tiled) {
    const along = front.length >= deep ? front : walls[(walls.indexOf(front) + 1) % 4], far = deepOf(ring, along);
    s.gable(along, [0, along.length], [-far, 0], y1, Math.min(1.5, far * .24), { color: pick(TILED, d(4)), end: color, over: .28, style: 'seam' });
    s.shades([ring], y1 + .5);
    return;
  }
  flat(s, ring, y1, h.roof ?? pick(FLAT, d(5)));
  if (floors > 1 && size > 13) upstairs(s, front, deep, y1 - .32, color, d);
}

/** Offices and shops of three to six floors. */
function block(s, h) {
  const { ring, walls, front, floors, low, busy, d, high } = h, color = h.color ?? pick(BLOCK, d(1)), glass = d(2) < .4 ? 'office_band' : 'office';
  for (const wall of walls) {
    const main = wall === front || (busy && wall.length > front.length * .8 && d(6 + wall.index) < .35);
    if (main && busy) { const y = shop(s, wall, low, color, d, wall === front ? h.sign : null); skin(s, wall, y, y, high, { color, style: glass, bay: 2.2, floors: Math.max(1, Math.round((high - y) / 1.62)) }); }
    else if (main) { entry(s, wall, low, high / floors, d, { color, style: glass, bay: 2.4 }); if (floors > 1) skin(s, wall, high / floors, high / floors, high, { color, style: glass, bay: 2.6, floors: floors - 1 }); }
    else skin(s, wall, low, 0, high, { color, style: 'office', bay: 2.6, floors });
  }
  flat(s, ring, high, h.roof ?? pick(FLAT, d(5)), { rim: .42, wide: .24 });
  const deep = deepOf(ring, front);
  upstairs(s, front, deep, high - .42, color, d);
  if (sizeOf(ring) > 55 && front.length > 7 && deep > 6) s.box(front, [front.length * .38, front.length * .62], [-deep * .78, -deep * .62], [high - .42, high + .3], { color: '#c9cfce' });
}

/**
 * The café between 5호관 and 60주년기념관: two storeys of green glass whose panes differ, a dark
 * band for the sign on the side towards the avenue, coloured panels below it; set back on
 * top a closed box of red-brown boards with a white roof. The sign stays blank here.
 */
function cafe(s, { ring, walls, front, low, high, d }) {
  const glass = high * .6, back = .34, outer = moved(ring, 0), inner = moved(ring, -back), upper = inner.map((p, i) => wallFrom(p, inner[(i + 1) % inner.length], walls[i].index));
  for (const wall of walls) {
    const many = Math.round(wall.length / .74), wide = wall.length / many;
    for (let k = 0; k < many; k++) skin(s, partOf(wall, k * wide, (k + 1) * wide), low, 0, glass, { color: '#9dbcae', style: d(wall.index * 17 + k) < .42 ? 'cafe_dark' : 'cafe_light', bay: 9, floors: 2, least: 0 });
  }
  const slope = (p, q) => { const { out } = wallFrom(p, q); return [out.x * .7, .7, out.z * .7]; };
  s.strip(outer, inner, glass, glass + .26, slope, { color: '#8ea297' });
  const boards = 7, tall = (high - glass - .2) / boards;
  for (const wall of upper) for (let k = 0; k < boards; k++) s.wall(wall, glass + .2 + k * tall, glass + .2 + (k + 1) * tall, { color: k % 2 ? '#a2614a' : '#ad6b51' });
  const box = upper[walls.indexOf(front)], side = upper[(walls.indexOf(front) + 1) % upper.length];
  for (const [wall, u0, u1] of [[box, .4, 1.45], [side, side.length * .58, side.length * .86]]) s.wall(partOf(wall, u0, u1, .015), glass + .62, glass + 1.3, { color: '#39403f' });
  bump(s, front, [.12, front.length - .12], .09, [glass * .47, glass * .63], { color: '#5e3430' });
  ['#efc93f', '#c9d64e', '#f3f1ea', '#c9557f'].forEach((color, k) => s.wall(partOf(front, .2 + k * .6, .74 + k * .6, .025), .05, .92, { color }));
  door(s, front, front.length - 1.1, d, { roof: false });
  flat(s, inner, high, '#f3f4f2', { rim: .16, wide: .2, cap: '#a5b2a6' });
  s.box(side, [side.length * .7, side.length * .84], [-.95, -.55], [high - .16, high + .05], { color: '#4c5452' });
}
/** The low white house in the yard behind 60주년기념관: blank towards 북관 and its car park but for one slit. */
function office(s, { ring, walls, front, floors, low, high }) {
  const color = '#e9e7e0', lot = walls.find(({ out }) => out.x > .6) ?? front;
  for (const wall of walls) skin(s, wall, low, 0, high, wall === front ? { color, style: 'office', bay: 2.6, floors } : { color, style: 'plain' });
  s.wall(partOf(lot, .9, 2, .02), high * .5, high * .68, { color: '#4a4f52' });
  flat(s, ring, high, '#e4e2da', { rim: .22, wide: .2, cap: '#f4f2ea' });
  s.box(lot, [2.1, lot.length - .3], [-lot.length + .5, -.35], [high - .22, high - .05], { color: '#dedbd2', lid: { color: '#eae8e1', style: 'roof' } });
}

/** White school buildings with blue-green windows, as on the campus next door. */
function school(s, h) {
  const { ring, walls, front, floors, low, d, high } = h, color = d(1) < .7 ? '#f0efe9' : '#e6dfd0', band = d(2) < .5 ? '#7fb0c6' : '#b9c6c4';
  for (const wall of walls) skin(s, wall, low, 0, high, { color, style: wall.length > 3.4 ? 'school' : 'plain', bay: 3.1, floors });
  // A stair tower with a coloured edge in the middle of the front.
  if (front.length > 12) {
    const u = front.length * (.3 + d(3) * .4);
    s.box(front, [u - 1.5, u + 1.5], [0, .5], [low, high + 1.1], { color: band });
    s.wall(partOf(front, u - .9, u + .9, .52), .1, high + .6, { color: '#f4f3ee', style: 'home_stair', bays: 1, floors });
    s.box(front, [u - 2.2, u + 2.2], [.5, 1.6], [1.5, 1.72], { color: '#f4f3ee', under: true });
  }
  flat(s, ring, high, d(4) < .7 ? '#cdd1cb' : '#6fae90', { rim: .45, wide: .26, cap: '#f4f2ea' });
  upstairs(s, front, deepOf(ring, front), high - .45, color, d);
}

/** The school behind 하이테크센터: rows of broad windows in white frames between two towers of brick, a lower wing with a green terrace, parasols on the roof. */
function bricks(s, { ring, walls, front, floors, low, high }) {
  const color = '#e2dccf', brick = '#cb7c54', dark = '#6d6f70', long = front.length, deep = deepOf(ring, front), tall = high + 1.75, storey = (high - .6) / floors;
  for (const wall of walls) if (wall !== front) skin(s, wall, low, 0, high, { color, style: wall.length > 3.4 ? 'school' : 'plain', bay: 2.3, floors });
  skin(s, partOf(front, 2.3, long - 2.7), low, 0, high, { color, style: 'school_frames', bay: 2.06, floors });
  flat(s, ring, high, dark, { rim: .3, wide: .3, cap: '#e9e4d8' });
  for (const [us, vs] of [[[0, 2.35], [-deep, .1]], [[long - 2.75, long], [-4.1, .3]]]) s.box(front, us, vs, [low, tall], { color: brick, lid: { color: dark, style: 'roof' } });
  for (let k = 0; k < floors; k++) {
    const y = storey * k + .52;
    s.wall(partOf(front, long - 2.3, long - .95, .32), y, y + .98, { color: '#f7f8f5' });
    s.wall(partOf(front, long - 2.14, long - 1.11, .34), y + .16, y + .82, { color: '#41636e' });
  }
  for (const [k, u] of [7.2, 9.6, 11.8, 14.4, 16, 19.4].entries()) { const p = front.at(u, -3 - k % 3 * 1.1); k % 2 ? s.bush(p, high + .1, .5, '#7da65a') : s.post(front, u, -3 - k % 3 * 1.1, [high + .6, high + .84], .5, { sides: 6, color: '#8cc79a' }); }
}

/** Long low blocks of flats. */
function flats(s, h) {
  const { ring, walls, low, floors, d, high } = h, long = longest(walls), color = '#ece5d4', end = pick(['#d8a88c', '#c9b39a', '#9fb7bd'], d(1));
  for (const wall of walls) {
    const side = Math.abs(wall.along.x * long.along.x + wall.along.z * long.along.z) > .7;
    skin(s, wall, low, 0, high, { color: side ? color : end, style: side ? 'balcony' : 'plain', bay: 2.7, floors });
  }
  flat(s, ring, high, '#b6b9b2', { rim: .3 });
  const deep = deepOf(ring, long);
  for (let u = 4; u < long.length - 3; u += 8.5) s.box(long, [u - .8, u + .8], [-deep * .5 - .7, -deep * .5 + .7], [high - .3, high + .85], { color: '#e3dccb' });
}

/** Towers of nine floors and more; the height is the real one where it is known. */
function tower(s, h) {
  const { ring, walls, low, floors, d, busy, high } = h, living = floors > 13, color = living ? '#e9e6dc' : pick(['#cfd8da', '#dcd9cf', '#b9c6ca'], d(1)), foot = busy ? 2.6 : 0;
  for (const wall of walls) {
    if (foot) skin(s, wall, low, 0, foot, { color: '#7d878a', style: 'shop', bay: 2.8 });
    skin(s, wall, foot || low, foot, high, { color, style: living ? 'balcony' : 'tower_glass', bay: living ? 2.9 : 2.4, floors: Math.max(1, floors - (foot ? 1 : 0)) });
  }
  flat(s, ring, high, '#a9b0ae', { rim: .5, wide: .3 });
  const long = longest(walls), deep = deepOf(ring, long);
  if (deep > 4 && long.length > 5) s.box(long, [long.length * .3, long.length * .7], [-deep * .72, -deep * .3], [high - .5, high + 1.8], { color: '#cdd3d2' });
}

/** The tall house beside 소성로: strips of white and old rose with windows in pairs, narrow recesses between them, a pale ledge and a dark base with white panels. */
function strips(s, h) {
  const { ring, walls, low, floors, high } = h, base = 7.6, ledge = 9.1, WHITE = '#f0efe9', ROSE = '#dcb9b0', RECESS = '#cfc7b6', rows = Math.max(1, floors - 5);
  for (const wall of walls) {
    skin(s, wall, low, 0, base, { color: '#5d666c', style: 'panels', bay: 1.05, floors: 3 });
    s.wall(wall, base, ledge, { color: '#e9e7e0' });
    const many = wall.length > 6 ? Math.round(wall.length / 3.9) : 0;
    if (!many) { skin(s, wall, ledge, ledge, high, { color: WHITE, style: wall.length > 3 ? 'dorm' : 'plain', bay: 1.6, floors: rows }); continue; }
    for (let k = 0; k < many; k++) {
      const [a, b] = [wall.length * k / many, wall.length * (k + 1) / many], gap = k ? .95 : 0, color = k % 3 === 1 ? ROSE : WHITE;
      if (gap) s.wall(partOf(wall, a, a + gap, 0), ledge, high - .7, { color: RECESS, style: 'four_small', bays: 1, floors: rows });
      s.wall(partOf(wall, a + gap, b, 0), ledge, high, { color, style: 'dorm', bays: 2, floors: rows });
    }
  }
  flat(s, ring, high, '#8f9c7c', { rim: .7, wide: .3 });
}

/** The grey house beside its car park: three floors, few windows, a white roof. */
function grey(s, h) {
  const { ring, walls, low, floors, high } = h;
  for (const wall of walls) skin(s, wall, low, 0, high, { color: '#8b9298', style: 'home_small', bay: 2.4, floors });
  flat(s, ring, high, '#e9ebea', { rim: .4, wide: .22, cap: '#c9cdce' });
}

/** Large low houses: works, sheds, halls. */
function hall(s, h) {
  const { ring, walls, front, floors, low, d, high } = h, color = pick(['#cdd5d4', '#dcd7ca', '#b9c8c9', '#c9bfae'], d(1)), box = isBox(walls), long = longest(walls), deep = deepOf(ring, long);
  for (const wall of walls) skin(s, wall, low, 0, high, { color, style: wall === front || d(7 + wall.index) < .4 ? 'office_band' : 'slabs', bay: 3.4, floors });
  s.wall(partOf(front, front.length * .5 - Math.min(1.5, front.length * .3), front.length * .5 + Math.min(1.5, front.length * .3), .04), -.05, 1.75, { color: '#8d999c', style: 'shutter', bays: 1, tall: .22 });
  if (box && deep < 26) { s.gable(long, [0, long.length], [-deep, 0], high, Math.min(2, deep * .13), { color: pick(['#5f94b8', '#8fa9a4', '#6aa58a', '#a5aaa8'], d(4)), end: color, over: .3 }); s.shades([ring], high + .5); }
  else flat(s, ring, high, pick(['#a7aaa5', '#8fa39a', '#bcb8ac'], d(5)), { rim: .4, wide: .24 });
}

/** The big store: pale panels, a grey band, glass at the corner. */
function market(s, h) {
  const { ring, walls, front, floors, low, d, high } = h;
  for (const wall of walls) {
    skin(s, wall, low, 0, 2.6, { color: '#8f999c', style: wall === front ? 'shop' : 'slabs', bay: 3.2 });
    skin(s, wall, 2.6, 2.6, high, { color: wall === front ? '#f1efe8' : '#e4e2da', style: 'slabs', bay: 4, floors: floors - 1 });
  }
  const u = Math.min(front.length * .5, 9);
  s.box(front, [u - 4, u + 4], [0, .35], [2.6, high + .8], { color: '#5b93a6', style: 'tower_glass', bay: 2, floors: 3, lid: { color: '#d9dedc', style: 'plain' } });
  s.box(front, [u - 5, u + 5], [0, 1.8], [2.35, 2.6], { color: '#d9dedc', under: true });
  flat(s, ring, high, '#b3b7b2', { rim: .6, wide: .3 });
  const deep = deepOf(ring, front);
  for (let k = 0; k < 5; k++) s.box(front, [front.length * (.14 + k * .17), front.length * (.14 + k * .17) + 2.6], [-deep * .34 - 1.6, -deep * .34], [high - .6, high + .35], { color: d(40 + k) < .5 ? '#d3d8d7' : '#a9b3b4' });
}

/** A house of prayer: a steep roof and a slim tower, without any sign of whose it is. */
function chapel(s, h) {
  const { ring, walls, front, floors, low, d, high } = h, color = d(1) < .5 ? '#c98b6b' : '#e6dcc6', long = longest(walls), deep = deepOf(ring, long);
  for (const wall of walls) skin(s, wall, low, 0, high, { color, style: 'five_arch', bay: 3, least: 2.4 });
  if (isBox(walls)) { s.gable(long, [0, long.length], [-deep, 0], high, Math.min(4.2, deep * .42), { color: '#a94f42', end: color, over: .35 }); s.shades([ring], high + 1); } else flat(s, ring, high, '#a94f42', { rim: .35 });
  const u = Math.min(1.6, front.length * .3), top = high + 4.4, wide = 1.1;
  s.box(front, [u - wide, u + wide], [-2.3, -.1], [low, top], { color, lid: false });
  const c = [front.at(u - wide - .15, .05), front.at(u + wide + .15, .05), front.at(u + wide + .15, -2.45), front.at(u - wide - .15, -2.45)], m = front.at(u, -1.2);
  c.forEach((p, i) => { const q = c[(i + 1) % 4], out = wallFrom(p, q).out; s.face([[p.x, top, p.z], [q.x, top, q.z], [m.x, top + 2.4, m.z]], [out.x * .9, .43, out.z * .9], { color: '#a94f42' }); });
}

/** One floor, a lean roof. */
function shed(s, h) {
  const { ring, walls, front, low, d, floors, high } = h, color = pick(['#cbc3b2', '#b9c3c2', '#c98f72', '#dcd6c6'], d(1));
  for (const wall of walls) skin(s, wall, low, 0, high, { color, style: wall === front ? 'plain' : 'home_small', bay: 2.6, floors, least: 2.2 });
  door(s, front, front.length * .5, d, { high: 1.05, roof: false });
  if (isBox(walls) && d(2) < .6) { const long = longest(walls), deep = deepOf(ring, long); s.gable(long, [0, long.length], [-deep, 0], high, Math.min(.9, deep * .2), { color: pick(TILED, d(4)), end: color, over: .22 }); s.shades([ring], high + .3); }
  else flat(s, ring, high, pick(FLAT, d(5)), { rim: 0 });
}

/** Height of a floor and of what comes on top of the last one, for a house whose height nobody measured. */
const TALL = Object.freeze({ villa: [1.5, .35], block: [1.62, .5], school: [1.95, .5], flats: [1.42, .4], tower: [1.55, .8], hall: [1.9, .6], market: [2.35, .8], church: [1.8, 0], shed: [1.35, .15], cafe: [1.8, .35], office: [1.62, .5], strips: [2, 0], grey: [1.6, .45], glass: [2.4, 0], bricks: [1.74, .6] });
const highOf = (look, floors) => floors * TALL[look][0] + TALL[look][1];
export const heightOf = ({ look, floors, height }) => height || highOf(look, floors);
/** How the windows of a far house lie: rooms, bands of balconies, hardly any. */
const FRONTS = Object.freeze({ villa: 0, block: 0, school: 0, church: 0, flats: 1, tower: 1, hall: 2, market: 2, shed: 2, cafe: 0, office: 0, strips: 0, grey: 0, glass: 1, bricks: 0 });

/** The same house from afar, as a box: its height, colours, whether it has a ridge, and how its windows lie. */
export function boxLook({ x, z, wide, deep, look, floors, height = 0 }) {
  const d = dice(x, z), small = (look === 'villa' && floors <= 2 && wide * deep < 34 && d(2) < .62) || (look === 'shed' && d(2) < .6);
  const wall = look === 'glass' ? '#6f9ea3' : look === 'tower' || look === 'flats' ? pick(FAR_FLATS, d(1)) : pick(look === 'villa' || look === 'shed' ? VILLA : look === 'school' ? ['#f0efe9', '#e6dfd0'] : BLOCK, d(1));
  return { high: heightOf({ look, floors, height }), gable: small, wall, roof: small ? pick(TILED, d(4)) : look === 'glass' || look === 'tower' || look === 'flats' ? '#a9b0ae' : pick(FLAT, d(5)), front: FRONTS[look] };
}

const DRAW = Object.freeze({ villa, block, school, flats, tower, hall, market, church: chapel, shed, cafe, office, strips, grey, glass: tower, bricks });

/**
 * Draws one house. `low` is how far its walls reach below its floor, `height` a
 * fixed height, `front` the edge of the ring that faces the street, `busy` whether
 * people pass there, `sign` where a board has to hang: from, to, how far out, colour.
 */
export function drawNeighbour(s, row) {
  const house = houseOf(row);
  DRAW[house.look](s, house);
}

function houseOf({ ring, look, floors, height, front = 0, busy = false, low = 0, ...own }) {
  const points = ring.map(p => Array.isArray(p) ? { x: p[0], z: p[1] } : p), walls = wallsOf(points), [x, z] = [points.reduce((sum, p) => sum + p.x, 0) / points.length, points.reduce((sum, p) => sum + p.z, 0) / points.length];
  return { ...own, look, ring: points, walls, floors, busy, low: Math.min(-.12, low), d: dice(x, z), front: walls.find(({ index }) => index === front) ?? longest(walls), high: heightOf({ look, floors, height }) };
}

/** Where cars fit under a house on pillars: { x, z, yaw }, the front towards the back wall. Nothing for other houses. */
export function carPlaces(row) {
  const { front, ...house } = houseOf(row), cars = carsBelow({ front, ...house });
  if (!cars) return [];
  const [u0, u1] = [Math.max(.2, cars.part[0]), Math.min(front.length - .2, cars.part[1])], ends = pillarsOf(cars.part).flatMap(u => [u, u + PILLAR]).filter(u => u > u0 + .5 && u < u1 - .5);
  const gaps = [u0, ...ends, u1], places = [];
  for (let i = 0; i + 1 < gaps.length; i += 2) {
    const [from, to] = [gaps[i], gaps[i + 1]], many = Math.floor((to - from) / 1.15);
    for (let k = 0; k < many; k++) places.push({ ...front.at(from + (k + .5) * (to - from) / many, -1.45), yaw: Math.atan2(-front.out.z, -front.out.x) });
  }
  return places;
}

/**
 * What of a house nobody walks through: its outline, or the floors above a place
 * for cars, the ground floor around that place, and the pillars before it.
 */
export function solidParts(row) {
  const house = houseOf(row), { ring, walls, front, high } = house, cars = carsBelow(house);
  if (!cars) return [{ polygon: ring, minY: 0, maxY: high }];
  const u0 = Math.max(.12, cars.part[0]), u1 = Math.min(front.length - .12, cars.part[1]), place = (u, v) => front.at(u, v);
  const around = walls.flatMap(wall => wall === front ? [wall.at(0), place(u0, 0), place(u0, cars.back), place(u1, cars.back), place(u1, 0)] : [wall.at(0)]);
  return [{ polygon: ring, minY: cars.high, maxY: high }, { polygon: around, minY: 0, maxY: cars.high }, ...pillarsOf(cars.part).map(u => ({ polygon: area(front, [u, u + PILLAR], [-PILLAR, 0]), minY: 0, maxY: cars.high }))];
}
