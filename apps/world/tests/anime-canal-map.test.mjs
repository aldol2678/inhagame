import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { BUILDINGS } from '../src/basic-campus.js';
import { OBSTACLES, WORLD_BOUNDS } from '../src/campus-layout.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { campusNavGraphData, createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { createPlayerAutoMove } from '../src/navigation/player-auto-move.js';
import { createWorldNavigation } from '../src/navigation/world-navigation-bootstrap.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { studentCenterFrontPoint } from '../src/student-center-front.js';

// Both maps on the screen while the look is shown: the corrected campus, its names and a guide who knows its streets.
await nullApp();
const [{ atlasAround, atlasGeometry, atlasLayers, atlasWays }, { ATLAS_BOUNDS }, { guideGraphSteps, guideSteps }, { fittingNames, mapNames }, { mapStyles, mapViewSteps }, { addedSolids, keptSolids }, { finish }, { AIRCRAFT }, { backAt, hallOutline, NO_WAYS, REAR, ROAD_MOVES }, { POND_WALK, SHORE_MOVES, SHORE_WALK }, { LANE_MOVES, NO_LANE }, { FIVE_MOVES }, { HOUSE_MIDDLE, LIBRARY_RING }] = await Promise.all([
  'atlas', 'atlas-shapes', 'guide', 'map-names', 'map-view', 'solids', 'steps', 'aircraft', 'hall-back', 'campus-ways', 'gate-front', 'five-front', 'library-frame'
].map(name => import(`../src/anime-canal/${name}.js`)));
const points = list => list.reduce((sum, { rings }) => sum + rings.reduce((all, ring) => all + ring.length, 0), 0);
const within = ({ x, z }, { minX, maxX, minZ, maxZ }, rim = 0) => x > minX + rim && x < maxX - rim && z > minZ + rim && z < maxZ - rim;

test('the shapes on the maps are read from the ground the look draws', () => {
  assert.doesNotThrow(() => execFileSync(process.execPath, [new URL('../scripts/bake-anime-atlas.mjs', import.meta.url).pathname, '--check'], { stdio: 'pipe' }));
});

test('both maps get rings they can draw, and the small one only what lies around the player', () => {
  const whole = atlasGeometry(), styles = mapStyles();
  for (const { id, kind, style, rings } of whole) {
    assert.ok(id && kind && rings.length, id);
    for (const ring of rings) assert.ok(ring.length > 2 && ring.every(({ x, z }) => Number.isFinite(x + z)), id);
    for (const map of ['minimap', 'full-map']) assert.ok(styles.includes(`.${map}-geometry [data-map-style="${style}"][data-map-kind]`), `${style} on the ${map}`);
  }
  assert.equal(new Set(whole.map(({ id }) => id)).size, whole.length);
  const halls = atlasLayers().find(({ name }) => name === 'hall').rings;
  // 본관 is drawn with its great hall behind it, in one outline.
  for (const { id, vertices } of BUILDINGS) { const shown = id === 'bldg_01' ? hallOutline(vertices) : vertices; assert.ok(halls.some(ring => ring.length === shown.length && ring.every(([x, z], i) => x === shown[i].x && z === shown[i].z)), id); }
  const { vertices: own } = BUILDINGS.find(({ id }) => id === 'bldg_01'), area = ring => Math.abs(ring.reduce((sum, { x, z }, i) => sum + x * ring[(i + 1) % ring.length].z - ring[(i + 1) % ring.length].x * z, 0) / 2);
  const [[a0, a1], long] = [REAR.sides, REAR.front - 9.56], more = (a1 - a0) * long - 11.85 * 10.14;
  assert.ok(Math.abs(area(hallOutline(own)) - area(own) - more) < 1.5, `${area(hallOutline(own)) - area(own)} instead of ${more}`);
  for (const place of [backAt(0, 15), backAt(-8, 20), backAt(20, 5)]) assert.equal(halls.filter(ring => polygonOverlap(place.x, place.z, ring.map(([x, z]) => ({ x, z })), 0)).length, 1);
  for (const middle of [{ x: 0, z: -118 }, { x: 60, z: 40 }, { x: 230, z: 170 }, { x: -150, z: -60 }]) {
    const near = atlasAround(middle, 110);
    assert.ok(near.length < 40 && points(near) < 6000 && points(near) < points(whole) / 3, `${near.length} parts, ${points(near)} points at ${middle.x}, ${middle.z}`);
    for (const { id, rings } of near) for (const ring of rings) assert.ok(ring.length > 2, id);
  }
});

