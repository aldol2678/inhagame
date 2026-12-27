import { shownTower } from '../biryong/biryong-layout.js';
import { OBSTACLES, WORLD_BOUNDS } from '../campus-layout.js';
import { campusNavGraphData, createCampusNavigation, isNavigationBarrier } from '../navigation/campus-navigation.js';
import { NAV_EDGE_KIND, createNavGraph, largestNavComponent } from '../navigation/nav-graph.js';
import { ROUTE_MODE, createRouteSolver, polylineLength } from '../navigation/route-solver.js';
import { overPondWater } from '../landmark-detail-layout.js';
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from '../player-dimensions.js';
import { polygonOverlap } from '../polygon-collision.js';
import { POND_RING, roadviewGroundHeight } from '../roadview-layout.js';
import { canOccupy } from '../world-collision.js';
import { AIRCRAFT } from './aircraft.js';
import { atlasWays } from './atlas.js';
import { SHORE_MOVES } from './campus-ways.js';
import { FOUNTAIN_WAYS } from './fountain-garden.js';
import { BACK_WAYS, NO_WAYS, ROAD_MOVES, backAt } from './hall-back.js';
import { FIVE_MOVES } from './five-front.js';
import { EAST_LANE, LANE_MOVES, NO_LANE } from './gate-front.js';
import { HOUSE_MIDDLE } from './library-frame.js';
import { AT_DOOR, FRONT_DOOR, FRONT_WAYS, frontAt } from './library-front.js';
import { addedSolids, keptSolids } from './solids.js';
import { finish } from './steps.js';
import { hallAt } from './student-hall.js';
import { STAIR_WAY, WALK_PART } from './student-yard.js';

// Where the guide of the map may lead while the look is on: every path it knows today, joined with the real streets around the
// campus. The game's own network is taken as it is, but for two roads behind 본관, the lane from the gate to 6·9호관, the walk
// along the northern shore of 인경호, the beginning of the walk to the back gate, where the stair under the wing of 학생회관
// stands, and the ways beside 정석, where the house itself stands now.

const CELL = 16, MEET = .6;            // squares of the ground, and how near two lines lie that are meant to touch
const RIM = 1, CLEAR = .3;             // how far a street keeps from the edge of the world, and a walker from a wall
const WALKER = { ...WALK_SHAPE, radius: .28 }, GRID = .5, MANY = 1500; // a body with room to spare; how a way round things is looked for
const JOIN = 6;                        // a street that ends this near to another one, with nothing in between, leads on to it
const BRIDGE = 40;                     // streets that meet only outside the world are joined over open ground, this far at most
/**
 * Short ways between two lines that run side by side with nothing in between. Without them the guide would lead to the next
 * junction and back again: a loop on the map around whoever stands there.
 */
export const SHORTCUTS = Object.freeze([
  [[98.1, 4.9], [97.95, 3.03]],         // the lane west of 인경호 runs straight into the road, not slanting to the east
  [[117, -9.3], [119.38, -10.47]],      // from the brick walk by the square of 비룡탑 over the road beside it, at its northern end
  [[113.8, -18.4], [115.15, -19.06]],   // and where the way from the square meets them
  [[81.9, -76.7], [88.4, -75.8]],       // from the walk between the plane trees to the road before 6·9호관
  [[94.78, -58.23], [97.9, -60.4]],
  [[13.3, 52.5], [18.18, 49.85]],       // behind 본관, from the car park to the road up to 60주년기념관
  [[27.5, 64.4], [25.7, 63.7], [28.2, 61.7]], // and where that road ends, to the paved square and to the lane east of it
  [[74.6, 112.6], [75.95, 111.8]],      // the bend of the lane by the back gate
  [[146, 94.2], [140.9, 95.4]],         // before the back gate, where the walk from 학생회관 meets the lane inside
  [[-60, -10.2], [-63.2, -7.6], [-78.4, 2.2], [-85, 5.7], [-100, 9]], // through their gates into the grounds west of 정석
  [[-66.2, -30.9], [-68, -32.8], [-76, -37]],
  [[-125.6, 48.2], [-114, 40.4], [-114, 14]]
].map(way => Object.freeze(way.map(Object.freeze))));

