// The real streets, houses and greens around the campus for the anime look:
//   node scripts/bake-anime-real-map.mjs [--check]
//
// Source: data/reality/evidence/surroundings/source.json (open map data, licences
// in its head). This script brings it into campus units, gives every street a
// width and every house a kind and a number of floors, leaves out what the game
// already has, and keeps all of it off the game's walls, roads and walking routes.
//
// What is measured and what is not: lines, outlines, names and some floors come
// from the source. Widths of streets, floors that nobody mapped, kinds and colours
// are estimates by the rules below. Many small houses of the old quarters are
// missing in the source; rows marked `made` fill those streets with invented ones.
import { readFileSync, writeFileSync } from 'node:fs';
import { nullApp } from '../tests/helpers/anime-canal-app.mjs';
import { area, boxesOf, boundsOf, boxOf, centre, clip, clipLine, cornersOf, gap, inside, lengthOf, mix, Places, signedArea, simplify, toSegment } from './anime-real-shapes.mjs';

const { pc, app } = await nullApp();
const load = async names => Object.assign({}, ...await Promise.all(names.map(name => import(`../src/${name}.js`))));
const {
  geoToWorld, BUILDINGS, FACILITIES, OBSTACLES, WORLD_BOUNDS, campusNavPolylines, CAMPUS_ROADS, SITE_FEATURES, CAMPUS_PATH_WIDTHS, BACK_ROADS, BACK_APPROACH_ROADS, SHUTTLE_ROUTE,
  MARKET_BUILDINGS, CULTURE_BUILDINGS, BACK_ALLEY_BLOCKS, INTERIOR_BUILDINGS, INTERIOR_PATHS, BACK_WEST_BUILDINGS, BACKGATE_TRANSIT_CONNECTOR, CAMPUS_HELICOPTER_PAD, POND_RING, CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps,
  CampusChunkRenderer, RenderChunkRegistry, KIND, collectGround, layRoads, rightWay, eastWay, fiveWay, lotWay, sideWay, YARDS, NEIGHBOUR
} = await load(['geo-coordinates', 'basic-campus', 'campus-facilities', 'campus-layout', 'navigation/campus-navigation', 'campus-road-layout', 'back-gate-layout', 'back-approach-layout', 'mobility/transit-runtime',
  'back-market-layout', 'culture-street-layout', 'back-alley-layout', 'market-interior-layout', 'market-interior-plan', 'back-west-layout', 'transit/backgate-transit-layout', 'mounts/campus-helicopter-world', 'roadview-layout', 'anime-canal/campus-map',
  'campus-chunk-renderer', 'render-chunk-registry', 'anime-canal/ground-tiles', 'anime-canal/road-plan', 'anime-canal/hall-back', 'anime-canal/gate-front', 'anime-canal/five-front', 'anime-canal/plane-avenue', 'anime-canal/side-lane']);
const OUT = new URL('../src/anime-canal/real-map-data.js', import.meta.url);
const source = JSON.parse(readFileSync(new URL('../data/reality/evidence/surroundings/source.json', import.meta.url), 'utf8'));

const round = v => Math.round(v * 10) / 10;
const at = ([lon, lat]) => { const { x, z } = geoToWorld(lat, lon); return [round(x), round(z)]; };
const pairs = points => points.map(({ x, z }) => [x, z]);
const FRAME = [CAMPUS_FRAME.minX, CAMPUS_FRAME.minZ, CAMPUS_FRAME.minX + CAMPUS_FRAME.width, CAMPUS_FRAME.minZ + CAMPUS_FRAME.depth], RING = [-320, -320, 448, 384];
const inBox = ([x, z], [x0, z0, x1, z1], by = 0) => x >= x0 + by && x <= x1 - by && z >= z0 + by && z <= z1 - by;
/** Repeatable chance: the same place always gives the same number. */
const dice = (x, z, k = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };

// ------------------------------------------------------------------ streets --

