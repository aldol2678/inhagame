// The automatic walk of the game, played without a picture on the campus as the look sets it up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { constrainPondWalk } from '../src/landmark-detail-layout.js';
import { createMiniMapDataSource } from '../src/minimap/minimap-data.js';
import { createNavigationState } from '../src/navigation/navigation-state.js';
import { createPlayerAutoMove } from '../src/navigation/player-auto-move.js';
import { PLAYER_ORIGIN_Y } from '../src/player-dimensions.js';
import { roadviewGroundHeight } from '../src/roadview-layout.js';
import { studentCampusGroundHeight, studentCampusStep } from '../src/student-center-runtime.js';
import { canOccupy, moveAroundObstacles, resolveHeight } from '../src/world-collision.js';
import { JEONGSEOK_ENTRANCE } from '../src/jeongseok/interior-rooms.js';

await nullApp();
const [{ createGuide }, { createSolids }] = await Promise.all(['guide', 'solids'].map(name => import(`../src/anime-canal/${name}.js`)));
const foot = PLAYER_ORIGIN_Y, SPEED = 7, support = (x, z, y) => studentCampusGroundHeight(x, z, y - foot) ?? roadviewGroundHeight(x, z);

/** Walks from a place to 정석 as the button "자동 이동" does, at so many frames a second. */
function walk(guide, poi, [x, z], fps) {
  let player = { x, y: foot, z }, now = 1e6, assist = null;
  player.y += support(x, z, foot);
  assert.ok(canOccupy(player), `${x} ${z} is a place to stand`);
  const clock = { now: () => now }, target = guide.poiTarget(poi, 'campus'), nav = createNavigationState({ solver: guide.solver, clock });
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
  return { player, end: auto.snapshot().cancelReason };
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
      const { player, end } = walk(guide, poi, start, fps), left = Math.hypot(player.x - door().x, player.z - door().z);
      assert.ok(end === 'arrived' && left < 1, `${start} at ${fps} frames a second: ${end} at ${player.x.toFixed(2)} ${player.z.toFixed(2)}, ${left.toFixed(2)} from the door`);
    }
  } finally { solids.setActive(false); }
});
