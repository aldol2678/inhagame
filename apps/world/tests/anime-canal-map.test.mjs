import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { BUILDINGS } from '../src/basic-campus.js';
import { OBSTACLES, WORLD_BOUNDS } from '../src/campus-layout.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { campusNavGraphData, createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { polygonOverlap } from '../src/polygon-collision.js';

// Both maps on the screen while the look is shown: the corrected campus, its names and a guide who knows its streets.
await nullApp();
const [{ atlasAround, atlasGeometry, atlasLayers, atlasWays }, { ATLAS_BOUNDS }, { guideGraphSteps, guideSteps }, { fittingNames, mapNames }, { mapStyles, mapViewSteps }, { addedSolids, keptSolids }, { finish }] = await Promise.all([
  'atlas', 'atlas-shapes', 'guide', 'map-names', 'map-view', 'solids', 'steps'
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
  for (const { vertices } of BUILDINGS) assert.ok(halls.some(ring => ring.length === vertices.length && ring.every(([x, z], i) => x === vertices[i].x && z === vertices[i].z)));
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
  for (const { id, x, z } of today.nodes) assert.ok(at.get(id)?.x === x && at.get(id).z === z, `${id} is missing`);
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
  for (const goal of [{ x: 55, z: 25 }, { x: 144, z: 104 }, { x: -100, z: 125 }, { x: 230, z: 170 }]) assert.ok(Math.abs(length(guide.solver.solve(gate, goal)) - length(old.solver.solve(gate, goal))) < 1);
  const hill = { x: 250, z: -90 }, way = guide.solver.solve(gate, hill);
  assert.equal(old.mapPointTarget(hill).supported, false);
  assert.ok(guide.mapPointTarget(hill).supported && way.ok && way.points.length > 8 && length(way) > 300);
  const house = addedSolids().find(({ polygon, id, minY }) => id.endsWith('_0') && minY === 0 && within(polygon[0], WORLD_BOUNDS, 20) && old.mapPointTarget(middle(polygon)).supported && polygonOverlap(middle(polygon).x, middle(polygon).z, polygon, 0));
  assert.equal(guide.mapPointTarget(middle(house.polygon)).reason, 'BLOCKED');
  assert.equal(guide.mapPointTarget({ x: WORLD_BOUNDS.maxX + 20, z: 0 }).reason, 'OFF_NETWORK');
});
const middle = polygon => ({ x: polygon.reduce((sum, { x }) => sum + x, 0) / polygon.length, z: polygon.reduce((sum, { z }) => sum + z, 0) / polygon.length });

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
/** A page with the few places the maps' part writes on, and two maps that remember what they were given. */
function screen() {
  const layer = new Part('div'), surface = new Part('div'), stage = new Part('div'), head = new Part('head'), parts = { 'full-map-marker-layer': layer, 'full-map-surface': surface };
  stage.appendChild(surface); surface.appendChild(layer); layer.appendChild(new Part('div'));
  const map = more => ({ given: [], id: 'campus', status() { return { mapSourceId: this.id, mapLabel: '캠퍼스 전체 지도', zoom: 1, panX: 0, panY: 0, selectedPoiId: null, destinationId: null }; }, setDataSource(source, options) { this.given.push([source, options]); this.id = options.id; return true; }, ...more });
  const minimap = map(), fullMap = map({ openState: true }), source = createMiniMapDataSource(), guide = {}, player = { x: 0, z: -118 };
  const game = { minimap, fullMap, source, guide };
  const view = finish(mapViewSteps({ screenMaps: { get: () => ({ ...game }), set: next => Object.assign(game, next) }, getPlayerPosition: () => player, documentLike: { head, createElement: tag => new Part(tag), getElementById: id => parts[id] } }));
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
  assert.equal(large.poiRegistry, today.source.poiRegistry, 'the places are the game\'s');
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