// Asphalt and pavement on each side, in campus units. The distance of the mapped
// houses from the middle of the street sets the upper limit; 인하로 and 소성로
// are as wide as the game has them.
const KINDS = ['main', 'road', 'half', 'lane', 'express', 'walk', 'track'];
const NAMED = {
  인하로: ['road', 7, 1.6], 소성로: ['main', 10, 1.7], 독배로: ['main', 9.6, 1.6], 매소홀로: ['main', 10.6, 1.5], 인주대로: ['main', 11.4, 1.6], 인천대로: ['express', 5.6, 0],
  독배로317번길: ['road', 5.6, 1], 매소홀로289번길: ['road', 4.6, .7], 매소홀로290번길: ['road', 5.6, 1], 용오로: ['road', 5.6, 1], 독정이로: ['road', 5.6, 1],
  경인북길: ['lane', 3.4, 0], 경인남길: ['lane', 3.4, 0], 재넘이길: ['lane', 3.4, 0], 한나루로477번길: ['lane', 3, 0],
  인하로47번길: ['lane', 2.8, 0], 인하로67번길: ['lane', 3, 0], 인하로77번길: ['lane', 3, 0], 인하로91번길: ['lane', 2.6, 0]
};
const CLASSED = {
  trunk: ['express', 5.6, 0], secondary: ['main', 9.6, 1.5], tertiary: ['road', 5.6, 1], residential: ['lane', 3, 0], unclassified: ['lane', 3, 0], service: ['lane', 2.8, 0],
  pedestrian: ['walk', 2.4, 0], footway: ['walk', 1.2, 0], track: ['track', 1.6, 0]
};
/** The game's own width for a way it has already. */
const gameWidths = new Map([...CAMPUS_ROADS.map(({ osmWayId, width }) => [`w${osmWayId}`, width]), ...Object.entries(CAMPUS_PATH_WIDTHS).map(([id, width]) => [id.replace('site_', 'w'), width])]);
// Roads of the campus that the game does not have, by way: as wide as their neighbours.
const CAMPUS_WAYS = { w481241675: 3.5, w937727088: 3.5, w481241697: 3.4, w481241715: 3.4, w481241714: 3.2, w481241706: 3.2, w481241712: 3.2, w481241716: 3.2, w481241717: 3.2, w471332807: 2.6 };

// A road and a path up to 2호관 are one path through a grove in the photographs (hall-back.js).
const REPLACED = new Set(['w481241665', 'w1098496332']);
// The short road from the avenue up to the doors of 5호관 is a stair there (five-plan.js).
const STAIRS = new Set(['w481241676']);

function streetOf({ osm, class: kind, part, name = '', oneway, tunnel, line }) {
  // Pavements belong to their street here, and the road under 5호관 is a passage through the house.
  if (part === 'sidewalk' || (tunnel && osm !== 'w481241662') || REPLACED.has(osm)) return null;
  const [look, wide, walk] = kind !== 'footway' && NAMED[name] || CLASSED[kind];
  let row = { name, look, wide, walk };
  if (part === 'link') row = { name, look: 'lane', wide: 3.5, walk: 0 };
  else if (part === 'parking_aisle') row = { name, look: 'lane', wide: 2.6, walk: 0 };
  else if (oneway && look === 'main') row = { name, look: 'half', wide: 5.6, walk: 1.4 };
  if (STAIRS.has(osm)) [row.look, row.wide, row.walk] = CLASSED.footway; else if (gameWidths.has(osm)) row.wide = gameWidths.get(osm); else if (CAMPUS_WAYS[osm]) row.wide = CAMPUS_WAYS[osm];
  return { ...row, osm, oneway: !!oneway, points: line.map(at).filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > .15) };
}

