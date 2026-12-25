import * as pc from 'playcanvas';
import { CAMPUS_FRAME, CAMPUS_MAP, campusMapSteps, reliefSteps, SLOPE_RANGE } from './campus-map.js';
import { frontOf, raisedLevel } from './library-front.js';
import { cloudsOf } from './plant-list.js';
import { CANAL_FRAME, toCanal } from './pool-frame.js';
import { shadeCanvas, shadeSteps } from './shade-map.js';

const TURN = Math.cos(1.1 * Math.PI / 180), JUMP = Math.cos(4 * Math.PI / 180);
const SLICE_MS = 1.5;                    // what a repaint may take out of one frame
const WINDOW = 160, POINTS = 1024;       // fine shade: this many campus units around the player
const GRID = 5;                          // the window moves in whole points, so shadows never crawl
const AWAY = 18;                         // how far the player may leave its middle

function dataTexture(device, name, width, height, format, data) {
  return new pc.Texture(device, {
    name, width, height, format, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [data]
  });
}
const upload = (texture, data) => { texture.lock().set(data); texture.unlock(); };

/**
 * The banks of the canal climb to the kerbs within three units, too short a way for heights with one point per
 * unit: their light would fall in teeth. Here they get one even slope that runs out before the kerb.
 */
function smoothBanks(data) {
  const { minX, minZ, width } = CAMPUS_FRAME, { center, along, across, halfLength, halfWidth } = CANAL_FRAME, BANK = 2.9, STEEP = .34, reach = halfLength + 5;
  const byte = value => Math.round(Math.min(1, Math.max(0, value * .5 + .5)) * 254), ease = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  for (let j = Math.floor(center.z - reach - minZ); j <= center.z + reach - minZ; j++) for (let i = Math.floor(center.x - reach - minX); i <= center.x + reach - minX; i++) {
    const { a, b } = toCanal(minX + i + .5, minZ + j + .5), outA = Math.abs(a) - halfLength, outB = Math.abs(b) - halfWidth, away = Math.max(outA, outB) < 0 ? Math.max(outA, outB) : Math.hypot(Math.max(0, outA), Math.max(0, outB));
    if (away < -1.6 || away > BANK + .7) continue;
    // Which way is up: away from the nearest side, or from the corner.
    const inside = away <= 0, da = inside ? +(outA > outB) : Math.max(0, outA) / away, db = inside ? +(outA <= outB) : Math.max(0, outB) / away, climb = STEEP * ease((BANK - away) / 1.6) / SLOPE_RANGE, [u, v] = [da * Math.sign(a) * climb, db * Math.sign(b) * climb];
    data.set([byte(along.x * u + across.x * v), byte(along.z * u + across.z * v), byte(.14 * ease(1 - Math.abs(away - 2.3) / 1.2) - .10 * ease(1 - away / .9)), Math.round(Math.min(1, climb * SLOPE_RANGE * 2) * 255)], (j * width + i) * 4);
  }
}

/**
 * The pictures the ground reads: what lies where, how it slopes, and where the
 * shade falls now: finely around the player and roughly for the whole campus.
 */