const spot = ([x, z]) => ({ x, z }), mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The nearest place on a line from a to b: how far along, and how far off. */
function foot(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))), at = mix(a, b, t);
  return { t, at, off: away(p, at) };
}
/** Where two lines cross each other, as shares of both, or null. */
function crossing(a, b, c, d) {
  const ux = b.x - a.x, uz = b.z - a.z, vx = d.x - c.x, vz = d.z - c.z, turn = ux * vz - uz * vx;
  if (Math.abs(turn) < 1e-9) return null;
  const t = ((c.x - a.x) * vz - (c.z - a.z) * vx) / turn, s = ((c.x - a.x) * uz - (c.z - a.z) * ux) / turn;
  return t > 0 && t < 1 && s > 0 && s < 1 ? { t, s, at: { x: a.x + ux * t, z: a.z + uz * t } } : null;
}

/** Things found again by where they lie. */
function squares(side = CELL) {
  const cells = new Map(), over = (x0, x1, z0, z1, visit) => { for (let i = Math.floor(x0 / side); i <= Math.floor(x1 / side); i++) for (let j = Math.floor(z0 / side); j <= Math.floor(z1 / side); j++) visit(`${i} ${j}`); };
  return {
    put(thing, x0, x1, z0, z1) { over(x0, x1, z0, z1, key => { if (cells.has(key)) cells.get(key).push(thing); else cells.set(key, [thing]); }); },
    near(x0, x1, z0, z1) { const found = new Set(); over(x0, x1, z0, z1, key => { for (const thing of cells.get(key) ?? []) found.add(thing); }); return found; }
  };
}

const boundsOf = (ring, more = 0) => { const xs = ring.map(p => p.x), zs = ring.map(p => p.z); return [Math.min(...xs) - more, Math.max(...xs) + more, Math.min(...zs) - more, Math.max(...zs) + more]; };
/** Whether something solid stands at a place: walls and houses of today's campus and of the look, not kerbs. */
function* solidPlaces(extraSolids, hills) {
  const all = squares(), low = squares(4);
  let n = 0;
  for (const solid of [...keptSolids(OBSTACLES, { hills }), ...addedSolids({ hills }), ...extraSolids]) {
    const { polygon, minY = 0, maxY = 0 } = solid;
    if (!(polygon?.length > 2)) continue;
    const box = boundsOf(polygon);
    low.put({ polygon, minY, maxY }, ...box);
    if (isNavigationBarrier(solid)) all.put(polygon, ...box);
    if (++n % 400 === 0) yield;
  }
  const blocked = ({ x, z }, reach = 0) => { for (const polygon of all.near(x - reach, x + reach, z - reach, z + reach)) if (polygonOverlap(x, z, polygon, reach)) return true; return false; };
  /** Whether a wall stands between two places, however near to them. */
  const between = (a, b) => { const many = Math.ceil(away(a, b) / .12) || 1; for (let k = 1; k < many; k++) if (blocked(mix(a, b, k / many), .05)) return true; return false; };
  low.put(null, ...boundsOf(POND_RING, .3));
  const room = ({ x, z }) => { const r = WALKER.radius, met = [...low.near(x - r, x + r, z - r, z + r)].filter(solid => solid ? polygonOverlap(x, z, solid.polygon, r) : overPondWater(x, z)); return !met.length || !met.includes(null) && canOccupy({ x, y: PLAYER_ORIGIN_Y + roadviewGroundHeight(x, z), z }, WALKER, met); };
  const open = (a, b) => { const many = Math.ceil(away(a, b) / .2) || 1; for (let k = 1; k <= many; k++) if (!room(mix(a, b, k / many))) return false; return true; };
  return { blocked, between, room, open, clear(a, b) { for (let k = 0, many = Math.ceil(away(a, b) / .5) || 1; k <= many; k++) if (blocked(mix(a, b, k / many), CLEAR)) return false; return true; } };
}