/** Pieces of the same street become one line where they meet, straight on first. */
function joinStreets(rows) {
  const key = p => p.join(), same = s => `${s.name}|${s.look}|${s.wide}|${s.name ? '' : s.osm}`, ends = new Map();
  rows.forEach((s, i) => { for (const last of [false, true]) { const p = last ? s.points.at(-1) : s.points[0], k = `${key(p)}|${same(s)}`; if (!ends.has(k)) ends.set(k, []); ends.get(k).push({ i, last }); } });
  const heading = ({ i, last }) => { const l = rows[i].points, [a, b] = last ? [l.at(-1), l.at(-2)] : [l[0], l[1]]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  const pairsOf = [...ends.values()].flatMap(list => list.flatMap((a, k) => list.slice(k + 1).map(b => { const turn = Math.abs(((heading(a) - heading(b)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); return { a, b, off: Math.PI - turn }; })))
    .filter(({ a, b, off }) => a.i !== b.i && off < 1.2).sort((p, q) => p.off - q.off);
  const next = rows.map(() => ({}));
  for (const { a, b } of pairsOf) if (!(a.last in next[a.i]) && !(b.last in next[b.i])) { next[a.i][a.last] = b; next[b.i][b.last] = a; }
  const done = new Set(), out = [];
  const walk = (i, last) => {                          // from one end of a chain to the other
    let points = [], here = { i, last };
    while (here && !done.has(here.i)) {
      done.add(here.i);
      const line = here.last ? [...rows[here.i].points].reverse() : rows[here.i].points;
      points = points.length ? [...points, ...line.slice(1)] : [...line];
      here = next[here.i][!here.last];
    }
    return points;
  };
  rows.forEach((s, i) => { if (!done.has(i) && (!next[i][false] || !next[i][true])) { const last = !!next[i][false]; out.push({ ...s, points: walk(i, last) }); } });
  rows.forEach((s, i) => { if (!done.has(i)) out.push({ ...s, points: walk(i, false) }); });
  return out;
}

const own = [...campusNavPolylines().map(({ points }) => pairs(points)), ...[...CAMPUS_ROADS, ...BACK_ROADS, ...BACK_APPROACH_ROADS, ...SITE_FEATURES.filter(({ kind }) => kind === 'path')].map(({ vertices }) => pairs(vertices))];
const toLine = (p, line) => line.slice(1).reduce((least, q, i) => Math.min(least, toSegment(p, line[i], q)), Infinity);
/** Whether the game has this line already, as far as a line can be told by its middle. */
function known(points, reach) {
  let all = 0, hit = 0;
  for (let i = 1; i < points.length; i++) { const long = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]), n = Math.max(1, Math.round(long / 2)); for (let k = 0; k <= n; k++) { all++; const p = mix(points[i - 1], points[i], k / n); if (own.some(line => toLine(p, line) < reach)) hit++; } }
  return hit / all > .85;
}
const joined = joinStreets(source.streets.map(streetOf).filter(Boolean)).flatMap(s => clipLine(s.points, RING).map(points => ({ ...s, points: sideWay(lotWay(fiveWay(eastWay(rightWay(points))))).map(p => p.map(round)) }))).filter(({ points }) => lengthOf(points) > 1.5);
// Points where streets meet stay in both lines; the others go where the line is straight without them.
const meets = new Map();
for (const { points } of joined) for (const key of new Set(points.map(String))) meets.set(key, (meets.get(key) ?? 0) + 1);
const lean = points => {
  const out = [points[0]];
  for (let i = 1, from = 0; i < points.length; i++) if (i === points.length - 1 || meets.get(String(points[i])) > 1) { out.push(...simplify(points.slice(from, i + 1), .12).slice(1)); from = i; }
  return out;
};
const streets = joined.map(s => ({ ...s, points: lean(s.points), own: known(s.points, s.look === 'walk' ? 1.6 : .8) }));

// Where the look draws no pavement yet, a real street has to be laid: stretches between two stations of its line.
const campusRoot = new pc.Entity('CampusCoordinateFrame');
campusRoot.setLocalScale(1, 1, -1);
app.root.addChild(campusRoot);
const { base: today } = new CampusChunkRenderer(app, campusRoot, new RenderChunkRegistry());
const surfaceOf = options => { const steps = surfaceSteps(layRoads(collectGround(today), { real: false, ...options })); let step; do step = steps.next(); while (!step.done); return step.value; };
// The sheets of the main gate lie over both ends of 소성로 as well. The street of the open map still ends where the game's own road begins (sosungWestTransition).
const drawn = surfaceOf(), beforeGate = surfaceOf({ gate: false });
const PAVED = new Set([KIND.paving, KIND.asphalt, KIND.plaza, KIND.brick, KIND.setts, KIND.marking, KIND.court]);
const kindAt = ([x, z], { kind } = drawn) => kind[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];
function openOf({ points, wide, look, name }) {
  const ground = name === '소성로' ? beforeGate : drawn;
  const parts = [];
  let s = 0, from = null, last = 0;
  const visit = (p, u, d) => {
    const sides = look === 'walk' ? [0] : [0, -.32, .32], bare = inBox(p, FRAME) && sides.filter(k => { const q = [p[0] - u[1] * k * wide, p[1] + u[0] * k * wide]; return inBox(q, FRAME) && PAVED.has(kindAt(q, ground)); }).length < sides.length / 2;
    if (bare) { from ??= d; last = d; } else if (from !== null) { parts.push([from, last]); from = null; }
  };
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(long / .4));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) visit(mix(a, b, k / n), [(b[0] - a[0]) / long, (b[1] - a[1]) / long], s + long * k / n);
    s += long;
  }
  if (from !== null) parts.push([from, last]);
  const joined = parts.reduce((out, [a, b]) => { if (out.length && a - out.at(-1)[1] < 2) out.at(-1)[1] = b; else out.push([a, b]); return out; }, []);
  return joined.filter(([a, b]) => b - a > 1.2).map(([a, b]) => [round(Math.max(0, a - .5)), round(Math.min(s, b + .5))]);
}
// The way between 인경호 and 학생회관 is a brick walk under planes, and the lane across the western lawns a narrow one between kerbs. The look draws both where photos show them, a little beside these lines.
const LAID = new Set(['w481241661', 'w481241690']);
for (const s of streets) s.open = LAID.has(s.osm) ? [] : openOf(s);