export function* paintedMapSteps({ app, scene, plants, prisms = [], field = null }) {
  const device = app.graphicsDevice, { scope } = device, { minX, minZ, width, depth } = CAMPUS_FRAME, planData = new Uint8Array(CAMPUS_MAP.columns * CAMPUS_MAP.rows * 4);
  yield* campusMapSteps(planData, { ...scene, plants, walls: prisms });
  const reliefData = yield* reliefSteps({ heights: field?.heights ?? new Float32Array((width + 1) * (depth + 1)), columns: width + 1 });
  // The terrace before 정석 lies level over hills of its own: they give it no shading.
  if (field) for (let k = 0; k < width * depth; k++) {
    const x = minX + k % width + .5, z = minZ + Math.floor(k / width) + .5;
    if (Math.abs(x) < 50 && Math.abs(z) < 50 && raisedLevel(...frontOf(x, z)) !== null) reliefData.set([127, 127, 127, 0], k * 4);
  }
  if (field) smoothBanks(reliefData);
  // From here on there is no pause: the four pictures belong together.
  const plan = dataTexture(device, 'anime-plan', CAMPUS_MAP.columns, CAMPUS_MAP.rows, pc.PIXELFORMAT_RGBA8, planData);
  const relief = dataTexture(device, 'anime-relief', width, depth, pc.PIXELFORMAT_RGBA8, reliefData);
  const nearData = new Uint8Array(POINTS * POINTS), farData = new Uint8Array(width * depth * 2);
  const near = dataTexture(device, 'anime-shade', POINTS, POINTS, pc.PIXELFORMAT_R8, nearData);
  const far = dataTexture(device, 'anime-shade-far', width, depth, pc.PIXELFORMAT_RG8, farData);
  // Four lumps give a crown its outline up close; from afar one per plant is enough.
  const pads = plants.flatMap(plant => cloudsOf(plant, 4)), crowns = plants.flatMap(plant => cloudsOf(plant, 1));
  scope.resolve('uAcPlan').setValue(plan);
  scope.resolve('uAcRelief').setValue(relief);
  scope.resolve('uAcShade').setValue(near);
  scope.resolve('uAcShadeFar').setValue(far);
  const rect = scope.resolve('uAcShadeRect');
  const frameOf = ({ x, z }) => ({ minX: Math.round((x - WINDOW / 2) / GRID) * GRID, minZ: Math.round((z - WINDOW / 2) / GRID) * GRID });
  let window = null, last = null, lastBuildings = null, jobs = [], paints = 0, slices = 0, longestMs = 0;

  function* repaint(direction, buildings, at, wide) {
    yield* shadeSteps(shadeCanvas({ data: nearData, columns: POINTS, step: WINDOW / POINTS, ...at }), { direction, pads, prisms: buildings ? prisms : [] });
    upload(near, nearData);
    window = at;                         // place and picture change in the same frame
    paints++;
    if (!wide) return;
    for (const [channel, shapes] of [{ pads: crowns }, { prisms }].entries()) {
      yield;
      yield* shadeSteps(shadeCanvas({ data: farData, columns: width, rows: depth, step: 1, minX, minZ, stride: 2, channel }), { direction, ...shapes });
    }
    upload(far, farData);
  }
  function advance(budget) {
    const started = performance.now();
    while (jobs.length && performance.now() - started < budget) if (jobs[0].next().done) jobs.shift();
    slices++;
    if (budget < Infinity) longestMs = Math.max(longestMs, performance.now() - started);
  }
  /** Decides what has to be painted again; true when it cannot wait. */
  function order(light, policy, player) {
    const [x, y, z] = light.keyDirection, buildings = policy.paintedBuildingShadows === true;
    const turned = last ? x * last[0] + y * last[1] + z * last[2] : -1, atOnce = buildings !== lastBuildings || turned < JUMP;
    const middle = window && { x: window.minX + WINDOW / 2, z: window.minZ + WINDOW / 2 };
    const left = !middle || Math.max(Math.abs(player.x - middle.x), Math.abs(player.z - middle.z)) > AWAY;
    if (atOnce || ((turned <= TURN || left) && !jobs.length)) {
      const wide = atOnce || turned <= TURN;
      // Render z is campus -z.
      jobs = [repaint([x, y, -z], buildings, frameOf(player), wide)];
      if (wide) last = [x, y, z];
      lastBuildings = buildings;
    }
    return atOnce;
  }
  return {
    /** The first shade, painted in steps before anybody sees it. */
    *prepare(light, policy, player) {
      order(light, policy, player);
      while (jobs.length) { if (jobs[0].next().done) jobs.shift(); yield; }
    },
    /** `shadows` is how far the engine draws shadows of its own, 0 when it draws none. */
    update(light, policy, player, shadows = 0) {
      const atOnce = order(light, policy, player);
      if (jobs.length) advance(atOnce ? Infinity : SLICE_MS);
      rect.setValue([window.minX, window.minZ, 1 / WINDOW, policy.paintedBuildingShadows === true ? 0 : shadows]);
    },
    status: () => ({ paints, slices, longestMs, shadeSize: POINTS, window: window && { ...window, size: WINDOW } }),
    destroy() { for (const texture of [plan, relief, near, far]) texture.destroy(); }
  };
}
