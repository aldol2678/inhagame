// Fast component smoke against the public build and real workerd room. Use
// two isolated contexts and synthetic accounts. No third-party requests.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { startLocalStack } from '../../tools/local-stack.mjs';

const { chromium } = createRequire(new URL('../../../tests/browser/package.json', import.meta.url))('playwright');
const errors = [];
const captureOnly = process.env.WINTER_CAPTURE_ONLY === '1';
if (captureOnly) console.log('Rendering only on capture; live input, simulation and Worker timers unchanged.');
async function shot(page, name) {
  if (!process.env.WINTER_SHOTS) return;
  if (captureOnly) await page.evaluate(() => new Promise(resolve => {
    const { app } = window.fixture;
    app.once('postrender', () => resolve());
    app.renderNextFrame = true;
  }));
  await page.screenshot({ path: join(process.env.WINTER_SHOTS, name + '.png') });
}
const stack = await startLocalStack({ site: true });
let browser;

async function client(nickname, mobile) {
  const id = randomUUID(), userId = randomUUID();
  stack.accounts.set(id, { userId, nickname });
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block',
    deviceScaleFactor: Number(process.env.WINTER_DEVICE_SCALE) || 1
  });
  await context.route(url => url.origin !== stack.origin, route => route.abort());
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(String(error)));
  // Navigate to a response served by the local stack to establish the same
  // origin and address space as the socket, then install the test scene.
  await page.goto(stack.origin + '/fixture');
  await page.setContent(`
    <!doctype html><html data-world-channel="winter" lang="ko"><meta name="viewport" content="width=device-width">
    <style>body{margin:0}canvas{width:100vw;height:100dvh;display:block}</style>
    <script type="importmap">{"imports":{"playcanvas":"/vendor/playcanvas/2.22.4/playcanvas.min.mjs"}}</script>
    <canvas id="application" width="480" height="320"></canvas></html>`);
  await page.evaluate(async ({ id, userId, captureOnly }) => {
    const { createInputFocusManager } = await import('/src/input/input-focus-manager.js');
    const pc = await import('playcanvas');
    const { bindWinterPlay } = await import('/src/winter/play.js');
    const { CloudflareLiveTransport } = await import('/src/network/cloudflare-live-transport.js');
    const { encodePose } = await import('/src/network/protocol.js');
    const app = new pc.Application(document.querySelector('canvas'));
    app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
    const resize = () => app.resizeCanvas();
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    window.addEventListener('resize', resize);
    resize();
    const player = new pc.Entity('Player');
    player.setLocalPosition(0, 1.15, 0);
    app.root.addChild(player);
    const camera = new pc.Entity('Camera');
    app.root.addChild(camera);
    camera.addComponent('camera', { clearColor: new pc.Color(.3, .58, .72) });
    camera.setLocalPosition(0, 1.3, -2.4);
    camera.lookAt(0, .3, .75);
    app.scene.ambientLight = new pc.Color(.9, .9, .9);
    const zone = 'AREA_MAIN_GATE';
    const transport = new CloudflareLiveTransport({ getSessionId: () => id, getChannel: () => 'winter' });
    let seq = 0;
    window.move = (x, z = 0) => {
      player.setLocalPosition(x, 1.15, z);
      transport.publishPose(zone, encodePose(++seq, { x, y: 1.15, z, yaw: 0, anim: 'idle' }));
    };
    transport.subscribePresence(m => { if (m.type === 'sync') window.move(0); });
    transport.joinPlaceZone(zone, { userId });
    const online = { userId, transport, channel: 'winter', switchChannel() {} };
    const inputFocus = createInputFocusManager();
    const controller = {
      grounded: true, keys: new Set(), touchVector: { x: 0, y: 0 },
      setGroundMovementLock(_, on) { this.locked = on; },
      setTransportLock(_, on) { this.blockMount = on; },
      setInputEnabled(on) { if (!on) this.keys.clear(); }
    };
    window.addEventListener('keydown', event => controller.keys.add(event.code));
    window.addEventListener('keyup', event => controller.keys.delete(event.code));
    window.fixture = { app, online, inputFocus, controller };
    bindWinterPlay({ app, root: app.root, online, player, controller, inputFocus,
      doc: document, outside: () => true, available: () => true });
    if (captureOnly) app.autoRender = false;
    app.start();
  }, { id, userId, captureOnly });
  page.setDefaultTimeout(25000);
  // A pending join leaves the cancel action in the folded panel. Only
  // the active arena's control is visible after the relay accepts.
  const tap = async selector => {
    const el = page.locator(selector).filter({ visible: true });
    if (mobile) await el.tap();
    else await el.click();
  };
  await page.waitForFunction(() => window.fixture.online.transport.winter?.scene);
  await tap('#winter-play > button');
  return { page, tap, op: op => tap('[data-op="' + op + '"]') };
}

