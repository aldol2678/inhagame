// Plants the campus of the anime look: node scripts/bake-anime-plants.mjs [--check]
//
// The tables (anime-plant-tables.mjs) say what grows roughly where. This script
// knows the campus of the game: it draws the ground on the engine's null device
// and keeps every trunk off roads, paths, walking routes, doorsteps, benches,
// lamps and walls. No plant gets a collider; the game itself is not changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { nullApp } from '../tests/helpers/anime-canal-app.mjs';
import { KEEP_CLEAR, plantTables } from './anime-plant-tables.mjs';
import { peoplesWays } from './anime-peoples-ways.mjs';

const { pc, app } = await nullApp();
const load = async names => Object.assign({}, ...await Promise.all(names.map(name => import(`../src/${name}.js`))));
const {
  MATCHING_TREE, SITE_FEATURES, BUILDINGS, CAMPUS_ROADS, BACK_ROADS, BACK_TREES, BACK_FURNITURE, BACK_FURNITURE_WALLS, BACK_ROADSIDE_ASSETS, NORTH_LANES, FIVE_FRONT_TREES, GATE_DORM_CORRIDORS,
  GARDEN_TREES, OBSTACLES, WORLD_BOUNDS, roadviewGroundHeight, campusReliefHeight, hallPoint, pondSeatTrees, pondBankTrees, campusNavPolylines, CampusChunkRenderer, RenderChunkRegistry, MAIN_HALL_APPROACH, HALL_BANK, LIBRARY_RING, frontSolids, isOldFront, keptSolids, gardenSolids, lawSolids, movedSolids, aircraftSolids, rearSolids, backSolids, studentSolids, towerSolids, standSolids, westSolids, eastSolids, gateSolids, hillWalk, placed,
  KIND, collectGround, layRoads, CAMPUS_FRAME, CAMPUS_MAP, surfaceSteps, insideRing, campusLamps, buildingOutlines, PLANT_SHAPES, HEDGE_LENGTH, cloudsOf, unpackPlants, growPlants, paintCampusMap, POND_RING, realMap, sosungWestTransition, CORE, INKYUNG_NORTH_SHORE, SHORE_WALK, loadLiftField
} = await load(['matching-tree-layout', 'basic-campus', 'campus-road-layout', 'back-gate-layout', 'back-furniture-layout', 'back-roadside-layout', 'north-campus-layout', 'main-gate-road-layout',
  'library-garden-layout', 'campus-layout', 'roadview-layout', 'campus-relief', 'main-hall-approach', 'navigation/campus-navigation', 'campus-chunk-renderer', 'render-chunk-registry',
  'anime-canal/hall-front', 'anime-canal/library-frame', 'anime-canal/library-front', 'anime-canal/library-garden', 'anime-canal/law-front', 'anime-canal/placed-houses', 'anime-canal/aircraft', 'anime-canal/hall-back', 'anime-canal/student-front', 'anime-canal/tower-square', 'anime-canal/gate-front', 'anime-canal/north-stand', 'anime-canal/stadium-west', 'anime-canal/five-east', 'anime-canal/raised-ground', 'anime-canal/solids', 'anime-canal/ground-tiles', 'anime-canal/road-plan', 'anime-canal/campus-map', 'anime-canal/building-outlines', 'anime-canal/plant-shapes', 'anime-canal/plant-list', 'anime-canal/real-map', 'anime-canal/campus-ways', 'anime-canal/lift', 'inkyung-north-shore-layout']);
const { packPlants } = await import('./anime-packing.mjs'), { WALK_SHAPE } = await import('../src/player-dimensions.js'), OUT = new URL('../src/anime-canal/plant-data.js', import.meta.url);

// ------------------------------------------------------- what the game has --

