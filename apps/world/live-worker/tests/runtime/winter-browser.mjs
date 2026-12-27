// Fast component smoke against the public build and real workerd room. Use
// two isolated contexts and synthetic accounts. No third-party requests.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { startLocalStack } from '../../tools/local-stack.mjs';

const { chromium } = createRequire(new URL('../../../tests/browser/package.json', import.meta.url))('playwright');
const errors = [];
const stack = await startLocalStack({ site: true });
let browser;

async function client(nickname, mobile) {
  const id = randomUUID(), userId = randomUUID();
  stack.accounts.set(id, { userId, nickname });
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block'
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
  await page.evaluate(async ({ id, userId }) => {
    const pc = await import('playcanvas');
    const { bindWinterPlay } = await import('/src/winter/play.js');
    const { CloudflareLiveTransport } = await import('/src/network/cloudflare-live-transport.js');
    const { encodePose } = await import('/src/network/protocol.js');
    const app = new pc.Application(document.querySelector('canvas'));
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
    window.move = x => {
      player.setLocalPosition(x, 1.15, 0);
      transport.publishPose(zone, encodePose(++seq, { x, y: 1.15, z: 0, yaw: 0, anim: 'idle' }));
    };
    transport.subscribePresence(m => { if (m.type === 'sync') window.move(0); });
    transport.joinPlaceZone(zone, { userId });
    const online = { transport, channel: 'winter', switchChannel() {} };
    window.fixture = { app, online };
    bindWinterPlay({ app, root: app.root, online, player, controller: { grounded: true },
      doc: document, outside: () => true, available: () => true });
    app.start();
  }, { id, userId });
  page.setDefaultTimeout(25000);
  const tap = async selector => {
    const el = page.locator(selector);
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
  await b.tap('[data-style=sky]');
  await a.page.waitForSelector('[data-style=sky][aria-pressed=true]');
  for (const { page } of [a, b]) {
    assert.equal(await page.evaluate(() => window.fixture.app.root.findByName('WinterSnowObjects').children.length), 1);
  }
  console.log('ok - PC, portrait, landscape, rolling, late join and shared snowman');
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await stack.stop();
}
