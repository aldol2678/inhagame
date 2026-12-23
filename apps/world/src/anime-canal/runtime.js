import { animeCanalTierPolicy } from './policy.js';
import { createAnimeCanalTextures, fetchAnimeCanalPictures } from './textures.js';
import { createAnimeLightRig } from './light-rig.js';
import { createAnimeSky } from './sky.js';
import { collectGround } from './ground-tiles.js';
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
import { createLayerWatch } from './layer-watch.js';
import { createLift } from './lift.js';

/**
 * The anime look of the campus. The module is imported only when the switch asks
 * for it, adds its own objects beside today's campus, and puts every borrowed
 * value back when it is turned off.
 */
export async function createAnimeCanal({
  app, chunkRenderer, registry, camera, lightEntity, environment, getPlayerPosition, getGraphicsTier,
  isOutdoors = () => true, getSnowAccumulation = () => 0, mayStart = () => true, tiers = null, fetchImpl
}) {
  const device = app.graphicsDevice, { scope } = device;
  const pictures = await fetchAnimeCanalPictures({ fetchImpl });
  // So far the look has only downloaded. What costs the device time comes after today's first picture.
  while (!mayStart()) await new Promise(resolve => app.once('update', resolve));
  const textures = createAnimeCanalTextures(device, pictures);
  scope.resolve('uAcClouds').setValue(textures.clouds);
  scope.resolve('uAcSkyline').setValue(textures.skyline);
  scope.resolve('uAcPaint').setValue(textures.paint);
  scope.resolve('uAcBrush').setValue(textures.brush);
  const rig = createAnimeLightRig({ app, lightEntity, environment, getSnow: getSnowAccumulation });
  const sky = createAnimeSky({ app });
  const lift = createLift({ app, camera, getPlayerPosition }), field = lift?.field ?? null, groundAt = field?.heightAt;
  const trees = planTrees(registry.chunks.flatMap(chunk => chunk.trees ?? []));
  const scene = collectGround(chunkRenderer.base);
  const maps = createPaintedMaps({ app, scene, trees, prisms: buildingOutlines(), field });
  const ground = createAnimeGround({ app, base: chunkRenderer.base, scene, field });
  const pines = createAnimeTrees({ app, trees, groundAt });
  const water = createAnimeWater({ app, base: chunkRenderer.base, trees });
  const planting = createAnimePlanting({ app, material: pines.material, groundAt });
  const grass = createAnimeGrass({ app });
  const lamps = createAnimeLamps({ app, groundAt });
  const facades = createAnimeFacades({ base: chunkRenderer.base, streamed: chunkRenderer.parent, covered: ground.covers });
  const parts = [ground, pines, water, planting, grass, lamps, facades];
  const oldSky = app.root.findByName('EnvironmentSkyVisuals');
  let requested = true, running = false, weight = 0, time = 0, destroyed = false;

  const allowed = () => requested && (!tiers || tiers.includes(getGraphicsTier()));

  // Buildings and today's trees are rebuilt whenever a chunk streams in. Both are
  // seen to in the same frame, so today's look never shows for a moment. Moving
  // the trees to no layer leaves their own state alone.
  const hidden = new Map(), layers = createLayerWatch(chunkRenderer.parent);
  function takeOverLayers() {
    if (!layers.changed()) return;
    lift?.prune();
    lift?.add(chunkRenderer.base, ground.covers);
    for (const chunk of chunkRenderer.parent.children) if (chunk.name?.startsWith('RC_')) lift?.add(chunk);
    facades.scan();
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
    for (const [entity, kept] of hidden) if (entity.render) entity.render.layers = kept;
    hidden.clear();
    layers.forget();
  }

  function setRunning(next) {
    if (next === running) return;
    running = next;
    for (const part of parts) part.setActive(running);
    if (!running) {
      lift?.rest();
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
    weight = isOutdoors() ? 1 : 0;
    const policy = animeCanalTierPolicy(getGraphicsTier());
    const light = rig.update(dt, weight, [time, policy.sway ? 1 : 0, 0, 0]);
    maps.update(light, policy, getPlayerPosition(), policy.paintedBuildingShadows ? 0 : lightEntity.light.shadowDistance);
    for (const part of parts) part.setPolicy?.(policy);
    lift?.setGain(weight);
    lift?.follow(dt);
    const view = viewOf(camera, device.width / Math.max(1, device.height), lift?.raise);
    for (const part of parts) part.follow?.(view);
    takeOverLayers();
    lift?.fit();
    const { right, up } = view;
    scope.resolve('uAcViewRight').setValue([right.x, right.y, right.z]);
    scope.resolve('uAcViewUp').setValue([up.x, up.y, up.z]);
    sky.setWeight(weight);
    if (oldSky) oldSky.enabled = !weight;
  }
  app.on('update', update);

  return Object.freeze({
    lift,
    setEnabled(value) { requested = value === true; setRunning(allowed()); return requested; },
    status: () => Object.freeze({
      requested, running, weight, tier: getGraphicsTier(), policy: animeCanalTierPolicy(getGraphicsTier()),
      paint: maps.status(), light: rig.state ? { altitude: rig.state.altitude, overcast: rig.state.overcast, lamps: rig.state.lamps, byMoon: rig.state.byMoon } : null
    }),
    destroy() {
      if (destroyed) return;
      setRunning(false);
      lift?.destroy();
      destroyed = true;
      app.off('update', update);
      for (const part of parts) part.destroy();
      maps.destroy();
      sky.destroy();
      textures.destroy();
    }
  });
}
