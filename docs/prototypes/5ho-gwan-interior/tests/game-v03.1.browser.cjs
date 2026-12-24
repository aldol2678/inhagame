// 브라우저 검사: 오류·외부 요청 0, 탈출 전 과정, 532호 화면, 그리기 부하, 휴대폰 크기. v03.1에서 단서 순서와 휴대폰 팝업 겹침 검사를 더했다.
//   node tests/game-v03.1.browser.cjs <HTML 경로> <화면 저장 폴더> [배율=1]
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const [, , html, out, scale] = process.argv;
fs.mkdirSync(out, { recursive: true });
let fail = 0; const check = (n, ok, d) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d === undefined ? '' : ' — ' + d}`); };
const VIEWS = [['532-front', 6.6, -2.75, -1.05, 0], ['532-back', 11.1, -3, 0.9, -0.05], ['532-door', 6.875, -0.5, 0, 0], ['532-window', 9.2, -10.5, -0.35, -0.15],
  ['stair-entry', -2.1, -0.6, 0.1, -0.1], ['banner', -5.2, 0.8, Math.PI / 2, -0.05], ['fire-door', 16.8, 0.3, -Math.PI / 2, 0], ['corridor-west', 19, 0, Math.PI / 2, 0]];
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
    await put(page, 6.875, 0, 0); await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
    const w = await page.evaluate(() => ({ x: window.__escape.playerState.x, z: window.__escape.playerState.z }));
    check('키보드로 532호 문을 지나 들어감', w.z < -2.4 && w.z > -3.4, `(${w.x.toFixed(2)}, ${w.z.toFixed(2)})`);
    await put(page, -2.2, -1, 0); await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
    const e = await page.evaluate(() => ({ x: window.__escape.playerState.x, z: window.__escape.playerState.z }));
    check('키보드로 계단 입구에 들어감 (첫 단 앞에서 멈춤)', e.z < -2.9 && e.z > -3.2, `(${e.x.toFixed(2)}, ${e.z.toFixed(2)})`);
    const step = (x, z) => page.evaluate(([x, z]) => { const e = window.__escape; e.playerState.x = x; e.playerState.z = z; e.tryInteract(); return { clues: e.gameState.clues, key: e.gameState.hasKey, open: e.exitOpen }; }, [x, z]);
    await step(-6.25, -3.5); await step(-4.35, -0.6); const c = await step(-3.9, -3.5); check('단서 3개', c.clues === 3, c.clues);
    const k = await step(9, 0); check('열쇠', k.key === true); check('열쇠를 얻으면 유령 등장', await page.evaluate(() => window.__escape.ghostSpawned));
    const d = await step(18.6, 0); check('출구 열림', d.open === true);
    await put(page, 16.8, 0.3, -Math.PI / 2); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, 'fire-door-open.png') });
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
  // v03.1: 단서를 줍는 여섯 순서 — 안내의 개수가 화면 위 개수와 같고, 열쇠 안내는 세 번째에만 나온다
  const CLUE = { 보행로: [-6.25, -3.5], 사물함: [-4.35, -0.6], 계단: [-3.9, -3.5] };
  const order = async (names) => {
    const { page, errors } = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await page.tap('#startBtn'); const log = []; let ok = true;
    for (let i = 0; i < 3; i++) {
      await put(page, ...CLUE[names[i]], 0); await page.waitForTimeout(200); await page.tap('#btnInteract'); await page.waitForTimeout(150);
      const s = await page.evaluate(() => ({ hud: document.getElementById('gameClues').textContent, msg: document.getElementById('gameMessage').textContent, key: window.__escape.keySpawned }));
      ok = ok && s.hud === `단서 ${i + 1} / 3` && s.msg.startsWith(names[i] + ' 쪽지') && s.msg.includes(`단서 ${i + 1}/3 획득!`) && (s.msg.match(/획득/g) || []).length === 1 && s.msg.includes('남쪽 복도') === (i === 2) && s.key === (i === 2); log.push(s.msg.match(/단서 \d\/3/)[0]);
    }
    check(`[v03.1] 단서 순서 ${names.join(' → ')}`, ok && errors.length === 0, log.join(', ')); await page.close();
  };
  // v03.1: 팝업·조사하기 표시·버튼이 어떤 조합에서도 안 겹치는지. 글꼴이 높은 기기를 흉내 내 버튼·팝업 글줄도 키워 본다
  const notices = async (width, height) => {
    const { page, errors } = await open(browser, { viewport: { width, height }, hasTouch: true, isMobile: true }); await page.tap('#startBtn'); const bad = []; let n = 0;
    const look = async (what) => { n++; for (const x of await page.evaluate(() => {
      const ids = ['btnFlash', 'btnPixel', 'btnMap', 'btnRun', 'btnInteract', 'btnQA', 'joy', 'survivalHud', 'gameHud', 'recBadge', 'camTime', 'gameObjective', 'gameMessage', 'gamePrompt', 'mapWrap', 'infoPanel', 'floorName'], r = [];
      const v = ids.map((n) => { const e = document.getElementById(n), s = getComputedStyle(e); return { n, r: e.getBoundingClientRect(), on: s.display !== 'none' && s.visibility !== 'hidden' }; }).filter((q) => q.on);
      for (const q of v) if (q.r.left < 0 || q.r.top < 0 || q.r.right > innerWidth || q.r.bottom > innerHeight) r.push('화면 밖 ' + q.n);
      v.forEach((a, i) => v.slice(i + 1).forEach((b) => { if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) r.push(a.n + '×' + b.n); })); return r;
    })) bad.push(`${what}: ${x}`); };
    const shown = (id) => page.evaluate((id) => getComputedStyle(document.getElementById(id)).display !== 'none', id);
    for (const big of [false, true]) {
      if (big) await page.addStyleTag({ content: '#sideBtns .btn { line-height:26px !important; } #gameMessage, #infoBody { line-height:1.5 !important; }' });
      for (const map of [false, true]) {
        const tag = `${big ? '큰 글줄 ' : ''}${map ? '지도 ' : ''}`;
        await page.evaluate((map) => { const e = window.__escape; Object.assign(e.playerState, { x: -5, z: -3.5, yaw: 0, pitch: 0 }); for (const k in e.clueTaken) e.clueTaken[k] = false; e.gameState.clues = 0; if (document.getElementById('mapWrap').classList.contains('show') !== map) document.getElementById('btnMap').click(); }, map);
        for (let i = 0; i < 3; i++) { // 조사하기 표시가 남아 있는 채로 팝업이 뜨는 자리에서 셋을 차례로 줍는다
          await page.evaluate((i) => { const e = window.__escape; Object.assign(e.playerState, [{ x: -3.9, z: -3.5 }, { x: -6.25, z: -3.5 }, { x: -4.35, z: -0.6 }][i]); e.tryInteract(); }, i); await page.waitForTimeout(150); await look(tag + `단서 ${i + 1}`);
          if (!big && !map && i === 0) { if (!(await shown('gamePrompt')) || !(await shown('gameMessage'))) bad.push('팝업과 조사하기 표시가 함께 뜨지 않음'); await page.screenshot({ path: path.join(out, `notice-${width}x${height}.png`) }); }
        }
        // 설명창: 조사하기 표시 옆에서 열기 → 팝업이 뜨면 설명창이 물러나는지
        await page.evaluate(() => { const e = window.__escape; e.clueTaken.c3 = false; Object.assign(e.playerState, { x: -3.9, z: -3.5 }); document.getElementById('infoTitle').textContent = '5층 피난계획도'; document.getElementById('infoBody').textContent = '시설안전팀 2017.03.06, 5남관 5층. 현위치는 서쪽 끝 접합부(533·570·539 근처). 집합지점은 중앙정원.'; document.getElementById('gameMessage').style.display = 'none'; document.getElementById('infoPanel').classList.add('show'); });
        await page.waitForTimeout(150); await look(tag + '설명창');
        await page.evaluate(() => window.__escape.tryInteract()); await page.waitForTimeout(150); await look(tag + '설명창 다음 팝업'); if (await shown('infoPanel') || !(await shown('gameMessage'))) bad.push(tag + '나중 팝업만 남지 않음');
      }
    }
    check(`[v03.1] ${width}×${height}: 팝업·조사하기 표시·버튼이 안 겹침`, bad.length === 0 && errors.length === 0, bad.slice(0, 6).join(' / ') || errors[0] || `${n}가지 상태`); await page.close();
  };
  const phone = async (name, width, height) => {
    const { page, errors } = await open(browser, { viewport: { width, height }, hasTouch: true, isMobile: true });
    await page.screenshot({ path: path.join(out, `start-${name}.png`) });
    const r = await page.evaluate(() => { const b = document.getElementById('startBtn').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, h: innerHeight }; });
    check(`${name} ${width}×${height}: 시작 버튼이 화면 안에 있음`, r.top >= 0 && r.bottom <= r.h, JSON.stringify(r));
    await page.tap('#startBtn', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(400);
    check(`${name}: 탭으로 게임 시작`, await page.evaluate(() => window.__escape.gameState.started));
    await put(page, ...VIEWS[0].slice(1)); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, `532-${name}.png`) });
    // 버튼·조이스틱·안내가 서로 겹치지 않는지: 평소 / 지도 켬 / 지도 + 정보창
    const overlap = (skip = []) => page.evaluate((skip) => {
      const ids = [...document.querySelectorAll('#sideBtns .btn')].map((b) => ['#' + b.id, b]).concat(['joy', 'survivalHud', 'gameHud', 'recBadge', 'camTime', 'gameObjective', 'gameMessage', 'gamePrompt', 'mapWrap', 'infoPanel', 'floorName'].map((i) => ['#' + i, document.getElementById(i)]));
      const vis = ids.map(([n, el]) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return { n, r, on: s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && r.width > 0 }; }).filter((v) => v.on);
      const bad = [];
      for (const v of vis) if (v.r.left < 0 || v.r.top < 0 || v.r.right > innerWidth || v.r.bottom > innerHeight) bad.push('화면 밖 ' + v.n);
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i].r, b = vis[j].r; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(vis[i].n + '×' + vis[j].n); }
      return { bad: bad.filter((n) => !skip.includes(n)), shown: vis.length };
    }, skip);
    await page.evaluate(() => { const e = window.__escape; e.playerState.x = 19; e.playerState.z = 0; e.tryInteract(); }); await page.waitForTimeout(150); // 가장 긴 안내 문구가 떠 있을 때
    let o = await overlap(); check(`${name}: 버튼·조이스틱·안내가 안 겹치고 화면 안에 있음`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.tap('#btnMap'); await page.waitForTimeout(300); o = await overlap(); check(`${name}: 지도를 켜도 안 겹침`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.screenshot({ path: path.join(out, `map-${name}.png`) });
    await page.tap('#btnMap');
    await put(page, 16.8, 0.3, -Math.PI / 2); await page.waitForTimeout(3200); await page.touchscreen.tap(width / 2, height / 2); await page.waitForTimeout(400);
    check(`${name}: 방화문을 누르면 설명이 뜸`, await page.evaluate(() => getComputedStyle(document.getElementById('infoPanel')).display !== 'none' && document.getElementById('infoTitle').textContent.includes('방화문')));
    o = await overlap(); check(`${name}: 설명창을 켜도 안 겹침`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.screenshot({ path: path.join(out, `info-${name}.png`) });
    check(`${name}(에뮬레이션) 오류 0`, errors.length === 0, errors[0]);
  };
  await Promise.all([pc(), lose(), phone('phone-landscape', 844, 390), phone('phone-portrait', 390, 844), phone('phone-small', 375, 667)]);
  await Promise.all([['보행로', '사물함', '계단'], ['보행로', '계단', '사물함'], ['사물함', '보행로', '계단'], ['사물함', '계단', '보행로'], ['계단', '보행로', '사물함'], ['계단', '사물함', '보행로']].map(order));
  await Promise.all([[390, 844], [412, 915], [375, 667], [360, 640]].map(([w, h]) => notices(w, h))); await Promise.all([[844, 390], [915, 412], [667, 375], [640, 360]].map(([w, h]) => notices(w, h)));
  await browser.close(); console.log(`\n=== 브라우저 검사 실패 ${fail} ===`); process.exit(fail ? 1 : 0);
})();
