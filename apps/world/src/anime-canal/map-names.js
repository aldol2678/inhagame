import { FACILITIES } from '../campus-facilities.js';
import { culturePoint, CULTURE_LENGTH } from '../culture-street-layout.js';
import { atlasWays } from './atlas.js';

// What is written on the large map while the look is on: the campus houses and
// grounds nobody has a marker for, the neighbours, and the streets. The names are
// the game's own for the campus and those of the open map for everything else.

/** From how many screen points per campus unit a rank is written. */
const RANKS = Object.freeze([.5, 1.2, 1.9]);

// Houses and grounds by the names the game gives them, with their rank. Those with a marker of their own are not here.
const HALLS = Object.freeze({
  bldg_02_south: 1, bldg_04: 1, bldg_60th: 1, bldg_06: 1, bldg_09: 1, bldg_hitech: 1, bldg_seoho: 1, bldg_lawschool: 1, bldg_nabille: 1, bldg_dorm2: 1, bldg_continuing: 2,
  bldg_dream1: 2, bldg_02_north: 2, bldg_c: 2, bldg_rotc: 2, bldg_dream2: 3, bldg_dream3: 3
});
const GROUNDS = Object.freeze({ fac_stadium: 1, fac_biryong_parking: 1, fac_basketball: 2, lmk_hawaii_park: 2, fac_agora_courtyard: 3 });
const SHORT = Object.freeze({ bldg_dorm2: '제2생활관', fac_agora_courtyard: '아고라광장' }), BESIDE = Object.freeze({ bldg_02_south: [80, 43] });     // 4호관 stands in its yard
const PLACES = Object.freeze([['테니스장', -87, -33, 2], ['테니스장', -73, -2, 3]]);

const TOWN = Object.freeze([
  ['인하공업전문대학', 203, -84, 1], ['정석항공과학고등학교', 256, 32, 1], ['학익초등학교', 253, -159, 1], ['인하대역', -150, -59, 1], ['새한아파트', 231, 170, 2], ['비룡쉼터', 81, 247, 2], ['용현동성당', 230, 202, 3]
]);

// A street and a place near which its name stands along it.
const STREETS = Object.freeze([
  ['소성로', 85, -152, 1], ['인하로', -70, 156, 1], ['독배로', -136, -120, 1], ['인천대로', 100, 206, 1],
  ['소성로', -62, -78, 2], ['인하로', 228, 81, 2], ['경인남길', 160, 218, 2], ['경인북길', -60, 178, 2], ['인하로47번길', 170, 196, 2],
  ['경인남길30번길', 106, 158, 3], ['인하로67번길', 137, 172, 3], ['인하로77번길', 212, 105, 3], ['인하로91번길', 275, 121, 3], ['독배로382번길', -78, 196, 3], ['독배로376번길', -152, 207, 3], ['비룡길', 14, 231, 3], ['재넘이길', 303, -30, 3]
]);
const CULTURE_STREET = '인하문화의거리';

/** The middle of an area. */
function middleOf(ring) {
  let area = 0, x = 0, z = 0;
  ring.forEach((p, i) => { const q = ring.at(i - 1), cross = q.x * p.z - p.x * q.z; area += cross; x += (q.x + p.x) * cross; z += (q.z + p.z) * cross; });
  return [x / (3 * area), z / (3 * area)];
}