/** The parts of a line inside the world. */
function inside(points) {
  const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS, parts = [];
  for (let i = 1, open = null; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z;
    let from = 0, to = 1;
    for (const [d, low, high] of [[dx, minX + RIM - a.x, maxX - RIM - a.x], [dz, minZ + RIM - a.z, maxZ - RIM - a.z]]) {
      if (!d) { if (low > 0 || high < 0) to = -1; continue; }
      from = Math.max(from, Math.min(low / d, high / d)); to = Math.min(to, Math.max(low / d, high / d));
    }
    if (to <= from) { open = null; continue; }
    if (!open || from) parts.push(open = [{ x: a.x + dx * from, z: a.z + dz * from }]);
    open.push({ x: a.x + dx * to, z: a.z + dz * to });
    if (to < 1) open = null;
  }
  return parts;
}

/** The joined network in the form of nav-graph.js. */
export function* guideGraphSteps({extraSolids=[], hills=true}={}) {
  const today = campusNavGraphData(), solid = yield* solidPlaces(extraSolids, hills);
  yield;
  const nodes = today.nodes.map(node => ({ ...node })), at = squares(), lines = [], all = squares(), nodeOf = p => nodes.find(node => away(node, p) < MEET), todays = place => nodeOf(backAt(...place));
  const gaps = [...NO_WAYS.map(line => line.map(todays)), NO_LANE.map(place => nodeOf(spot(place))), WALK_PART.map(place => nodeOf(hallAt(...place)))];
  for (const [node, to] of [...ROAD_MOVES.map(([from, to]) => [todays(from), backAt(...to)]), ...[...LANE_MOVES, ...FIVE_MOVES, ...SHORE_MOVES].map(([from, to]) => [nodeOf(spot(from)), spot(to)])]) Object.assign(node, to);
  for (const node of nodes) at.put(node, node.x, node.x, node.z, node.z);
  const nodeAt = p => {
    let best = null, least = MEET;
    for (const node of at.near(p.x - MEET, p.x + MEET, p.z - MEET, p.z + MEET)) if (away(node, p) < least) { least = away(node, p); best = node; }
    if (!best) { best = { id: `r${nodes.length}`, x: p.x, z: p.z }; nodes.push(best); at.put(best, p.x, p.x, p.z, p.z); }
    return best;
  };
  const addLine = (a, b, more) => { const line = { a, b, cuts: [], ...more }; lines.push(line); all.put(line, Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z)); return line; };
  const byId = new Map(nodes.map(node => [node.id, node]));
  for (const { a, b, ...edge } of today.edges) if (!(hills && /^(garden_library|library_front_link)/.test(edge.lineId)) && !gaps.some(ends => ends.includes(byId.get(a)) && ends.includes(byId.get(b)))) addLine(byId.get(a), byId.get(b), { edge });

  // A street shares a node with every line it crosses or touches.
  const ends = [];
  const touch = (line, node) => { const { t, off } = foot(node, line.a, line.b); if (off < MEET && node !== line.a && node !== line.b) line.cuts.push([t, node]); };
  const lay = (a, b, edge) => {
    if (a === b) return;
    const met = all.near(Math.min(a.x, b.x) - MEET, Math.max(a.x, b.x) + MEET, Math.min(a.z, b.z) - MEET, Math.max(a.z, b.z) + MEET), line = addLine(a, b, { edge });
    for (const other of met) {
      for (const node of [a, b]) touch(other, node);
      for (const node of [other.a, other.b]) touch(line, node);
      const hit = crossing(a, b, other.a, other.b);
      if (hit) { const node = nodeAt(hit.at); if (node !== a && node !== b) line.cuts.push([hit.t, node]); if (node !== other.a && node !== other.b) other.cuts.push([hit.s, node]); }
    }
  };
  for (const [n, { kind, own, points }] of atlasWays().entries()) {
    if (own || kind === 'express') continue;
    const edge = { kind: kind === 'walk' || kind === 'promenade' ? NAV_EDGE_KIND.PATH : NAV_EDGE_KIND.ROAD, source: 'ANIME_ATLAS', lineId: `atlas_${n}` };
    for (const part of inside(points.map(spot))) {
      const chain = part.map(nodeAt);
      for (let i = 1; i < chain.length; i++) lay(chain[i - 1], chain[i], edge);
      ends.push([chain[0], edge.lineId], [chain.at(-1), edge.lineId]);
    }
    if (n % 16 === 15) yield;
  }
  // Up to the doors of 정석, through the garden beside it and over the terraces behind 본관, which today's guide leaves to the people themselves; and round the stair of 학생회관.
  const ways = [...(hills ? [...FRONT_WAYS, ...FOUNTAIN_WAYS] : []).map(way => way.map(place => frontAt(...place))), ...BACK_WAYS.map(way => way.map(place => backAt(...place))), EAST_LANE.slice(0, 3).map(spot), ...SHORTCUTS.map(way => way.map(spot)), STAIR_WAY.map(place => hallAt(...place))];
  for (const [n, way] of ways.entries()) way.map(nodeAt).forEach((node, i, chain) => { if (i) lay(chain[i - 1], node, { kind: NAV_EDGE_KIND.PATH, source: 'ANIME_ATLAS', lineId: `terrace_${n}` }); });
  yield;

  // Streets of the open map end where the game's own ways begin; close those gaps.
  const met = new Map();
  for (const { a, b } of lines) for (const node of [a, b]) met.set(node, (met.get(node) ?? 0) + 1);
  for (const { cuts } of lines) for (const [, node] of cuts) met.set(node, (met.get(node) ?? 0) + 2);
  for (const [end, lineId] of ends) {
    if (met.get(end) !== 1) continue;
    let best = null;
    for (const line of all.near(end.x - JOIN, end.x + JOIN, end.z - JOIN, end.z + JOIN)) {
      if (line.a === end || line.b === end || line.edge.lineId === lineId) continue;
      const hit = foot(end, line.a, line.b);
      if (hit.off <= JOIN && !(best?.hit.off <= hit.off) && solid.clear(end, hit.at)) best = { line, hit };
    }
    if (!best) continue;
    const node = nodeAt(best.hit.at);
    touch(best.line, node);
    addLine(end, node, { edge: { kind: NAV_EDGE_KIND.CONNECTOR, source: 'JUNCTION', lineId: `junction.${lineId}` } });
  }
  yield;

  const edges = [], known = new Set(), group = new Map(nodes.map(node => [node, node]));
  const groupOf = node => { let top = node; while (group.get(top) !== top) top = group.get(top); while (group.get(node) !== top) { const next = group.get(node); group.set(node, top); node = next; } return top; };
  const addEdge = (from, to, edge) => {
    const pair = [from.id, to.id].sort().join(' ');
    if (from === to || known.has(pair)) return;
    known.add(pair);
    group.set(groupOf(from), groupOf(to));
    edges.push({ ...edge, id: `e${edges.length}`, a: from.id, b: to.id });
  };
  for (const node of nodes) if (!group.has(node)) group.set(node, node);
  for (const [n, { a, b, cuts, edge }] of lines.entries()) {
    if (n % 60 === 59) yield;
    const row = [a, ...cuts.sort(([s], [t]) => s - t).map(([, node]) => node), b];
    for (let i = 1; i < row.length; i++) if (edge.source !== 'ANIME_ATLAS' || solid.clear(row[i - 1], row[i])) addEdge(row[i - 1], row[i], edge);
  }
  yield;

  // What still lies apart meets the rest outside the world. Nobody is led across the motorway.
  const motorway = atlasWays().filter(({ kind }) => kind === 'express').map(({ points }) => points.map(spot)), used = new Set(edges.flatMap(({ a, b }) => [a, b])), sizes = new Map();
  for (const node of nodes) sizes.set(groupOf(node), (sizes.get(groupOf(node)) ?? 0) + 1);
  const most = Math.max(...sizes.values()), bridges = [];
  for (const node of nodes) {
    if (!used.has(node.id) || sizes.get(groupOf(node)) === most) continue;
    for (const other of at.near(node.x - BRIDGE, node.x + BRIDGE, node.z - BRIDGE, node.z + BRIDGE)) if (used.has(other.id) && groupOf(other) !== groupOf(node) && away(node, other) <= BRIDGE) bridges.push([away(node, other), node, other]);
  }
  yield;
  for (const [, a, b] of bridges.sort(([p], [q]) => p - q)) {
    if (groupOf(a) === groupOf(b) || motorway.some(line => line.some((q, i) => i && crossing(a, b, line[i - 1], q))) || !solid.clear(a, b)) continue;
    addEdge(a, b, { kind: NAV_EDGE_KIND.CONNECTOR, source: 'JUNCTION', lineId: 'bridge.atlas' });
  }
  yield;
  return { ...solid, data: largestNavComponent({ schema: today.schema, nodes, edges }) };
}