// -------------------------------------------------------- what keeps its place --

const taken = new Places(), lanes = new Places();
const block = (ring, room, line = false) => taken.add(ring, { ring, room, line });
for (const { vertices } of BUILDINGS) block(pairs(vertices), 1.2);
for (const { kind, parts = [], vertices } of FACILITIES) for (const ring of parts.length ? parts : [vertices ?? []]) if (ring.length > 2) block(pairs(ring), kind === 'building' ? 1.2 : .6);
for (const { polygon } of [...MARKET_BUILDINGS, ...CULTURE_BUILDINGS, ...BACK_ALLEY_BLOCKS, ...INTERIOR_BUILDINGS, ...BACK_WEST_BUILDINGS]) block(pairs(polygon), 1);
for (const { polygon, minX, maxX, minZ, maxZ } of OBSTACLES) block(polygon ? pairs(polygon) : [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]], .8);
block(pairs(POND_RING), 1);
{ const { x, z, radius = 4 } = CAMPUS_HELICOPTER_PAD; block([[x - radius, z - radius], [x + radius, z - radius], [x + radius, z + radius], [x - radius, z + radius]], 1); }
// Walking routes keep a way of their own; the alleys the game invented behind the shops do too.
for (const points of [...own, pairs(BACKGATE_TRANSIT_CONNECTOR), pairs(SHUTTLE_ROUTE.stations)]) for (let i = 1; i < points.length; i++) block([points[i - 1], points[i]], 1.5, true);
for (const { vertices, width } of INTERIOR_PATHS) for (let i = 1; i < vertices.length; i++) block(pairs(vertices.slice(i - 1, i + 1)), width / 2 + .3, true);
for (const { points, wide, walk, look } of streets) for (let i = 1; i < points.length; i++) lanes.add([points[i - 1], points[i]], { ring: [points[i - 1], points[i]], room: wide / 2 + walk + (look === 'walk' ? .15 : .3), line: true });

/** How much nearer than allowed a ring comes to something: 0 or less is free. */
const crowds = (ring, places, more = 0) => places.near(ring, 14).reduce((worst, { ring: other, room, line }) => Math.max(worst, room + more - gap(ring, other, { closed: !line })), -Infinity);
const grown = (ring, by) => { const [x, z] = centre(ring); return ring.map(p => [x + (p[0] - x) * by, z + (p[1] - z) * by]); };

// ------------------------------------------------------------------- houses --

const LOOKS = ['villa', 'block', 'school', 'flats', 'tower', 'hall', 'church', 'shed', 'market', 'cafe', 'office', 'strips', 'grey', 'glass', 'bricks',
  'college_main', 'college_1', 'college_2', 'college_3', 'college_4', 'college_5', 'college_6', 'college_7', 'college_10', 'college_slab', 'aviation_school'];
const areas = source.areas.map(({ use, name = '', ring }) => ({ use, name, ring: ring.map(at) }));
const campus = areas.find(({ name, use }) => name === '인하대학교' && use === 'university').ring;
const withinArea = (p, test) => areas.some(a => test(a) && inside(p, a.ring));
const { west, south, step: CELL, columns, rows: cells } = source.green;
const greenAt = ([x, z]) => { const i = Math.floor((x - west) / CELL), j = Math.floor((z - south) / CELL); return i < 0 || j < 0 || i >= columns || j >= cells.length ? 0 : .15 + parseInt(cells[j][i], 16) * .55 / 15; };

// Floors of large houses next to the campus that the source does not name, counted in aerial photographs; and houses on the campus that the game lacks.
const COUNTED = {
  w218017288: ['college_5', 5], w218017289: ['college_main', 5], w218036943: ['college_3', 5], w568420967: ['college_1', 4], w218036946: ['college_2', 4], w218018325: ['college_4', 6], w218040150: ['college_6', 2], w218040082: ['college_7', 4],
  w218041095: ['school', 5], w218041096: ['school', 4], w218018326: ['college_10', 4], w568420973: ['school', 3], w218186243: ['hall', 1], w218086165: ['hall', 2], w218041568: ['aviation_school', 3], w218041567: ['bricks', 4],
  w218042319: ['school', 4], w218085342: ['hall', 2], w528022022: ['church', 3], w905755439: ['block', 3], w475562025: ['church', 3], w217947345: ['market', 4], w1534982816: ['glass', 9], w782271763: ['hall', 2],
  w1098546963: ['strips', 14]
};
const MISSING = { w575176169: ['cafe', 3, 2], w219982954: ['office', 2], w797050851: ['hall', 2] };
/** The same for a house without a number, by its place. */
const SEEN = [[205, -127, ['college_slab', 6]]];
const HOMES = new Set(['apartments', 'residential']);

