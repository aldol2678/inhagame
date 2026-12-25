// 브라우저 검사: 오류·외부 요청 0, 탈출 전 과정, 새는 틈, 그리기 부하, 휴대폰 크기, 단서 순서와 휴대폰 팝업 겹침. v04.0에서 새 자리로 옮기고 새는 틈 검사를 더했다.
//   node tests/game-v04.0.browser.cjs <HTML 경로> <화면 저장 폴더> [배율=1]
const path = require('path'); const fs = require('fs');
const { chromium } = require('playwright');
const [, , html, out, scale] = process.argv;
fs.mkdirSync(out, { recursive: true });
let fail = 0; const check = (n, ok, d) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d === undefined ? '' : ' — ' + d}`); };
const VIEWS = [['532-front', 12.4, -3.0, -1.32, 0], ['532-back', 16.6, -4.8, 0.65, 0], ['532-door', 11.95, -0.3, 0, 0], ['532-window', 17.0, -10.45, -0.35, -0.15], ['junction', -0.9, 1.2, 0.72, 0.03], ['stairwell', -3.6, -5.6, 0, -0.05],
  ['stair-rear', -3.4, -18.8, Math.PI, -0.05], ['passage', -9.4, -14.6, Math.PI, 0], ['seo-corridor', -3.38, -38.4, Math.PI, 0], ['corridor-east', 0.6, 0, -Math.PI / 2, 0], ['board', 35.3, 0.2, 1.45, 0], ['fire-door', 33.2, 0.3, -Math.PI / 2, 0]];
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
    await put(page, 11.95, 0, 0); await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
    const w = await page.evaluate(() => ({ x: window.__escape.playerState.x, z: window.__escape.playerState.z }));
    check('키보드로 532호 문을 지나 들어감', w.z < -3 && Math.abs(w.x - 11.95) < 0.1, `(${w.x.toFixed(2)}, ${w.z.toFixed(2)})`);
    await put(page, -3.0, -4.2, 0); await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW');
    const e = await page.evaluate(() => ({ x: window.__escape.playerState.x, z: window.__escape.playerState.z }));
    check('키보드로 계단실에 들어감 (첫 단 앞에서 멈춤)', e.z < -7.0 && e.z > -7.4, `(${e.x.toFixed(2)}, ${e.z.toFixed(2)})`);
    const step = (x, z) => page.evaluate(([x, z]) => { const e = window.__escape; e.playerState.x = x; e.playerState.z = z; e.tryInteract(); return { clues: e.gameState.clues, key: e.gameState.hasKey, open: e.exitOpen }; }, [x, z]);
    await step(-9.0, -8.4); await step(-6.2, -3.7); const c = await step(-5.0, -6.4); check('단서 3개', c.clues === 3, c.clues);
    const k = await step(18, 0); check('열쇠', k.key === true); check('열쇠를 얻으면 유령 등장', await page.evaluate(() => window.__escape.ghostSpawned));
    const d = await step(35.2, 0); check('출구 열림', d.open === true);
    await put(page, 33.2, 0.3, -Math.PI / 2); await page.waitForTimeout(700); await page.screenshot({ path: path.join(out, 'fire-door-open.png') });
    await put(page, 35.9, 0, -Math.PI / 2); await page.waitForTimeout(500); check('탈출 성공', await page.evaluate(() => window.__escape.gameState.won));
    check('PC 콘솔 오류 0', errors.length === 0, errors.slice(0, 2).join(' | ')); check('외부 요청 0', net.length === 0, net[0]);
  };
  const lose = async () => {
    const { page, errors } = await open(browser, { viewport: { width: 1024, height: 700 } });
    await page.click('#startBtn');
    await page.evaluate(() => { const e = window.__escape, go = (x, z) => { e.playerState.x = x; e.playerState.z = z; e.tryInteract(); }; go(-9.0, -8.4); go(-6.2, -3.7); go(-5.0, -6.4); go(18, 0); e.playerState.x = 12; });
    await page.waitForFunction(() => window.__escape.lost, null, { timeout: 45000 }).catch(() => {});
    check('가만히 있으면 유령에게 잡힘', await page.evaluate(() => window.__escape.lost)); check('패배 화면 오류 0', errors.length === 0, errors[0]);
  };
  // v03.1: 단서를 줍는 여섯 순서 — 안내의 개수가 화면 위 개수와 같고, 열쇠 안내는 세 번째에만 나온다
  const CLUE = { 보행로: [-9.0, -8.4], 사물함: [-6.2, -3.7], 계단: [-5.0, -6.4] };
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
        await page.evaluate((map) => { const e = window.__escape; Object.assign(e.playerState, { x: -5.4, z: -3.6, yaw: 0, pitch: 0 }); for (const k in e.clueTaken) e.clueTaken[k] = false; e.gameState.clues = 0; if (document.getElementById('mapWrap').classList.contains('show') !== map) document.getElementById('btnMap').click(); }, map);
        for (let i = 0; i < 3; i++) { // 조사하기 표시가 남아 있는 채로 팝업이 뜨는 자리에서 셋을 차례로 줍는다
          await page.evaluate((i) => { const e = window.__escape; Object.assign(e.playerState, [{ x: -5.6, z: -5.6 }, { x: -9.0, z: -8.4 }, { x: -6.2, z: -3.7 }][i]); e.tryInteract(); }, i); await page.waitForTimeout(150); await look(tag + `단서 ${i + 1}`);
          if (!big && !map && i === 0) { if (!(await shown('gamePrompt')) || !(await shown('gameMessage'))) bad.push('팝업과 조사하기 표시가 함께 뜨지 않음'); await page.screenshot({ path: path.join(out, `notice-${width}x${height}.png`) }); }
        }
        // 설명창: 조사하기 표시 옆에서 열기 → 팝업이 뜨면 설명창이 물러나는지
        await page.evaluate(() => { const e = window.__escape; e.clueTaken.c3 = false; Object.assign(e.playerState, { x: -5.6, z: -5.6 }); document.getElementById('infoTitle').textContent = '5층 피난계획도'; document.getElementById('infoBody').textContent = '시설안전팀 2017.03.06, 5남관 5층. 현위치는 서쪽 끝 접합부(533·570·539 근처). 집합지점은 중앙정원.'; document.getElementById('gameMessage').style.display = 'none'; document.getElementById('infoPanel').classList.add('show'); });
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
    await page.evaluate(() => { const e = window.__escape; e.playerState.x = 35.4; e.playerState.z = 0; e.tryInteract(); }); await page.waitForTimeout(150); // 가장 긴 안내 문구가 떠 있을 때
    let o = await overlap(); check(`${name}: 버튼·조이스틱·안내가 안 겹치고 화면 안에 있음`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.tap('#btnMap'); await page.waitForTimeout(300); o = await overlap(); check(`${name}: 지도를 켜도 안 겹침`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.screenshot({ path: path.join(out, `map-${name}.png`) });
    await page.tap('#btnMap');
    await put(page, 33.2, 0.3, -Math.PI / 2); await page.waitForTimeout(3200); await page.touchscreen.tap(width / 2, height / 2); await page.waitForTimeout(400);
    check(`${name}: 방화문을 누르면 설명이 뜸`, await page.evaluate(() => getComputedStyle(document.getElementById('infoPanel')).display !== 'none' && document.getElementById('infoTitle').textContent.includes('방화문')));
    o = await overlap(); check(`${name}: 설명창을 켜도 안 겹침`, o.bad.length === 0, o.bad.join(', ') || `${o.shown}개 확인`);
    await page.screenshot({ path: path.join(out, `info-${name}.png`) });
    check(`${name}(에뮬레이션) 오류 0`, errors.length === 0, errors[0]);
  };
  // v04.0: 배경을 자홍색으로 바꾼 사본에서, 시작점에서 걸어갈 수 있는 자리(0.9m 간격)마다 8방향·위아래를 그려 자홍색이 보이는지 센다. 창이 있는 532호는 뺀다
  const leaks = async () => {
    let t = fs.readFileSync(html, 'utf8'); const rep = (a, b) => { if (t.split(a).length !== 2) throw new Error('바꿀 곳이 하나가 아님: ' + a); t = t.replace(a, b); };
    rep('scene.background = new Color(0x07080C);', 'scene.background = new Color(0xFF00FF); window.__leak = { scene, collideMove, get renderer() { return renderer; }, get camera() { return camera; } };'); rep('0x8A8F7A, 0.14)', '0x8A8F7A, 2.2)'); rep('renderer.toneMapping = ACESFilmicToneMapping;', '');
    const tmp = path.join(out, 'leak.html'); fs.writeFileSync(tmp, t); const page = await (await browser.newContext({ viewport: { width: 320, height: 220 } })).newPage(); await page.goto('file://' + path.resolve(tmp)); await page.waitForTimeout(2500);
    const r = await page.evaluate(() => {
      const { scene, collideMove, renderer, camera } = window.__leak, e = window.__escape, G = 0.3, key = (i, j) => i + ',' + j, sx = e.playerState.x, sz = e.playerState.z, seen = new Map([[key(0, 0), [sx, sz]]]), q = [[0, 0]];
      while (q.length) { const [i, j] = q.pop(), [x, z] = seen.get(key(i, j)); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + c); if (seen.has(k)) continue; const nx = sx + (i + a) * G, nz = sz + (j + c) * G, m = collideMove(x, z, nx - x, nz - z); if (Math.abs(m.x - nx) < 1e-6 && Math.abs(m.z - nz) < 1e-6) { seen.set(k, [nx, nz]); q.push([i + a, j + c]); } } }
      const cells = [...seen.values()], box = [0, 1].flatMap((k) => [Math.min(...cells.map((c) => c[k])), Math.max(...cells.map((c) => c[k]))]).map((v) => +v.toFixed(2)); e.togglePixelFilter();
      const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4), bad = []; let n = 0;
      for (const [k, [x, z]] of seen) { const [i, j] = k.split(',').map(Number); if (i % 3 || j % 3 || (x > 10.9 && z < -1.7)) continue;
        for (let a = 0; a < 8; a++) for (const pitch of [-0.5, 0.35]) { camera.position.set(x, 1.65, z); camera.rotation.set(pitch, a * Math.PI / 4, 0); camera.updateMatrixWorld(); renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); let c = 0; for (let m = 0; m < buf.length; m += 4) if (buf[m] > 200 && buf[m + 1] < 40 && buf[m + 2] > 200) c++; n++; if (c) bad.push(`(${x.toFixed(1)}, ${z.toFixed(1)}) ${a * 45}도 ${c}칸`); } }
      camera.position.set(17, 1.65, -10.45); camera.rotation.set(0.6, 0, 0); camera.updateMatrixWorld(); renderer.render(scene, camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); let sky = 0; for (let m = 0; m < buf.length; m += 4) if (buf[m] > 200 && buf[m + 1] < 40 && buf[m + 2] > 200) sky++;
      return { cells: cells.length, box, n, bad, sky };
    });
    check('[v04.0] 새는 틈 검사가 배경을 실제로 알아봄 (창밖 하늘)', r.sky > 50, r.sky + '칸'); check('[v04.0] 걸어갈 수 있는 자리에서 벽 밖이 보이지 않음', r.bad.length === 0, r.bad.slice(0, 5).join(' / ') || `${r.n}장면`);
    check('[v04.0] 걸어갈 수 있는 범위가 건물 안', r.cells > 3000 && r.box[0] > -10.7 && r.box[1] < 35.7 && r.box[2] > -39.3 && r.box[3] < 1.4, `x ${r.box[0]}~${r.box[1]}, z ${r.box[2]}~${r.box[3]}, ${r.cells}칸`); fs.unlinkSync(tmp); await page.close();
  };
  await Promise.all([pc(), lose(), phone('phone-landscape', 844, 390), phone('phone-portrait', 390, 844), phone('phone-small', 375, 667)]);
  await Promise.all([['보행로', '사물함', '계단'], ['보행로', '계단', '사물함'], ['사물함', '보행로', '계단'], ['사물함', '계단', '보행로'], ['계단', '보행로', '사물함'], ['계단', '사물함', '보행로']].map(order));
  await Promise.all([[390, 844], [412, 915], [375, 667], [360, 640]].map(([w, h]) => notices(w, h))); await Promise.all([[844, 390], [915, 412], [667, 375], [640, 360]].map(([w, h]) => notices(w, h)));
  await leaks();
  await browser.close(); console.log(`\n=== 브라우저 검사 실패 ${fail} ===`); process.exit(fail ? 1 : 0);
})();
