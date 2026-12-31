// Full release campus + real workerd, with isolated synthetic logins. No external traffic.
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { startLocalStack } from '../../tools/local-stack.mjs';

const { chromium } = createRequire(new URL('../../../tests/browser/package.json', import.meta.url))('playwright');

export async function startCampus({ legacyRoot } = {}) {
  const stack = await startLocalStack({ site: true, legacyRoot });
  const captureOnly = process.env.WINTER_CAPTURE_ONLY === '1';
  const browser = await chromium.launch({
    executablePath: process.env.WORLD_SMOKE_EXECUTABLE || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding']
  }).catch(async error => { await stack.stop(); throw error; });

  async function open(nickname, { mobile = false, look = 'today', channel = 'winter', npcTest = false, legacy = false,
    viewport = mobile ? { width: 390, height: 844 } : { width: 960, height: 540 } } = {}) {
    const id = randomUUID();
    stack.accounts.set(id, { userId: randomUUID(), nickname });
    const context = await browser.newContext({
      viewport, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block', reducedMotion: 'reduce'
    });
    await context.route(url => url.origin !== stack.origin, route => route.abort());
    if (legacy) {
      if (!legacyRoot) throw new Error('Pass the legacy static build to startCampus');
      await context.addCookies([{ name: 'campus-legacy', value: '1', url: stack.origin }]);
    }
    await context.addInitScript(sessionId => {
      localStorage.setItem('inhaworld-firebase-session-v1', sessionId);
      localStorage.setItem('inha-world-graphics-quality-v1', 'very_low');
    }, id);
    const page = await context.newPage();
    const errors = [], frames = [];
    page.on('pageerror', error => { errors.push(error.message); console.error(nickname, error.stack); });
    page.on('websocket', socket => {
      for (const action of ['framesent', 'framereceived']) {
        socket.on(action, ({ payload }) => {
          const message = payload.startsWith('{') ? JSON.parse(payload) : { t: payload };
          frames.push({ action, message, time: Date.now() });
        });
      }
    });
    page.setDefaultTimeout(90_000);
    const query = new URLSearchParams({ look, channel });
    if (npcTest) query.set('npcTest', 'a-r1');
    await page.goto(stack.origin + '/campus/?' + query, { waitUntil: 'domcontentloaded' });
    async function enter() {
      const progress = setInterval(async () => {
        const state = await page.evaluate(() => {
          const game = window.__INHAGAME_P0__;
          const live = game?.online, status = live?.status();
          return [game?.getStatus?.().loading?.finished, game?.lobbyWorld?.active, game?.controller?.inputEnabled,
            status?.state, window.__INHA_WORLD_BOOT_RECOVERY__?.status?.(),
            status?.state === 'OFFLINE' ? { signedIn: status.signedIn, guest: status.guest,
              attempts: live.transport?.stats?.opened, denied: live.transport?.denied,
              errors: live.errors.map(e => e.where).slice(-3) } : null];
        }).catch(() => null);
        if (state) console.log(nickname, 'loading', state);
      }, 20_000);
      progress.unref();
      page.on('close', () => clearInterval(progress));
      const boot = async () => {
        await page.waitForFunction(() => {
          const status = window.__INHAGAME_P0__?.getStatus?.();
          return status?.loading?.finished || status?.error;
        }, null, { timeout: 150_000 });
        return page.evaluate(() => {
          const status = window.__INHAGAME_P0__.getStatus();
          return { code: status.bootRecovery?.code, failed: !!status.error };
        });
      };
      // Slow software renderers may hit the normal 60 s initial render deadline. Keep that
      // deadline intact, record the failure, and use the visible recovery action once.
      let status = await boot();
      if (status.code === 'INITIAL_RENDER_TIMEOUT') {
        console.warn(nickname, 'initial rendering timed out, retrying');
        await Promise.all([
          page.waitForEvent('domcontentloaded'),
          page.locator('#world-loading-retry').click()
        ]);
        status = await boot();
      }
      if (status.failed) throw new Error('Campus failed to start: ' + (status.code ?? 'unknown'));
      if (await page.locator('#main-gate-start').isVisible()) {
        if (mobile) await page.tap('#main-gate-start');
        else await page.click('#main-gate-start');
      }
      await page.waitForFunction(() => {
        const d = window.__INHAGAME_P0__;
        return d.controller.inputEnabled && d.online?.status().state === 'ONLINE';
      });
      clearInterval(progress);
      if (captureOnly) await page.evaluate(() => {
        // Run after the graphics preset controller. Only change GPU presentation frequency.
        // Simulation, physics, controls, clock and WebSockets still advance on real time.
        const { app } = window.__INHAGAME_P0__;
        let requested = false;
        window.requestCampusFrame = () => { requested = true; };
        app.on('update', () => {
          app.autoRender = false;
          app.renderNextFrame = requested;
          requested = false;
        });
      });
    }
    await enter();
    async function shot(path) {
      if (captureOnly) await page.evaluate(() => new Promise(resolve => {
        const { app } = window.__INHAGAME_P0__;
        app.once('postrender', () => resolve());
        window.requestCampusFrame();
      }));
      await page.screenshot({ path, timeout: 90_000 });
    }
    async function place(location) {
      await page.evaluate(async ({ x, z, yaw = Math.PI, pitch = .32, distance = 6 }) => {
        const d = window.__INHAGAME_P0__;
        const { roadviewGroundHeight } = await import('/src/roadview-layout.js');
        const { PLAYER_ORIGIN_Y } = await import('/src/player-dimensions.js');
        d.player.setLocalPosition(x, PLAYER_ORIGIN_Y + roadviewGroundHeight(x,z), z);
        Object.assign(d.orbit, { yaw, pitch, distance });
      }, location);
    }
    return { nickname, context, page, errors, frames, shot, place, enter };
  }
  return { open, stack, browser, async close() { try { await browser.close(); } finally { await stack.stop(); } } };
}
