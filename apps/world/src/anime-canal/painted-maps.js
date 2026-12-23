import * as pc from 'playcanvas';
import { CAMPUS_FRAME, CAMPUS_MAP, paintCampusMap, paintRelief } from './campus-map.js';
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
 * The pictures the ground reads: what lies where, how it slopes, and where the
 * shade falls now: finely around the player and roughly for the whole campus.
 */
export function createPaintedMaps({ app, scene, trees, prisms = [], field = null }) {
  const device = app.graphicsDevice, { scope } = device, { minX, minZ, width, depth } = CAMPUS_FRAME;
  const plan = dataTexture(device, 'anime-plan', CAMPUS_MAP.columns, CAMPUS_MAP.rows, pc.PIXELFORMAT_RGBA8, paintCampusMap({ ...scene, trees, walls: prisms }));
  const flat = { heights: new Float32Array((width + 1) * (depth + 1)), columns: width + 1 };
  const relief = dataTexture(device, 'anime-relief', width, depth, pc.PIXELFORMAT_RGBA8, paintRelief(field ? { heights: field.heights, columns: width + 1 } : flat));
  const nearData = new Uint8Array(POINTS * POINTS), farData = new Uint8Array(width * depth * 2);
  const near = dataTexture(device, 'anime-shade', POINTS, POINTS, pc.PIXELFORMAT_R8, nearData);
  const far = dataTexture(device, 'anime-shade-far', width, depth, pc.PIXELFORMAT_RG8, farData);
  const pads = trees.flatMap(tree => tree.pads.map(pad => ({ ...pad, y: pad.y - tree.y })));
  // From afar one blob per tree is enough.
  const crowns = trees.map(({ x, y, z, pads: own }) => {
    const low = Math.min(...own.map(p => p.y - p.v)), high = Math.max(...own.map(p => p.y + p.v));
    return { x, z, y: (low + high) / 2 - y, v: (high - low) / 2, r: Math.max(...own.map(p => Math.hypot(p.x - x, p.z - z) + p.r * .8)) };
  });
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
  return {
    /** `shadows` is how far the engine draws shadows of its own, 0 when it draws none. */
    update(light, policy, player, shadows = 0) {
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
      if (jobs.length) advance(atOnce ? Infinity : SLICE_MS);
      rect.setValue([window.minX, window.minZ, 1 / WINDOW, buildings ? 0 : shadows]);
    },
    status: () => ({ paints, slices, longestMs, shadeSize: POINTS, window: window && { ...window, size: WINDOW } }),
    destroy() { for (const texture of [plan, relief, near, far]) texture.destroy(); }
  };
}
