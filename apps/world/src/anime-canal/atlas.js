import { BUILDINGS } from '../basic-campus.js';
import { POND_RING } from '../roadview-layout.js';
import { ATLAS_DATA, ATLAS_HEIGHTS, ATLAS_WAYS } from './atlas-data.js';
import { ATLAS_SHEET, thinned, unpackRings } from './atlas-shapes.js';
import { canalPool } from './campus-map.js';
import { HALLS_ROAD, HALLS_ROAD_WIDTH, PLANE_WALK, PLANE_WALK_WIDTH, POND_WALK, POND_WALK_WIDTH, SHORE_WALK, SHORE_WALK_WIDTH } from './campus-ways.js';
import { BRIDGE, backRing, GROVE_PATH, hallOutline } from './hall-back.js';
import { neighbourHouses } from './neighbours.js';
import { PLACED } from './placed-houses.js';
import { realMap, sosungWestTransition, stretch } from './real-map.js';
import { finish } from './steps.js';
import { studentOutline } from './student-front.js';
import { BRICK_WALK, BRICK_WIDTH, PLANE_ROAD, PLANE_ROAD_WIDTH, towerRing } from './tower-square.js';

// The campus as the maps on the screen show it while the look is on: the same
// streets, houses, courts and trees people walk among. Both maps draw closed
// rings filled with a colour. A street is a ring that runs along its middle line
// and back; it holds nothing, but its stroke has the width of the street, turns
// without gaps and joins the next one.

const pairs = ring => ring.map(({ x, z }) => [x, z]);
/** There along the line, and back again. The maps want three points at least. */
const there = line => line.length > 2 ? [...line, ...line.slice(1, -1).reverse()] : [...line, line[0]];

const ROADS = Object.freeze({ walk: 'walk', track: 'walk', lane: 'lane', half: 'road', road: 'road', main: 'main', express: 'express' });
const ORDER = Object.freeze(['walk', 'promenade', 'lane', 'road', 'main', 'express']);

let ways = null;
/** The streets, lanes and walks as the look draws them: { name, kind, wide, own, points }; `own` are the game's own roads. */
export function atlasWays() {
  if (ways) return ways;
  const parts = new Map(ATLAS_WAYS.map(([i, ...stations]) => [i, stations]));
  const streets = realMap().streets.flatMap((street, i) => {
    const {name, kind, wide, own, points}=street;
    const stations = parts.get(i), way = line => Object.freeze({ name, kind: ROADS[kind], wide, own, points: line });
    const join=sosungWestTransition(street);
    if(join && !stations) {
      const tail=stretch(points,street.open[1][0],Infinity);
      return [way([...join.prefix,...join.knots.slice(1).map(k=>k.point),join.old[1],...tail])];
    }
    return stations ? stations.flatMap((from, k) => k % 2 ? [] : [way(stretch(points, from / 10, stations[k + 1] / 10))]) : [way(points)];
  });
  const added = [['lane', HALLS_ROAD_WIDTH, HALLS_ROAD], ['promenade', PLANE_WALK_WIDTH, PLANE_WALK], ['promenade', POND_WALK_WIDTH, POND_WALK], ['walk', SHORE_WALK_WIDTH, SHORE_WALK], ['walk', 1.2, backRing(GROVE_PATH)], ['promenade', BRICK_WIDTH, towerRing(BRICK_WALK)], ['lane', PLANE_ROAD_WIDTH, towerRing(PLANE_ROAD)]];
  return ways = Object.freeze([...streets, ...added.map(([kind, wide, points]) => Object.freeze({ name: '', kind, wide, own: false, points }))]);
}

const KINDS = Object.freeze({ green: 'GREEN', trees: 'GREEN', brick: 'PATH', walk: 'PATH', promenade: 'PATH' });

