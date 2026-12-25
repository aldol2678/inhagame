// 홈페이지 사진을 공식 공개 빌드에서 다시 찍는다. 사용법은 ../README.md 5절.
//   node capture.mjs <build-cloudflare-live 출력 폴더> <PNG를 둘 폴더> [묶음 이름...]
// 새 모습이 떠 있지 않으면 저장하지 않고 실패한다. 새 모습이 늦거나 실패하면 캠퍼스가 옛 모습으로 열리기 때문이다.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';

const [, , rootArg, outArg, ...only] = process.argv;
if (!rootArg || !outArg) {
  console.error('usage: node capture.mjs <official build dir> <output dir> [group...]');
  process.exit(2);
}
const root = resolve(rootArg), out = resolve(outArg);
const require = createRequire(new URL('../../../../apps/world/tests/browser/package.json', import.meta.url));
const { chromium } = require('playwright');
const groups = JSON.parse(await readFile(new URL('./shots.json', import.meta.url), 'utf8'));
const layout = JSON.parse(await readFile(new URL('./room-layout.json', import.meta.url), 'utf8'));
const social = JSON.parse(await readFile(new URL('./social.json', import.meta.url), 'utf8'));
const unknown = only.filter(name => !groups[name]);
if (unknown.length) throw new Error(`unknown group: ${unknown.join(', ')}`);

// 내 방과 친구·쪽지는 회원만 열 수 있어서, 이 컴퓨터 안에서만 쓰는 가짜 회원으로 연다. 실제 계정·서버에는 닿지 않는다.
const FAKE_SESSION = '5b8e2c74-6d13-4f0a-8c39-1e7a90b2d655';
const FAKE_ROOM = '7f0d5f0e-3b52-4b6e-9a51-2c6f8a1d4e10';
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm'
};

const fakeConversation = ({ userId, nickname, minutesAgo, last }, index) => {
  const createdAt = new Date(Date.now() - minutesAgo * 60000).toISOString();
  return {
    conversationId: `conversation-${index}`, other: { userId, nickname }, updatedAt: createdAt, unreadCount: 0, blockedByMe: false,
    lastMessage: { id: `message-${index}`, senderId: userId, body: last, deleted: false, createdAt }
  };
};

function apiReply(path, session) {
  if (path === '/api/world-time') {
    const now = Date.now();
    return { serverNow: new Date(now).toISOString(), epochMs: now };
  }
  if (session !== FAKE_SESSION) return null;
  if (path === '/api/auth/firebase/me') return { guest: false, profileUserId: session, email: null };
  if (path === '/api/world-profile') return { profile: { nickname: '인덕이' } };
  if (path === '/api/world-personal-room') {
    return { roomId: FAKE_ROOM, ownerUserId: session, roomType: 'DORM_1_BASIC', visibility: 'private' };
  }
  if (path === '/api/world-social') return { friends: social, incoming: [], outgoing: [], blocked: [] };
  if (path === '/api/hub-messages') return social.map(fakeConversation);
  if (path === '/api/hub-messages/unread') return 0;
  if (path === '/api/world-room-furniture') return { roomId: FAKE_ROOM, role: 'owner', revision: 1, objects: layout };
  return null;
}

const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (path.startsWith('/api/')) {
    const body = apiReply(path, request.headers['x-session-id']);
    response.writeHead(body === null ? 204 : 200, { 'content-type': 'application/json' });
    return response.end(body === null ? undefined : JSON.stringify(body));
  }
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, path));
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside build');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