/** The guide of the campus over the joined network. A place inside one of the added houses is no goal. */
export function* guideSteps({extraSolids=[], hills=true}={}) {
  const { data, blocked, between, room, open } = yield* guideGraphSteps({extraSolids, hills}), graph = createNavGraph(data), guide = createCampusNavigation({ graph });
  // Closed exterior footprint: no station-specific POI or route is introduced.
  const previewBlocked=({x,z})=>extraSolids.some(({polygon})=>polygonOverlap(x,z,polygon,CLEAR));
  const crossesPreview=(points=[])=>extraSolids.length>0 && points.some((b,i)=>{
    if(!i)return previewBlocked(b);
    const a=points[i-1],n=Math.ceil(away(a,b)/.12)||1;
    for(let k=0;k<=n;k++)if(previewBlocked(mix(a,b,k/n)))return true;
    return false;
  });
  const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS, door = Object.freeze(frontAt(...FRONT_DOOR));
  const join = (points, mode) => Object.freeze({ ok: true, mode, reason: null, points: Object.freeze(points.map(({ x, z }) => Object.freeze({ x, z }))), distance: polylineLength(points), nodeIds: Object.freeze([]) });
  /** The first steps to a goal, or else to the nearest way, round whatever stands between: found on a grid. */
  const lead = (from, to) => {
    const least = graph.nearestEdgePoint(from, { maxDistance: 60 })?.distance ?? 60, came = new Map([['0 0', null]]), todo = [[0, 0]], at = ([i, j]) => ({ x: from.x + i * GRID, z: from.z + j * GRID });
    for (let n = 0; n < todo.length && n < MANY; n++) {
      const cell = todo[n], p = at(cell), end = n % 8 ? null : to ?? graph.nearestEdgePoint(p, { maxDistance: least + away(from, p) + .01 });
      if (end && open(p, end)) {
        const path = [end], steps = [];
        for (let c = cell; c; c = came.get(c.join(' '))) path.unshift(at(c));
        for (let here = from, k = 0; k < path.length - 1;) {
          let m = path.length - 1; while (m > k + 1 && !open(here, path[m])) m--;
          steps.push(here = path[k = m]);
        }
        return steps;
      }
      for (const [u, v] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const next = [cell[0] + u, cell[1] + v], key = next.join(' '); if (!came.has(key) && room(at(next))) { came.set(key, cell); todo.push(next); } }
    }
    return [];
  };
  /**
   * From 1.2 before a corner a walker goes straight for the next place farther off than that. Where something stands in between, the
   * corner moves out, and so it does where the way folds back round an end: too near the corner before, both would be left out.
   */
  const wide = way => {
    const points = [...way.points];
    for (let i = 1; i < points.length - 1; i++) {
      const [a, b, c] = points.slice(i - 1), far = away(a, b) || 1, after = points.slice(i + 1), o = points[i - 2] ?? a, folds = far < 1.8 && (a.x - o.x) * (c.x - b.x) + (a.z - o.z) * (c.z - b.z) < 0;
      const jams = on => [1.2, .6].some(left => { const here = mix(on, a, Math.min(1, left / (away(on, a) || 1))); return !open(here, after.find(p => away(here, p) > 1.2) ?? after.at(-1)); });
      let to = null;
      for (const more of [0, .4, .8, 1.2, 1.6]) {
        const on = mix(a, b, 1 + more / far);
        if (!open(b, on)) break;
        if (folds && far + more < 1.8) continue;
        if (!jams(on)) { to = on; break; }
        if (folds && more > 1) to ??= on;
      }
      if (to) points[i] = Object.freeze(to);
    }
    return Object.freeze({ ...way, points: Object.freeze(points), distance: polylineLength(points) });
  };
  /** Where the streets would lead far around, the game's guide goes straight over open ground. Not through a wall, though. */
  const route = (from, to, strict = between) => {
    const way = guide.solver.solve(from, to), previewCrossing = crossesPreview(way.points);
    if (!previewCrossing && (way.mode !== ROUTE_MODE.DIRECT || !strict(from, to))) return way;
    const around = createRouteSolver(graph, { directDistance: 0, snapMaxDistance: way.distance * .999 }).solve(from, to);
    if (around.mode === ROUTE_MODE.NETWORK && !crossesPreview(around.points)) return around;
    // Never fall back to a straight route through the closed exterior.
    return previewCrossing ? Object.freeze({ ok: false, reason: 'BLOCKED', points: Object.freeze([]) }) : way;
  };
  const solver = Object.freeze({
    ...guide.solver,
    solve(from, to) {
      let way = route(from, to), steps = [];
      if (way.ok && !open(...way.points)) {
        if (way.mode === ROUTE_MODE.DIRECT) {
          steps = lead(from, to);
          way = steps.length ? join([from, ...steps], way.mode) : route(from, to, () => true);
        }
        if (!open(...way.points)) steps = lead(from);
        const rest = steps.length && !open(...way.points) && route(steps.at(-1), to, (a, b) => !open(a, b));
        if (rest?.ok) way = join([from, ...steps.slice(0, -1), ...rest.points], rest.mode);
      }
      return way.ok ? wide(way) : way;
    }
  });
  return Object.freeze({
    ...guide, solver,
    poiTarget(poi, space) {
      const target = guide.poiTarget(poi, space);
      if (hills && target?.poiId === 'poi.jungseok') return Object.freeze({ ...target, ...HOUSE_MIDDLE, approach: door, arrivalRadius: AT_DOOR });
      if (target?.poiId === 'poi.biryong-tower') return Object.freeze({ ...target, x: shownTower().x, z: shownTower().z });
      return target?.poiId === 'poi.woonam-aircraft' ? Object.freeze({ ...target, x: AIRCRAFT.x, z: AIRCRAFT.z, approach: AIRCRAFT.view, arrivalRadius: 3 }) : target;
    },
    mapPointTarget(point, space) {
      if ((space===undefined||space==='campus') && Number.isFinite(point?.x)&&Number.isFinite(point?.z)&&previewBlocked(point)) return Object.freeze({supported:false,reason:'BLOCKED',cancelActiveGoal:true});
      const answer = guide.mapPointTarget(point, space);
      if (answer.reason === 'BLOCKED' && !(point.x > minX && point.x < maxX && point.z > minZ && point.z < maxZ)) return Object.freeze({ supported: false, reason: 'OFF_NETWORK' });
      return answer.supported && blocked(point) ? Object.freeze({ supported: false, reason: 'BLOCKED' }) : answer;
    }
  });
}
export const createGuide = options => finish(guideSteps(options));
