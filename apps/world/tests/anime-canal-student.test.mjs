import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { STUDENT_BACK_GATE_WALK } from '../src/back-approach-layout.js';
import { OBSTACLES } from '../src/campus-layout.js';
import { HUMAN_HEIGHT, WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { peopleGroundHeight, roadviewGroundHeight } from '../src/roadview-layout.js';
import { studentCampusGroundHeight, studentCampusStep } from '../src/student-center-runtime.js';
import { cameraSafeFraction, campusObstacles, canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';

// 학생회관 in the look: a house, a front, stairs and a yard of its own around the rooms that people walk through in the game.
const { pc, app } = await nullApp();
const load = name => import(`../src/anime-canal/${name}.js`);
const [{ hallAt, hallOf, spiralAt: P, TIER }, front, { OPENINGS, STAIR_WAY, yardSolids }, { builtSolids, createSolids, keptSolids }, { atlasLayers }, { loadLiftField }, { hillLift }, { within }, { leadAround }, { drawHouse, ON_FLAT }, { collectGround }, { layRoads }, { LEVEL }, { CampusChunkRenderer }, { RenderChunkRegistry }] = await Promise.all([
  load('student-hall'), load('student-front'), load('student-yard'), load('solids'), load('atlas'), load('lift'), load('raised-ground'), load('real-map'), load('people-ways'), load('building-plans'), load('ground-tiles'), load('road-plan'), load('road-tools'),
  import('../src/campus-chunk-renderer.js'), import('../src/render-chunk-registry.js')]);
const { atHall, beforeRooms, COURT, CURVE, DECK, FLOOR, FLOORS, hallGround, hallLift, isOldStudent, passage, SQUARE, studentOutline, studentSolids, SUNK } = front;
const reaches = ({ polygon }, r = 66) => polygon?.some(({ x, z }) => Math.hypot(x - 150, z - 10) < r) ?? false;
const today = OBSTACLES.filter(solid => reaches(solid)), look = [...keptSolids(OBSTACLES), ...builtSolids()].filter(solid => reaches(solid));

const field = loadLiftField(), foot = WALK_SHAPE.footOffset, AWAY = Object.freeze({ x: 0, y: foot, z: -118 });
let player = AWAY;
const solids = createSolids({ getPlayerPosition: () => player });
const shown = run => { player = AWAY; solids.setActive(true); try { return run(); } finally { solids.setActive(false); player = AWAY; } };
const supportAt = (x, z) => studentCampusGroundHeight(x, z, player.y - foot) ?? roadviewGroundHeight(x, z);
/** How high somebody stands above the lawns of the canal, in the picture. */
const drawn = () => player.y - foot + field.heightAt(player.x, player.z);
/** One step as player-controller.js takes it on foot. */
function stride(dx, dz) {
  const student = studentCampusStep(player, dx, dz), next = student ?? moveAroundObstacles(player, dx, dz), ground = foot + (student?.elevation ?? supportAt(next.x, next.z));
  const follows = Math.abs(player.y - foot - (student?.previousElevation ?? supportAt(player.x, player.z))) < .08;
  player = { x: next.x, z: next.z, y: Math.max(ground, resolveHeight({ x: next.x, z: next.z, y: player.y }, follows ? ground : player.y - .1, ground)) };
}
/** Walks from place to place of the frame of the house (metres), beginning on the highest floor up to `level`; tells how far one ends from the last place, how high, and the highest step on the way. */
function walk(places, level = -.6, step = .12) {
  const from = hallAt(...places[0]); player = { ...from, y: foot + level }; player.y = foot + supportAt(from.x, from.z);
  let steepest = 0;
  for (const place of places.slice(1)) {
    const { x, z } = hallAt(...place), many = Math.ceil(Math.hypot(x - player.x, z - player.z) / step), dx = (x - player.x) / many, dz = (z - player.z) / many;
    for (let k = 0; k < many; k++) { const was = drawn(); stride(dx, dz); steepest = Math.max(steepest, Math.abs(drawn() - was)); }
  }
  const to = hallAt(...places.at(-1));
  return { off: Math.hypot(player.x - to.x, player.z - to.z), steepest, high: drawn() };
}
const doors = OPENINGS.filter(({ door }) => door).map(({ xs: [a, b] }) => (a + b) / 2);

test('the hills that carry the house and its front are stored as they were planned', () => {
  let looked = 0;
  for (let x = 100; x < 192; x++) for (let z = -34; z < 60; z++) {
    const lift = hallLift(x, z);
    if (lift === null || hillLift(x, z) !== lift) continue;
    looked++;
    assert.ok(atHall(x, z) && Math.abs(field.heightAt(x, z) - lift) < .006, `${field.heightAt(x, z)} instead of ${lift} at ${x}, ${z}`);
  }
  assert.ok(looked > 1300, `${looked}`);
});

test('one walks up every stair, down to the shops, through the rooms and out behind them', () => {
  const ways = {
    'the broad stair, north of its rail': [[P(10.5, 2.4), P(5.6, 2.4), P(-1, 3)], DECK], 'the broad stair, south of it': [[P(10.5, 6.4), P(5.6, 6.4), P(-1, 6.4)], DECK], 'close to the pink wall': [[P(10.5, 1.2), P(5.6, 1.2), P(1.2, 1.2), P(.6, 6), P(-3, 6)], DECK],
    'the steps of the court': [[[16, 35], [16, 30]], COURT], 'the fan, then through the pink wall': [[[15.9, 30.4], [15.9, 25], P(-9, -1), P(-9, 1.3), [8, 13], [5, 11], [-6, 9]], DECK], 'the fan in the west': [[[10.3, 30], [13.3, 25]], DECK], 'the fan in the east': [[[22.6, 29], [17, 24.6]], DECK],
    'the stair beside the tall end': [[[-36.9, 6], [-36.9, -3.1], [-33, -3.1], [-31, 2]], DECK], 'the same close to its wall': [[[-36.1, 6], [-36.1, -3.2]], DECK], 'the terrace from end to end': [[[-26, 2.6], [-19, 5], [-10.5, 9.5], [0, 8], [14, 9], [29, 9]], DECK, 2.1],
    'the curved steps and the door of the shops': [[[-25, 14], [-20.6, 10.9], [-17.9, 11.5], [-16.2, 10.7], [-14.6, 9.9], [-6, 10]], SUNK], 'the curved steps in the north': [[[-21.5, 21], [-15.2, 20.5], [-15.2, 15.2], [-18, 13.6]], SUNK], 'the curved steps in the south': [[[-33, 12], [-33, 4.6]], SUNK],
    'the ramp': [[[-20.4, 28.3], [-9.8, 28.3], [-8.6, 26.9], [-10.4, 26.6], [-17.6, 26.6], [-18.8, 25.6], [-18.4, 24.5], [-14.2, 24.5]], SUNK],
    'the passage under the wing': [[[31.8, 33], [31.8, 27], [31.8, 16], [31.8, -20]], FLOOR], 'the walk under the terrace': [[[33.4, 20], [33.4, 9.9], [27, 9.9], [-10, 9.9]], SUNK],
    'from the shops into the hall': [[[-17.9, 11.5], [-16.2, 10.7], [-14.6, 9.9], [-13, 8], [-13, -2], [-12.5, -2.5], [-12.5, -4.5], [-8, -9], [-1, -9], [0, -10]], SUNK], 'out at the back': [[[-16, 8], [-16, -2], [-15.5, -2.5], [-15.5, -15], [-16.5, -16], [-18, -16], [-25, -16], [-25, -21.5]], FLOOR], 'in from the passage': [[[32, -20], [29, -20], [27, -22], [18, -22], [12.5, -16.5], [6.5, -16.5], [0, -10]], SUNK],
    'from the terrace into the cafeteria': [[[0, 11], [0, 0], [1, -1], [5.5, -1], [10, -5.5], [10, -7], [12, -9], [14, -9], [15, -10]], DECK, 2.1],
    'the stair of the wing': [[[36.6, 34.7], [46.5, 34.7], [55, 33.4], [62, 34]], FLOOR + 1.95], 'round that stair': [STAIR_WAY], ...Object.fromEntries(doors.map((x, k) => [`behind the cars to the opening ${k} of the turquoise wall`, [[[74.6, 39.4], [74.4, 38.4], [x, 38.4], [x, 37.2]]]]))
  };
  shown(() => {
    for (const [name, [way, end, level]] of Object.entries(ways)) {
      const { off, steepest, high } = walk(way, level);
      assert.ok(off < .06 && steepest < .11, `${name}: ${off.toFixed(2)} from its end, ${steepest.toFixed(2)} at once`);
      if (end) assert.ok(Math.abs(high - end) < .06, `${name}: ${high.toFixed(2)} instead of ${end}`);
      const back = walk([...way].reverse(), end ? end - FLOOR + .1 : level);
      assert.ok(back.off < .06 && back.steepest < .11, `${name}, and back: ${back.off.toFixed(2)} from its beginning, ${back.steepest.toFixed(2)} at once`);
    }
    // Under the wing and the end of the terrace everybody stays below, those too who only ask how high the ground is.
    for (let u = 30; u < 37.6; u += .5) for (let v = -14; v < 26; v += .5) { const { x, z } = hallAt(u, v); for (const ground of [roadviewGroundHeight, peopleGroundHeight]) assert.ok(Math.abs(ground(x, z) + field.heightAt(x, z) - passage(v)) < .06, `${(ground(x, z) + field.heightAt(x, z)).toFixed(2)} at ${u}, ${v}`); }
  });
  // Today the front has neither a fan nor a sunken walk, and the yard no stair.
  for (const name of ['the fan in the east', 'the curved steps in the south', 'the ramp']) { const { off, high } = walk(ways[name][0]); assert.ok(off > .5 || Math.abs(high - ways[name][1]) > .3, name); }
});

/** What stands on each floor before the house, or beside it so close that nobody can stand there. */
const RAMP = 'ramp_\\w+', of = (...names) => new RegExp(`^student_hall_(${names.join('|')})$`), STANDS = {
  sunk: new RegExp(`${of('closed', 'pocket', 'glass_\\d', 'shop_pier_\\d', 'middle', 'middle_side', 'side_wall', 'end_wall_0', 'rail_[01]_0_\\d', RAMP).source}|:SC1_RoundedCulture:`),
  curve: of('end_wall_0', 'rail_[01]_0_\\d', RAMP), outer: of('bollard_0', RAMP), turn: of('closed', RAMP), inner: of('closed', 'glass_0', RAMP), bend: of(RAMP),
  court: of('closed', 'stair_foot', 'pink', 'middle', 'middle_side', 'column_\\d', 'rail_[23]_\\d_\\d', 'yard_wall_\\d'), courtSteps: of('closed', 'pink', 'yard_wall_\\d', 'rail_3_\\d_\\d'),
  stair: of('closed', 'parapet_0', 'pink', 'rail_2_\\d_\\d'), fan: of('middle_side', 'stair_foot', 'rail_3_\\d_\\d'), platform: of('middle_side', 'stair_foot', 'pink', 'pink_inner', 'rail_3_\\d_\\d'), gate: of('pink', 'pink_inner'),
  terrace: new RegExp(`${of('west', 'corner', 'planter', 'middle', 'middle_side', 'parapet_\\d', 'wall_\\d', 'side_\\w+', 'papered', 'pink', 'pink_inner', 'pier_\\d', 'pillar', 'terrace_end_\\d', 'table_\\d', 'chair_\\d_\\d', 'lamp_\\d', 'rail_2_\\d_\\d').source}|^student:(exterior|interior2):\\d+:(HorizontalBand|SC1_RoundedCulture|SC2_MainMass|SC2Entry\\w+|Cafe\\w+):`),
  side: of('west', 'side_\\w+', 'pocket', 'end', 'cheek_\\w+', 'parapet_6'), sill: of('west', 'side_\\w+', 'parapet_6', 'wall_5'),
  passage: new RegExp(`${of('middle', 'east', 'column_\\d', 'yard_wall_\\d', 'terrace_end_\\d').source}|:(SC1_PublicWing|SC1FloorPublic):`),
  wing_stair: /^student_yard_(stair_\w+|landing|side)$|^student_hall_gallery_flight_\d$/, porch: /^student_yard_(front|gallery|end|side|landing|panel|stair_\w+)$|^student_hall_(east|gallery\w*|pillar_\d)$|^student:PondLeftWingColumn/
};

let known = null;
/** The ground as it is drawn there, above the hills, and every face of the house with its front: the three corners and the side it shows. */
function facesThere() {
  if (known) return known;
  const campus = new pc.Entity('CampusCoordinateFrame'); campus.setLocalScale(1, 1, -1); app.root.addChild(campus);
  const { base } = new CampusChunkRenderer(app, campus, new RenderChunkRegistry()), { faces } = layRoads(collectGround(base)), near = (x, z) => Math.hypot(x - 145, z - 12) < 48, ground = [], house = [];
  for (let t = 0; t < faces.count; t++) { const corners = Array.from(faces.corners.subarray(t * 9, t * 9 + 9)); if (near(corners[0], corners[2])) ground.push({ corners, normal: Array.from(faces.normals.subarray(t * 3, t * 3 + 3)) }); }
  for (const [id, own] of [['bldg_07', FLOOR], ['bldg_07_front', 0]]) {
    const { position: p, normal, index } = drawHouse(id);
    for (let t = 0; t < index.length; t += 3) house.push({ corners: [0, 1, 2].flatMap(n => { const k = index[t + n] * 3; return [p[k], p[k + 1] + own, p[k + 2]]; }), normal: Array.from(normal.slice(index[t] * 3, index[t] * 3 + 3)) });
  }
  return known = { ground, house };
}

test('every floor before the house is free but for what stands on it, and what is drawn is what one stands on', () => {
  const { ground, house } = facesThere(), cells = new Map(), key = (x, z) => `${Math.floor(x)} ${Math.floor(z)}`;
  const add = (corners, lifted = false) => {
    const [a, , c, d, , f, g, , i] = corners, size = (d - a) * (i - c) - (f - c) * (g - a); if (Math.abs(size) < 1e-7) return;
    for (let x = Math.floor(Math.min(a, d, g)); x <= Math.max(a, d, g); x++) for (let z = Math.floor(Math.min(c, f, i)); z <= Math.max(c, f, i); z++) { const k = `${x} ${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ corners, size, lifted }); }
  };
  for (const { corners } of ground) add(corners, true);
  for (const { corners, normal } of house) if (normal[1] > .8) add(corners);
  /** The highest thing drawn at a place up to a height. */
  const topAt = (x, z, most) => {
    const lift = field.heightAt(x, z); let best = -Infinity;
    for (const { corners: [a, b, c, d, e, f, g, h, i], size, lifted } of cells.get(key(x, z)) ?? []) {
      const s = ((x - a) * (i - c) - (z - c) * (g - a)) / size, w = ((d - a) * (z - c) - (f - c) * (x - a)) / size, y = b + s * (e - b) + w * (h - b) + (lifted ? lift : 0);
      if (s > -1e-6 && w > -1e-6 && s + w < 1 + 1e-6 && y <= most && y > best) best = y;
    }
    return best;
  };
  shown(() => {
    for (const [name, { ring, box: [u0, u1, v0, v1], at }] of Object.entries(FLOORS)) {
      let many = 0, free = 0;
      for (let u = Math.ceil(u0 * 2) / 2 + .013; u < u1; u += .5) for (let v = Math.ceil(v0 * 2) / 2 + .013; v < v1; v += .5) {
        if (!within([u, v], ring)) continue;
        const { x, z } = hallAt(u, v), high = at(u, v), spot = { x, z, y: high - hallGround(x, z) + foot }, stop = campusObstacles(spot, .3).filter(solid => !canOccupy(spot, WALK_SHAPE, [solid]));
        many++;
        for (const { id } of stop) assert.match(id, STANDS[name], `${name}: ${id} at ${u}, ${v}`);
        if (stop.length) continue;
        free++;
        const top = topAt(x, z, high + .3), over = topAt(x, z, high + HUMAN_HEIGHT);
        assert.ok(Math.abs(top - high) < .11, `${name}: feet at ${high.toFixed(2)}, drawn ${top.toFixed(2)} at ${u}, ${v}`);
        assert.ok(over < high + .3, `${name}: feet at ${high.toFixed(2)}, and something level hangs before the knees or the head, ${over.toFixed(2)} high, at ${u}, ${v}`);
      }
      assert.ok(free > many * (['outer', 'inner', 'sill'].includes(name) ? 0 : ['turn', 'bend', 'side'].includes(name) ? .2 : .5), `${name}: ${free} of ${many} places`);
    }
  });
  // Between the rooms of the game, the way before them and the passage no finger's breadth is without a floor.
  for (const [[a, b], [c, d]] of [[[-14.6, 3], [-14.6, 14]], [[-8, 3], [-8, 11]], [[5, 3], [5, 11]], [[20, 3], [20, 11]], [[27, 3], [27, 11]], [[24, 10], [34, 10]], [[24, 7.6], [34, 7.6]]]) for (let k = 0, many = Math.hypot(c - a, d - b) / .02; k < many; k++) {
    const u = a + (c - a) * k / many, v = b + (d - b) * k / many, { x, z } = hallAt(u, v), top = topAt(x, z, SUNK + .1);
    assert.ok(Math.abs(top - SUNK) < .06, `the floor ${top.toFixed(3)} high at ${u.toFixed(2)}, ${v.toFixed(2)}`);
  }
});

test('whoever stands on the sunken walk sees no gap between its floors, walls and steps', () => {
  const { ground, house } = facesThere(), RAD = Math.PI / 180, eye = SUNK + .8, gaps = [];
  const faces = [...ground.map(({ corners, normal }) => ({ corners: corners.map((v, k) => k % 3 === 1 ? v + field.heightAt(corners[k - 1], corners[k + 1]) : v), normal })), ...house];
  for (const [u, v] of [[-14.4, 24.4], [-13.9, 21.5], [-15.3, 16.5], [-18.6, 11.4], [-24, 7.4], [-30, 5], [-33.9, 4.2], [-17.6, 24.6], [-19, 25.2], [-9.6, 9], [12, 9]]) {
    const { x, z } = hallAt(u, v);
    for (let turn = .4; turn < 360; turn += 3) {
      // Everything along one direction, as lines on the upright plane through it: how far away and how high they begin and end.
      const dx = Math.sin(turn * RAD), dz = Math.cos(turn * RAD), lines = [];
      for (const { corners, normal } of faces) {
        const off = [0, 3, 6].map(k => (corners[k] - x) * dz - (corners[k + 2] - z) * dx);
        if (off[0] < 0 === off[1] < 0 && off[1] < 0 === off[2] < 0) continue;
        const ends = [0, 1, 2].flatMap(k => {
          const n = (k + 1) % 3; if (off[k] < 0 === off[n] < 0) return [];
          const t = off[k] / (off[k] - off[n]), [px, py, pz] = [0, 1, 2].map(m => corners[k * 3 + m] + (corners[n * 3 + m] - corners[k * 3 + m]) * t);
          return [[(px - x) * dx + (pz - z) * dz, py - eye]];
        });
        if (ends.length === 2 && Math.max(ends[0][0], ends[1][0]) > 0) lines.push({ ends, level: normal[1], facing: normal[0] * dx + normal[2] * dz });
      }
      for (let down = 2.5; down < 60; down += down < 20 ? .5 : 2) {
        const fall = Math.tan(down * RAD), seen = lines.some(({ ends: [[a, p], [b, q]], level, facing }) => {
          const above = p + a * fall, below = q + b * fall;
          return facing < level * fall && above > -1e-6 !== below > 1e-6 && a + (b - a) * above / (above - below) > 0;
        });
        if (!seen) gaps.push(`from ${u}, ${v} towards ${[1, 2, 4].map(d => { const at = hallOf(x + dx * d, z + dz * d); return at.map(n => n.toFixed(1)).join(', '); }).join(' / ')}, ${down} degrees down`);
      }
    }
  }
  assert.deepEqual(gaps, []);
});

test('the uppermost of the curved steps ends at the band before them, not below it', () => {
  const { position: p } = drawHouse('bldg_07_front');
  for (const place of CURVE.high) {
    const { x, z } = hallAt(...place); let top = -Infinity;
    for (let k = 0; k < p.length; k += 3) if (Math.hypot(p[k] - x, p[k + 2] - z) < .01 && p[k + 1] < SQUARE + .2) top = Math.max(top, p[k + 1]);
    assert.ok(Math.abs(top - field.heightAt(x, z) - LEVEL.paving) < .003, `${top - field.heightAt(x, z)} above the hills at ${place}`);
  }
});

test('the walls that are drawn beside these floors are walls', () => shown(() => {
  let many = 0;
  for (const [id, own] of [['bldg_07', FLOOR], ['bldg_07_front', 0]]) {
    const { position: p, normal, index } = drawHouse(id);
    for (let t = 0; t < index.length; t += 3) {
      const k = index[t] * 3; if (Math.abs(normal[k + 1]) > .3) continue;
      const corners = [0, 1, 2].map(n => { const m = index[t + n] * 3; return { at: hallOf(p[m], p[m + 2]), y: p[m + 1] + own }; }), low = Math.min(...corners.map(({ y }) => y)), top = Math.max(...corners.map(({ y }) => y));
      const [a, b] = [[0, 1], [1, 2], [2, 0]].map(([m, n]) => [corners[m].at, corners[n].at]).sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]))[0], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < .3) continue;
      const [nu, nv] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
      for (let d = .15; d < long; d += .5) {
        const u = a[0] + (b[0] - a[0]) * d / long, v = a[1] + (b[1] - a[1]) * d / long;
        // Somebody would have to stand on the same floor on both sides, with the wall between the knees and the shoulders.
        for (const { ring, box: [u0, u1, v0, v1], at } of Object.values(FLOORS)) {
          if (u < u0 || u > u1 || v < v0 || v > v1 || ![-.5, 0, .5].every(by => within([u + nu * by, v + nv * by], ring))) continue;
          const high = at(u, v); if (low > high + .3 || top < high + .4) continue;
          const { x, z } = hallAt(u, v), spot = { x, z, y: high - hallGround(x, z) + foot };
          many++;
          assert.ok(!canOccupy(spot, WALK_SHAPE, campusObstacles(spot, .3)), `through ${id} at ${u.toFixed(1)}, ${v.toFixed(1)}, ${high.toFixed(2)} high`);
        }
      }
    }
  }
  assert.ok(many > 900, `${many} places`);
}));

test('at the edges of these floors nobody falls, is lifted or walks on air', () => shown(() => {
  let many = 0;
  for (const [name, { ring, at }] of Object.entries(FLOORS)) ring.forEach((from, i) => {
    const to = ring[(i + 1) % ring.length], long = Math.hypot(to[0] - from[0], to[1] - from[1]), side = [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
    for (let d = .25; d < long; d += .5) {
      const edge = [0, 1].map(n => from[n] + (to[n] - from[n]) * d / long), by = m => edge.map((value, n) => value + side[n] * m), out = within(by(.1), ring) ? -1 : 1, start = by(-out * .45);
      if (!within(start, ring)) continue;
      const a = hallAt(...start), b = hallAt(...by(out * 1.05)), dx = (b.x - a.x) / 7, dz = (b.z - a.z) / 7;
      player = { ...a, y: at(...start) - hallGround(a.x, a.z) + foot };
      if (!beforeRooms(a.x, a.z, player.y - foot) || !canOccupy(player, WALK_SHAPE, campusObstacles(player, .3))) continue;
      many++;
      for (let k = 0; k < 7; k++) {
        const was = drawn(); stride(dx, dz); if (!beforeRooms(player.x, player.z, player.y - foot)) break;      // there the game's own walk goes on
        const [u, v] = hallOf(player.x, player.z), here = `${name}: from ${start.map(n => n.toFixed(1))} to ${u.toFixed(1)}, ${v.toFixed(1)}`;
        assert.ok(Math.abs(drawn() - was) < .35, `${here}: ${(drawn() - was).toFixed(2)} at once`);
        assert.ok(Math.abs(player.y - foot - supportAt(player.x, player.z)) < .06, `${here}: ${(player.y - foot - supportAt(player.x, player.z)).toFixed(2)} above the floor`);
      }
    }
  });
  assert.ok(many > 500, `${many} places`);
}));

test('where the walk of the game goes on in its rooms, no wall of the look is within reach', () => shown(() => {
  let many = 0;
  for (let u = -31; u <= 31; u++) for (let v = -26; v <= 9; v++) {
    const { x, z } = hallAt(u, v); if (beforeRooms(x, z, 0)) continue;
    const high = studentCampusGroundHeight(x, z, .2); if (high === null) continue;
    const spot = { x, z, y: high + foot };
    if (!canOccupy(spot, WALK_SHAPE, today)) continue;
    many++;
    assert.deepEqual(campusObstacles(spot, .3).filter(solid => !today.includes(solid) && solid.id.startsWith('student_') && !canOccupy(spot, WALK_SHAPE, [solid])).map(({ id }) => id), [], `at ${u}, ${v}`);
  }
  assert.ok(many > 700, `${many} places`);
}));

test('nothing is left of the upper floors that the look does not show, and its own roofs carry who lands on them', () => {
  const upper = OBSTACLES.filter(solid => isOldStudent(solid)), kept = keptSolids(OBSTACLES);
  assert.ok(upper.length > 60 && !kept.some(solid => isOldStudent(solid)));
  // The floors above the terrace: whatever holds somebody up there is drawn there.
  for (const [u, v, top] of [[0, -10, TIER.top[1]], [-20, -12, TIER.top[1]], [55, 30, TIER.wing[1]], [-10, 4, TIER.fourth[1]]]) {
    const { x, z } = hallAt(u, v), y = top + 1 + WALK_SHAPE.footOffset, ends = resolveHeight({ x, y, z }, 1, WALK_SHAPE.footOffset, look);
    assert.ok(Math.abs(ends - top - WALK_SHAPE.footOffset) < .01, `${u}, ${v}: ${ends}`);
  }
  // Below the wing one walks between the pillars, and hits the ceiling only up there.
  for (const [u, v, ceiling] of [[34, 4, TIER.third[0]], [34, 12, TIER.wing[0]], [34, 20, TIER.wing[0]]]) {
    const { x, z } = hallAt(u, v), feet = WALK_SHAPE.footOffset, under = resolveHeight({ x, y: feet, z }, feet + 20, feet, look) + WALK_SHAPE.headOffset;
    assert.ok(Math.abs(under - ceiling) < .01, `${u}, ${v}: ceiling at ${under}`);
  }
  // Before the shops the terrace is the ceiling; the hills below it are not level, so its slab reaches a little lower than it is drawn.
  for (const [u, v] of [[-26, 4], [-17.8, 7.6], [-14, 20], [0, 10.4], [20, 10.4]]) {
    const { x, z } = hallAt(u, v), feet = WALK_SHAPE.footOffset, under = resolveHeight({ x, y: feet, z }, feet + 20, feet, look) + WALK_SHAPE.headOffset;
    assert.ok(under > .95 && under < TIER.terrace[0] + .01, `${u}, ${v}: ceiling at ${under}`);
  }
  // Without the hills the front of the game stays, and so do its stairs.
  const flat = keptSolids(OBSTACLES, { hills: false }), front = OBSTACLES.filter(solid => isOldStudent(solid) && !isOldStudent(solid, { hills: false }));
  assert.ok(front.length > 20 && front.every(solid => flat.includes(solid)) && studentSolids({ hills: false }).length < studentSolids().length && yardSolids({ hills: false }).length === 0 && ON_FLAT.includes('bldg_07_flat'));
});

test('the camera stands nearly as far behind the player on the terrace as today', () => {
  const places = [];
  for (let u = -30; u <= 30; u++) for (let v = 3; v <= 11; v++) { const { x, z } = hallAt(u, v), y = DECK - FLOOR + foot; if (canOccupy({ x, y, z }, WALK_SHAPE, today) && canOccupy({ x, y, z }, WALK_SHAPE, look)) places.push({ x, y, z }); }
  const some = places.filter((_, i) => i % 5 === 0), far = list => { let sum = 0, many = 0; for (const { x, y, z } of some) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, eye = [x, y - .35, z]; sum += cameraSafeFraction(eye, [x + Math.sin(a) * 7, y + 1.8, z - Math.cos(a) * 7], list); many++; } return sum / many; };
  const before = far(today), after = far(look);
  assert.ok(some.length > 40 && after > before * .8, `${after.toFixed(2)} of the way instead of ${before.toFixed(2)}, ${some.length} places`);
});

test('the maps show the outline of the house that stands there', () => {
  const ring = studentOutline(), rings = atlasLayers().find(({ name }) => name === 'hall').rings, own = studentSolids();
  assert.equal(rings.filter(points => points.length === ring.length && points.every(([x, z], i) => x === ring[i].x && z === ring[i].z)).length, 1);
  // The stairs with their rails and cheeks, the ramp, the low walls and what stands about lie before the house.
  const before = /^student_hall_(stair\w*|side_\w+|cheek_\w+|pocket|ramp_\w+|end_wall_\d|yard_wall_\d|rail_\d_\d_\d|bollard_\d|box|pillar\w*|column_\d|gallery\w*)$/;
  for (const { id, polygon } of own) if (!before.test(id)) for (const { x, z } of polygon) assert.ok(polygonOverlap(x, z, ring, .6), `${id} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
});

test('the walk to the back gate leads round the new stair and stays open', () => shown(() => {
  const way = leadAround(STUDENT_BACK_GATE_WALK.points), [first, ...rest] = way.map(({ x, z }) => ({ x, z }));
  assert.ok(way.length > STUDENT_BACK_GATE_WALK.points.length);
  player = { ...first, y: foot }; player.y = foot + supportAt(first.x, first.z);
  for (const { x, z } of rest) {
    const many = Math.ceil(Math.hypot(x - player.x, z - player.z) / .12), dx = (x - player.x) / many, dz = (z - player.z) / many;
    for (let k = 0; k < many; k++) { const was = drawn(); stride(dx, dz); assert.ok(Math.abs(drawn() - was) < .11, `a step at ${player.x.toFixed(1)}, ${player.z.toFixed(1)}`); }
    assert.ok(Math.hypot(player.x - x, player.z - z) < .06, `stopped at ${player.x.toFixed(1)}, ${player.z.toFixed(1)} on the way to ${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
}));
