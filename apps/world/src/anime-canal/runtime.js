import * as pc from 'playcanvas';
import { animeCanalTierPolicy } from './policy.js';
import { NEXT_FRAME, runBeside } from './steps.js';
import { animeCanalTextureSteps, closePictures, fetchAnimeCanalPictures } from './textures.js';
import { createAnimeLightRig } from './light-rig.js';
import { createAnimeSky } from './sky.js';
import { collectGround } from './ground-tiles.js';
import { roadSteps } from './road-plan.js';
import { animeGroundSteps } from './ground.js';
import { LETTERING, letteringLevel } from './neighbours.js';
import { paintedMapSteps } from './painted-maps.js';
import { campusLamps } from './campus-map.js';
import { createParkedCars } from './cars.js';
import { buildingOutlines } from './building-outlines.js';
import { PLANT_DATA } from './plant-data.js';
import { growPlants, unpackPlants } from './plant-list.js';
import { isOldPlant } from './old-plants.js';
import { isOldWeather } from './old-weather.js';
import { createAnimeTrees } from './trees.js';
import { animeTownSteps } from './town.js';
import { landHeight, townPlan } from './town-plan.js';
import { mirrorSteps } from './mirror-map.js';
import { createAnimeWater } from './water.js';
import { pondMirrorSteps } from './pond-mirror.js';
import { createAnimePond } from './pond.js';
import { createAnimeGrass, createAnimePlanting } from './plants.js';
import { createAnimeLamps } from './lamps.js';
import { createAnimeSignals } from './signals.js';
import { animeBuildingSteps } from './buildings.js';
import { animeFacadeSteps } from './facades.js';
import { viewOf } from './view-cull.js';
import { createLayerWatch } from './layer-watch.js';
import { createSolids } from './solids.js';
import { mapViewSteps } from './map-view.js';
import { createLift, loadLiftSteps, ownLevel } from './lift.js';
import { installedLift } from './lift-shader.js';
import { warmUp } from './warm-up.js';
import { station4Plan, stationPaint, stationSolids, stationPlants } from './station-plan.js';
import { createStationModel } from './station-model.js';
import { addedSolids } from './solids.js';

const HERO_WINDOW = 1.7, CHEST = .65;   // radius of the opening in the leaves, and its middle below the player's own origin
/** Parts of today's campus that have to be cut along the hills: the streamed chunks, and the one flat board that the game lays on the campus itself, at the landing of the boats. */
const liesOnTheGround = ({ name }) => name === 'INKYUNG_DOCK' || Boolean(name?.startsWith('RC_'));

/**
 * The anime look of the campus. The module is imported only when the switch asks for it, adds its own objects beside today's
 * campus, and puts every borrowed value back when it is turned off. It is made in small steps, quickly while the loading screen has
 * the campus `covered`, else beside the running world; `spent` tells what that cost, and `tell` hears how much of it is done.
 * Resolves with null when the world is torn down before it is done.
 */
export async function createAnimeCanal({ fetchImpl, wanted = () => true, covered = () => false, tell = () => {}, spent = {}, ...world }) {
  const { app } = world, pictures = await fetchAnimeCanalPictures({ fetchImpl });
  let look = null;
  try { look = app.graphicsDevice ? await runBeside(app, lookSteps({ ...world, covered, pictures }), { mayGo: wanted, covered, tell: steps => tell(partDone(steps)), spent }) : null; }
  finally { if (!look) closePictures(pictures); }
  return look;
}

/** How much of the time the first so many steps take, as measured; only the progress bar depends on it. */
const PACE = [[0, 0], [565, .39], [886, .53], [1277, .76], [1648, .9], [4100, 1]];
function partDone(steps) {
  const next = PACE.findIndex(([many]) => many > steps);
  if (next < 1) return 1;
  const [from, low] = PACE[next - 1], [to, high] = PACE[next];
  return low + (high - low) * (steps - from) / (to - from);
}

/** Puts one thing back. Trouble with it must not keep the others from following. */
function putBack(work) { try { work(); } catch (error) { console.warn('Anime canal look, putting back:', error); } }

