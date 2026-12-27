// Parks the cars of the anime look: node scripts/bake-anime-cars.mjs [--check]
//
// Cars stand in the painted bays (road-plan.js), along the streets around the
// campus and below houses on pillars. Which bay is taken, by what kind of car and
// in which colour is drawn from fixed numbers: no real car is shown. None stands on
// a route, where people of the campus walk, near a place of the game, in a wall or
// against a tree.
import { readFileSync, writeFileSync } from 'node:fs';
import { nullApp } from '../tests/helpers/anime-canal-app.mjs';
import { KEEP_CLEAR } from './anime-plant-tables.mjs';
import { peoplesWays } from './anime-peoples-ways.mjs';

const { pc, app } = await nullApp();
const load = async names => Object.assign({}, ...await Promise.all(names.map(name => import(`../src/${name}.js`))));
const {
  OBSTACLES, WORLD_BOUNDS, polygonOverlap, campusNavPolylines, createMiniMapDataSource, SHUTTLE_ROUTE, CampusChunkRenderer, RenderChunkRegistry,
  KIND, collectGround, layRoads, surfaceSteps, CAMPUS_FRAME, CAMPUS_MAP, Sheets, ROAD_ZONES, campusLamps, unpackPlants, PLANT_DATA, PLANT_SHAPES, realMap, stretch, within, CORE,
  neighbourHouses, carPlaces, builtSolids, keptSolids, footOf, unpackCars, guideGraphSteps, finish, fiveWay, CROSSING, northOf
} = await load(['campus-layout', 'polygon-collision', 'navigation/campus-navigation', 'minimap/minimap-data', 'mobility/transit-runtime', 'campus-chunk-renderer', 'render-chunk-registry',
  ...['ground-tiles', 'road-plan', 'road-tools', 'campus-map', 'plant-list', 'plant-data', 'plant-shapes', 'real-map', 'neighbours', 'neighbour-houses', 'solids', 'car-list', 'guide', 'steps', 'five-front', 'north-gate'].map(name => `anime-canal/${name}`)]);
const { packCars } = await import('./anime-packing.mjs'), { WALK_SHAPE } = await import('../src/player-dimensions.js'), spawn = await import('../src/campus-spawn.js'), OUT = new URL('../src/anime-canal/car-data.js', import.meta.url);

// ------------------------------------------------------- what is in the way --

const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const today = collectGround(new CampusChunkRenderer(app, campus, new RenderChunkRegistry()).base), { kind: kinds } = finish(surfaceSteps(layRoads(today)));
const kindAt = ({ x, z }) => kinds[Math.floor((z - CAMPUS_FRAME.minZ) / CAMPUS_MAP.step) * CAMPUS_MAP.columns + Math.floor((x - CAMPUS_FRAME.minX) / CAMPUS_MAP.step)];
const HARD = new Set([KIND.asphalt, KIND.marking, KIND.court, KIND.plaza, KIND.paving]);

/** Rings and lines on a coarse grid, so that a car only looks at its neighbours. */
function nearby(entries, reach) {
  const CELL = 12, cells = new Map(), key = (i, j) => i * 1000 + j;
  for (const entry of entries) {
    const xs = entry.points.map(p => p.x), zs = entry.points.map(p => p.z);
    for (let i = Math.floor((Math.min(...xs) - reach) / CELL); i <= (Math.max(...xs) + reach) / CELL; i++) for (let j = Math.floor((Math.min(...zs) - reach) / CELL); j <= (Math.max(...zs) + reach) / CELL; j++) {
      if (!cells.has(key(i, j))) cells.set(key(i, j), []);
      cells.get(key(i, j)).push(entry);
    }
  }
  return ({ x, z }) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];
}
const lines = list => list.flatMap(points => points.slice(1).map((p, i) => ({ points: [points[i], p] })));
const walls = nearby([...keptSolids(OBSTACLES).map(({ polygon, minX, maxX, minZ, maxZ, minY = 0 }) => ({ low: minY, points: polygon ?? [{ x: minX, z: minZ }, { x: maxX, z: minZ }, { x: maxX, z: maxZ }, { x: minX, z: maxZ }] })), ...builtSolids().map(({ polygon, minY }) => ({ low: minY, points: polygon }))].filter(({ low }) => low < 1), 6);
const { data: ways } = finish(guideGraphSteps()), node = new Map(ways.nodes.map(place => [place.id, place]));
// The game's own lines too, the one before 5호관 as the look leads it.
const led = points => fiveWay(points.map(({ x, z }) => [x, z])).map(([x, z]) => ({ x, z }));
const routes = nearby(lines([...campusNavPolylines().map(({ points }) => led(points)), ...ways.edges.map(({ a, b }) => [node.get(a), node.get(b)])]), 6);
const shuttle = lines([[{ x: 0, z: Math.min(...SHUTTLE_ROUTE.stations.map(({ z }) => z)) - 2 }, { x: 0, z: Math.max(...SHUTTLE_ROUTE.stations.map(({ z }) => z)) + 2 }]]);
const places = [
  ...Object.values(spawn).filter(p => Number.isFinite(p?.x + p?.z)), ...SHUTTLE_ROUTE.stations.flatMap(({ platform }) => [platform]), ...createMiniMapDataSource().poiRegistry().list({ includeHidden: true }),
  ...KEEP_CLEAR.map(([x, z]) => ({ x, z }))
];
const LOW = new Set(['ball', 'hedge', 'clump', 'stones']);
const posts = nearby([
  ...unpackPlants(Uint8Array.from(atob(PLANT_DATA), letter => letter.charCodeAt(0))).map(({ kind, x, z, size }) => ({ points: [{ x, z }], room: LOW.has(kind) ? PLANT_SHAPES[kind].crown.radius * size * .7 : .3 })),
  ...campusLamps().map(({ center, head }) => ({ points: [center ?? head], room: .25 }))
], 6);
const toSegment = (x, z, [a, b]) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
const around = (car, rim = 0) => { const ring = footOf(car, rim), out = [{ x: car.x, z: car.z }]; ring.forEach((p, i) => { const q = ring[(i + 1) % 4]; for (let k = 0; k < 8; k++) out.push({ x: p.x + (q.x - p.x) * k / 8, z: p.z + (q.z - p.z) * k / 8 }); }); return out; };