const LEVEL = 8;                       // a name follows the way its street takes this far to both sides
/** The place on the lines nearest to [x, z], and how the way runs there, turned so that a name reads from left to right. */
function onStreet(lines, x, z) {
  let best = null;
  for (const points of lines) for (let i = 1, along = 0; i < points.length; i++) {
    const [ax, az] = points[i - 1], dx = points[i][0] - ax, dz = points[i][1] - az, length = Math.hypot(dx, dz) || 1e-9, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / length ** 2));
    const away = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (!(best?.away <= away)) best = { away, points, at: along + t * length };
    along += length;
  }
  const place = station => {
    let rest = station;
    for (let i = 1; i < best.points.length; i++) {
      const [ax, az] = best.points[i - 1], [bx, bz] = best.points[i], length = Math.hypot(bx - ax, bz - az);
      if (rest <= length || i === best.points.length - 1) { const t = Math.min(1, Math.max(0, rest / (length || 1))); return { x: ax + (bx - ax) * t, z: az + (bz - az) * t }; }
      rest -= length;
    }
  };
  const a = place(best.at - LEVEL), b = place(best.at + LEVEL), turn = -Math.atan2(b.z - a.z, b.x - a.x) * 180 / Math.PI;
  return { ...place(best.at), turn: turn > 90 ? turn - 180 : turn <= -90 ? turn + 180 : turn };
}

let names = null;
/** { text, kind, rank, x, z, turn }: `turn` in degrees on the screen, clockwise. The most important first. */
export function mapNames() {
  if (names) return names;
  const named = (list, kind) => Object.entries(list).map(([id, rank]) => {
    const { name, rings: [ring] } = FACILITIES.find(f => f.id === id), [x, z] = BESIDE[id] ?? middleOf(ring);
    return { text: SHORT[id] ?? name, kind, rank, x, z, turn: 0 };
  });
  const listed = (list, kind) => list.map(([text, x, z, rank]) => ({ text, kind, rank, x, z, turn: 0 }));
  const lines = new Map();
  for (const { name, points } of atlasWays()) if (name) { if (!lines.has(name)) lines.set(name, []); lines.get(name).push(points); }
  const culture = Array.from({ length: 9 }, (_, k) => { const { x, z } = culturePoint(CULTURE_LENGTH * k / 8); return [x, z]; }), [cx, cz] = culture[4];
  return names = Object.freeze([
    ...named(HALLS, 'hall'), ...named(GROUNDS, 'place'), ...listed(PLACES, 'place'), ...listed(TOWN, 'town'),
    ...STREETS.map(([text, x, z, rank]) => ({ text, kind: 'street', rank, ...onStreet(lines.get(text), x, z) })),
    { text: CULTURE_STREET, kind: 'street', rank: 2, ...onStreet([culture], cx, cz) }
  ].sort((a, b) => a.rank - b.rank).map(Object.freeze));
}

const WIDE = /[\u1100-\uffdc]/;
/** About how wide a text is, in heights of its letters. */
const widthOf = text => [...text].reduce((sum, letter) => sum + (WIDE.test(letter) ? .93 : letter === ' ' || letter === '·' ? .3 : .62), 0);
const GAP = 3;

/**
 * Which names fit: `spots` are { x, y, size, rank, text, turn } in screen points and
 * in order of importance, `taken` the boxes { left, top, width, height } they must
 * leave free. A name is a row of squares, so that slanted ones may lie close together.
 */
export function fittingNames(spots, { width, height, detail, taken = [] }) {
  const squares = taken.map(({ left, top, width: w, height: h }) => [left, top, left + w, top + h]), shown = [];
  for (const [i, { x, y, size, rank, text, turn }] of spots.entries()) {
    if (detail < RANKS[rank - 1]) continue;
    const long = widthOf(text) * size, high = size * 1.2, many = Math.max(1, Math.ceil(long / high)), c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180);
    const own = Array.from({ length: many }, (_, k) => {
      const u = (long - high) * (many > 1 ? k / (many - 1) - .5 : 0), px = x + u * c, py = y + u * s;
      return [px - high / 2, py - high / 2, px + high / 2, py + high / 2];
    });
    if (own.some(([x0, y0, x1, y1]) => x0 < 2 || y0 < 2 || x1 > width - 2 || y1 > height - 2 || squares.some(([a, b, d, e]) => x0 < d + GAP && x1 + GAP > a && y0 < e + GAP && y1 + GAP > b))) continue;
    squares.push(...own);
    shown.push(i);
  }
  return shown;
}