test('every name stands where it belongs and leaves room for the markers', () => {
  const names = mapNames(), streets = atlasWays();
  assert.ok(names.length > 40);
  names.forEach((name, i) => {
    assert.ok(within(name, ATLAS_BOUNDS, 4) && (!i || names[i - 1].rank <= name.rank) && name.turn > -90 && name.turn <= 90, name.text);
    if (name.kind !== 'street' || name.text === '인하문화의거리') return;
    const off = Math.min(...streets.filter(street => street.name === name.text).flatMap(({ points: line }) => line.slice(1).map(([bx, bz], k) => {
      const [ax, az] = line[k], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((name.x - ax) * dx + (name.z - az) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(name.x - ax - dx * t, name.z - az - dz * t);
    })));
    assert.ok(off < .5, `${name.text} is ${off} off its street`);
  });
  const own = createMiniMapDataSource().poiRegistry().list({ includeHidden: true }).map(({ title }) => title);
  for (const { text } of names) assert.ok(!own.includes(text), `${text} has a marker already`);
  const spot = { x: 100, y: 100, size: 11, rank: 1, text: '본관', turn: 0 }, room = { width: 300, height: 300, detail: 1 };
  assert.deepEqual(fittingNames([spot, { ...spot, y: 104 }, { ...spot, y: 130 }], room), [0, 2]);
  assert.deepEqual(fittingNames([spot], { ...room, taken: [{ left: 95, top: 95, width: 8, height: 8 }] }), []);
  assert.deepEqual(fittingNames([{ ...spot, rank: 3 }], room), [], 'small places wait until the map is enlarged');
  assert.deepEqual(fittingNames([{ ...spot, x: 4 }], room), [], 'nothing is cut off at the edge');
});

test('the guide keeps every path it knew, joins the real streets and leads through no wall', () => {
  const today = campusNavGraphData(), { data } = finish(guideGraphSteps()), at = new Map(data.nodes.map(node => [node.id, node]));
  // Only the corners of the road behind 본관, of the lane east of the gate, of the lane before 5호관 and of the walk north of 인경호 lie where the way really runs.
  // The ways through the place where 정석 really stands are left out, with the corners that nothing else leads to; the terrace before it and beside it has ways of its own.
  const built = today.edges.filter(({ lineId }) => /^(garden_library|library_front_link)/.test(lineId)), places = new Map(today.nodes.map(node => [node.id, node])), used = new Set(today.edges.filter(edge => !built.includes(edge)).flatMap(({ a, b }) => [a, b]));
  const through = built.filter(({ a, b }) => Array.from({ length: 41 }, (_, k) => k / 40).some(t => { const [p, q] = [places.get(a), places.get(b)]; return polygonOverlap(p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t, LIBRARY_RING, 0); }));
  assert.ok(built.length < 24 && through.length > 2, `${through.length} of ${built.length} lead through the house`);
  const moves = [...ROAD_MOVES.map(line => line.map(([u, b]) => backAt(u, b))), ...[...LANE_MOVES, ...FIVE_MOVES, ...SHORE_MOVES].map(line => line.map(([x, z]) => ({ x, z })))], moved = [];
  for (const { id, x, z } of today.nodes) {
    if (!used.has(id)) continue;
    const to = moves.find(([from]) => Math.hypot(from.x - x, from.z - z) < .1)?.[1] ?? { x, z };
    if (to.x !== x) moved.push(id);
    assert.ok(at.get(id)?.x === to.x && at.get(id).z === to.z, `${id} is missing`);
  }
  assert.equal(moved.length, moves.length);
  for (const [p, q] of [...NO_WAYS.map(line => line.map(([u, b]) => backAt(u, b))), NO_LANE.map(([x, z]) => ({ x, z }))]) { assert.ok(!data.edges.some(({ a, b }) => [[a, b], [b, a]].some(([c, d]) => Math.hypot(at.get(c).x - p.x, at.get(c).z - p.z) < .3 && Math.hypot(at.get(d).x - q.x, at.get(d).z - q.z) < .3)), 'a way that is none any more'); }
  assert.ok(data.nodes.length > today.nodes.length * 1.8);
  const next = new Map(data.nodes.map(({ id }) => [id, []]));
  for (const { a, b } of data.edges) { next.get(a).push(b); next.get(b).push(a); }
  const reached = new Set([data.nodes[0].id]);
  for (const id of reached) for (const other of next.get(id)) reached.add(other);
  assert.equal(reached.size, data.nodes.length, 'one can get from everywhere to everywhere');

  const solid = [...keptSolids(OBSTACLES), ...addedSolids()].filter(({ polygon, minY = 0, maxY = 0 }) => polygon?.length > 2 && maxY >= 1.2 && minY <= .5).map(({ polygon }) => {
    const xs = polygon.map(({ x }) => x), zs = polygon.map(({ z }) => z);
    return { polygon, box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });
  const motorway = atlasWays().filter(({ kind }) => kind === 'express').flatMap(({ points: line }) => line.slice(1).map((q, i) => [line[i], q]));
  const side = ([ax, az], [bx, bz], [x, z]) => Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
  for (const { source, lineId, a, b } of data.edges) {
    if (!/ANIME_ATLAS/.test(source) && !/atlas/.test(lineId)) continue;
    const p = at.get(a), q = at.get(b), many = Math.ceil(Math.hypot(p.x - q.x, p.z - q.z) * 2) || 1;
    for (let k = 0; k <= many; k++) {
      const x = p.x + (q.x - p.x) * k / many, z = p.z + (q.z - p.z) * k / many;
      assert.ok(within({ x, z }, WORLD_BOUNDS) && !solid.some(({ polygon, box }) => x > box[0] && x < box[1] && z > box[2] && z < box[3] && polygonOverlap(x, z, polygon, 0)), `${lineId} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    const from = [p.x, p.z], to = [q.x, q.z];
    assert.ok(!motorway.some(([c, d]) => side(from, to, c) * side(from, to, d) < 0 && side(c, d, from) * side(c, d, to) < 0), `${lineId} crosses the motorway`);
  }
});

test('ways on the campus stay as they are, and places beyond it are reached along streets', () => {
  const old = createCampusNavigation(), guide = finish(guideSteps()), gate = { x: 0, z: -90 };
  const length = ({ points: way }) => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i].x, p.z - way[i].z), 0);
  for (const goal of [{ x: 97, z: 25 }, { x: 144, z: 104 }, { x: -100, z: 125 }, { x: 230, z: 170 }]) assert.ok(Math.abs(length(guide.solver.solve(gate, goal)) - length(old.solver.solve(gate, goal))) < 1);
  // 학생회관 is reached along the brick walk beside 인경호, which today's guide does not know: it leads around the water.
  const hall = studentCenterFrontPoint(), along = guide.solver.solve(gate, hall);
  assert.ok(length(along) < length(old.solver.solve(gate, hall)) - 80 && POND_WALK.slice(3, 8).every(([x, z]) => along.points.some(p => Math.hypot(p.x - x, p.z - z) < .1)), `${length(along)}`);
  const hill = { x: 250, z: -90 }, way = guide.solver.solve(gate, hill);
  assert.equal(old.mapPointTarget(hill).supported, false);
  assert.ok(guide.mapPointTarget(hill).supported && way.ok && way.points.length > 8 && length(way) > 300);
  const house = addedSolids().find(({ polygon, id, minY }) => id.endsWith('_0') && minY === 0 && within(polygon[0], WORLD_BOUNDS, 20) && old.mapPointTarget(middle(polygon)).supported && polygonOverlap(middle(polygon).x, middle(polygon).z, polygon, 0));
  assert.equal(guide.mapPointTarget(middle(house.polygon)).reason, 'BLOCKED');
  assert.equal(guide.mapPointTarget({ x: WORLD_BOUNDS.maxX + 20, z: 0 }).reason, 'OFF_NETWORK');
});
const middle = polygon => ({ x: polygon.reduce((sum, { x }) => sum + x, 0) / polygon.length, z: polygon.reduce((sum, { z }) => sum + z, 0) / polygon.length });

/** How much farther than straight a way leads between two of its places that lie at most fifteen units apart along it, near its start: a loop on the map shows as a large number. */
function turn({ points: way }) {
  const places = [way[0]];
  for (let i = 1, left = .5; i < way.length && places.length < 120; i++) {
    const p = way[i - 1], q = way[i], long = Math.hypot(q.x - p.x, q.z - p.z);
    let at = left;
    for (; at <= long; at += .5) places.push({ x: p.x + (q.x - p.x) * at / long, z: p.z + (q.z - p.z) * at / long });
    left = at - long;
  }
  let most = 0;
  for (let i = 0; i < places.length; i++) for (let j = i + 6; j < Math.min(places.length, i + 30); j++) most = Math.max(most, (j - i) * .5 / Math.max(.25, Math.hypot(places[i].x - places[j].x, places[i].z - places[j].z)));
  return most;
}

test('nobody between two lines that run side by side is led to the next junction and back', () => {
  const { solver } = finish(guideSteps()), way = (from, to) => solver.solve({ x: from[0], z: from[1] }, { x: to[0], z: to[1] });
  for (const [from, to] of [
    [[120, -10], [0, -60]], [[120, -12], [100, -90]],       // south of 인경호, between the brick walk and the road beside it
    [[98, 12], [84, 1]],                                    // from the lane west of it to the west
    [[86, -84], [30, -20]],                                 // before 6·9호관, to the walk between the plane trees
    [[14, 52], [60, 120]], [[38, 84], [0, -60]],            // behind 본관
    [[74, 114], [0, -60]]                                   // by the back gate
  ]) assert.ok(turn(way(from, to)) < 2, `${from} to ${to}: ${turn(way(from, to)).toFixed(1)}`);
  // Along the shore of 인경호 it leads over the walk that is drawn there.
  const shore = way([103, 13], [131, 47.6]);
  assert.ok(SHORE_WALK.slice(5, 19).every(([x, z]) => shore.points.some(p => Math.hypot(p.x - x, p.z - z) < .1)), JSON.stringify(shore.points));
});

class Part {
  constructor(tag, page) { Object.assign(this, { tag, page, children: [], dataset: {}, style: {}, attributes: new Map(), hidden: false, parentNode: null, clientWidth: 500, clientHeight: 500 }); }
  get firstChild() { return this.children[0] ?? null; }
  appendChild(part) { part.remove(); part.parentNode = this; this.children.push(part); return part; }
  insertBefore(part, other) { part.remove(); part.parentNode = this; this.children.splice(other ? this.children.indexOf(other) : this.children.length, 0, part); return part; }
  remove() { const row = this.parentNode?.children; if (row) row.splice(row.indexOf(this), 1); this.parentNode = null; }
  setAttribute(name, value) { this.attributes.set(name, value); }
  querySelectorAll() { return []; }
  getBoundingClientRect() { return this.className === 'anime-map-credit' ? { left: 300, top: 5, width: 190, height: 12 } : { left: 0, top: 0, width: 500, height: 500 }; }
}
/** A page with the few places the maps' part writes on, and two maps that remember what they were given. `led` hears of another guide and other maps, as the game does. */
function screen(guide = {}, led = () => {}) {
  const layer = new Part('div'), surface = new Part('div'), stage = new Part('div'), head = new Part('head'), parts = { 'full-map-marker-layer': layer, 'full-map-surface': surface };
  stage.appendChild(surface); surface.appendChild(layer); layer.appendChild(new Part('div'));
  const map = more => ({ given: [], id: 'campus', status() { return { mapSourceId: this.id, mapLabel: '캠퍼스 전체 지도', zoom: 1, panX: 0, panY: 0, selectedPoiId: null, destinationId: null }; }, setDataSource(source, options) { this.given.push([source, options]); this.id = options.id; return true; }, ...more });
  const minimap = map(), fullMap = map({ openState: true }), source = createMiniMapDataSource(), player = { x: 0, z: -118 };
  const game = { minimap, fullMap, source, guide };
  const view = finish(mapViewSteps({ screenMaps: { get: () => ({ ...game }), set: next => { const { source: before } = game; Object.assign(game, next); led(game.guide, before, game.source); } }, getPlayerPosition: () => player, documentLike: { head, createElement: tag => new Part(tag), getElementById: id => parts[id] } }));
  return { game, today: { minimap, fullMap, source, guide }, player, view, head, layer, surface };
}

test('the maps show the corrected campus while the look is on, and get everything back afterwards', () => {
  const { game, today, player, view, head, layer, surface } = screen(), { minimap, fullMap } = today;
  assert.ok(!minimap.given.length && !fullMap.given.length && !head.children.length);
  view.setActive(true);
  const [[small]] = minimap.given, [[large, { label }]] = fullMap.given;
  assert.ok(small.bounds === ATLAS_BOUNDS && large.bounds === ATLAS_BOUNDS && label === '캠퍼스 전체 지도');
  assert.equal(large.geometry(), atlasGeometry());
  assert.ok(small.geometry().length < large.geometry().length);
  // The places are the game's; only 우남호 and 정석 have their markers where the look shows them.
  const own = today.source.poiRegistry(), shown = large.poiRegistry(), list = own.list({ includeHidden: true }), shownAt = { 'poi.woonam-aircraft': AIRCRAFT, 'poi.jungseok': HOUSE_MIDDLE }, there = poi => { const at = shownAt[poi.poiId]; return at ? { ...poi, x: at.x, z: at.z } : poi; };
  assert.ok(list.length > 8 && list.filter(poi => there(poi) !== poi).length === 2);
  assert.deepEqual(shown.list({ includeHidden: true }), list.map(there));
  for (const poi of list) assert.deepEqual(shown.get(poi.poiId), there(poi));
  assert.equal(small.poiRegistry(), shown);
  assert.ok(game.source === large && game.guide !== today.guide && game.guide.solver && game.fullMap === fullMap);
  assert.ok(layer.firstChild.className === 'anime-map-names' && surface.children.some(({ className, textContent }) => className === 'anime-map-credit' && /OpenStreetMap/.test(textContent)));
  view.follow();
  assert.ok(view.status().names > 10);

  // The small map is drawn anew when one has walked on.
  const drawn = () => { minimap.given.at(-1)[0].geometry(); return minimap.given.length; }, before = drawn();
  player.x += 10; view.follow(); assert.equal(drawn(), before);
  player.x += 40; view.follow(); assert.equal(drawn(), before + 1);

  // A room has a map of its own; back outside the game hands one drawing to both maps.
  const room = { geometry: () => [] };
  game.minimap.setDataSource(room, { id: 'ROOM', indoor: true }); fullMap.setDataSource(room, { id: 'ROOM' });
  player.x += 90; view.follow();
  assert.ok(minimap.given.at(-1)[0] === room && layer.firstChild.hidden, 'names and streets stay out of a room');
  game.minimap.setDataSource(game.source, { id: 'campus', indoor: false }); fullMap.setDataSource(game.source, { id: 'campus' });
  assert.ok(minimap.given.at(-1)[0] === small && fullMap.given.at(-1)[0] === large);

  view.setActive(false);
  assert.ok(game.minimap === minimap && game.source === today.source && game.guide === today.guide);
  assert.ok(minimap.given.at(-1)[0] === today.source && fullMap.given.at(-1)[0] === today.source);
  assert.ok(!head.children.length && layer.children.length === 1 && surface.children.length === 1);

  // Turned off inside a room it leaves the room's map alone.
  view.setActive(true);
  game.minimap.setDataSource(room, { id: 'ROOM' }); fullMap.setDataSource(room, { id: 'ROOM' });
  view.destroy();
  assert.ok(minimap.given.at(-1)[0] === room && fullMap.given.at(-1)[0] === room && game.source === today.source);
});

test('whoever is on the way when the look comes or goes is led on to the same goal, where it lies now', () => {
  let space = 'campus';
  const own = createCampusNavigation(), { navigation, setCampusNavigation } = createWorldNavigation({ navigationSpaceId: () => space, getElement: () => null, createCampusNavigation: () => own, createBiryongNavigation: () => null, createNavigationHud: () => null });
  const { game, view } = screen(own, setCampusNavigation), start = { x: 40, z: -60 }, heard = [], walks = createPlayerAutoMove();
  navigation.onChange((snapshot, event) => { heard.push(event); walks.syncNavigation(snapshot); });
  const set = target => navigation.setDestination(target, { position: start, spaceId: space }), spot = id => game.source.poiRegistry().get(id), now = () => { const { destination, status, routePoints } = navigation.getSnapshot(); return { destination, status, routePoints }; };
  view.setActive(true); view.setActive(false);
  assert.deepEqual(heard, [], 'nobody is led anywhere without a goal');

  // Every place of the maps: as if it had been chosen after the look came, and as before when it has gone.
  const moved = [];
  for (const { poiId } of game.source.poiRegistry().list({ includeHidden: true })) {
    set(game.guide.poiTarget(spot(poiId)));
    const before = now();
    assert.ok(before.status === 'GUIDING' && walks.start(navigation.getSnapshot()));
    view.setActive(true);
    const led = now();
    if (JSON.stringify(led.destination) !== JSON.stringify(before.destination)) moved.push(poiId);
    assert.ok(walks.active, `${poiId}: whoever walks there by themselves walks on`);
    set(game.guide.poiTarget(spot(poiId)));
    assert.deepEqual(led, now(), poiId);
    view.setActive(false);
    assert.deepEqual(now(), before, `${poiId} afterwards`);
  }
  assert.ok(['poi.woonam-aircraft', 'poi.jungseok'].every(id => moved.includes(id)) && moved.length < 6, moved.join(' '));

  // A goal that is not where the maps have a place stays where it was set: a person, or the door of a house.
  for (const [poiId, x, z] of [['core15.main2-guide', 148.67, 102.26], ['poi.dorm-1', 22.51, -129.73]]) {
    set(own.poiTarget({ poiId, title: poiId, x, z }));
    const before = now().destination;
    view.setActive(true);
    assert.deepEqual(now().destination, before);
    view.setActive(false);
    assert.deepEqual(now().destination, before);
  }

  // A spot on the map where the look has a house: the way ends beside it.
  const low = addedSolids().filter(({ minY = 0 }) => minY <= .5), taken = low.filter(({ maxY }) => maxY > 3).map(({ polygon }) => middle(polygon)).find(p => within(p, WORLD_BOUNDS, 20) && own.mapPointTarget(p).supported && low.some(({ polygon }) => polygonOverlap(p.x, p.z, polygon, 0)));
  set(own.mapPointTarget(taken).target);
  const picked = now();
  view.setActive(true);
  const beside = now(), { x, z } = beside.destination.approach;
  assert.ok(beside.status === 'GUIDING' && beside.destination.id === picked.destination.id && beside.destination.x === taken.x && beside.destination.z === taken.z);
  assert.ok(Math.hypot(x - taken.x, z - taken.z) < 14 && !low.some(({ polygon }) => polygonOverlap(x, z, polygon, 0)), `${x} ${z}`);
  view.setActive(false);
  assert.deepEqual(now(), picked);

  // In a room the goal waits, and the way there begins outside.
  set(own.poiTarget(spot('poi.woonam-aircraft')));
  space = 'ROOM_1'; navigation.update({ position: { x: 1, z: 1 }, spaceId: space });
  view.setActive(true);
  assert.ok(now().status === 'PAUSED' && now().destination.x === AIRCRAFT.x && !now().routePoints.length);
  space = 'campus'; navigation.update({ position: start, spaceId: space });
  assert.ok(now().status === 'GUIDING' && now().routePoints.length > 1);
  // Whoever has arrived has arrived.
  navigation.update({ position: AIRCRAFT.view, spaceId: space });
  assert.equal(now().status, 'ARRIVED');
  const many = heard.length;
  view.setActive(false);
  assert.ok(now().status === 'ARRIVED' && heard.length === many);
});

test('a map point unavailable in the other look clears active and paused auto-move', () => {
  let space = 'campus';
  const own = createCampusNavigation(), runtime = createWorldNavigation({ navigationSpaceId: () => space, getElement: () => null, createCampusNavigation: () => own, createBiryongNavigation: () => null, createNavigationHud: () => null });
  const { navigation, setCampusNavigation } = runtime, { game, view } = screen(own, setCampusNavigation);
  const position = { x: 0, z: -98 }, point = { x: 20, z: -105 }, autoMove = createPlayerAutoMove();
  navigation.onChange(snapshot => autoMove.syncNavigation(snapshot));
  for (const paused of [false, true]) {
    space = 'campus';
    view.setActive(true);
    const chosen = game.guide.mapPointTarget(point);
    assert.ok(chosen.supported);
    assert.equal(own.mapPointTarget(point).reason, 'OFF_NETWORK');
    assert.equal(own.graph.nearestEdgePoint(point, { maxDistance: 14 }), null);
    navigation.setDestination(chosen.target, { spaceId: space, position });
    assert.ok(autoMove.start(navigation.getSnapshot()));
    if (paused) { space = 'ROOM'; navigation.update({ spaceId: space, position }); assert.ok(autoMove.paused); }
    view.setActive(false);
    assert.equal(navigation.getSnapshot().destination, null);
    assert.equal(navigation.status, 'IDLE');
    assert.ok(!autoMove.active && !autoMove.paused);
    assert.equal(autoMove.update(navigation.getSnapshot(), position), false);
  }
});

test('an unavailable point on a replacement guide fails closed in the reverse direction too', () => {
  let space = 'campus';
  const own = createCampusNavigation(), runtime = createWorldNavigation({ navigationSpaceId: () => space, getElement: () => null, createCampusNavigation: () => own, createBiryongNavigation: () => null, createNavigationHud: () => null });
  const unsupported = { ...own, graph: { nearestEdgePoint: () => null }, mapPointTarget: () => ({ supported: false, reason: 'OFF_NETWORK' }) };
  const source = createMiniMapDataSource(), position = { x: 0, z: -98 }, autoMove = createPlayerAutoMove();
  const { navigation } = runtime;
  navigation.onChange(snapshot => autoMove.syncNavigation(snapshot));
  const point = own.mapPointTarget({ x: 0, z: -90 });assert.ok(point.supported);
  for (const paused of [false, true]) {
    space = 'campus';runtime.setCampusNavigation(own, source, source);
    navigation.setDestination(point.target, { spaceId: space, position });assert.ok(autoMove.start(navigation.getSnapshot()));
    if (paused) { space = 'ROOM';navigation.update({ spaceId: space, position });assert.ok(autoMove.paused); }
    runtime.setCampusNavigation(unsupported, source, source);
    assert.equal(navigation.destination, null);
    assert.ok(!autoMove.active && !autoMove.paused);
  }
});