let layers = null;
/** Everything on the map, from below: { name, kind, rings, wide? }, rings as [x, z] pairs; `wide` is the width of a stroked line. */
export function atlasLayers() {
  if (layers) return layers;
  const out = [], put = (name, kind, rings, more) => { if (rings.length) out.push(Object.freeze({ name, kind, rings, ...more })); };
  const { minX, minZ, side } = ATLAS_SHEET, maxX = minX + side, maxZ = minZ + side;
  put('land', 'GROUND', [[[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]]]);
  for (const { use, ring } of realMap().grounds) if (use === 'university' || use === 'school') put('school', 'GROUND', [ring]);
  for (const [name, text] of Object.entries(ATLAS_DATA)) put(name === 'asphalt' ? 'lot' : name, KINDS[name] ?? 'GROUND', unpackRings(text));
  for (const text of ATLAS_HEIGHTS) put('height', 'GROUND', unpackRings(text));
  put('water', 'WATER', [pairs(canalPool()), pairs(POND_RING)]);

  const lines = new Map();
  for (const { kind, wide, points } of atlasWays()) {
    const key = `${kind} ${wide}`;
    if (!lines.has(key)) lines.set(key, { kind, wide, rings: [] });
    lines.get(key).rings.push(there(points));
  }
  for (const { kind, wide, rings } of [...lines.values()].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.wide - b.wide)) put(kind, KINDS[kind] ?? 'ROAD', rings, { wide });

  // The bridge behind 본관 passes over the road there.
  const [d0, d1] = BRIDGE.sides; put('square', 'GROUND', [backRing([[d0, BRIDGE.house], [d1, BRIDGE.house], [d1, BRIDGE.head], [d0, BRIDGE.head]])]);

  const boxes = realMap().town.map(({ x, z, wide, deep, turn }) => {
    const c = Math.cos(turn) / 2, s = Math.sin(turn) / 2;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + u * wide * c - v * deep * s, z + u * wide * s + v * deep * c]);
  }).filter(ring => ring.some(([x, z]) => x > minX && x < maxX && z > minZ && z < maxZ));
  put('house', 'BUILDING', [...neighbourHouses().map(({ ring }) => pairs(ring)), ...boxes]);
  put('hall', 'BUILDING', [...BUILDINGS.map(({ id, vertices }) => pairs(id === 'bldg_01' ? hallOutline(vertices) : vertices)), ...PLACED.filter(({ kind, rings }) => kind === 'building' && rings?.length).flatMap(({ id, rings }) => id === 'bldg_07' ? [pairs(studentOutline())] : rings.map(pairs))]);
  return layers = Object.freeze(out);
}

/** The name under which a style sheet finds a layer: streets of one width share it. */
export const atlasStyle = ({ name, wide }) => `atlas-${name}${wide ? `-${Math.round(wide * 10)}` : ''}`;

const places = ring => ring.map(([x, z]) => ({ x, z }));
/** Layers in the form both maps of the game draw. */
const records = layers => layers.map(({ kind, rings, ...layer }, i) => Object.freeze({ id: `atlas.${i}.${layer.name}`, kind, source: 'ANIME_ATLAS', style: atlasStyle(layer), rings: rings.map(places) }));

let whole = null;
/** The whole campus with the quarter around it. */
export const atlasGeometry = () => whole ??= Object.freeze(records(atlasLayers()));

const SMALL = 5, SLACK = .5;           // what the small map leaves out: areas under this size, corners nearer than this to a straight line
let coarse = null;
/** The same for the small map, which turns with every step: coarser, each ring with the box it lies in. */
function* coarseSteps() {
  if (coarse) return coarse;
  const out = [];
  for (const { rings, ...layer } of atlasLayers()) {
    if (layer.name === 'height') continue;
    const parts = [];
    for (const ring of rings) {
      const line = layer.wide ? ring : thinned(ring, SLACK), half = (layer.wide ?? 0) / 2;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, twice = 0;
      line.forEach(([x, z], i) => { const [px, pz] = line.at(i - 1); twice += px * z - x * pz; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
      if (line.length > 2 && (layer.wide || Math.abs(twice) > SMALL * 2)) parts.push({ ring: line, box: [x0 - half, x1 + half, z0 - half, z1 + half] });
    }
    out.push({ ...layer, parts });
    yield;
  }
  return coarse = out;
}

/** What the small map draws when its middle comes no farther than `reach` from a place. */
export function atlasAround({ x, z }, reach) {
  const near = ({ box: [x0, x1, z0, z1] }) => x1 > x - reach && x0 < x + reach && z1 > z - reach && z0 < z + reach;
  return records(finish(coarseSteps()).map(({ parts, ...layer }) => ({ ...layer, rings: parts.filter(near).map(({ ring }) => ring) })).filter(({ rings }) => rings.length));
}

/** Makes all of it, for whoever wants to spread that over several frames. */
export function* atlasSteps() { atlasWays(); yield; atlasLayers(); yield; yield* coarseSteps(); }
