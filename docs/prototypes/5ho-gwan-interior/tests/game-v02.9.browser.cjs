// 브라우저 검사: 오류·외부 요청 0, 탈출 전 과정, 532호 화면, 그리기 부하, 휴대폰 크기.
//   node tests/game-v02.9.browser.cjs <HTML 경로> <화면 저장 폴더> [배율=1]
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const [, , html, out, scale] = process.argv;
fs.mkdirSync(out, { recursive: true });
let fail = 0; const check = (n, ok, d) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d === undefined ? '' : ' — ' + d}`); };
const VIEWS = [['532-front', 5.4, -2.85, -1.05, 0], ['532-back', 9.2, -2.7, 0.9, -0.05], ['532-door', 7.3, -0.5, 0, 0], ['532-window', 7.7, -10.5, -0.35, -0.15]];
async function open(browser, opts) {
  const page = await (await browser.newContext(Object.assign({ deviceScaleFactor: Number(scale || 1) }, opts))).newPage();
  const errors = [], net = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  await page.addInitScript(() => { window.__draws = 0; const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[k]; P[k] = function (...a) { window.__draws++; return f.apply(this, a); }; } });
  await page.goto('file://' + path.resolve(html)); await page.waitForTimeout(2500);
  return { page, errors, net };
}
const put = (page, x, z, yaw, pitch) => page.evaluate(([x, z, yaw, pitch]) => Object.assign(window.__escape.playerState, { x, z, yaw, pitch }), [x, z, yaw, pitch || 0]);
const draws = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const a = window.__draws; requestAnimationFrame(() => ok(window.__draws - a)); })));
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const pc = async () => {
    const { page, errors, net } = await open(browser, { viewport: { width: 1280, height: 800 } });
    await page.click('#startBtn'); await page.keyboard.press('KeyP');
    await page.waitForTimeout(3200); // 안내 문구가 사라질 때까지
    for (const [n, x, z, yaw, pitch] of VIEWS) { await put(page, x, z, yaw, pitch); await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, n + '.png') }); console.log(`INFO  그리기 호출 ${n}: ${await draws(page)}`); }
    await page.keyboard.press('KeyP'); await put(page, ...VIEWS[0].slice(1)); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, '532-front-pixel.png') });
    // 실제 키 입력으로 문 → 앞쪽 통로 걷기
    await put(page, 7.3, 0, 0); await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
    const w = await page.evaluate(() => ({ x: window.__escape.playerState.x, z: window.__escape.playerState.z }));
    check('키보드로 532호 문을 지나 들어감', w.z < -2.4 && w.z > -3.4, `(${w.x.toFixed(2)}, ${w.z.toFixed(2)})`);
    const step = (x, z) => page.evaluate(([x, z]) => { const e = window.__escape; e.playerState.x = x; e.playerState.z = z; e.tryInteract(); return { clues: e.gameState.clues, key: e.gameState.hasKey, open: e.exitOpen }; }, [x, z]);
    await step(-6.25, -3.5); await step(-4.35, -0.6); const c = await step(-3.9, -3.5); check('단서 3개', c.clues === 3, c.clues);
    const k = await step(9, 0); check('열쇠', k.key === true); check('열쇠를 얻으면 유령 등장', await page.evaluate(() => window.__escape.ghostSpawned));
    const d = await step(18.6, 0); check('출구 열림', d.open === true);
    await put(page, 19.4, 0, -Math.PI / 2); await page.waitForTimeout(500); check('탈출 성공', await page.evaluate(() => window.__escape.gameState.won));
    check('PC 콘솔 오류 0', errors.length === 0, errors.slice(0, 2).join(' | ')); check('외부 요청 0', net.length === 0, net[0]);
  };
  const lose = async () => {
    const { page, errors } = await open(browser, { viewport: { width: 1024, height: 700 } });
    await page.click('#startBtn');
    await page.evaluate(() => { const e = window.__escape, go = (x, z) => { e.playerState.x = x; e.playerState.z = z; e.tryInteract(); }; go(-6.25, -3.5); go(-4.35, -0.6); go(-3.9, -3.5); go(9, 0); e.playerState.x = 3; });
    await page.waitForFunction(() => window.__escape.lost, null, { timeout: 45000 }).catch(() => {});
    check('가만히 있으면 유령에게 잡힘', await page.evaluate(() => window.__escape.lost)); check('패배 화면 오류 0', errors.length === 0, errors[0]);
  };
  const phone = async (name, width, height) => {
    const { page, errors } = await open(browser, { viewport: { width, height }, hasTouch: true, isMobile: true });
    await page.screenshot({ path: path.join(out, `start-${name}.png`) });
    const r = await page.evaluate(() => { const b = document.getElementById('startBtn').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; });
    check(`${name} ${width}×${height}: 시작 버튼이 화면 안에 있음`, r.top >= 0 && r.bottom <= r.h, JSON.stringify(r));
    await page.tap('#startBtn', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400);
    check(`${name}: 탭으로 게임 시작`, await page.evaluate(() => window.__escape.gameState.started));
    await put(page, ...VIEWS[0].slice(1)); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, `532-${name}.png`) });
    check(`${name}(에뮬레이션) 오류 0`, errors.length === 0, errors[0]);
  };
  await Promise.all([pc(), lose(), phone('phone-landscape', 844, 390), phone('phone-portrait', 390, 844)]);
  await browser.close(); console.log(`\n=== 브라우저 검사 실패 ${fail} ===`); process.exit(fail ? 1 : 0);
})();
