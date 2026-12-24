// 미리보기 월드 검사 (B1 · 5남 1층): 실제 페이지에서 충돌·높이·동선·시야를 검사하고 시점별 화면을 저장한다.
//   node tests/world.browser.cjs <dist 폴더> <화면 폴더> [배율=1] [b1|1f] [v01|v02: B1만]   (둘로 나눠 동시에 돌리면 빠르다)
const path = require('path'); const fs = require('fs'); const { chromium } = require('playwright');
const [, , dist, out, scale, only, ver = 'v01'] = process.argv, B1 = `5ho-gwan-b1-world-${ver}.html`; fs.mkdirSync(out, { recursive: true });
const results = []; const check = (n, ok, d) => results.push([ok, `${ok ? 'PASS' : 'FAIL'}  ${n}${d === undefined || d === '' ? '' : ' — ' + d}`]);
const ORIGINAL = /사용금지|전공박람회|오픈런|openlearn|포카리|POCARI|하나은행|ITTC/; // 사진 속 상표·공지 문구가 섞이지 않았는지
// 시작점에서 실제 이동 함수로 갈 수 있는 칸을 모두 훑는다 (0.2m 간격, 높이 포함)
const flood = (starts) => {
  const w = window.__world, seen = new Map(), S = 0.2, key = (p) => `${Math.round(p.x / S)},${Math.round(p.z / S)},${Math.round(p.y / 0.4)}`, q = [];
  for (const s of starts) { const p = { x: Math.round(s[0] / S) * S, y: s[1], z: Math.round(s[2] / S) * S }; p.y = w.groundAt(p.x, p.z, p.y); if (p.y === null) return { bad: [`시작점 ${s} 바닥 없음`], pts: [] }; q.push(p); seen.set(key(p), p); }
  const bad = [];
  while (q.length && seen.size < 40000) {
    const p = q.pop();
    for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
      const n = w.step(p, dx, dz); if (Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < 0.1) continue;
      n.x = Math.round(n.x / S) * S; n.z = Math.round(n.z / S) * S; if (Math.abs(n.y - p.y) > 0.3) bad.push(`단차 ${(n.y - p.y).toFixed(2)} @ ${n.x.toFixed(1)},${n.z.toFixed(1)}`);
      const k = key(n); if (!seen.has(k)) { seen.set(k, n); q.push(n); }
    }
  }
  return { bad: bad.slice(0, 5), pts: [...seen.values()].map((p) => [p.x, p.y, p.z]) };
};
async function open(browser, name, opt) {
  const page = await (await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: Number(scale || 1) }, opt))).newPage(), err = [], net = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /THREE/.test(m.text())) err.push(m.text()); }); page.on('pageerror', (e) => err.push(e.message)); page.on('request', (r) => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  await page.addInitScript(() => { window.__d = 0; const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[k]; P[k] = function (...a) { window.__d++; return f.apply(this, a); }; } });
  await page.goto('file://' + path.resolve(dist, name)); await page.waitForTimeout(1200); return { page, err, net };
}
async function world(browser, tag, name, starts, must, never) {
  const { page, err, net } = await open(browser, name), T = (n, ok, d) => check(`[${tag}] ${n}`, ok, d);
  T('시작 전에는 움직이지 않음', await page.evaluate(async () => { const a = __world.state.z; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); await new Promise((r) => setTimeout(r, 400)); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return __world.state.z === a; }));
  await page.click('#startBtn');
  const r = await page.evaluate(`(${flood})(${JSON.stringify(starts)})`);
  T('이동 중 갑자기 떨어지거나 뛰어오르는 곳 없음', r.bad.length === 0, r.bad.join(' / ')); T('걸을 수 있는 넓이', r.pts.length > 500, `${(r.pts.length * 0.04).toFixed(0)}㎡`);
  for (const [n, x0, x1, z0, z1, y] of must) T(`갈 수 있음: ${n}`, r.pts.some((p) => p[0] >= x0 && p[0] <= x1 && p[2] >= z0 && p[2] <= z1 && Math.abs(p[1] - y) < 0.12));
  for (const [n, x0, x1, z0, z1, y0, y1] of never) { const h = r.pts.find((p) => p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1 && p[1] > y0 && p[1] < y1); T(`못 들어감: ${n}`, !h, h && h.map((v) => v.toFixed(1)).join(',')); }
  const v = await page.evaluate((P) => { // 시점·안내·지도 자료 점검
    const w = window.__world, o = { views: [], infos: [], text: '' };
    for (const q of w.WORLD.views) { const y = w.groundAt(q[1], q[3], q[2]); if (y === null || Math.abs(y - q[2]) > 0.05 || w.hitAt(q[1], q[3], y)) o.views.push(q[0]); }
    for (const i of w.infos) { // 어디선가 실제로 보이는가: 걸을 수 있는 칸에서 가운데를 바라본다
      const c = [(i.x0 + i.x1) / 2, (i.y0 + i.y1) / 2, (i.z0 + i.z1) / 2]; let ok = false;
      for (const p of P) { const d = [c[0] - p[0], c[1] - p[1] - 1.62, c[2] - p[2]], l = Math.hypot(...d); if (l > 6 || l < 0.5) continue; const h = w.lookInfo({ x: p[0], y: p[1] + 1.62, z: p[2] }, { x: d[0] / l, y: d[1] / l, z: d[2] / l }); if (h === i) { ok = true; break; } }
      if (!ok) o.infos.push(i.title);
    }
    o.n = w.infos.length; o.grades = w.infos.every((i) => ['A', 'B', 'C'].includes(i.grade)); o.text = JSON.stringify([w.infos, w.WORLD, w.areas]) + document.body.innerText; return o;
  }, r.pts);
  T('시점 자리가 모두 바닥 위이고 벽에 끼지 않음', v.views.length === 0, v.views.join(', ')); T(`안내 ${v.n}개를 모두 볼 수 있음`, v.infos.length === 0, v.infos.join(', ')); T('안내마다 근거 등급이 있음', v.grades); T('사진 속 상표·공지 문구 없음', !ORIGINAL.test(v.text));
  const src = fs.readFileSync(path.join(dist, name.replace('.html', '.game.js')), 'utf8'); T('사진·모델 데이터 없음 (코드로 그린 것만)', !/data:image|base64|glTF|TextureLoader/.test(src));
  const n = await page.evaluate(() => __world.WORLD.views.length); let most = 0;
  for (let i = 0; i < n; i++) { await page.evaluate((k) => { __world.goView(k); document.getElementById('toast').style.display = 'none'; }, i); await page.waitForTimeout(350); most = Math.max(most, await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const a = __d; requestAnimationFrame(() => ok(__d - a)); })))); await page.screenshot({ path: path.join(out, `${tag}-${i + 1}.png`) }); }
  T('그리기 호출이 게임(최대 513)보다 적음', most < 300, `최대 ${most}`);
  await page.keyboard.press('KeyN'); await page.keyboard.press('KeyM'); await page.evaluate(() => { __world.goView(1); document.getElementById('toast').style.display = 'none'; }); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `${tag}-night-map.png`) }); T('불 끄기', await page.evaluate(() => __world.state.night));
  await page.keyboard.press('KeyN'); await page.keyboard.press('KeyM'); return { page, T, done: () => { T('콘솔 오류 0', err.length === 0, err[0]); T('외부 요청 0', net.length === 0, net[0]); } };
}
async function phone(browser, tag, name) {
  const { page, err } = await open(browser, name, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const r = await page.evaluate(() => { const b = document.getElementById('startBtn').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }); check(`[${tag}] 휴대폰 가로: 시작 버튼이 화면 안`, r); await page.tap('#startBtn'); await page.waitForTimeout(400);
  const o = await page.evaluate(() => { const R = (e) => e.getBoundingClientRect(), j = R(document.getElementById('joy')); return [...document.querySelectorAll('#btns button')].filter((b) => { const q = R(b); return q.left < j.right && q.right > j.left && q.top < j.bottom && q.bottom > j.top || q.height < 40; }).length; }); check(`[${tag}] 휴대폰 가로: 버튼이 조이스틱과 겹치지 않고 40px 이상`, o === 0);
  const m = await page.evaluate(async () => { const j = document.getElementById('joy'), b = j.getBoundingClientRect(), a = { ...__world.state }, e = (t, y) => j.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: b.left + 65, clientY: b.top + y, bubbles: true })); j.setPointerCapture = () => {}; e('pointerdown', 10); const c = __world.state, t = performance.now(); while (Math.hypot(c.x - a.x, c.z - a.z) < 0.5 && performance.now() - t < 6000) await new Promise((r) => setTimeout(r, 50)); e('pointerup', 10); return Math.hypot(c.x - a.x, c.z - a.z); }); check(`[${tag}] 휴대폰: 조이스틱 이동`, m > 0.3, m.toFixed(2) + 'm');
  await page.screenshot({ path: path.join(out, `${tag}-phone.png`) }); check(`[${tag}] 휴대폰(에뮬레이션) 오류 0`, err.length === 0, err[0]);
}
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  const R = 0.165, H = 5 * R, F1 = 19 * R, L = 31 * R;
  const b1 = async () => {
    const w = await world(browser, 'B1', B1, [[0, F1, 12]],
      [['계단참', -1, 1, 0.4, 2, L], ['중간층 홀 서쪽', -7, -5, 0.5, 2.4, H], ['중간층 홀 동쪽', 5, 7, 0.5, 2.4, H], ['B1 바닥', -1, 1, 8, 9, 0], ['B1 복도 서쪽 끝', -28.6, -28, 9, 11, 0], ['서쪽 사물함 앞', -3, -2.8, 4.6, 5.6, 0], ['소강당 125호 문 앞', -3.4, -2.9, -2.2, -1, 2 * H], ['통로 동쪽 끝', 9.5, 10.3, -2.5, -0.5, H]],
      [['125·025호', -20, 20, -30, -3.1, -9, 9], ['125호 문 너머', -20, -3.6, -4, -0.1, -9, 4], ['013·015·모형시험수조', -40, 20, 11.7, 20, -9, 2], ['028호', -7.2, -3.6, 2.6, 8.4, -9, 0.6], ['029호', 3.6, 20, 2.6, 13, -9, 0.6], ['2층 계단', 3.6, 7.2, 2.8, 7, L - 0.1, 99], ['2층 계단(서)', -7.2, -3.6, 2.8, 7, L - 0.1, 99], ['월드 밖', -99, -28.8, -99, 99, -99, 99]]);
    // 실제 키 입력: 로비 → 옆 계단 → 홀 (화면을 줄여 소프트웨어 렌더의 느린 프레임 영향을 줄인다)
    await w.page.setViewportSize({ width: 400, height: 250 }); await w.page.evaluate((y) => Object.assign(__world.state, { x: 5.4, y, z: 7.6, yaw: 0, pitch: -0.2 }), F1); await w.page.keyboard.down('KeyW'); await w.page.waitForFunction(() => __world.state.z < 1.6, null, { timeout: 15000 }).catch(() => {}); await w.page.keyboard.up('KeyW'); const y = await w.page.evaluate(() => __world.state.y); w.T('키보드로 1층에서 중간층 홀까지 내려감', Math.abs(y - H) < 0.01, y.toFixed(3));
    if (ver !== 'v01') { // v02: 025호 문패
      const i = await w.page.evaluate(() => __world.infos.filter((q) => /025|125/.test(q.title)).map((q) => [q.title, q.grade, q.body])), d = i.find((q) => q[0] === '5남-025'); w.T('[v02] 025호 문패가 사진 근거로 확정됨', !!d && d[1] === 'A'); w.T('[v02] 소강당 번호가 겹치는 점을 미확인으로 적음', i.some((q) => /125/.test(q[0]) && /미확인/.test(q[2]) && /025/.test(q[2]))); w.T('[v02] "확정하지 못한 문" 안내가 남지 않음', !(await w.page.evaluate(() => JSON.stringify(__world.infos))).includes('번호를 확정하지 못한 쌍여닫이문'));
    }
    w.done();
  };
  const at = async () => {
    const low = -11 * R, w = await world(browser, '1F', '5ho-gwan-1f-atrium-v01.html', [[50, 0, 1.5], [10, 0, 2.6]],
      [['156호 앞', 46.2, 47.5, -2, 0, 0], ['156호 쪽 아래층', 49.6, 50.4, -10, -8, low], ['156호 쪽 아래층 끝', 49.6, 50.4, -25.8, -25, low], ['오른쪽 복도', 52.2, 53.6, -20, -10, 0], ['167호 앞', 1.4, 2.2, -3.8, -2.4, 0], ['163호 앞', 15.8, 16.6, -3.8, -2.4, 0]],
      [['안전망·흰 평판 위', 0.1, 19.8, -1.55, 1.55, -9, 9], ['난간을 넘어 아래층', 48.4, 51.6, -26, -3.4, -0.5, 9], ['156호 쪽 방', 40, 45.95, -30, 5, -9, 9], ['163~167호', -5, 25, -9, -4.05, -9, 9], ['구역 사이 빈 곳', 20, 45, -99, 99, -9, 9]]);
    await w.page.setViewportSize({ width: 400, height: 250 }); await w.page.evaluate(() => Object.assign(__world.state, { x: 50, y: 0, z: 1, yaw: 0, pitch: 0 })); await w.page.keyboard.down('KeyW'); await w.page.waitForFunction(() => __world.state.z < -5, null, { timeout: 15000 }).catch(() => {}); await w.page.keyboard.up('KeyW'); const y = await w.page.evaluate(() => __world.state.y); w.T('키보드로 나무 계단을 내려감', Math.abs(y - low) < 0.01, y.toFixed(3)); w.done();
  };
  const jobs = []; if (only !== '1f') jobs.push(b1(), phone(browser, 'B1', B1)); if (only !== 'b1') jobs.push(at(), phone(browser, '1F', '5ho-gwan-1f-atrium-v01.html')); await Promise.all(jobs);
  await browser.close(); results.sort((a, b) => a[1].slice(6).localeCompare(b[1].slice(6))); for (const r of results) console.log(r[1]); const f = results.filter((r) => !r[0]).length; console.log(`\n=== 월드 검사: ${results.length - f} PASS, ${f} FAIL ===`); process.exit(f ? 1 : 0);
})();