// 페이지 안에서 돈다. 카메라를 고정하고, 다시 그린 한 프레임을 PNG로 돌려준다.
function installCamera() {
  const { app, player, registry, streaming, graphics } = window.__INHAGAME_P0__;
  const env = window.__INHAGAME_ENVIRONMENT__;
  const camera = app.root.findByName('Camera');
  const moves = ['setPosition', 'setLocalPosition', 'setRotation', 'setLocalRotation', 'setEulerAngles',
    'setLocalEulerAngles', 'lookAt', 'translate', 'translateLocal', 'rotate', 'rotateLocal'];
  const nextFrame = () => new Promise(done => app.once('postrender', done));
  window.__shoot = async ({ from, to, time, fov = 62, duck = null, ducks = false, room = false }) => {
    if (!room) {
      graphics.setPreference('high');
      env.setTimeOfDay(time, { immediate: true });
      env.setWeather('clear', { immediate: true });
    }
    const at = duck ?? [from[0], from[2]];
    player.setLocalPosition(at[0], room ? player.getLocalPosition().y : 1.1, at[1]);
    if (!room) {
      for (let i = 0; i < registry.chunks.length + 24; i++) streaming.update(0.3, { x: from[0], y: 0, z: from[2] });
    }
    for (const name of moves) delete camera[name];
    camera.setPosition(from[0], from[1], -from[2]);
    camera.lookAt(to[0], to[1], -to[2]);
    camera.camera.fov = fov;
    for (const name of moves) camera[name] = () => camera;
    const hidden = app.root.find(node => node.enabled &&
      ((node.name === 'Player' && !duck) || (!ducks && /^(inkyung_duck_|NPC_)|CampusShuttle/.test(node.name ?? ''))));
    for (const node of hidden) node.enabled = false;
    let elapsed = 0;
    const count = dt => { elapsed += dt; };
    app.on('update', count);
    while (elapsed < 1) await nextFrame();
    app.off('update', count);
    const png = await new Promise(done => app.once('frameend', () => done(app.graphicsDevice.canvas.toDataURL('image/png'))));
    for (const node of hidden) node.enabled = true;
    return { png: png.split(',')[1], tier: graphics.tier, newLook: window.__INHAGAME_ANIME_CANAL__?.status().running === true };
  };
}

async function enterRoom() {
  const { rooms, personalRoomInteraction, roomFurniture } = window.__INHAGAME_P0__;
  const until = async (ready, what) => {
    for (let i = 0; i < 150; i++) {
      if (ready()) return;
      await new Promise(done => setTimeout(done, 300));
    }
    throw new Error(`timed out: ${what}`);
  };
  rooms.enter('ROOM_DORM1_LOBBY');
  await until(() => rooms.insideRoom && !rooms.status().busy, 'dorm lobby');
  await new Promise(done => setTimeout(done, 1200));
  await personalRoomInteraction.open();
  await until(() => rooms.currentSpace === 'ROOM_PERSONAL_BASIC' && !rooms.status().busy, 'my room');
  await until(() => roomFurniture.state().objects.length > 0, 'furniture');
  await new Promise(done => setTimeout(done, 2000));
}

async function captureGroup(browser, name, { size: [width, height], shots }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  await context.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  if (name === 'room' || name === 'social') await context.addInitScript(id => localStorage.setItem('inhaworld-firebase-session-v1', id), FAKE_SESSION);
  await context.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  const page = await context.newPage();
  const lobby = name === 'lobby' ? 'lobby=1&' : '';
  await page.goto(`${origin}/campus/?${lobby}envTime=day&envWeather=clear`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__INHAGAME_ANIME_CANAL__?.status().running, null, { timeout: 300000 });
  if (name === 'room') await page.evaluate(enterRoom);
  if (name !== 'lobby') await page.evaluate(installCamera);
  for (const shot of shots) {
    const file = join(out, `${shot.id}.png`);
    if (name === 'lobby') {
      await page.locator('#lobby-quest-highlight').waitFor({ state: 'visible' });
      await page.waitForTimeout(3000);
      await page.screenshot({ path: file });
    } else {
      const result = await page.evaluate(options => window.__shoot(options), { ...shot, room: name === 'room' });
      if (!result.newLook || result.tier !== 'high') throw new Error(`${shot.id}: new look ${result.newLook}, tier ${result.tier}`);
      if (name === 'social') {
        await page.locator('#phone-toggle').click();
        await page.locator('.smartphone-app[data-app-id="messages"]').click();
        await page.locator('.phone-messages-inbox-item').nth(social.length - 1).waitFor();
        await page.mouse.move(2, 2);
        await page.waitForTimeout(1500);
        await page.screenshot({ path: file });
      } else await writeFile(file, Buffer.from(result.png, 'base64'));
    }
    console.log(`${name}/${shot.id}`);
  }
  await context.close();
}

await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const name of only.length ? only : Object.keys(groups)) await captureGroup(browser, name, groups[name]);
} finally {
  await browser.close();
  server.close();
}