const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), steps = surfaceSteps(layRoads(collectGround(base), {westSosung:false}));
let surface;
do surface = steps.next(); while (!surface.done);
const { kind: kinds } = surface.value, { columns, rows, step } = CAMPUS_MAP, { minX, minZ } = CAMPUS_FRAME;
const kindAt = (x, z) => {
  const i = Math.floor((x - minX) / step), j = Math.floor((z - minZ) / step);
  return i < 0 || j < 0 || i >= columns || j >= rows ? 255 : kinds[j * columns + i];
};
const segment = (x, z, a, b) => {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
const toRing = (x, z, ring) => insideRing(x, z, ring) ? 0 : ring.reduce((least, p, i) => Math.min(least, segment(x, z, ring[(i || ring.length) - 1], p)), Infinity);

/** The separate pieces of one of today's meshes: where each stands and how wide it is. */
function piecesOf(name) {
  const positions = [], indices = [], root = [];
  base.findByName(name).render.meshInstances[0].mesh.getPositions(positions);
  base.findByName(name).render.meshInstances[0].mesh.getIndices(indices);
  const find = i => { while (root[i] !== i) i = root[i]; return i; }, seen = new Map();
  for (let i = 0; i < positions.length / 3; i++) {
    const key = [0, 1, 2].map(k => positions[i * 3 + k].toFixed(3)).join();
    root[i] = seen.get(key) ?? i;
    seen.set(key, root[i]);
  }
  for (let t = 0; t < indices.length; t += 3) for (const other of [indices[t + 1], indices[t + 2]]) root[find(other)] = find(indices[t]);
  const pieces = new Map();
  for (const i of indices) {
    const box = pieces.get(find(i)) ?? { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }, x = positions[i * 3], z = positions[i * 3 + 2];
    pieces.set(find(i), { minX: Math.min(box.minX, x), maxX: Math.max(box.maxX, x), minZ: Math.min(box.minZ, z), maxZ: Math.max(box.maxZ, z) });
  }
  return [...pieces.values()].map(b => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, radius: Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2 }));
}