const cars = [], WALKER = .32 + .15;
/** Why a car may not stand here, or null. */
function trouble(car, { ground = true } = {}) {
  if (car.x < CAMPUS_FRAME.minX + 4 || car.x > CAMPUS_FRAME.minX + CAMPUS_FRAME.width - 4 || car.z < CAMPUS_FRAME.minZ + 4 || car.z > CAMPUS_FRAME.minZ + CAMPUS_FRAME.depth - 4) return 'outside';
  const outline = around(car);
  if (ground && outline.some(p => !HARD.has(kindAt(p)))) return 'ground';
  if (walls(car).some(({ points }) => outline.some(({ x, z }) => polygonOverlap(x, z, points, .1)) || points.some(({ x, z }) => polygonOverlap(x, z, footOf(car), .1)))) return 'wall';
  if (routes(car).some(({ points }) => outline.some(({ x, z }) => toSegment(x, z, points) < WALKER) || points.some(({ x, z }) => polygonOverlap(x, z, footOf(car), WALKER)))) return 'route';
  if (shuttle.some(({ points }) => outline.some(({ x, z }) => toSegment(x, z, points) < 1.2))) return 'shuttle';
  if (places.some(({ x, z }) => polygonOverlap(x, z, footOf(car), 1))) return 'place';
  if (posts(car).some(({ points: [{ x, z }], room }) => polygonOverlap(x, z, footOf(car), room))) return 'post';
  if (cars.some(other => Math.hypot(other.x - car.x, other.z - car.z) < 7 && (around(other).some(({ x, z }) => polygonOverlap(x, z, footOf(car), .06)) || outline.some(({ x, z }) => polygonOverlap(x, z, footOf(other), .06))))) return 'car';
  return null;
}

// --------------------------------------------------------------- the cars ---

