// The automatic walk of the game, played without a picture on the campus as the look sets it up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BACK_STREET_COLLIDERS } from '../src/back-street-layout.js';
import { createCampusNavigation } from '../src/navigation/campus-navigation.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { constrainPondWalk } from '../src/landmark-detail-layout.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';
import { createPlayerAutoMove } from '../src/navigation/player-auto-move.js';
import { PLAYER_ORIGIN_Y, WALK_SHAPE } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { studentCampusGroundHeight, studentCampusStep } from '../src/student-center-runtime.js';
import { canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';
import { JEONGSEOK_ENTRANCE } from '../src/jeongseok/interior-rooms.js';

await nullApp();
const [{ createGuide }, { createSolids }] = await Promise.all(['guide', 'solids'].map(name => import(`../src/anime-canal/${name}.js`)));
const foot = PLAYER_ORIGIN_Y, SPEED = 7, support = (x, z, y) => studentCampusGroundHeight(x, z, y - foot) ?? roadviewGroundHeight(x, z);

/** Walks from a place to a target as the button "자동 이동" does, at so many frames a second. */
function walk(guide, target, [x, z], fps) {
  let player = { x, y: foot, z }, now = 1e6, assist = null;
  player.y += support(x, z, foot);
  assert.ok(canOccupy(player), `${x} ${z} is a place to stand`);
  const clock = { now: () => now }, nav = createNavigationState({ solver: guide.solver, clock });
  const auto = createPlayerAutoMove({ clock, setAssist: way => { assist = way; }, clearAssist: () => { assist = null; }, requestReroute: () => { nav.setDestination(target, { position: player }); return nav.getSnapshot().status === 'GUIDING'; } });
  nav.setDestination(target, { position: player });
  assert.ok(auto.start(nav.getSnapshot()), `${x} ${z} has a way`);
  for (let n = 0; n < 200 * fps && auto.active; n++) {
    now += 1000 / fps;
    nav.update({ position: player, yaw: 0, spaceId: 'campus' });
    auto.update(nav.getSnapshot(), player);
    if (!assist) continue;
    const dx = assist.x * SPEED / fps, dz = assist.z * SPEED / fps, step = studentCampusStep(player, dx, dz), next = constrainPondWalk(player, step ?? moveAroundObstacles(player, dx, dz));
    const ground = foot + (step?.elevation ?? support(next.x, next.z, player.y)), follows = Math.abs(player.y - foot - (step?.previousElevation ?? support(player.x, player.z, player.y))) < .08;
    player = { x: next.x, z: next.z, y: Math.max(ground, resolveHeight({ x: next.x, z: next.z, y: player.y }, follows ? ground : player.y - .1, ground)) };
  }
  return { player, next: nav.getSnapshot().nextWaypoint, end: auto.snapshot().cancelReason };
}

test('whoever sets out behind a wall, a fence or a car is led round it, and arrives within reach of the door of 정석', () => {
  let at = { x: 0, y: foot, z: -98 };
  const solids = createSolids({ getPlayerPosition: () => at }), poi = createMiniMapDataSource().poiRegistry().get('poi.jungseok'), door = () => JEONGSEOK_ENTRANCE.position;
  solids.setActive(true); solids.follow(null, 0, true);
  try {
    const guide = createGuide({ hills: true });
    // Beside the low wall east of 5호관, in the sports grounds west of 정석, before the house at the canal, by the shore of 인경호, on both
    // sides of the street before the main gate, and in the street behind the campus.
    for (const start of [[19.03, 60.97], [-94, 38], [-102, -6], [54, -34], [114, 38], [-18, -94], [-14, -110], [162, 102], [190, 90], [198, 94]]) for (const fps of [12, 30]) {
      const { player, end } = walk(guide, guide.poiTarget(poi), start, fps), left = Math.hypot(player.x - door().x, player.z - door().z);
      assert.ok(end === 'arrived' && left < 1, `${start} at ${fps} frames a second: ${end} at ${player.x.toFixed(2)} ${player.z.toFixed(2)}, ${left.toFixed(2)} from the door`);
    }
  } finally { solids.setActive(false); }
});

const rails = BACK_STREET_COLLIDERS.filter(o => o.id.startsWith('back_street_rail_'));

// The route itself must have room for a walker, even where sliding along a rail could mask a bad route.
function checkRailClearance({ points }) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], dx = points[i].x - a.x, dz = points[i].z - a.z;
    const samples = Math.ceil(Math.hypot(dx, dz) / .1) || 1;
    for (let n = 0; n <= samples; n++) {
      const x = a.x + dx * n / samples, z = a.z + dz * n / samples;
      const hit = rails.find(r => polygonOverlap(x, z, r.polygon, WALK_SHAPE.radius));
      assert.ok(!hit, `route overlaps ${hit?.id} at ${x}, ${z}`);
    }
  }
}

for (const look of ['anime', 'today']) {
  test(`back street runs around the central railing in both directions (${look})`, () => {
    const solids = createSolids({ getPlayerPosition: () => ({ x: 210, y: foot, z: 87 }) });
    if (look === 'anime') { solids.setActive(true); solids.follow(null, 0, true); }
    try {
      const guide = look === 'anime' ? createGuide({ hills: true }) : createCampusNavigation();
      const registry = createMiniMapDataSource().poiRegistry();
      const poi = id => guide.poiTarget(registry.get(id));
      // A second source of streets can silently reintroduce the old centre line.
      for (const edge of guide.graph.edges()) {
        const a = guide.graph.node(edge.a), b = guide.graph.node(edge.b);
        if (Math.max(a.z, b.z) > 80 && Math.max(a.x, b.x) > 110) checkRailClearance({ points: [a, b] });
      }
      const gate = poi('poi.back-gate'), five = poi('poi.building-5');
      const east = guide.mapPointTarget({ x: 210, z: 87 }, 'campus').target;
      assert.ok(east);
      for (const [from, to] of [[east, gate], [gate, east], [gate, five], [five, gate]]) {
        const { x, z } = from.approach;
        for (const fps of look === 'anime' ? [12, 30, 60] : [12]) {
          const { end, player, next } = walk(guide, to, [x, z], fps);
          assert.equal(end, 'arrived', JSON.stringify({ from: from.id, to: to.id, fps, player, next, end }));
          assert.ok(Math.hypot(player.x - to.approach.x, player.z - to.approach.z) <= to.arrivalRadius);
        }
        checkRailClearance(guide.solver.solve(from.approach, to.approach));
      }
    } finally { solids.setActive(false); }
  });
}