/** What a house is and how many floors it has, as far as the source does not say. */
function kindOf({ osm, use, floors }, ring, [x, z]) {
  const size = area(ring), chance = dice(x, z), counted = COUNTED[osm] ?? MISSING[osm] ?? SEEN.find(([a, b]) => Math.hypot(a - x, b - z) < 5)?.[2];
  if (counted) return [counted[0], floors ?? counted[1]];
  if (floors > 8) return ['tower', floors];
  if (use === 'apartments') return ['flats', floors ?? (size > 70 ? 5 : 4)];           // 장미아파트: rows only 24 m apart, so five floors
  if (withinArea([x, z], a => a.use === 'school' || a.use === 'university')) return size > 60 ? ['school', floors ?? 4] : ['shed', floors ?? 1 + Math.round(chance)];
  if (use === 'commercial' || use === 'retail' || use === 'public') return ['block', floors ?? (size > 90 ? 3 : 4)];
  if (use === 'church' || use === 'religious') return ['church', floors ?? 3];
  if (x > -10 && x < 112 && z < -160) return ['hall', floors ?? (size > 60 ? 2 : 1)];    // long low sheds and shops in rows south of 소성로
  if (size > 150) return ['hall', floors ?? 2];
  if (size > 48) return ['block', floors ?? 3 + Math.round(chance * 2.4)];
  if (size < 9) return ['shed', floors ?? 1];
  return ['villa', floors ?? (size < 16 ? 1 + Math.round(chance * 1.6) : 2 + Math.round(chance * 2.4))];
}

const houses = [], built = new Places(), count = { mapped: 0, own: 0, shifted: 0, dropped: 0, made: 0 };
const put = house => { houses.push(house); built.add(house.ring, { ring: house.ring, room: 0 }); };
for (const row of source.houses) {
  let ring = simplify(row.ring.map(at).filter((p, i, all) => { const q = all[(i + 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .15; }), .14, true);
  if (ring.length < 3 || area(ring) < 3) continue;
  const middle = centre(ring), near = inBox(middle, FRAME, 1);
  if (!inBox(middle, RING, 1)) continue;
  // The guard's booth and the yards across from the main gate are drawn from photographs (house-gate.js).
  if ((inside(middle, campus) && !MISSING[row.osm]) || inside(middle, YARDS)) { count.own++; continue; }
  if (crowds(ring, built) > -.05 && houses.some(house => gap(ring, house.ring) === 0 && inside(middle, house.ring))) { count.dropped++; continue; }
  // The outlines of the source and the lines of the streets are a little off each other: a house that reaches into a street is drawn smaller.
  const own = taken.near(ring).some(({ ring: other, line }) => !line && other.length > 2 && inside(middle, other));
  if (own) { count.own++; continue; }
  let scale = 1;
  while (scale > .6 && Math.max(crowds(grown(ring, scale), lanes), near ? crowds(grown(ring, scale), taken, MISSING[row.osm] ? -.7 : 0) : -1) > 0) scale -= .04;
  if (scale <= .6) { count.dropped++; continue; }
  if (scale < 1) { ring = grown(ring, scale).map(p => p.map(round)); count.shifted++; }
  const [look, floors] = kindOf(row, ring, middle);
  if (signedArea(ring) < 0) ring.reverse();
  put({ ring, look, floors, high: row.height ?? 0, near, made: false, facing: MISSING[row.osm]?.[2] });   // the café looks at the avenue, not at the lane beside it
  count.mapped++;
}

{ const ring = NEIGHBOUR.ring.map(p => [...p]); if (signedArea(ring) < 0) ring.reverse(); put({ ring, look: NEIGHBOUR.look, floors: NEIGHBOUR.floors, high: NEIGHBOUR.high, near: true, made: false }); }

// Old quarters between the mapped houses: rows of small lots along the streets.
const FREE = new Set(['park', 'wood', 'forest', 'pitch', 'school', 'university', 'construction', 'retail', 'parking', 'plaza', 'water', 'pond', 'playground', 'hospital']);
const settled = p => inBox(p, RING, 3) && !withinArea(p, a => FREE.has(a.use) || (HOMES.has(a.use) && a.name)) && greenAt(p) < .40;
// Fields, building sites and the grounds of tall blocks that the source leaves without a mark, seen from above.
const EMPTY = [[[-192, -192], [-120, -192], [-120, -100], [-192, -100]], [[-320, -320], [-120, -320], [-120, -30], [-320, -30]], [[150, -320], [448, -320], [448, -195], [270, -195], [150, -195]], [[100, -195], [330, -195], [330, 75], [100, 75]], [[-192, -30], [-100, -30], [-20, 160], [-192, 140]]];
for (const row of [0, 1]) for (const { points, wide, walk, look } of streets) {
  if (look !== 'lane' && look !== 'road') continue;
  for (const side of [-1, 1]) for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], v = [u[1] * side, -u[0] * side];
    for (let s = .8; s < long - 4;) {
      const place = (d, out) => [a[0] + u[0] * d + v[0] * out, a[1] + u[1] * d + v[1] * out], chance = k => dice(a[0] + s, a[1] + side * 3 + row * 7, k);
      const front = 4.6 + chance(1) * 2.8, deep = 4.4 + chance(2) * 2.2, from = wide / 2 + walk + .5 + chance(3) * .5 + row * (6.6 + chance(4) * 1.2);
      const ring = [place(s, from), place(s + front, from), place(s + front, from + deep), place(s, from + deep)].map(p => p.map(round)), middle = centre(ring);
      s += front + .5 + chance(5) * .7;
      if (chance(6) < .06 || !settled(middle) || EMPTY.some(field => inside(middle, field)) || crowds(ring, lanes) > 0 || crowds(ring, built, .55) > 0 || (inBox(middle, FRAME, -8) && crowds(ring, taken) > 0)) continue;
      if (signedArea(ring) < 0) ring.reverse();
      put({ ring, look: 'villa', floors: 1 + Math.round(.6 + chance(7) * 2.8), high: 0, near: inBox(middle, FRAME, 1), made: true });
      count.made++;
    }
  }
}

