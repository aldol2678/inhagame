import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { moveAroundObstacles } from '../src/world-collision.js';

// The stand above the courts, the avenue over it and the western side of the stadium: hills, steps and walls of their own while the look is shown, today's stadium without it.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [north, west, { FENCES, inStadium, stadiumOf }, avenue, { createSolids, keptSolids }, { loadLiftField }, { KIND, collectGround }, { layRoads, ROAD_ZONES }, { Sheets }, { finish }, { sportsSteps }, { CampusChunkRenderer }, { RenderChunkRegistry }] = await Promise.all([
  load('north-stand'), load('stadium-west'), load('sports-ground'), load('plane-avenue'), load('solids'), load('lift'), load('ground-tiles'), load('road-plan'), load('road-tools'), load('steps'), load('houses-sports'), import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const { atStand, isOldStand, standAt, standLift } = north, { atWest, COVERED, FLIGHTS, isOldWest, RAMP_LINE, WEST_FENCES, westLift } = west;
const field = loadLiftField(), foot = WALK_SHAPE.footOffset, solids = createSolids({ getPlayerPosition: () => ({ x: 0, z: -118 }) });
const shown = run => { solids.setActive(true); try { return run(); } finally { solids.setActive(false); } };
/** How high somebody stands above the lawns of the canal, in the picture. */
const drawn = (x, z) => roadviewGroundHeight(x, z) + field.heightAt(x, z);
/** Walks from place to place in small steps, and tells how far one ends from the last and the highest step on the way. */
function walk(places, step = .12) {
  let [x, z] = places[0], at = { x, z, y: roadviewGroundHeight(x, z) + foot }, steepest = 0;
  for (const [tx, tz] of places.slice(1)) {
    const many = Math.ceil(Math.hypot(tx - at.x, tz - at.z) / step), dx = (tx - at.x) / many, dz = (tz - at.z) / many;
    for (let k = 0; k < many; k++) {
      const next = moveAroundObstacles(at, dx, dz);
      steepest = Math.max(steepest, Math.abs(drawn(next.x, next.z) - drawn(at.x, at.z)));
      at = { ...next, y: roadviewGroundHeight(next.x, next.z) + foot };
    }
  }
  return { off: Math.hypot(at.x - places.at(-1)[0], at.z - places.at(-1)[1]), steepest };
}
const stadium = (...rows) => rows.map(([u, v]) => inStadium(u, v)), stand = (...rows) => rows.map(([a, out]) => standAt(a, out));

const campus = new pc.Entity('CampusCoordinateFrame');
campus.setLocalScale(1, 1, -1);
app.root.addChild(campus);
const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), today = collectGround(base);

test('the hills on both sides of the stadium are stored as they were planned', () => {
  let looked = 0;
  for (let x = -142; x < -12; x++) for (let z = -4; z < 112; z++) for (const [inside, lift] of [[atStand, standLift], [atWest, westLift]]) {
    if (!inside(x, z) || (lift === westLift && atStand(x, z))) continue;
    looked++;
    assert.ok(Math.abs(field.heightAt(x, z) - lift(x, z)) < .006, `${field.heightAt(x, z)} instead of ${lift(x, z)} at ${x}, ${z}`);
  }
  assert.ok(looked > 1700, `${looked}`);
});

test('one climbs from the courts to the avenue, to the road and to the car park, and only with the look', () => {
  const ways = {
    'over the rows': stand([12, 7.2], [12, -2]), 'over the eastern rows': stand([58, 7.2], [58, -1.2]), 'down the slope': stand([-3, 6.6], [-3.4, -3]),
    'up the low steps': stadium([55, 1.5], [55, -2.5]), 'between the pitches': stadium([79, -6], [79, -27]),
    'to the car park': stadium([65, 43], [65, 50.4]), 'beside the caged pitch': stadium([39, 43.5], [39, 50.4]),
    'up the southern flight': stadium([44.6, 45.15], [47.7, 45.15], [47.7, 47]), 'up the northern flight': stadium([50.8, 45.15], [47.7, 45.15], [47.7, 47]), 'up the covered rows': stadium([47.7, 47], [47.7, 50.4]),
    'into the caged pitch': stadium([18.05, 45.3], [18.05, 48.5], [30, 51]), 'from the car park to the avenue': [inStadium(77, 94.5), ...RAMP_LINE, inStadium(94.5, 91.4)]
  };
  shown(() => { for (const [name, way] of Object.entries(ways)) { const { off, steepest } = walk(way); assert.ok(off < .05 && steepest < .11, `${name}: ${off} from its end, ${steepest} at once`); } });
  // Today the walls of the sunken stadium are in the way there.
  for (const name of ['up the low steps', 'to the car park', 'beside the caged pitch']) assert.ok(walk(ways[name]).off > 1, name);
  const gone = OBSTACLES.filter(solid => isOldStand(solid) || isOldWest(solid));
  assert.ok(gone.length === 19 && gone.every(({ id }) => id.startsWith('sports_')) && gone.every(solid => keptSolids(OBSTACLES, { hills: false }).includes(solid)));
});