/** Makes everything, showing nothing. Whatever was made is destroyed again when a step fails or the job is closed. */
function* lookSteps(world) {
  const { app, pictures, chunkRenderer: { base, parent }, camera, lightEntity, environment, getSnowAccumulation = () => 0, getPlayerPosition, setPlayerPosition, getGraphicsTier } = world;
  const { scope } = app.graphicsDevice, made = [], keep = thing => { made.push(thing); return thing; };
  const undo = () => { for (const thing of made.reverse()) putBack(() => thing.destroy()); };
  let whole = false;
  try {
    const textures = keep(yield* animeCanalTextureSteps(app.graphicsDevice, pictures));
    for (const [name, texture] of [['uAcClouds', 'clouds'], ['uAcSkyline', 'skyline'], ['uAcPaint', 'paint'], ['uAcBrush', 'brush']]) scope.resolve(name).setValue(textures[texture]);
    const rig = createAnimeLightRig({ app, lightEntity, environment, getSnow: getSnowAccumulation }), sky = keep(createAnimeSky({ app }));
    const field = installedLift() ? yield* loadLiftSteps() : null, groundAt = field?.heightAt, letters = groundAt && letteringLevel(groundAt);
    const lift = field && keep(createLift({ app, camera, field, getPlayerPosition, levelOf: entity => entity.name === LETTERING ? letters : ownLevel(entity) }));
    yield;
    // The closed station exterior is part of the anime look only.
    const stationPlan=station4Plan();
    const rawPlants = growPlants(unpackPlants(Uint8Array.from(atob(PLANT_DATA), letter => letter.charCodeAt(0))), { hills: !!lift, groundAt });
    const plants=stationPlants(rawPlants,stationPlan);
    yield;
    const today = collectGround(base);
    yield;
    const scene = yield* roadSteps(today, { hills: !!lift, groundAt, stationPaving: stationPaint(stationPlan) }), buildings = keep(yield* animeBuildingSteps({ app, hills: !!lift, heightAt: groundAt }));
    const isDrawnAnew = entity => isOldPlant(entity.name) || buildings.replaces(entity);
    yield;
    const prisms = buildingOutlines(buildings.blocks, !!lift), maps = keep(yield* paintedMapSteps({ app, scene, plants, prisms, field }));
    yield;
    const ground = keep(yield* animeGroundSteps({ app, base, scene, field }));
    yield;
    const plan = townPlan(), town = keep(yield* animeTownSteps({ app, groundAt, plan }));
    yield;
    const trees = keep(createAnimeTrees({ app, plants: [...plants, ...stationPlants(plan.plants,stationPlan)], groundAt: groundAt && ((x, z) => landHeight(x, z, groundAt)) }));
    yield;
    const lampPosts = campusLamps(), poles = lampPosts.map(lamp => ({ pole: lamp.center ?? lamp.head, head: lamp.head }));
    const water = keep(createAnimeWater({ app, base, picture: yield* mirrorSteps({ plants, lamps: poles }) }));
    yield;
    const pond = keep(createAnimePond({ app, picture: yield* pondMirrorSteps({ plants, lamps: lampPosts, prisms }), material: trees.material, groundAt }));
    yield;
    const planting = keep(createAnimePlanting({ app, material: trees.material, groundAt })), grass = keep(createAnimeGrass({ app })), lamps = keep(createAnimeLamps({ app, groundAt })), signals = keep(createAnimeSignals({ app }));
    yield;
    const cars = keep(createParkedCars({ app, material: trees.material, groundAt }));
    yield;
    const facades = keep(yield* animeFacadeSteps({ base, streamed: parent, covered: ground.covers, isDrawnAnew }));

    const station=keep(createStationModel({app,plan:stationPlan}));
    const solids = keep(createSolids({ hills: !!lift, getPlayerPosition, setPlayerPosition, solids:[...addedSolids({hills:!!lift}),...stationSolids(stationPlan)] }));
    yield;
    const mapView = world.screenMaps ? [keep(yield* mapViewSteps({...world,hills:!!lift,extraGuideSolids:stationSolids(stationPlan)}))] : [];      // both maps on the screen
    yield;

    // What the first pictures need, before anybody sees them: leaves, shade, and today's meshes cut along the hills.
    const policy = animeCanalTierPolicy(getGraphicsTier());
    yield* trees.policySteps(policy);
    for (const part of [ground, town, water, pond, planting, grass, cars, buildings, facades]) { part.setPolicy?.(policy); yield; }
    yield* maps.prepare(rig.update(0, 0, [0, 0, 0, 0]), policy, getPlayerPosition());
    if (lift) for (const root of [base, ...parent.children.filter(liesOnTheGround)]) yield* lift.prepare(root, ground.covers, isDrawnAnew);
    yield* warmUp({ app, camera, roots: app.root.children.filter(({ name }) => /^Anime/.test(name)), facades });
    yield NEXT_FRAME;
    const look = runLook({ ...world, rig, sky, lift, maps, ground, town, trees, water, pond, planting, grass, lamps, signals, cars, buildings, facades, solids, station, mapView, undo });
    whole = true;
    return look;
  } finally { if (!whole) undo(); }
}