// A house looks at the nearest street, with a side wide enough for a door. Where many people pass, there are shops.
const passed = new Places(), WALKED = new Set(['main', 'road', 'half']);
for (const { points, wide, walk, look } of streets) if (look !== 'express' && look !== 'walk') for (let i = 1; i < points.length; i++) passed.add([points[i - 1], points[i]], { a: points[i - 1], b: points[i], edge: wide / 2 + walk, main: WALKED.has(look) });
for (const house of houses) if (house.near) {
  const { ring } = house;
  let best = { cost: Infinity, index: 0, far: Infinity, main: false };
  ring.forEach((a, index) => {
    const b = ring[(index + 1) % ring.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [(b[1] - a[1]) / long, (a[0] - b[0]) / long], m = mix(a, b, .5), p = [m[0] + out[0] * .3, m[1] + out[1] * .3];
    for (const street of passed.near([m], 30)) {
      const far = toSegment(p, street.a, street.b) - street.edge, turned = toSegment([m[0] + out[0] * 1.3, m[1] + out[1] * 1.3], street.a, street.b) - street.edge < far - .5;
      const cost = far + (long < 2.5 ? 9 : 0) + (turned ? 0 : 7) - Math.min(long, 12) * .12 - (street.main ? 2.5 : 0);
      if (cost < best.cost) best = { cost, index, far, main: street.main };
    }
  });
  if (best.cost === Infinity) best.index = ring.reduce((k, p, i) => { const long = j => { const q = ring[(j + 1) % ring.length]; return Math.hypot(q[0] - ring[j][0], q[1] - ring[j][1]); }; return long(i) > long(k) ? i : k; }, 0);
  house.front = house.facing ?? best.index;
  house.busy = best.main && best.far < 5;
}

// Beyond the frame a house is a box, or one box per wing.
/** A far house has no walls to bump into: what reaches to where people walk is cut off along the side that loses least. */
function heldBack(box) {
  const sides = [[-1, 0, -(WORLD_BOUNDS.minX - .6)], [1, 0, WORLD_BOUNDS.maxX + .6], [0, -1, -(WORLD_BOUNDS.minZ - .6)], [0, 1, WORLD_BOUNDS.maxZ + .6]], [ux, uz] = box.along;
  for (;;) {
    // How deep a corner lies inside, along the shortest way out.
    const deepest = cornersOf(box).map(p => ({ p, ...sides.map(([nx, nz, edge]) => ({ nx, nz, deep: edge - p[0] * nx - p[1] * nz })).reduce((a, b) => a.deep < b.deep ? a : b) })).reduce((a, b) => a.deep > b.deep ? a : b);
    if (deepest.deep < .01) return box;
    const { p, nx, nz, deep } = deepest, cuts = [['wide', ux, uz], ['deep', -uz, ux]].map(([size, ax, az]) => {
      const side = Math.sign((p[0] - box.x) * ax + (p[1] - box.z) * az), gain = -side * (ax * nx + az * nz);
      return { size, x: ax * side, z: az * side, cut: gain > .05 ? deep / gain : Infinity };
    }).reduce((a, b) => a.cut < b.cut ? a : b);
    box = { ...box, x: box.x - cuts.x * cuts.cut / 2, z: box.z - cuts.z * cuts.cut / 2, [cuts.size]: box[cuts.size] - cuts.cut };
    if (box[cuts.size] < 2) return null;
  }
}
const town = houses.filter(({ near }) => !near).flatMap(({ ring, look, floors, high, made }) => boxesOf(ring).map(heldBack).filter(Boolean).map(box => ({ ...box, look, floors, high, made })));

// ---------------------------------------------------------- greens and names --

const greens = source.greens.map(({ ring }) => ring.map(at)).concat(areas.filter(({ use, ring }) => ['park', 'wood'].includes(use) && !inside(centre(ring), campus) && greenAt(centre(ring)) > .44).map(({ ring }) => ring))
  .map(ring => { const [x0, z0, x1, z1] = boundsOf(ring); let sum = 0, n = 0; for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) if (inside([x, z], ring)) { sum += greenAt([x, z]); n++; } return { ring: simplify(ring, .3, true), dense: n ? sum / n : greenAt(centre(ring)) }; })
  .filter(({ ring }) => ring.length > 2 && area(ring) > 12);
