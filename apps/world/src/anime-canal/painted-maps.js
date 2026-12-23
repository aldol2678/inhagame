import * as pc from 'playcanvas';
import { ANIME_CANAL_ZONE } from './policy.js';
import { paintZoneMap } from './zone-map.js';
import { shadeSteps } from './shade-map.js';

const TURN = Math.cos(1.1 * Math.PI / 180), JUMP = Math.cos(4 * Math.PI / 180);
const SLICE_MS = 1.5;   // what a repaint may take out of one frame

function dataTexture(device, name, size, format, data) {
  const texture = new pc.Texture(device, {
    name, width: size, height: size, format, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [data]
  });
  return texture;
}

/** The two pictures the ground reads: what lies where, and where the shade falls now. */
export function createPaintedMaps({ app, trees, prisms = [] }) {
  const device = app.graphicsDevice, { map } = ANIME_CANAL_ZONE;
  const zoneSize = 512, shadeSize = 1024;
  const zone = dataTexture(device, 'anime-canal-zone', zoneSize, pc.PIXELFORMAT_RGBA8, paintZoneMap({ resolution: zoneSize, trees }));
  const shadeData = new Uint8Array(shadeSize * shadeSize);
  const shade = dataTexture(device, 'anime-canal-shade', shadeSize, pc.PIXELFORMAT_R8, shadeData);
  const pads = trees.flatMap(tree => tree.pads.map(pad => ({ ...pad, y: pad.y - tree.y })));
  device.scope.resolve('uAcZone').setValue(zone);
  device.scope.resolve('uAcShade').setValue(shade);
  device.scope.resolve('uAcZoneRect').setValue([map.minX, map.minZ, 1 / map.size, 0]);
  let last = null, lastBuildings = null, job = null, paints = 0, slices = 0, longestMs = 0;
  function advance(budget) {
    const started = performance.now();
    let done = false;
    while (!done && performance.now() - started < budget) done = job.next().done;
    if (done) {
      job = null;
      const pixels = shade.lock();
      pixels.set(shadeData);
      shade.unlock();
      paints++;
    }
    slices++;
    if (budget < Infinity) longestMs = Math.max(longestMs, performance.now() - started);
  }
  return {
    update(light, policy) {
      const [x, y, z] = light.keyDirection, buildings = policy.paintedBuildingShadows === true;
      const turned = last ? x * last[0] + y * last[1] + z * last[2] : -1, atOnce = buildings !== lastBuildings || turned < JUMP;
      if (atOnce || (turned <= TURN && !job)) {
        last = [x, y, z]; lastBuildings = buildings;
        // Render z is campus -z.
        job = shadeSteps(shadeData, shadeSize, { direction: [x, y, -z], pads, prisms: buildings ? prisms : [] });
      }
      if (job) advance(atOnce ? Infinity : SLICE_MS);
    },
    status: () => ({ paints, slices, longestMs, zoneSize, shadeSize }),
    destroy() { zone.destroy(); shade.destroy(); }
  };
}