/** Every place draws its own numbers, so a change to one leaves all others as they are. */
const dice = (x, z) => { let seed = Math.imul(Math.round(x * 8) + 4093, 73856093) ^ Math.imul(Math.round(z * 8) + 8191, 19349663); return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pick = (list, r) => { const all = Object.entries(list); let left = r * all.reduce((sum, [, weight]) => sum + weight, 0); return all.find(([, weight]) => (left -= weight) < 0)?.[0] ?? all[0][0]; };
const COLOURS = { white: 34, silver: 17, grey: 15, black: 19, navy: 5, sky: 3, red: 3, cream: 2, green: 1, orange: 1 }, TRUCKS = { white: 5, navy: 4, sky: 3 };
const ON_CAMPUS = { sedan: 46, suv: 38, small: 14, truck: 2 }, IN_TOWN = { sedan: 34, suv: 32, small: 20, truck: 14 };
const refused = {};
function park({ x, z, yaw }, share, mix, options) {
  const r = dice(x, z);
  if (r() > share) return;
  const kind = pick(mix, r()), colour = pick(kind === 'truck' ? TRUCKS : COLOURS, r()), [c, s] = [Math.cos(yaw), Math.sin(yaw)], u = (r() - .5) * .2, v = (r() - .5) * .08;
  const car = { x: x + c * u - s * v, z: z + s * u + c * v, yaw: yaw + (r() - .5) * .05, kind, colour }, why = trouble(car, options);
  if (why) { refused[why] = (refused[why] ?? 0) + 1; if (process.env.CARS_REPORT > 1) console.log(why.padEnd(8), x.toFixed(1), z.toFixed(1)); } else cars.push(car);
}

// The painted bays. Most cars drive in forwards; along a kerb they stand as they drive, with the kerb on their right.
const sheets = new Sheets(today);
for (const lay of Object.values(ROAD_ZONES)) finish((function* () { yield* lay(sheets) ?? []; })());
let coaches = 0;
for (const { ring: [a, b, c, d], blue, share, colour } of sheets.stalls) {
  const at = { x: (a[0] + b[0] + c[0] + d[0]) / 4, z: (a[1] + b[1] + c[1] + d[1]) / 4 }, wide = Math.hypot(b[0] - a[0], b[1] - a[1]), deep = Math.hypot(d[0] - a[0], d[1] - a[1]);
  if (wide > 5) { const car = { ...at, yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI, kind: 'coach', colour: colour ?? ['sky', 'red', 'red'][coaches++ % 3] }; if (!trouble(car, { ground: false })) cars.push(car); }
  else if (wide > deep) { const right = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0; park({ ...at, yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) + (right ? Math.PI : 0) }, share ?? .68, ON_CAMPUS, { ground: false }); }
  else park({ ...at, yaw: Math.atan2(a[1] - d[1], a[0] - d[0]) + (dice(a[0], d[1])() < .24 ? Math.PI : 0) }, blue ? .3 : share ?? .76, ON_CAMPUS, { ground: false });
}
const bays = cars.length;
// One side of the streets around the campus, in groups. Nobody stops near the great crossings or before the main gate,
// nor on the road and in the lane around 학생회관, where the fire brigade has its places.
const KEPT_OPEN = [[116, -4], [128, -8], [148, -16], [158, -4], [168, 13], [175, 12], [160, -13], [156, -21], [171, -28], [172, -38], [150, -29], [126, -18]];
const onCrossing = ([x, z]) => { const [u, v] = northOf(x, z), [from, to] = CROSSING.us; return u > from - 2.6 && u < to + 2.2 && Math.abs(v - CROSSING.middle[1]) < 5; };      // the crossing before the back gate
const great = nearby(lines(realMap().streets.filter(({ kind }) => kind === 'main' || kind === 'express').map(({ points }) => points.map(([x, z]) => ({ x, z })))), 13), GATE = { x: -4, z: -100, reach: 34 };
for (const { kind, wide, points } of realMap().streets) {
  if (!['lane', 'half', 'road'].includes(kind) || wide < 2.8) continue;
  const long = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0), side = dice(...points[0])() < .5 ? -1 : 1, bends = points.slice(1, -1);
  for (let k = 0, s = 3.4; s < long - 3.4; s += 2.9, k++) {
    const [p, q] = stretch(points, s - .05, s + .05), yaw = Math.atan2(q[1] - p[1], q[0] - p[0]), out = (wide / 2 - .47 - .1) * side, at = { x: p[0] + Math.sin(yaw) * out, z: p[1] - Math.cos(yaw) * out };
    if (within(p, CORE) || within(p, KEPT_OPEN) || onCrossing(p) || Math.hypot(p[0] - GATE.x, p[1] - GATE.z) < GATE.reach || great(at).some(({ points: line }) => toSegment(at.x, at.z, line) < 13) || bends.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 1.6)) continue;
    const group = dice(points[0][0] + Math.floor(k / 4) * 7, points[0][1])();
    park({ ...at, yaw: side > 0 ? yaw : yaw + Math.PI }, group < .5 ? .72 : .06, IN_TOWN);
  }
}
const streets = cars.length - bays;
for (const house of neighbourHouses().filter(({ id }) => id.startsWith('real_'))) for (const place of carPlaces(house)) park(place, .5, { sedan: 4, suv: 4, small: 3 }, { ground: false });

// The people of the campus also cut across open ground. Whatever stands in their way is taken out last, so that all others stay as they are.
const people = await peoplesWays(), inTheWay = new Set(cars.filter(car => people(car.x, car.z).some(({ x, z }) => polygonOverlap(x, z, footOf(car), WALK_SHAPE.radius + .1))));
const parked = cars.filter(car => !inTheWay.has(car));

const bytes = packCars(parked), text = `// Made by scripts/bake-anime-cars.mjs: ${parked.length} parked cars, eight bytes each.\nexport const CAR_DATA = '${Buffer.from(bytes).toString('base64')}';\n`;
if (process.env.CARS_REPORT) console.log({ cars: parked.length, inTheWay: inTheWay.size, bays, streets, below: cars.length - bays - streets, stalls: sheets.stalls.length, refused, inside: parked.filter(({ x, z }) => x > WORLD_BOUNDS.minX && x < WORLD_BOUNDS.maxX && z > WORLD_BOUNDS.minZ && z < WORLD_BOUNDS.maxZ).length });
if (process.env.CARS_DUMP) writeFileSync(process.env.CARS_DUMP, JSON.stringify(unpackCars(bytes).map(car => ({ ...car, foot: footOf(car) }))));
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('car-data.js is not what this script makes; run it without --check'); process.exit(1); }
  console.log('same');
} else writeFileSync(OUT, text);
process.exit(0);