test('the steps that are drawn are the steps one climbs', () => {
  const count = {};
  shown(() => {
    for (const zone of ['northStand', 'stadiumWest', 'planeAvenue']) {
      const sheets = new Sheets(today); ROAD_ZONES[zone](sheets);
      const { faces, paints } = finish(sheets.overSteps(today, field.heightAt));
      for (let t = faces.laid; t < faces.count; t++) {
        if (!paints[faces.tags[t]].shaped) continue;
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = faces.corners.subarray(t * 9, t * 9 + 9), x = (ax + bx + cx) / 3, z = (az + bz + cz) / 3, [u, v] = stadiumOf(x, z);
        // The pavement reaches three hundredths over the rim of the pit, so that no gap shows; one walks on it from beside the pit.
        const above = (ay + by + cy) / 3 - roadviewGroundHeight(...v > 0 && v < .05 ? inStadium(u, -.02) : [x, z]);
        if (Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) < .01) continue;
        count[zone] = (count[zone] ?? 0) + 1;
        // Whoever walks glides over the middle of the treads.
        assert.ok(Math.abs(above) < .11, `${zone}: ${above} above the feet at ${x.toFixed(2)}, ${z.toFixed(2)}`);
      }
    }
  });
  assert.ok(count.northStand > 1500 && count.stadiumWest > 150 && count.planeAvenue > 1500, JSON.stringify(count));
});

test('the caged pitch in the west is closed but for its gate, and the covered stand has walls behind and beside it', () => shown(() => {
  WEST_FENCES.forEach(({ from, to, gates }, side) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), [du, dv] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long], at = (along, out) => [from[0] + du * along + dv * out, from[1] + dv * along - du * out];
    for (let along = .6; along < long - .5; along += .35) {
      const { off } = walk([at(along, -.8), at(along, .8)]), open = gates.some(([a, b]) => along > a + .3 && along < b - .3), closed = !gates.some(([a, b]) => along > a - .3 && along < b + .3);
      if (open) assert.ok(off < .05, `side ${side}: no way out at ${along}`);
      if (closed) assert.ok(off > .5, `side ${side}: open at ${along}`);
    }
  });
  const [a, b] = COVERED.us, top = (COVERED.rear + COVERED.seats) / 2;
  for (const way of [[[47.7, top], [47.7, top + 4]], [[b - 1, top], [b + 1.5, top]], [[a + 1, top], [a - 1.5, top]]]) assert.ok(walk(stadium(...way)).off > .8, `through a wall at ${way[1]}`);
  // Nobody gets onto the podium but over its stairs.
  for (let u = a + .5; u < b - .4; u += .4) if (u < FLIGHTS.feet[0] - .3 || u > FLIGHTS.feet[1] + .3) assert.ok(walk(stadium([u, 44.6], [u, 46.8])).off > .8, `onto the podium at ${u}`);
}));

test('the avenue shows its lines, humps and squares, and its walk has kerbs', () => {
  const { faces, paints } = layRoads(today), topAt = ([x, z]) => {
    let best = -Infinity, kind = null;
    for (let t = 0; t < faces.count; t++) {
      const k = t * 9, c = faces.corners, ax = c[k], az = c[k + 2], bx = c[k + 3], bz = c[k + 5], cx = c[k + 6], cz = c[k + 8];
      if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x) || (az < z && bz < z && cz < z) || (az > z && bz > z && cz > z)) continue;
      const size = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); if (!size) continue;
      const s = ((x - ax) * (cz - az) - (z - az) * (cx - ax)) / size, w = ((bx - ax) * (z - az) - (bz - az) * (x - ax)) / size;
      if (s < -1e-5 || w < -1e-5 || s + w > 1 + 1e-5) continue;      // also on the line between two pieces
      const y = c[k + 1] + s * (c[k + 4] - c[k + 1]) + w * (c[k + 7] - c[k + 1]);
      if (y >= best) { best = y; ({ kind } = paints[faces.tags[t]]); }
    }
    return kind;
  };
  const { BENCHES, HUMPS, HEDGE, WALK } = avenue, middle = (WALK.near + WALK.far) / 2;
  assert.ok(HUMPS.length > 1 && BENCHES);
  for (const a of [5, 25, 37, 58]) assert.equal(topAt(standAt(a, 7.4)), KIND.asphalt, `the road at ${a}`);
  for (const [from, to] of HEDGE.parts) assert.equal(topAt(standAt((from + to) / 2, (HEDGE.near + HEDGE.far) / 2)), KIND.soil, `the bed at ${from}`);
  for (const [from, to] of WALK.parts) { assert.equal(topAt(standAt((from + to) / 2, WALK.near + .2)), KIND.brick, `the walk at ${from}`); assert.ok([KIND.brick, KIND.marking].includes(topAt(standAt((from + to) / 2, middle)))); }
  // Every hump has pale teeth across the road.
  for (const a of HUMPS) assert.ok(Array.from({ length: 24 }, (_, k) => topAt(standAt(a - .5 + (k % 4) * .33, 6.2 + Math.floor(k / 4) * .5))).filter(kind => kind === KIND.marking).length > 4, `the hump at ${a}`);
});

test('the houses of the stadium stand on its ground', () => {
  const shells = finish(sportsSteps(field.heightAt)), of = id => shells.find(shell => shell.id === id);
  assert.ok(['sports_stadium', 'sports_grounds', 'sports_stand'].every(of), shells.map(({ id }) => id).join());
  for (const { id, shell } of shells) {
    const { position, index } = shell.finish(), heights = position.filter((_, i) => i % 3 === 1);
    assert.ok(position.every(Number.isFinite) && index.length / 3 < 60000, `${id}: ${index.length / 3} triangles`);
    // The mast of the floodlight is the highest thing, some 19 m.
    assert.ok(Math.max(...heights) < 10.5 && Math.min(...heights) > -2.5, `${id}: from ${Math.min(...heights)} to ${Math.max(...heights)}`);
  }
  assert.ok(FENCES.length > 6);
});