/** Shows what was made, and goes on seeing to it every frame. */
function runLook({
  app, chunkRenderer, camera, lightEntity, getPlayerPosition, getGraphicsTier, isOutdoors = () => true, tiers = null, covered,
  rig, sky, lift, maps, ground, town, trees, water, pond, planting, grass, lamps, signals, cars, buildings, facades, solids, station, mapView, undo
}) {
  const device = app.graphicsDevice, { scope } = device, parts = [ground, town, trees, water, pond, planting, grass, lamps, signals, cars, buildings, facades, solids, ...(station?[station]:[]), ...mapView];
  const oldSky = app.root.findByName('EnvironmentSkyVisuals'), shown = new Set();
  // The rooms and the realm of 비룡 lie in the same space as the campus, which the game
  // switches off while somebody is there. Whatever the look has added goes with it.
  const stage = new pc.Entity('AnimeCampus');
  for (const root of app.root.children.filter(({ name }) => /^Anime/.test(name))) root.reparent(stage);
  app.root.addChild(stage);
  let requested = true, raised = false, weight = 0, time = 0, destroyed = false, failed = null;

  // Each of these brings programs the graphics chip has not drawn with yet, so they enter one per frame, or all at once
  // behind the loading screen. On the flat campus every mixture of old and new fits together; the hills rise last, under
  // everything at once. A lean campus has no houses or trees to mix with.
  const show = (...some) => () => { for (const part of some) { part.setActive(true); shown.add(part); } };
  const entrances = [show(ground), show(water), show(pond), show(buildings, solids, ...(station?[station]:[])), show(trees), show(planting), show(facades), show(grass), show(lamps, signals, cars), () => { raised = true; }, show(town), show(...mapView)];
  let entered = 0;
  const allowed = () => requested && (!tiers || tiers.includes(getGraphicsTier()));

  // Buildings and today's trees are rebuilt whenever a chunk streams in. Both are seen to in the same frame, so today's look never
  // shows for a moment. Moving what is drawn anew to no layer leaves its own state alone.
  const isGone = entity => (shown.has(trees) && isOldPlant(entity.name)) || (shown.has(buildings) && buildings.replaces(entity)) || (shown.has(ground) && isOldWeather(entity.name));
  const hidden = new Map(), layers = createLayerWatch(chunkRenderer.parent, () => Boolean(chunkRenderer.lean));
  function takeOverLayers() {
    if (!layers.changed()) return;
    for (const entity of hidden.keys()) if (!entity.parent) hidden.delete(entity);   // streamed out
    for (const chunk of chunkRenderer.parent.children) {
      if (!chunk.name) continue;
      chunk.forEach(entity => {
        if (entity.render && !hidden.has(entity) && isGone(entity)) {
          // Record the preimage before a render setter that may mutate and throw.
          hidden.set(entity, [...entity.render.layers]);
          entity.render.layers = [];
        }
      });
    }
    lift?.prune();
    if (raised) {
      lift?.add(chunkRenderer.base, ground.covers);
      for (const chunk of chunkRenderer.parent.children) if (liesOnTheGround(chunk)) lift?.add(chunk);
    }
    facades.scan();
  }

  /** Today's campus again, all of it in one frame, with what was not built because the look draws it. */
  function leave() {
    putBack(() => chunkRenderer.complete?.());
    if (!entered && !weight) return;
    entered = 0; raised = false; weight = 0;
    shown.clear();
    for (const part of parts) putBack(() => part.setActive(false));
    putBack(() => lift?.rest());
    for (const [entity, kept] of hidden) if (entity.render) putBack(() => { entity.render.layers = kept; });
    hidden.clear();
    layers.forget();
    putBack(() => rig.restore());
    putBack(() => sky.setWeight(0));
    if (oldSky) putBack(() => { oldSky.enabled = true; });
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    putBack(leave);
    putBack(() => app.off('update', update));
    putBack(undo);
    putBack(() => stage.destroy());
  }

  /** Half a look is no campus, and a frame that breaks off is no picture. Whatever goes wrong ends the look for this visit: today's campus is there in the same frame. */
  function update(dt) {
    if (destroyed) return;
    try { draw(dt); } catch (error) {
      failed = String(error?.message ?? error);
      console.warn('Anime canal look given up:', error);
      try { destroy(); } finally { putBack(() => installedLift()?.retire()); }
    }
  }
  function draw(dt) {
    if (!allowed()) { leave(); return; }
    time = (time + Math.max(0, Math.min(dt, .1))) % 3600;
    weight = isOutdoors() ? 1 : 0;
    stage.enabled = chunkRenderer.parent.enabled;
    const policy = animeCanalTierPolicy(getGraphicsTier());
    const light = rig.update(dt, weight, [time, policy.sway ? 1 : 0, 0, 0], camera.getPosition().y);
    maps.update(light, policy, getPlayerPosition(), policy.paintedBuildingShadows ? 0 : lightEntity.light.shadowDistance);
    if (weight && entered < entrances.length) {
      do entrances[entered++](); while ((covered() || chunkRenderer.lean) && entered < entrances.length);
      layers.forget();
    }
    for (const part of parts) part.setPolicy?.(policy);
    lift?.setGain(raised ? weight : 0);
    lift?.follow(dt);
    const view = viewOf(camera, device.width / Math.max(1, device.height), lift?.raise);
    for (const part of parts) part.follow?.(view, dt, stage.enabled);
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
    setEnabled(value) { requested = value === true; if (!allowed()) leave(); return requested; },
    status: () => Object.freeze({
      requested, running: entered === entrances.length, entered, entrances: entrances.length, weight, failed, tier: getGraphicsTier(), policy: animeCanalTierPolicy(getGraphicsTier()),
      ...(station?{station:station.status()}:{}), paint: destroyed ? null : maps.status(), light: rig.state && !destroyed ? { altitude: rig.state.altitude, overcast: rig.state.overcast, lamps: rig.state.lamps, byMoon: rig.state.byMoon } : null
    }),
    destroy
  });
}
