import { animeCanalTierPolicy } from './policy.js';
import { createAnimeCanalTextures, fetchAnimeCanalPictures } from './textures.js';
import { createAnimeLightRig } from './light-rig.js';
import { createAnimeSky } from './sky.js';
import { collectGround } from './ground-tiles.js';
import { layRoads } from './road-plan.js';
import { createAnimeGround } from './ground.js';
import { createPaintedMaps } from './painted-maps.js';
import { buildingOutlines } from './building-outlines.js';
import { PLANT_DATA } from './plant-data.js';
import { growPlants, unpackPlants } from './plant-list.js';
import { isOldPlant } from './old-plants.js';
import { createAnimeTrees } from './trees.js';
import { createAnimeTown } from './town.js';
import { landHeight, townPlan } from './town-plan.js';
import { createAnimeWater } from './water.js';
import { createAnimePond } from './pond.js';
import { createAnimeGrass, createAnimePlanting } from './plants.js';
import { createAnimeLamps } from './lamps.js';
import { createAnimeBuildings } from './buildings.js';
import { createAnimeFacades } from './facades.js';
import { viewOf } from './view-cull.js';
import { hideFromCamera } from './hide.js';
import { createLayerWatch } from './layer-watch.js';
import { createLift } from './lift.js';

const HERO_WINDOW = 1.7, CHEST = .65;   // radius of the opening in the leaves, and its middle below the player's own origin

/**
 * The anime look of the campus. The module is imported only when the switch asks
 * for it, adds its own objects beside today's campus, and puts every borrowed
 * value back when it is turned off.
 */
export async function createAnimeCanal({
  app, chunkRenderer, camera, lightEntity, environment, getPlayerPosition, getGraphicsTier,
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
  const plants = growPlants(unpackPlants(Uint8Array.from(atob(PLANT_DATA), letter => letter.charCodeAt(0))));
  const scene = layRoads(collectGround(chunkRenderer.base));
  const buildings = createAnimeBuildings({ app });
  const prisms = buildingOutlines(buildings.blocks), maps = createPaintedMaps({ app, scene, plants, prisms, field });
  const ground = createAnimeGround({ app, base: chunkRenderer.base, scene, field });
  const plan = townPlan(), town = createAnimeTown({ app, groundAt, plan });
  const trees = createAnimeTrees({ app, plants: [...plants, ...plan.plants], groundAt: groundAt && ((x, z) => landHeight(x, z, groundAt)) });
  const water = createAnimeWater({ app, base: chunkRenderer.base, plants });
  const pond = createAnimePond({ app, plants, prisms, material: trees.material, groundAt });
  const planting = createAnimePlanting({ app, material: trees.material, groundAt });
  const grass = createAnimeGrass({ app });
  const lamps = createAnimeLamps({ app, groundAt });
  const facades = createAnimeFacades({ base: chunkRenderer.base, streamed: chunkRenderer.parent, covered: ground.covers, isDrawnAnew });
  const parts = [ground, town, trees, water, pond, planting, grass, lamps, buildings, facades];
  const oldSky = app.root.findByName('EnvironmentSkyVisuals');
  let requested = true, running = false, weight = 0, time = 0, destroyed = false;

  function isDrawnAnew(entity) { return isOldPlant(entity.name) || buildings.replaces(entity); }
  const allowed = () => requested && (!tiers || tiers.includes(getGraphicsTier()));

  // Buildings and today's trees are rebuilt whenever a chunk streams in. Both are
  // seen to in the same frame, so today's look never shows for a moment. Moving
  // what is drawn anew to no layer leaves its own state alone.
  const hidden = new Map(), layers = createLayerWatch(chunkRenderer.parent);
  function takeOverLayers() {
    if (!layers.changed()) return;
    for (const entity of hidden.keys()) if (!entity.parent) hidden.delete(entity);   // streamed out
    for (const chunk of chunkRenderer.parent.children) {
      if (!chunk.name) continue;
      chunk.forEach(entity => {
        if (entity.render && !hidden.has(entity) && isDrawnAnew(entity)) hidden.set(entity, hideFromCamera(entity.render));
      });
    }
    lift?.prune();
    lift?.add(chunkRenderer.base, ground.covers);
    for (const chunk of chunkRenderer.parent.children) if (chunk.name?.startsWith('RC_')) lift?.add(chunk);
    facades.scan();
  }
  function showOldParts() {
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
      showOldParts();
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
    const light = rig.update(dt, weight, [time, policy.sway ? 1 : 0, 0, 0], camera.getPosition().y);
    maps.update(light, policy, getPlayerPosition(), policy.paintedBuildingShadows ? 0 : lightEntity.light.shadowDistance);
    for (const part of parts) part.setPolicy?.(policy);
    lift?.setGain(weight);
    lift?.follow(dt);
    const view = viewOf(camera, device.width / Math.max(1, device.height), lift?.raise);
    for (const part of parts) part.follow?.(view, dt);
    takeOverLayers();
    lift?.fit();
    const { right, up } = view;
    scope.resolve('uAcViewRight').setValue([right.x, right.y, right.z]);
    scope.resolve('uAcViewUp').setValue([up.x, up.y, up.z]);
    // Third person: leaves between the camera and the player open like a window.
    const eye = camera.getPosition(), { x, y, z } = getPlayerPosition(), away = Math.hypot(x - eye.x, y - CHEST - eye.y, -z - eye.z);
    scope.resolve('uAcEye').setValue([eye.x, eye.y, eye.z]);
    scope.resolve('uAcHero').setValue([x, y - CHEST, -z, away > 1.5 && away < 40 ? HERO_WINDOW : 0]);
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