try {
  browser = await chromium.launch({ executablePath: process.env.WORLD_SMOKE_EXECUTABLE || undefined,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const a = await client('가온', false);
  await a.page.waitForSelector('[data-mode=ride]');
  assert.deepEqual(await a.page.locator('[data-op=practice]').allTextContents(), ['1인 자유 썰매', 'AI 눈싸움', '표적 연습']);
  await a.op('pack');
  await a.op('roll');
  await a.page.waitForTimeout(300);
  await a.page.evaluate(() => window.move(1));
  await a.page.waitForFunction(() => window.fixture.online.transport.winter.scene.objects[0]?.radius > .13);
  await a.op('carry');
  await a.op('drop');
  await a.page.waitForSelector('[data-op=take]');
  const b = await client('나래', true);
  await b.op('take');
  await b.op('drop');
  await b.op('pack');
  await b.op('stack');
  await a.tap('[data-style=berry]');
  await b.page.waitForSelector('[data-style=berry][aria-pressed=true]');
  await b.page.setViewportSize({ width: 844, height: 390 });
  await b.page.waitForFunction(() => document.querySelector("canvas").clientWidth === 844);
  await b.tap('[data-style=sky]');
  await a.page.waitForSelector('[data-style=sky][aria-pressed=true]');
  for (const { page } of [a, b]) {
    assert.equal(await page.evaluate(() => window.fixture.app.root.findByName('WinterSnowObjects').children.length), 1);
  }
  console.log('ok - PC, portrait, landscape, rolling, late join and shared snowman');
  for (const c of [a, b]) await c.tap('[data-tab=match]');
  await a.tap('[data-mode=team]');
  await a.page.waitForSelector('[data-op=start]:disabled');
  assert.equal(await b.page.locator('#winter-match').count(), 0);
  // A solo player can practise without being enrolled in A's public lobby.
  await b.tap('[data-mode=bot]');
  await b.page.waitForSelector('[data-op=throw]:enabled');
  await b.op('throw');
  await b.page.waitForFunction(() => document.querySelector('.match-scores').innerText.includes('눈송이 AI 1'));
  await shot(b.page, 'bot-landscape');
  assert.equal(await a.page.evaluate(() => window.fixture.online.transport.winter.match.players.length), 1);
  await b.op('leave');
  await b.tap('[data-mode=target]');
  for (let n = 0; n < 5; n++) await b.tap('[data-op=throw]:enabled');
  await b.page.waitForSelector('[data-op=start]:enabled');
  assert.match(await b.page.locator('.match-status').innerText(), /명중 5\/5/);
  await shot(b.page, 'practice-result-landscape');
  await b.op('together');
  await b.page.waitForSelector('[data-mode=team]');
  await shot(b.page, 'together-landscape');
  assert.equal(await a.page.evaluate(() => window.fixture.online.transport.winter.match.players.length), 1);
  await b.op('festival');
  await b.page.waitForSelector('[data-op=pack]');
  await b.tap('[data-tab=match]');
  await b.tap('[data-mode=target]');
  for (let n = 0; n < 5; n++) await b.tap('[data-op=throw]:enabled');
  await b.page.waitForSelector('[data-op=start]:enabled');
  await b.op('start');
  await b.page.waitForSelector('[data-op=throw]:enabled');
  await b.op('leave');
  console.log('ok - solo AI, five hits, replay and independent team lobby');
  await b.tap('[data-op=watch]');
  await b.page.waitForSelector('body[data-winter-match=watch]');
  assert.equal(await b.page.locator('[data-op=throw]').isVisible(), false);
  await b.op('leave');
  await b.tap('[data-mode=team]');
  await a.page.waitForSelector('[data-op=start]:enabled');
  await b.op('leave');
  await a.page.waitForSelector('[data-op=start]:disabled');
  await b.tap('[data-mode=team]');
  await a.page.waitForSelector('[data-op=start]:enabled');
  await a.op('start');
  const phase = async (client, state) => client.page.waitForFunction(
    wanted => window.fixture.online.transport.winter.match.phase === wanted, state);
  await phase(b, 'playing');
  await shot(a.page, 'team');
  await shot(b.page, 'team-landscape');
  await a.page.keyboard.down('KeyD');
  await a.page.waitForFunction(() => window.fixture.online.transport.winter.match.players[0].x > -3.8);
  await a.page.keyboard.up('KeyD');
  await a.page.waitForTimeout(500);
  for (let i = 1; i <= 5; i++) {
    await a.op('throw');
    await b.page.waitForFunction(score => window.fixture.online.transport.winter.match.teamScores.red === score, i);
  }
  await phase(b, 'result');
  assert.ok(await b.page.locator('.match-status').innerText());
  for (const c of [a, b]) {
    await c.op('leave');
    await c.page.waitForFunction(() => !window.fixture.controller.locked &&
      !window.fixture.controller.blockMount && !window.fixture.inputFocus.snapshot().activeClaimCount);
  }
  console.log('ok - opt in, spectate, start, WASD, throw, five hits, team result and return');
  await phase(a, 'idle');
  await b.page.setViewportSize({ width: 390, height: 844 });
  for (const c of [a, b]) {
    await c.tap('[data-tab=sled]');
    await c.tap('[data-mode=sled]');
    await c.page.waitForSelector('#winter-match');
  }
  await b.op('start');
  await phase(b, 'playing');
  await shot(b.page, 'sled-portrait');
  await shot(a.page, 'sled');
  // Drive only the input axes. The room computes all movement and gate crossings.
  await Promise.all([a, b].map(async c => c.page.evaluate(async () => {
    const { COURSE } = await import('/src/winter/course.js');
    const { controller, online } = window.fixture;
    const timer = setInterval(() => {
      const { sid, match } = online.transport.winter;
      const p = match.players?.find(p => p.sid === sid);
      if (match.phase !== 'playing' || !p || p.finishMs != null) {
        clearInterval(timer);
        controller.touchVector = { x: 0, y: 0 };
        return;
      }
      const target = COURSE.gates[p.checkpoint]?.x ?? 0;
      const x = (target - p.x) * 1.3 - p.vx * .4;
      controller.touchVector = { x: Math.max(-1, Math.min(1, x)), y: -1 };
    }, 65);
  })));
  const results = await Promise.all([a, b].map(async c => {
    await phase(c, 'result');
    return c.page.evaluate(() => window.fixture.online.transport.winter.match.players
      .map(({ sid, checkpoint, finishMs, rank }) => ({ sid, checkpoint, finishMs, rank })));
  }));
  assert.equal(results[0].length, 2);
  assert.ok(results[0].every(p => p.checkpoint === 3 && p.finishMs > 0 && p.rank > 0));
  assert.deepEqual(results[0], results[1], 'both clients see the same finish times and places');
  await shot(a.page, 'sled-result');
  for (const c of [a, b]) await c.op('leave');
  console.log('ok - two sleds, ice, three checkpoints, finish times and ranks');
  for (const c of [a, b]) {
    await c.tap('[data-tab=festival]');
    await c.page.evaluate(() => {
      window.move(3.5);
      const camera = window.fixture.app.root.findByName('Camera');
      camera.setLocalPosition(3.5, 2.1, -6);
      camera.lookAt(3.5, 1, .75);
    });
  }
  for (let i = 0; i < 6; i++) {
    const c = i % 2 ? a : b;
    await c.op('pack');
    await c.op('donate');
    await a.page.waitForFunction(n => window.fixture.online.transport.winter.festival.giant?.count === n, i + 1);
  }
  await b.page.waitForFunction(() => window.fixture.app.root.findByName('FestivalCelebration'));
  await shot(b.page, 'festival-portrait');
  await shot(a.page, 'festival');
  for (const c of [a,b]) await c.page.waitForFunction(() => window.fixture.online.transport.winter.album.starlight);
  assert.equal(await a.page.locator('[data-op=collect]').count(), 0);
  for (let i = 0; i < 6; i++) {
    const crystal = await a.page.waitForFunction(() => {
      const { festival, album } = window.fixture.online.transport.winter;
      return festival.crystals.find(c => !album.kinds.includes(c.kind));
    }, null, { timeout: 40000 });
    await a.page.evaluate(c => window.move(c.x, c.z), crystal);
    await a.page.locator('[data-op=collect]').first().click();
    await a.page.waitForFunction(n => window.fixture.online.transport.winter.album.kinds.length >= n, i + 1);
  }
  await a.op('album');
  await a.op('claim');
  await a.page.waitForFunction(() => window.fixture.online.transport.winter.album.claimed);
  await shot(a.page, 'collection');
  await a.page.evaluate(() => window.move(0));
  await a.tap('[data-tab=craft]');
  await a.tap('[data-style=starlight]');
  await b.page.waitForFunction(() => window.fixture.online.transport.winter.scene.objects[0].style === 'starlight');
  await shot(a.page, 'starlight');
  await a.tap('[data-style=aurora]');
  await b.page.waitForFunction(() => window.fixture.online.transport.winter.scene.objects[0].style === 'aurora');
  assert.equal(await b.page.evaluate(() => window.fixture.online.transport.winter.album.claimed), false);
  console.log('ok - cooperative giant, six crystals, private album, earned decoration and shared display');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await stack.stop();
}
