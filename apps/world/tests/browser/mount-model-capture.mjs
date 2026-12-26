// Pictures and numbers of the campus mounts: parked, ridden, and ridden on a phone held upright.
//
//   node apps/world/tests/browser/mount-model-capture.mjs --out <folder>
//     [--world <apps/world of another checkout>] [--mounts kickboard,bike,kart,boat,balloon,helicopter,scooter,skateboard,basketbike] [--parts still,phone] [--look today]
//
// Needs `npm ci` in this folder. Run it once with --world on the old checkout and once without:
// every picture then uses the same place, light and camera. Induck is the one of the public build.
// The software renderer of a build machine says nothing about the speed of a phone.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const option = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? fallback : process.argv[at + 1]; };
const list = (name, all) => option(name, all.join()).split(',').filter(item => all.includes(item));
process.env.WORLD_SMOKE_DISABLE_WEBGPU ??= '1';
process.env.WORLD_SMOKE_TIMEOUT_MS ??= '240000';
const { startSmoke } = await import('./harness.mjs');

const MOUNTS = {
  kickboard: { module: 'campus-kickboard-world.js', id: 'CAMPUS_KICKBOARD_ID', park: 'parkCampusKickboardAt', parked: 'Parked_CampusKickboard', rider: 'Rider_CampusKickboard', reach: 1.75, aim: .42 },
  bike: { module: 'campus-bike-world.js', id: 'CAMPUS_BIKE_ID', park: null, parked: 'main_gate_campus_bike_root', rider: 'Rider_CampusBike', reach: 2.0, aim: .42 },
  kart: { module: 'campus-kart-world.js', id: 'CAMPUS_KART_ID', park: 'parkCampusKartAt', parked: 'Parked_CampusKart', rider: 'Rider_CampusKart', reach: 4.1, aim: .85 },
  boat: { module: 'duck-boat-world.js', id: 'DUCK_BOAT_ID', park: 'parkDuckBoatAt', prop: 'setDuckBoatPropVisible', water: true, parked: 'Parked_DuckBoat', rider: 'Rider_DuckBoat', reach: 3.4, aim: .55, near: { reach: 1.9, aim: .5 } },
  balloon: { module: 'campus-balloon-world.js', id: 'CAMPUS_BALLOON_ID', park: 'parkCampusBalloonAt', parked: 'Parked_CampusBalloon', rider: 'Rider_CampusBalloon', reach: 14, aim: 5, near: { reach: 3.4, aim: 1.15 } },
  helicopter: { module: 'campus-helicopter-world.js', id: 'CAMPUS_HELICOPTER_ID', park: 'parkCampusHelicopterAt', parked: 'stadium_campus_helicopter_root', rider: 'Rider_CampusHelicopter', reach: 6.2, aim: .8, near: { reach: 3.2, aim: .85 } },
  scooter: { module: 'campus-rides-world.js', id: 'CAMPUS_SCOOTER_ID', ride: true, parked: 'Parked_CampusScooter', rider: 'Rider_CampusScooter', reach: 1.9, aim: .45 },
  skateboard: { module: 'campus-rides-world.js', id: 'CAMPUS_SKATEBOARD_ID', ride: true, parked: 'Parked_CampusSkateboard', rider: 'Rider_CampusSkateboard', reach: 1.75, aim: .36 },
  basketbike: { module: 'campus-rides-world.js', id: 'CAMPUS_BASKET_BIKE_ID', ride: true, parked: 'Parked_CampusBasketBike', rider: 'Rider_CampusBasketBike', reach: 2.0, aim: .42 },
  car: { module: 'campus-rides-world.js', id: 'CAMPUS_CAR_ID', ride: true, parked: 'Parked_CampusCar', rider: 'Rider_CampusCar', reach: 2.9, aim: .5, near: { reach: 1.5, aim: .7 } }
};
// Around the vehicle: degrees from its nose, and how high the camera looks from.
const ANGLES = { front: [38, .42], side: [90, .16], back: [205, .5] };
const PLACE = { x: 8.6, z: -87.4, yaw: 29 };