const grounds = areas.filter(({ use, ring }) => ['pitch', 'parking', 'school', 'university', 'construction', 'residential', 'retail', 'playground'].includes(use) && !(inBox(centre(ring), FRAME) && use !== 'university' && PAVED.has(kindAt(centre(ring))))).map(({ use, name, ring }) => ({ use, name, ring: simplify(ring, .2, true) })).filter(({ ring }) => ring.length > 2);

// Trees beyond the frame: woods where the satellite sees green, rows along the large streets, a few in the yards.
const TREES = ['copse', 'street', 'yard'], trees = [], grown2 = new Places();
const plant = (kind, p, room, apart) => {
  if (!inBox(p, RING, 4) || inBox(p, FRAME, -2) || grown2.near([p], apart).some(({ q }) => Math.hypot(q[0] - p[0], q[1] - p[1]) < apart)) return;
  const spot = [[p[0] - .1, p[1] - .1], [p[0] + .1, p[1] - .1], [p[0], p[1] + .1]];
  if (crowds(spot, built, room) > 0 || (kind !== 'street' && crowds(spot, lanes, room * .6) > 0)) return;
  trees.push([TREES.indexOf(kind), ...p.map(v => Math.round(v * 10))]);
  grown2.add([p], { q: p });
};
for (const { points, wide, walk, look } of streets) if (walk >= 1 && look !== 'lane') for (const side of [-1, 1]) for (let i = 1; i < points.length; i++) {
  const [a, b] = [points[i - 1], points[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  for (let s = 5; s < long; s += 11) { const p = mix(a, b, s / long), q = [p[0] + u[1] * side * (wide / 2 + .7), p[1] - u[0] * side * (wide / 2 + .7)]; if (streets.every(other => other.points === points || toLine(q, other.points) > other.wide / 2 + .4)) plant('street', q, .8, 6); }
}
for (const { ring, dense } of greens) {
  const [x0, z0, x1, z1] = boundsOf(ring), gap = dense > .56 || dense === 0 ? 10.5 : 14;
  for (let x = x0 + 3; x < x1; x += gap) for (let z = z0 + 3; z < z1; z += gap) { const p = [x + (dice(x, z, 1) - .5) * gap * .6, z + (dice(x, z, 2) - .5) * gap * .6]; if (inside(p, ring)) plant('copse', p, 2.6, 7.5); }
}
for (let x = RING[0] + 8; x < RING[2]; x += 19) for (let z = RING[1] + 8; z < RING[3]; z += 19) if (dice(x, z, 3) < .7) plant('yard', [x + (dice(x, z, 4) - .5) * 14, z + (dice(x, z, 5) - .5) * 14], 1.1, 5);

// Far out one cell in four is enough.
const half = Array.from({ length: cells.length / 2 }, (_, j) => Array.from({ length: columns / 2 }, (_, i) => Math.round([0, 1].flatMap(b => [0, 1].map(a => parseInt(cells[j * 2 + b][i * 2 + a], 16))).reduce((sum, v) => sum + v) / 4).toString(16)).join(''));

// --------------------------------------------------------------- the module --

const names = [...new Set(streets.map(({ name }) => name))].sort((a, b) => a.localeCompare(b, 'ko'));
const steps = points => { let [x, z] = [0, 0]; return points.flatMap(p => { const [u, v] = [Math.round(p[0] * 10), Math.round(p[1] * 10)], out = [u - x, v - z]; [x, z] = [u, v]; return out; }); };
// Whole numbers as words of letters, five bits each, the lowest first: the sixth bit tells that the number goes on, its last bit is the sign.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const wordOf = n => { let rest = n < 0 ? 1 - 2 * n : 2 * n, word = ''; do { word += LETTERS[rest & 31 | (rest > 31 ? 32 : 0)]; rest >>>= 5; } while (rest); return word; };
/** Rows of numbers as text; the place in column `at` counts from the one in the row before. */
const rowsOf = (list, at = -1) => {
  let from = [0, 0];
  return `'${list.map(row => { const place = [row[at], row[at + 1]], own = at < 0 ? row : row.with(at, place[0] - from[0]).with(at + 1, place[1] - from[1]); from = place; if (!own.every(Number.isInteger)) throw new Error(`${row}: whole numbers only`); return own.map(wordOf).join(''); }).join(' ')}'`;
};
const used = [...new Set(grounds.map(({ use }) => use))];
const text = `// Written by scripts/bake-anime-real-map.mjs from data/reality/evidence/surroundings/source.json; do not edit by hand.
// Streets, areas and named houses © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright), by way of Overture Maps ${/release (\S+)/.exec(source.source)[1]}.
// Other house outlines: East Asian building dataset, Shi et al., CC BY 4.0 (https://doi.org/10.5281/zenodo.8174931).
// Greens: contains modified Copernicus Sentinel data 2026. Widths, most floors and rows with a 1 behind the floors are estimates.
// Lines are tenths of a campus unit, every point counted from the one before it. The rows are whole numbers in letters: see real-map.js.
export const REAL_MAP = Object.freeze({
  names: ${JSON.stringify(names)},
  kinds: ${JSON.stringify(KINDS)},
  looks: ${JSON.stringify(LOOKS)},
  uses: ${JSON.stringify(used)},
  // name, kind, width and pavement in tenths, 1 where the game has the street already; how many stretches the look lays, from and to; the line
  streets: ${rowsOf(streets.map(s => [names.indexOf(s.name), KINDS.indexOf(s.look), Math.round(s.wide * 10), Math.round(s.walk * 10), +s.own, s.open.length, ...s.open.flat().map(d => Math.round(d * 10)), ...steps(s.points)]))},
  // look, floors, height in metres where it is known, 1 where it is made up, the side that faces the street, 1 where many people pass it; the outline
  houses: ${rowsOf(houses.filter(({ near }) => near).map(h => [LOOKS.indexOf(h.look), h.floors, h.high, +h.made, h.front, +h.busy, ...steps(h.ring)]), 6)},
  // look, floors, height, made up; middle, sizes in tenths, direction of the longer side in degrees
  town: ${rowsOf(town.map(t => [LOOKS.indexOf(t.look), t.floors, t.high, +t.made, Math.round(t.x * 10), Math.round(t.z * 10), Math.round(t.wide * 10), Math.round(t.deep * 10), Math.round((Math.atan2(t.along[1], t.along[0]) * 180 / Math.PI + 360) % 180)]), 4)},
  // how dense in hundredths; the outline
  greens: ${rowsOf(greens.map(({ ring, dense }) => [Math.round(dense * 100), ...steps(ring)]), 1)},
  treeKinds: ${JSON.stringify(TREES)},
  // trees beyond the frame: kind and place
  trees: ${rowsOf(trees, 1)},
  // use; the outline
  grounds: ${rowsOf(grounds.map(({ use, ring }) => [used.indexOf(use), ...steps(ring)]), 1)},
  // greenness of the land, one hexadecimal digit per cell from .15 to .70
  green: { west: ${west}, south: ${south}, step: ${CELL * 2}, columns: ${columns / 2}, rows: ${JSON.stringify(half)} }
});
`;
console.log(JSON.stringify({ ...count, streets: streets.length, near: houses.filter(({ near }) => near).length, town: town.length, greens: greens.length, trees: trees.length, bytes: text.length }));
if (process.env.REAL_DUMP) writeFileSync(process.env.REAL_DUMP, JSON.stringify({ streets, houses, town: town.map(t => ({ ...t, ring: cornersOf(t) })), greens, grounds, game: taken.near([[-400, -400], [500, 500]]).map(({ ring }) => ring) }));
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('real-map-data.js does not match its source: run scripts/bake-anime-real-map.mjs'); process.exit(1); }
} else writeFileSync(OUT, text);
process.exit(0);
