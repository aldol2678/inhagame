import { ANIME_CANAL_ZONE, animeCanalTierPolicy, animeCanalWeight } from './policy.js';
import { loadAnimeCanalTextures } from './textures.js';
import { createAnimeLightRig } from './light-rig.js';
import { createAnimeSky } from './sky.js';
import { createAnimeGround } from './ground.js';
import { createPaintedMaps } from './painted-maps.js';
import { buildingOutlines } from './building-outlines.js';
import { planTrees } from './tree-plan.js';
import { createAnimeTrees } from './trees.js';
import { createAnimeWater } from './water.js';
import { createAnimeGrass, createAnimePlanting } from './plants.js';
import { createAnimeLamps } from './lamps.js';
import { createAnimeFacades } from './facades.js';
import { viewOf } from './view-cull.js';
import { hideFromCamera } from './hide.js';

/**
 * The anime look of the central canal. The module is imported only when the
 * switch asks for it, adds its own objects beside today's campus, and puts
 * every borrowed value back when it is turned off.
 */
export async function createAnimeCanal({
  app, chunkRenderer, registry, camera, lightEntity, environment, getPlayerPosition, getGraphicsTier,
  isOutdoors = () => true, getSnowAccumulation = () => 0, tiers = null, fetchImpl
}) {
  const device = app.graphicsDevice, { scope } = device;
  const textures = await loadAnimeCanalTextures(device, fetchImpl ? { fetchImpl } : {});
  scope.resolve('uAcClouds').setValue(textures.clouds);
  scope.resolve('uAcSkyline').setValue(textures.skyline);
  scope.resolve('uAcPaint').setValue(textures.paint);
  scope.resolve('uAcBrush').setValue(textures.brush);
  const rig = createAnimeLightRig({ app, lightEntity, environment, getSnow: getSnowAccumulation });
  const sky = createAnimeSky({ app });
  const trees = planTrees(registry.chunks.flatMap(chunk => chunk.trees ?? []));
  const maps = createPaintedMaps({ app, trees, prisms: buildingOutlines() });
  const ground = createAnimeGround({ base: chunkRenderer.base, zoneRect: ANIME_CANAL_ZONE.map });
  const pines = createAnimeTrees({ app, trees });
  const water = createAnimeWater({ app, base: chunkRenderer.base, trees });
  const planting = createAnimePlanting({ app, material: pines.material });
  const grass = createAnimeGrass({ app });
  const lamps = createAnimeLamps({ app });
  const facades = createAnimeFacades({ base: chunkRenderer.base, streamed: chunkRenderer.parent, zoneRect: ANIME_CANAL_ZONE.map });
  const parts = [ground, pines, water, planting, grass, lamps, facades];
  const oldSky = app.root.findByName('EnvironmentSkyVisuals');
  let requested = true, running = false, weight = 0, time = 0, destroyed = false;

  const allowed = () => requested && (!tiers || tiers.includes(getGraphicsTier()));

  // Today's trees are rebuilt whenever a chunk streams in, so look for them
  // again now and then. Moving them to no layer leaves their own state alone.
  const hidden = new Map();
  let nextScan = 0;
  function hideOldTrees() {
    facades.scan();
    if (time < nextScan && nextScan - time < 1) return;
    nextScan = time + .5;
    for (const entity of hidden.keys()) if (!entity.parent) hidden.delete(entity);   // streamed out
    for (const chunk of chunkRenderer.parent.children) {
      if (!chunk.name) continue;
      chunk.forEach(entity => {
        if (!entity.render || hidden.has(entity) || !entity.name.startsWith('central_lawn_planting')) return;
        hidden.set(entity, hideFromCamera(entity.render));
      });
    }
  }
  function showOldTrees() {
    for (const [entity, layers] of hidden) if (entity.render) entity.render.layers = layers;
    hidden.clear();
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    for (const part of parts) part.setActive(running);
    if (!running) {
      showOldTrees();
      rig.restore();
      sky.setWeight(0);
      if (oldSky) oldSky.enabled = true;
    }
  }

  function update(dt) {
    if (destroyed) return;
    setRunning(allowed());
    if (!running) return;
    time = (time + Math.max(0, Math.min(dt, .1))) % 3600;
    weight = isOutdoors() ? animeCanalWeight(getPlayerPosition(), ANIME_CANAL_ZONE) : 0;
    const policy = animeCanalTierPolicy(getGraphicsTier());
    const light = rig.update(dt, weight, [time, policy.sway ? 1 : 0, 0, 0]);
    maps.update(light, policy);
    for (const part of parts) part.setPolicy?.(policy);
    const view = viewOf(camera, device.width / Math.max(1, device.height));
    for (const part of parts) part.follow?.(view);
    hideOldTrees();
    const { right, up } = view;
    scope.resolve('uAcViewRight').setValue([right.x, right.y, right.z]);
    scope.resolve('uAcViewUp').setValue([up.x, up.y, up.z]);
    // The new dome fades in over the old one, then the old one stops drawing.
    sky.setWeight(Math.min(1, weight * 2));
    if (oldSky) oldSky.enabled = weight < .5;
  }
  app.on('update', update);

  return Object.freeze({
    setEnabled(value) { requested = value === true; setRunning(allowed()); return requested; },
    status: () => Object.freeze({
      requested, running, weight, tier: getGraphicsTier(), policy: animeCanalTierPolicy(getGraphicsTier()),
      paint: maps.status(), light: rig.state ? { altitude: rig.state.altitude, overcast: rig.state.overcast, lamps: rig.state.lamps, byMoon: rig.state.byMoon } : null
    }),
    destroy() {
      if (destroyed) return;
      setRunning(false);
      destroyed = true;
      app.off('update', update);
      for (const part of parts) part.destroy();
      maps.destroy();
      sky.destroy();
      textures.destroy();
    }
  });
}