function install() {
  const { app, player, controller, orbit, streaming, registry } = window.__INHAGAME_P0__, environment = window.__INHAGAME_ENVIRONMENT__;
  const camera = app.root.findByName('Camera');
  const moves = ['setPosition', 'setLocalPosition', 'setRotation', 'setLocalRotation', 'setEulerAngles', 'setLocalEulerAngles', 'lookAt', 'translate', 'translateLocal', 'rotate', 'rotateLocal'];
  const frame = () => new Promise(done => { app.once('postrender', done); app.renderNextFrame = true; });
  const frames = async many => { for (let i = 0; i < many; i++) await frame(); };
  const people = entity => /^(inkyung_duck_|NPC_)|CampusShuttle/.test(entity.name ?? '');
  const go = ({ x, z, yaw }) => { player.setLocalPosition(x, 1.15, z); player.setLocalEulerAngles(0, yaw, 0); };
  window.__mountQa = {
    async ready() {
      environment.setTimeOfDay('day', { immediate: true }); environment.setWeather('clear', { immediate: true });
      for (const entity of app.root.find(entity => entity.enabled && people(entity))) entity.enabled = false;
    },
    async place(mount, place, ride) {
      const world = await import(`/src/mounts/${mount.module}`);
      controller.mounted = false; controller.mountId = null; player.mountKind = null;
      await frames(3);
      if (mount.water) place = { ...(await import('/src/mounts/duck-boat-motion.js')).INKYUNG_DOCK.spawn };
      // On the phone the camera of the game follows from behind: let that be over the pond, not in the trees.
      if (mount.water && mount.anywhere) { orbit.yaw = (180 - place.yaw) * Math.PI / 180; place.yaw += 180; }
      const at = mount.park || mount.ride || mount.anywhere ? place : { ...world.MAIN_GATE_CAMPUS_BIKE };
      go(ride ? at : { ...at, x: at.x + 6 });
      for (let i = 0; i < registry.chunks.length + 24; i++) streaming.update(.3, { x: at.x, y: 0, z: at.z });
      if (ride) { player.mountKind = controller.mountId = world[mount.id]; controller.mounted = true; controller.groundMotion = { speed: 0, yaw: at.yaw, vx: 0, vz: 0 }; if (mount.ride) world.setCampusRidePropVisible(world[mount.id], false); else world[mount.prop ?? mount.park?.replace(/^park(.*)At$/, 'set$1PropVisible') ?? 'setCampusBikePropVisible'](false); }
      else if (mount.ride) world.parkCampusRideAt(world[mount.id], { y: 0, ...at });
      else if (mount.park) { world[mount.park]({ y: 0, ...at }); world[mount.prop ?? mount.park.replace(/^park(.*)At$/, 'set$1PropVisible')](true); } else world.setCampusBikePropVisible(true);
      await frames(6);
      return at;
    },
    async picture(mount, at, [turn, high], ride) {
      const a = (at.yaw + turn) * Math.PI / 180, far = mount.reach;
      for (const name of moves) delete camera[name];
      const aimY = mount.aim;
      camera.setPosition(at.x + Math.sin(a) * far, aimY + high * far, -(at.z + Math.cos(a) * far)); camera.lookAt(at.x, aimY, -at.z); camera.camera.fov = 45;
      for (const name of moves) camera[name] = () => camera;
      await frames(3);
      const shot = new Promise(done => app.once('frameend', () => done(app.graphicsDevice.canvas.toDataURL('image/png'))));
      app.renderNextFrame = true;
      return (await shot).split(',')[1];
    },
    numbers(name) {
      const root = app.root.findByName(name), materials = new Set();
      let draws = 0, triangles = 0;
      for (const render of root.findComponents('render')) for (const { mesh, material } of render.meshInstances) {
        draws++; materials.add(material); triangles += mesh.primitive[0].count / 3;
      }
      return { draws, triangles, materials: materials.size };
    }
  };
}

async function open(screen) {
  const smoke = await startSmoke({ ...screen, ...(option('world') ? { worldRoot: resolve(option('world')) } : {}) }), page = await smoke.context.newPage();
  smoke.watch(page);
  const duck = Buffer.from(await readFile(new URL('../../private-qa/induck-legacy-production-202610.glb.base64', import.meta.url), 'utf8'), 'base64');
  await page.route('**/assets/induck-v3.glb', route => route.fulfill({ status: 200, contentType: 'model/gltf-binary', body: duck }));
  const look = option('look', 'anime');
  await page.goto(`${smoke.origin}/campus/?envTime=day&envWeather=clear&look=${look}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await page.waitForFunction(() => window.__INHAGAME_P0__?.getStatus?.()?.loading?.finished && window.__INHAGAME_ENVIRONMENT__?.status?.().settled, null, { timeout: 240000 });
  if (look === 'anime') await page.waitForFunction(() => window.__INHAGAME_ANIME_CANAL__?.status().running, null, { timeout: 240000 });
  await page.evaluate(install);
  await page.evaluate(() => window.__mountQa.ready());
  return { smoke, page };
}

const out = resolve(option('out', 'mount-model-qa')), mounts = list('mounts', Object.keys(MOUNTS)), parts = list('parts', ['still', 'phone']), report = { numbers: {}, problems: [] };
await mkdir(out, { recursive: true });
if (parts.includes('still')) {
  const { smoke, page } = await open({ viewport: { width: 960, height: 720 }, contextOptions: { deviceScaleFactor: 1 } });
  for (const name of mounts) {
    const mount = MOUNTS[name];
    for (const ride of [false, true]) {
      const at = await page.evaluate(([m, p, r]) => window.__mountQa.place(m, p, r), [mount, PLACE, ride]);
      for (const [angle, turn] of Object.entries(ANGLES)) {
        const png = await page.evaluate(([m, a, t]) => window.__mountQa.picture(m, a, t), [mount, at, turn]);
        await writeFile(join(out, `${name}-${ride ? 'ride' : 'park'}-${angle}.png`), Buffer.from(png, 'base64'));
        // Large ones are also seen from near by, where the hands and feet are.
        if (ride && mount.near) await writeFile(join(out, `${name}-near-${angle}.png`), Buffer.from(await page.evaluate(([m, a, t]) => window.__mountQa.picture(m, a, t), [{ ...mount, ...mount.near }, at, turn]), 'base64'));
      }
    }
    report.numbers[name] = await page.evaluate(m => ({ parked: window.__mountQa.numbers(m.parked), ridden: window.__mountQa.numbers(m.rider) }), mount);
  }
  report.problems.push(...smoke.problems);
  await smoke.close();
}
if (parts.includes('phone')) {
  const { smoke, page } = await open({ viewport: { width: 390, height: 844 }, contextOptions: { deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
  await page.evaluate(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && /정문에서 시작/.test(b.textContent))?.click());
  await page.waitForTimeout(3000);
  for (const name of mounts) {
    await page.evaluate(([m, p]) => window.__mountQa.place(m, p, true), [{ ...MOUNTS[name], anywhere: true }, PLACE]);
    await page.waitForTimeout(3000);
    await page.screenshot({ path: join(out, `${name}-phone.png`), timeout: 120000 });
  }
  report.problems.push(...smoke.problems);
  await smoke.close();
}
await writeFile(join(out, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify(report, null, 1));