/** Things on a coarse grid, so a question only looks at its neighbours. */
function nearby(entries, reach) {
  const CELL = 8, cells = new Map();
  for (const entry of entries) {
    const xs = entry.points.map(p => p.x), zs = entry.points.map(p => p.z);
    for (let i = Math.floor((Math.min(...xs) - reach) / CELL); i <= Math.floor((Math.max(...xs) + reach) / CELL); i++)
      for (let j = Math.floor((Math.min(...zs) - reach) / CELL); j <= Math.floor((Math.max(...zs) + reach) / CELL); j++) {
        const key = `${i},${j}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(entry);
      }
  }
  return (x, z) => cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
}
// The little houses in the yards across from the main gate are walls to a tree as well.
const walls = nearby([...buildingOutlines().map(({ ring }) => ring), ...gateSolids().filter(({ maxY }) => maxY > 2.5).map(({ polygon }) => polygon)].map(points => ({ points })), 4);
const obstacles = nearby([...keptSolids(OBSTACLES), ...frontSolids(), ...gardenSolids(), ...movedSolids(), ...lawSolids(), ...aircraftSolids(), ...rearSolids(), ...backSolids(), ...towerSolids(), ...standSolids(), ...westSolids(), ...eastSolids(), ...gateSolids(), ...studentSolids().filter(({ minY }) => minY < 2)].map(({ id, polygon, minX: a, maxX: b, minZ: c, maxZ: d }) => ({ id, points: polygon ?? [{ x: a, z: c }, { x: b, z: c }, { x: b, z: d }, { x: a, z: d }] })), 2);
// The walk along the northern shore of 인경호 lies nearer to the water here than in the game.
const routes = nearby([...campusNavPolylines().filter(({ id }) => id !== INKYUNG_NORTH_SHORE.id), { points: SHORE_WALK }].flatMap(({ points }) => points.slice(1).map((p, i) => ({ points: [points[i], p].map(q => Array.isArray(q) ? { x: q[0], z: q[1] } : q) }))), 2);
const posts = campusLamps().map(lamp => lamp.center ?? lamp.head);

// ------------------------------------------------------------ the rules -----

const LOW = new Set(['ball', 'hedge', 'clump', 'stones']), LONG = new Map([['hedge', HEDGE_LENGTH / 2], ['stones', .7]]), SOFT = new Set([KIND.grass, KIND.soil]), SLABS = new Set([KIND.grass, KIND.soil, KIND.paving]), ROAD = new Set([KIND.asphalt, KIND.marking]);
const rules = {
  ball: { foot: .46, wall: .55, route: .85, thing: .4, lamp: .7 }, hedge: { foot: .22, wall: .3, route: 1.1, thing: .2, lamp: .4 }, clump: { foot: .8, wall: 1.3, route: 1.3, thing: .7, lamp: 1 },
  stones: { foot: .34, wall: .6, route: .9, thing: .4, lamp: .5 }
};
const TREE = { foot: .55, wall: 1.5, route: 1.15, thing: .5, lamp: 1.1 };
const reachOf = ({ kind, size }) => PLANT_SHAPES[kind].crown.radius * size;

/** Leaves below the roof of a car that reach over a road. */
const inTheWay = plant => cloudsOf(plant).some(({ x, y, z, r, v }) => y - v < .8 && Array.from({ length: 8 }, (_, k) => k * Math.PI / 4)
  .some(a => ROAD.has(kindAt(x + Math.cos(a) * (r + .25), z + Math.sin(a) * (r + .25)))));

/** Why a plant may not stand here, or null. */
function trouble(plant, { tight = false, paved = false, slit = false, inset = null, foot = (rules[plant.kind] ?? TREE).foot, route = (rules[plant.kind] ?? TREE).route } = {}) {
  const { kind, size, x, z, yaw } = plant, { wall, thing, lamp } = rules[kind] ?? TREE, low = LOW.has(kind);
  if (x < minX + 1 || x > minX + CAMPUS_FRAME.width - 1 || z < minZ + 1 || z > minZ + CAMPUS_FRAME.depth - 1) return 'outside';
  const spread = (LONG.get(kind) ?? 0) * (kind === 'hedge' ? 1 : size), ends = spread ? [-1, 0, 1].map(s => [x + Math.cos(yaw) * spread * s, z + Math.sin(yaw) * spread * s]) : [[x, z]];
  for (const [px, pz] of ends) {
    if (!paved) for (let k = 0; k < 9; k++) {
      const a = k * Math.PI / 4, r = k < 8 ? foot * (low ? size : 1) : 0;
      if (!(slit ? SLABS : SOFT).has(kindAt(px + Math.cos(a) * r, pz + Math.sin(a) * r))) return 'ground';
    }
    const crown = low ? 0 : reachOf(plant) * .55;
    if (walls(px, pz).some(({ points }) => toRing(px, pz, points) < Math.max(wall, crown))) return 'wall';
    if (obstacles(px, pz).some(({ points }) => toRing(px, pz, points) < thing)) return 'thing';
    if (routes(px, pz).some(({ points: [a, b] }) => segment(px, pz, a, b) < route)) return 'route';
    if (posts.some(p => Math.hypot(p.x - px, p.z - pz) < lamp)) return 'lamp';
    if (KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(cx - px, cz - pz) < (low ? r * .5 : r))) return 'clear';
  }
  if (!['ball', 'hedge', 'stones'].includes(kind) && inTheWay(plant)) return 'road';
  if (inset && toEdge(x, z, inset.ring) < inset.by) return 'edge';
  if (!tight && planted.near(x, z).some(other => {
    const both = LOW.has(kind) === LOW.has(other.kind), d = Math.hypot(other.x - x, other.z - z);
    return d < (both ? (reachOf(plant) + reachOf(other)) * (low ? .92 : .60) : LOW.has(kind) || LOW.has(other.kind) ? .95 : .8);
  })) return 'crowded';
  return null;
}
const toEdge = (x, z, ring) => ring.reduce((least, p, i) => Math.min(least, segment(x, z, ring[(i || ring.length) - 1], p)), Infinity);

const planted = {
  all: [], cells: new Map(),
  add(plant) { this.all.push(plant); const key = `${Math.floor(plant.x / 8)},${Math.floor(plant.z / 8)}`; if (!this.cells.has(key)) this.cells.set(key, []); this.cells.get(key).push(plant); },
  near(x, z) { const i = Math.floor(x / 8), j = Math.floor(z / 8), out = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...this.cells.get(`${i + a},${j + b}`) ?? []); return out; }
};

// ------------------------------------------------------------ laying out -----

// Every line of the tables draws its own numbers, so a change to one leaves all others as they are.
let seed = 0;
const sow = (...line) => { seed = 20261223; for (const c of JSON.stringify(line)) seed = Math.imul(seed ^ c.codePointAt(0), 16777619); };
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const parse = mix => mix.split(' ').map(entry => { const [, kind, colour, weight = 1] = /^(\w+):(\w+)(?:\*(\d+))?$/.exec(entry); return { kind, colour, weight: +weight }; });
const choose = mix => { let r = random() * mix.reduce((sum, m) => sum + m.weight, 0); return mix.find(m => (r -= m.weight) < 0) ?? mix[0]; };
const between = ([a, b]) => a + (b - a) * random();
const grown = (mix, size, place) => {
  const { kind, colour } = choose(mix);
  return { kind, colour, size: LOW.has(kind) && kind !== 'stones' && size[1] < .8 ? between(size) + .42 : between(size), yaw: random() * Math.PI * 2, ...place };
};

/** Points along a line at the given distances, moved sideways by `offset` (plus = left), with the direction there. */
function stationsOf(points, offset, distances) {
  const out = [];
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], long = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / long, uz = (b.z - a.z) / long;
    for (const d of distances) if (d >= gone && d < gone + long) out.push({ x: a.x + ux * (d - gone) - uz * offset, z: a.z + uz * (d - gone) + ux * offset, ux, uz });
    gone += long;
  }
  return out;
}
const lengthOf = points => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.z - points[i].z), 0);

const straight = frame => [frame.at(0), frame.at(frame.length)];
const roads = new Map([
  ...SITE_FEATURES.map(({ id, vertices }) => [id, vertices]), ...CAMPUS_ROADS.map(({ id, vertices }) => [id, vertices]),
  ...BACK_ROADS.map(({ osmWayId, vertices }) => [`back_${osmWayId}`, vertices]), ...NORTH_LANES.map(({ id, frame }) => [id, straight(frame)]),
  ...GATE_DORM_CORRIDORS.map(({ id, vertices }) => [id, vertices])
]);
const lineOf = ({ road, from = 0, to = Infinity, line, edge, building }) => {
  if (line) return line;
  if (edge || building) return [...(edge ?? building), (edge ?? building)[0]];
  const all = roads.get(road);
  if (!all) throw Error(`No road ${road}`);
  if (Number.isInteger(from) && (to === Infinity || Number.isInteger(to))) return all.slice(from, to === Infinity ? undefined : to + 1);
  const [a, b] = [all[0], all.at(-1)], on = t => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  return [on(from), on(Math.min(1, to))];
};
const ringArea = ring => ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]; return sum + p.x * q.z - q.x * p.z; }, 0) / 2;
const outlineOf = id => placed(id)?.rings[0] ?? (id === 'bldg_jungseok' ? LIBRARY_RING : BUILDINGS.find(b => b.id === id).vertices);
/** Rings counter-clockwise, so plus is inside a lawn and minus is outside a house. */
const turned = ring => ringArea(ring) > 0 ? ring : [...ring].reverse();

const points = line => line.map(([x, z]) => ({ x, z })), real = realMap();
const tables = plantTables({
  // The lawns in the middle of the campus have tables of their own.
  core: points(CORE),
  // As far as anybody can walk.
  walked: points([[WORLD_BOUNDS.minX, WORLD_BOUNDS.minZ], [WORLD_BOUNDS.maxX, WORLD_BOUNDS.minZ], [WORLD_BOUNDS.maxX, WORLD_BOUNDS.maxZ], [WORLD_BOUNDS.minX, WORLD_BOUNDS.maxZ]]),
  greens: real.greens.map(({ ring, dense }) => ({ dense, ring: points(ring) })),
  streets: real.streets.filter(({ kind, walk }) => (kind === 'main' || kind === 'half') && walk > 1).map(({ name, wide, points: line }) => ({ name, line: points(line), out: wide / 2 + .62 })),
  lawn: id => turned(SITE_FEATURES.find(f => f.id === id)?.vertices ?? placed(id).rings[0]), building: id => turned(outlineOf(id)),
  shore: {
    matching: [{ ...MATCHING_TREE.center, yaw: Math.atan2(MATCHING_TREE.axis.z, MATCHING_TREE.axis.x) }], seats: pondSeatTrees().map(({ center }) => center), bank: pondBankTrees(), back: BACK_TREES, garden: GARDEN_TREES.filter(tree => !isOldFront(tree)), fiveFront: FIVE_FRONT_TREES,
    ring: POND_RING, street: BACK_ROADSIDE_ASSETS.filter(({ kind }) => kind === 'tree').map(({ center }) => center), belt: BACK_FURNITURE.filter(({ kind }) => kind === 'tree').map(({ center }) => center),
    planters: BACK_FURNITURE.filter(({ kind }) => kind === 'planter').map(({ center }) => center),
    hedges: BACK_FURNITURE_WALLS.filter(({ kind }) => kind === 'hedge').map(({ center, frame }) => { const a = frame.at(0), b = frame.at(1); return { x: center.x, z: center.z, yaw: Math.atan2(b.z - a.z, b.x - a.x) }; })
  }
});
const report = new Map(), note = (name, why) => { const row = report.get(name) ?? {}; row[why] = (row[why] ?? 0) + 1; report.set(name, row); };

// First what is exact, then rows, then groves in what is left.
for (const [name, mix, grow = 1] of tables.swaps) for (const [i, { x, z, radius }] of piecesOf(name).entries()) {
  if (!i) sow(name);
  if (planted.near(x, z).some(other => Math.hypot(other.x - x, other.z - z) < .08)) { note(`swap ${name}`, 'twice'); continue; }   // one shrub in two colours
  const options = parse(mix), { kind, colour } = options[i % options.length];
  planted.add({ exact: true, kind, colour, x, z, size: radius / PLANT_SHAPES[kind].crown.radius * grow, yaw: random() * Math.PI * 2 });
  note(`swap ${name}`, 'ok');
}
for (const { mix, places, size, exact = false, tight = false, paved = false, foot, route } of tables.singles) for (const [i, place] of places.entries()) {
  if (!i) sow(mix, places);
  const options = parse(mix), pick = exact ? { ...options[i % options.length], weight: 1 } : null;
  const plant = grown(pick ? [pick] : options, size, place.yaw === undefined ? { x: place.x, z: place.z } : place), why = !exact ? trouble(plant, { tight, paved, foot, route }) : plant.kind === 'hedge' && inTheWay(plant) ? 'road' : null;
  if (why) { note(`single ${mix.slice(0, 40)}`, why); continue; }
  planted.add({ ...plant, exact }); note(`single ${mix.slice(0, 40)}`, 'ok');
}
for (const { mix, along, offset, gap, size, start = gap / 2, tight = false, paved = false, slit = false, foot, route, stations } of tables.rows) {
  sow(mix, along, offset);
  const options = parse(mix), line = lineOf(along), wide = Array.isArray(offset) ? offset : [offset, offset], hedge = LONG.has(options[0].kind), name = `row ${along.road ?? ''} ${mix.slice(0, 32)} ${offset}`;
  const places = stations ?? Array.from({ length: Math.max(0, Math.ceil((lengthOf(line) - start) / gap)) }, (_, i) => start + i * gap);
  const lanes = [0, .2, .4, .6, .8, 1].map(t => stationsOf(line, wide[0] + (wide[1] - wide[0]) * t, places));
  lanes[0].forEach((_, i) => {
    const own = grown(options, size, {}), slip = hedge || stations ? 0 : (random() - .5) * gap * .22;
    let why = null;
    for (const lane of lanes) {
      const p = lane[i];
      if (!p) continue;
      const plant = { ...own, x: p.x + p.ux * slip, z: p.z + p.uz * slip, yaw: hedge ? Math.atan2(p.uz, p.ux) : own.yaw };
      const now = trouble(plant, { tight, paved, slit, foot, route });
      if (!now) { planted.add(plant); note(name, 'ok'); return; }
      why ??= now;
    }
    note(name, why);
  });
}
for (const { mix, ring, gap, size, inset = 0, clear = 0, outside = [] } of tables.groves) {
  sow(mix, ring);
  const options = parse(mix), own = [], area = Math.abs(ringArea(ring)), xs = ring.map(p => p.x), zs = ring.map(p => p.z), name = `grove ${mix.slice(0, 40)}`;
  for (let n = Math.ceil(area / (gap * gap) * 14); n > 0; n--) {
    const x = between([Math.min(...xs), Math.max(...xs)]), z = between([Math.min(...zs), Math.max(...zs)]);
    if (!insideRing(x, z, ring) || outside.some(place => insideRing(x, z, place)) || own.some(p => Math.hypot(p.x - x, p.z - z) < gap * (.86 + random() * .3))) continue;
    if (clear && planted.near(x, z).some(p => !own.includes(p) && !LOW.has(p.kind) && Math.hypot(p.x - x, p.z - z) < clear)) continue;
    const plant = grown(options, size, { x, z });
    if (trouble(plant, { inset: inset ? { ring, by: inset } : null })) continue;
    own.push(plant); planted.add(plant); note(name, 'ok');
  }
  if (!own.length) note(name, 'none');
}
// Nothing new grows on stairs and terraces, but for those the look draws anew, where the tables say so.
const chosen = new Set(planted.all.filter(plant => plant.exact));
const onSteps = ({ x, z }) => hillWalk(x, z) === null && roadviewGroundHeight(x, z) - campusReliefHeight(x, z) > .04;
planted.all = planted.all.filter(plant => chosen.has(plant) || !onSteps(plant) || (note('on steps', plant.kind), false));
// Neither on the great flights before 본관, between them, nor on its porch.
const onBank = plant => {
  const { u, out } = MAIN_HALL_APPROACH.frame.local(plant), along = u - MAIN_HALL_APPROACH.frame.length / 2, { flights: [west, east], crown, toe } = HALL_BANK;
  return (along > west[0] - 1 && along < east[1] + 1 && out > crown - 1 && out < toe + 1.4) || (Math.abs(along) < 22 && out > 0 && out < 6.7);
};
planted.all = planted.all.filter(plant => !onBank(plant) || (note('on the bank', plant.kind), false));
sow('bank');
for (const { mix, u, out, size, along = false } of tables.bank) {
  const [option] = parse(mix), a = hallPoint(0, 0), b = hallPoint(1, 0);
  planted.add({ ...grown([option], [size, size], hallPoint(u, out)), size, ...along && { yaw: Math.atan2(b.z - a.z, b.x - a.x) } });
}

// ------------------------------------------------- the people of the campus --

// People also cut across open ground, on ways no rule above knows. Nobody walks through a trunk or a shrub: a plant that somebody
// would touch stands aside, as near by as it can, or is left out; shrubs and stones never step out of their bed. A hedge does not step out of its row; people have their gap in it.
const people = await peoplesWays(), BODY = WALK_SHAPE.radius + .05, ASIDE = { ball: 1.2, stones: 1.2, clump: 2.4, hedge: 0 };
const touched = plant => {
  const { kind, size, x, z, yaw } = plant, { crown, trunk } = PLANT_SHAPES[kind], bushy = LOW.has(kind) || crown.low * size < .6;
  if (kind === 'fork') return false;                    // the matching tree of the game: only its leaves are new
  const room = BODY + (kind === 'hedge' ? .22 : kind === 'stones' ? reachOf(plant) : bushy ? reachOf(plant) * .7 : trunk[0][3] * size);
  const feet = kind === 'hedge' ? [-.5, 0, .5].map(s => [x + Math.cos(yaw) * s, z + Math.sin(yaw) * s]) : [[x, z]];
  return people(x, z).some(p => feet.some(([a, b]) => Math.hypot(p.x - a, p.z - b) < room));
};
const stay = [];
for (const plant of planted.all) {
  if (!touched(plant)) { stay.push(plant); continue; }
  const before = [null, trouble(plant, { tight: true })], bed = LOW.has(plant.kind) && SOFT.has(kindAt(plant.x, plant.z)), others = planted.near(plant.x, plant.z).filter(other => other !== plant);
  let aside = null;
  for (let r = .1; !aside && r <= (ASIDE[plant.kind] ?? 1.6); r += .1) for (let k = 0; k < 16 && !aside; k++) {
    const place = { ...plant, x: plant.x + Math.cos(k * Math.PI / 8) * r, z: plant.z + Math.sin(k * Math.PI / 8) * r };
    if (!touched(place) && before.includes(trouble(place, { tight: true })) && (!bed || SOFT.has(kindAt(place.x, place.z))) && !onSteps(place) && !onBank(place)
      && others.every(o => Math.hypot(o.x - place.x, o.z - place.z) >= Math.min(.8, Math.hypot(o.x - plant.x, o.z - plant.z)))) aside = place;
  }
  note('in the way of people', aside ? `${plant.kind} stands aside` : `${plant.kind} left out`);
  if (process.env.PLANT_REPORT > 1) console.log(plant.kind, plant.size.toFixed(2), `(${plant.x.toFixed(1)}, ${plant.z.toFixed(1)})`, aside ? `aside by ${Math.hypot(aside.x - plant.x, aside.z - plant.z).toFixed(1)}` : 'left out');
  if (aside) stay.push(aside);
}
planted.all = stay;

// ------------------------------------------------------------------ writing --

const order = plant => Object.keys(PLANT_SHAPES).indexOf(plant.kind);
const plants = planted.all.sort((a, b) => order(a) - order(b) || Math.floor(a.x / 32) - Math.floor(b.x / 32) || a.z - b.z || a.x - b.x);
// Preserve the historical placement algorithm and every unrelated plant.
// A local road realignment must not reseed the surrounding town's groves.
const transition=sosungWestTransition(realMap().streets.find(s=>s.name==='소성로'));
const current=paintCampusMap(layRoads(collectGround(base)));
const roadAt=(x,z)=>current[(Math.floor((z-minZ)/step)*columns+Math.floor((x-minX)/step))*4];
const adjusted=growPlants(unpackPlants(packPlants(plants)),{groundAt:loadLiftField().heightAt}).filter(plant=>{
  if(!transition||!transition.knots.some(k=>Math.hypot(plant.x-k.point[0],plant.z-k.point[1])<10+plant.radius)) return true;
  if(roadAt(plant.x,plant.z)<=128) return false;
  if(plant.kind==='ball') return true;
  return cloudsOf(plant).every(cloud=> cloud.y-cloud.v-plant.y>.75 ||
    Array.from({length:8},(_,i)=>i*Math.PI/4).every(angle=>roadAt(cloud.x+Math.cos(angle)*cloud.r,cloud.z+Math.sin(angle)*cloud.r)>120));
});
const bytes = packPlants(adjusted), text = `// Generated by scripts/bake-anime-plants.mjs from scripts/anime-plant-tables.mjs.\nexport const PLANT_DATA = '${Buffer.from(bytes).toString('base64')}';\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('plant-data.js is out of date: run node scripts/bake-anime-plants.mjs'); process.exit(1); }
} else writeFileSync(OUT, text);
if (process.env.PLANT_DUMP) writeFileSync(process.env.PLANT_DUMP, JSON.stringify(unpackPlants(bytes)));
if (process.env.PLANT_REPORT) for (const [name, row] of report) console.log(name, JSON.stringify(row));
const count = key => Object.fromEntries(Object.entries(Object.groupBy(plants, key)).map(([k, v]) => [k, v.length]));
console.log(JSON.stringify({ plants: adjusted.length, bytes: bytes.length, kinds: count(p => p.kind) }));
process.exit(0);
