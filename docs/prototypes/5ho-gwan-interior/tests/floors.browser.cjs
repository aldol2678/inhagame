// 층 전체 월드 검사 (1~4층). 실제 페이지에서 동선·막힘·안내·새는 틈을 훑고 시점별 화면을 저장한다.
//   node tests/floors.browser.cjs <dist 폴더> <화면 폴더> <1f|2f|3f|4f> [배율=1] [walk|leak|all] [v01|v02|v03]   (층마다, 또 walk/leak을 따로 동시에 돌리면 빠르다)
const path = require('path'); const fs = require('fs'); const { chromium } = require('playwright');
const [, , dist, out, F, scale, part, ver = 'v01'] = process.argv; fs.mkdirSync(out, { recursive: true });
const name = `5ho-gwan-${F}-world-${ver}.html`, results = [], T = (n, ok, d) => results.push(`${ok ? 'PASS' : 'FAIL'}  [${F}] ${n}${d === undefined || d === '' ? '' : ' — ' + d}`);
const ORIGINAL = /사용금지|전공박람회|오픈런|openlearn|포카리|POCARI|하나은행|ITTC|AMANO|항상연주회|화우미전|INHA UNIV/i;
const HALF = 12 * 0.165;
// 층마다 꼭 갈 수 있어야 하는 곳 [이름, x, z, y]
const MUST = {
  '1f': [['5남 144·145호 앞', -1, -13, 0], ['북쪽 유리문 앞', 3, -22.5, -HALF], ['열린 휴게 공간', 41, -2, 0], ['정문 쪽 홀', 48, -3, -0.99], ['1.5층 참', 51, -11.6, HALF], ['163호 앞', 82.5, -14, 0], ['중앙 홀', 101, -3, 0], ['중앙 계단참', 102, -19, HALF], ['아트리움 아래층 끝', 138, -11.6, -11 * 0.165], ['156호 앞', 118.8, -14, 0], ['동쪽 계단 위 참', 150, -8.5, HALF], ['동쪽 계단 아래 참', 150, -11.5, -HALF], ['동쪽 현관', 149, -18, 0], ['5동 출입 홀', 148, -66.3, 0], ['주차장 유리문 앞', 129, -68, -HALF], ['5동 복도', 139.3, -100, 0], ['승강기 앞', 133, -115, 0], ['북동 출입문', 144, -115, 0], ['5북 안뜰 출구', 51.8, -107.5, 0], ['5북 북쪽 출구', 51.8, -124, 0], ['5북 134호 앞', 48, -118.5, 0], ['5북 북서 홀', 4.5, -108, 0]],
  '2f': [['연결통로 끝', -26, -10.8, 0], ['246호 앞', -1, -13.7, 0], ['승강기 홀', 0, -24, 0], ['승강기 홀 쪽 계단 참', 4, -22.3, -HALF], ['서쪽 복도', 30, -10.8, 0], ['X자 계단 참', 51, -10, -HALF], ['가운데 북쪽 복도', 75, -14, 0], ['가운데 남쪽 복도', 75, -8.5, 0], ['중앙 계단참', 102, -19, HALF], ['동쪽 홀', 141, -10, 0], ['5동 앞부분', 139.3, -34, 0], ['5서 복도', 4, -60, 0], ['안뜰 유리문 앞', 14.3, -74.5, -HALF], ['휴게 홀', 6, -113, 0], ['휴게 홀 위 참', 12.5, -108, HALF], ['5북 앞부분', 30, -115, 0]],
  '3f': [['342호 앞', -1, -2.6, 0], ['X자 계단 참', 51, -10, -HALF], ['승강기 홀 쪽 계단 참', 4, -22.3, -HALF], ['가운데 북쪽 복도', 75, -14, 0], ['354호 앞', 119, -14, 0], ['중앙 계단참', 102, -19, HALF], ['동쪽 홀', 142, -23, 0], ['5동 앞부분', 139.3, -40, 0], ['5서 앞부분', 4, -39, 0]],
  '4f': [['437호 앞', -1, -1, 0], ['X자 계단 참', 51, -10, -HALF], ['승강기 홀 쪽 계단 참', 4, -22.3, -HALF], ['가운데 북쪽 복도', 75, -14, 0], ['454호 앞', 119, -14, 0], ['중앙 계단참', 102, -19, HALF], ['동쪽 홀', 144, -18, 0], ['5동 앞부분', 139.3, -42, 0], ['5서 앞부분', 4, -47, 0]],
}[F];
if (ver !== 'v01') { // 서쪽 끝 배치가 바뀐 자리
  const swap = { '승강기 홀': ['화장실 앞 홀', -1.8, -24, 0], '승강기 홀 쪽 계단 참': ['화장실 앞 홀 쪽 계단 참', 3.6, -22.6, -HALF], '342호 앞': ['342호 앞', -1, -3.4, 0] };
  MUST.forEach((m, i) => { if (swap[m[0]]) MUST[i] = swap[m[0]]; }); MUST.push(...(F === '1f' ? [['147호 자리 화장실 문 앞', -1, -17.4, 0]] : [['서쪽 화장실 문 앞', -3, -28, 0], ['방화문 안쪽 화장실 문 앞', -3, -21.1, 0], ['화장실 앞에서 계단 앞으로', -1.1, -17.5, 0], ['5서로 꺾이는 곳', 3.8, -29.5, 0]]));
}
if (ver === 'v03') MUST.push(...{
  '1f': [['유리벽 끝 문 앞', 129.55, -116.2, 0]],
  '2f': [['205A호 앞', 138.2, -38, 0], ['201호 전실 문 앞', 140.4, -21.3, 0], ['201A호 앞', 143, -14.2, 0], ['269호 남쪽 문 앞', 5.5, -28.1, 0], ['5서 입구 방화문 사이', 3.8, -30.1, 0], ['가운데 방화문 사이', 3.8, -70.2, 0], ['서쪽 계단 문 사이', 3.5, -15.83, 0], ['5서 가운데 계단 위 참', 14.2, -74.8, HALF]],
  '3f': [['5서 입구 방화문 사이', 4.2, -31.2, 0], ['369호 남쪽 문 앞', 5.5, -32.4, 0], ['361호 앞', 3, -51, 0], ['가운데 방화문 사이', 3.8, -69.5, 0], ['가운데 계단실', 7.5, -73, 0], ['가운데 계단 위 참', 13.4, -74.5, HALF], ['가운데 계단 아래 참', 13.4, -71.5, -HALF], ['350호 앞', 3, -104.4, 0], ['북쪽 끝 방화문 사이', 3.8, -105.6, 0], ['북쪽 여자화장실 앞', 2.8, -111.6, 0], ['북쪽 남자화장실 앞', 7, -116.1, 0], ['북서 계단 위 참', 11.5, -108, HALF], ['북서 계단 아래 참', 9.6, -108, -HALF], ['5북 문 앞', 13.3, -114.95, 0], ['서쪽 계단 문 사이', 3.5, -15.83, 0]],
  '4f': [['5서 입구 방화문 사이', 3.8, -30.1, 0], ['서쪽 계단 문 사이', 3.5, -15.83, 0]],
}[F]);
const flood = (S) => {
  const w = window.__world, seen = new Map(), key = (p) => `${Math.round(p.x / S)},${Math.round(p.z / S)},${Math.round(p.y / 0.4)}`, q = [], bad = [], v = w.WORLD.views[0];
  const p0 = { x: Math.round(v[1] / S) * S, y: v[2], z: Math.round(v[3] / S) * S }; q.push(p0); seen.set(key(p0), p0);
  while (q.length && seen.size < 90000) { const p = q.pop(); for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const n = w.step(p, dx, dz); if (Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < S * 0.6) continue; n.x = Math.round(n.x / S) * S; n.z = Math.round(n.z / S) * S; if (Math.abs(n.y - p.y) > 0.35) bad.push(`${(n.y - p.y).toFixed(2)}m @ ${n.x.toFixed(1)},${n.z.toFixed(1)}`); const k = key(n); if (!seen.has(k)) { seen.set(k, n); q.push(n); } } }
  return { bad: bad.slice(0, 5), pts: [...seen.values()].map((p) => [p.x, p.y, p.z]) };
};
async function open(browser, opt) {
  const page = await (await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: Number(scale || 1) }, opt))).newPage(), err = [], net = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /THREE/.test(m.text())) err.push(m.text()); }); page.on('pageerror', (e) => err.push(e.message)); page.on('request', (r) => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  await page.addInitScript(() => { window.__d = 0; const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[k]; P[k] = function (...a) { window.__d++; return f.apply(this, a); }; } });
  await page.goto('file://' + path.resolve(dist, name)); await page.waitForFunction(() => window.__world, null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(500); return { page, err, net };
}
async function walk(browser) {
  const { page, err, net } = await open(browser);
  T('시작 전에는 움직이지 않음', await page.evaluate(async () => { const s = __world.state, a = [s.x, s.z]; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); await new Promise((r) => setTimeout(r, 300)); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return s.x === a[0] && s.z === a[1]; })); await page.click('#startBtn');
  const S = 0.25, r = await page.evaluate(`(${flood})(${S})`); T('갑자기 떨어지거나 뛰어오르는 곳 없음', r.bad.length === 0, r.bad.join(' / ')); T('훑기가 끝까지 돌았음', r.pts.length < 90000, `걸을 수 있는 넓이 ${(r.pts.length * S * S).toFixed(0)}㎡`);
  for (const [n, x, z, y] of MUST) T(`갈 수 있음: ${n}`, r.pts.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.8 && Math.abs(p[1] - y) < 0.1));
  const v = await page.evaluate((P) => {
    const w = window.__world, o = { views: [], infos: [], rooms: [], empty: [], n: w.infos.length, rn: 0 };
    for (const a of w.areas) { const inside = P.find((p) => p[0] > a.x0 + 0.05 && p[0] < a.x1 - 0.05 && p[2] > a.z0 + 0.05 && p[2] < a.z1 - 0.05); if (a.g === 'C') { o.rn++; if (inside && !/흰 평판/.test(a.label)) o.rooms.push(`${a.label || '빈칸'}@${inside.map((q) => q.toFixed(1))}`); } else if (!inside && !/OPEN|아트리움 \(|안전망/.test(a.label)) o.empty.push(`${a.label || '이름 없음'} ${a.x0.toFixed(1)},${a.z0.toFixed(1)}`); }
    for (const q of w.WORLD.views) { const y = w.groundAt(q[1], q[3], q[2]); if (y === null || Math.abs(y - q[2]) > 0.05 || w.hitAt(q[1], q[3], y)) o.views.push(q[0]); }
    for (const i of w.infos) { const c = [(i.x0 + i.x1) / 2, (i.y0 + i.y1) / 2, (i.z0 + i.z1) / 2], near = P.map((p) => [Math.hypot(c[0] - p[0], c[1] - p[1] - 1.62, c[2] - p[2]), p]).filter((q) => q[0] > 0.5 && q[0] < 8.5).sort((a, b) => a[0] - b[0]), st = Math.max(1, Math.floor(near.length / 160)); let ok = false;
      for (let k = 0; k < near.length && !ok; k += st) { const [l, p] = near[k]; ok = w.lookInfo({ x: p[0], y: p[1] + 1.62, z: p[2] }, { x: (c[0] - p[0]) / l, y: (c[1] - p[1] - 1.62) / l, z: (c[2] - p[2]) / l }) === i; } if (!ok) o.infos.push(`${i.title}@${c[0].toFixed(1)},${c[2].toFixed(1)}`); }
    o.grades = w.infos.every((i) => ['A', 'B', 'C'].includes(i.grade)); o.text = JSON.stringify([w.infos, w.WORLD, w.areas]) + document.body.innerText; return o;
  }, r.pts);
  T(`방과 미확인 구역 ${v.rn}곳에 들어갈 수 없음`, v.rooms.length === 0, v.rooms.join(' ')); T('지도에 있는 길은 모두 갈 수 있음', v.empty.length === 0, v.empty.join(' / ')); T('시점 자리가 모두 바닥 위이고 벽에 끼지 않음', v.views.length === 0, v.views.join(', ')); T(`안내 ${v.n}개를 모두 볼 수 있음`, v.infos.length === 0, v.infos.slice(0, 12).join(', ')); T('안내마다 근거 등급이 있음', v.grades); T('사진 속 상표·공지 문구 없음', !ORIGINAL.test(v.text));
  const src = fs.readFileSync(path.join(dist, name.replace('.html', '.game.js')), 'utf8'); T('사진·모델 데이터 없음 (코드로 그린 것만)', !/data:image|base64|glTF|TextureLoader/.test(src));
  const n = await page.evaluate(() => __world.WORLD.views.length); let most = 0;
  for (let i = 0; i < n; i++) { await page.evaluate((k) => { __world.goView(k); document.getElementById('toast').style.display = 'none'; }, i); await page.waitForTimeout(450); most = Math.max(most, await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const a = __d; requestAnimationFrame(() => ok(__d - a)); })))); await page.screenshot({ path: path.join(out, `${F}-${String(i + 1).padStart(2, '0')}.png`) }); }
  T('그리기 호출이 300보다 적음', most < 300, `최대 ${most}`);
  await page.keyboard.press('KeyN'); await page.keyboard.press('KeyM'); await page.evaluate(() => { __world.goView(1); document.getElementById('toast').style.display = 'none'; }); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `${F}-night-map.png`) }); T('불 끄기와 지도', await page.evaluate(() => __world.state.night && document.getElementById('mapWrap').classList.contains('show'))); await page.keyboard.press('KeyN'); await page.keyboard.press('KeyM');
  // 실제 키 입력으로 계단 지나기
  await page.setViewportSize({ width: 320, height: 200 }); const K = F === '1f' ? { from: [57.9, 0, -11.6, Math.PI / 2], to: 45, y: 0, n: '키보드로 1.5층 참을 넘어 서쪽 복도까지' } : { from: [43.7, 0, -11.6, -Math.PI / 2], to: -58.8, y: 0, n: '키보드로 X자 계단을 내려갔다 올라가 건너편까지' };
  await page.evaluate((k) => Object.assign(__world.state, { x: k.from[0], y: k.from[1], z: k.from[2], yaw: k.from[3], pitch: 0 }), K); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); await page.waitForFunction((t) => t < 0 ? __world.state.x > -t : __world.state.x < t, F === '1f' ? 44.2 : -58.8, { timeout: 20000 }).catch(() => {}); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); const s = await page.evaluate(() => [__world.state.x, __world.state.y]); T(K.n, Math.abs(s[1]) < 0.02 && (F === '1f' ? s[0] < 44.2 : s[0] > 58.8), s.map((q) => q.toFixed(2)).join(', '));
  T('콘솔 오류 0', err.length === 0, err[0]); T('외부 요청 0', net.length === 0, net[0]);
}
// v02에서 고친 것: 서쪽 승강기가 화장실 문이 되었는지, 복도 유효 폭이 도면과 맞는지 (몸통 충돌로 잰다)
async function fixes(browser) {
  const { page } = await open(browser), o = await page.evaluate((Z) => {
    const w = __world, R = 0.28, gap = (ax, at, mid) => { const hit = (s) => ax === 'z' ? w.hitAt(at, s, 0) : w.hitAt(s, at, 0); if (hit(mid)) return -1; let a = mid, b = mid; while (!hit(a - 0.005) && mid - a < 9) a -= 0.005; while (!hit(b + 0.005) && b - mid < 9) b += 0.005; return b - a + 2 * R; };
    return { nam: [12, 20, 33].map((x) => gap('z', x, -10.8)), seo: w.WORLD.name.includes('1층') ? [] : Z.map((z) => gap('x', z, 3.82)), hall: w.WORLD.name.includes('1층') ? null : gap('x', -24.35, -1.8), infos: w.infos.map((i) => [i.title, i.grade, (i.x0 + i.x1) / 2, (i.z0 + i.z1) / 2]), text: JSON.stringify([w.WORLD, w.areas]) };
  }, ver === 'v03' && F === '3f' ? [-36.5, -58.8, -88] : ver === 'v03' ? [-31.5, -33.5].map((z) => z - 0.6) : [-31.5, -33.5]), lift = o.infos.filter((i) => /승강기/.test(i[0])), wc = o.infos.filter((i) => /화장실/.test(i[0]) && i[2] < 10 && i[3] > -100), near = (v, t) => v.every((q) => Math.abs(q - t) < 0.03);
  T('[v02] 승강기는 5북 1층 한 대뿐', F === '1f' ? lift.length === 1 && lift[0][2] > 130 && lift[0][3] < -110 : lift.length === 0, lift.map((i) => i[2].toFixed(1)).join()); T('[v02] 지도·장소·시점 이름에 잘못된 승강기 없음', !/승강기/.test(o.text.replace(/5북 1층 — 승강기 앞|5북 승강기 앞 \(사진 62\)/g, '')));
  const want = { '1f': [[-1, -17.9, 'A']], '2f': [[-3.5, -28.05, 'A'], [-3.5, -21.13, 'A']], '3f': [[-3.5, -28.05, 'B'], [-3.5, -21.13, 'B']], '4f': [[-3.5, -28.05, 'C'], [-3.5, -21.13, 'C']] }[F];
  T('[v02] 화장실 문이 도면 자리에 있고 근거 등급이 맞음', wc.length === want.length && want.every((q) => wc.some((i) => Math.hypot(i[2] - q[0], i[3] - q[1]) < 0.3 && i[1] === q[2])), wc.map((i) => `${i[0]}(${i[1]})`).join(', '));
  T('[v02] 5남 서쪽 복도 유효 폭 3.3m', near(o.nam, 3.3), o.nam.map((v) => v.toFixed(2)).join(' · ')); if (F !== '1f') { T('[v02] 5서 복도 유효 폭 3.26m', near(o.seo, 3.26), o.seo.map((v) => v.toFixed(2)).join(' · ')); T('[v02] 화장실 앞 홀 폭 3.4m', near([o.hall], 3.4), o.hall.toFixed(2)); }
  if (ver !== 'v03') return;
  // v03: 문이 도면에서 읽은 자리에 있는지. [이름, [문 가운데 좌표…]] — 목록에 없는 문이 더 있어도 실패다
  const D = { '1f': [['5동 102', [-27.95]], ['5동 106B', [-35.1]], ['5동 106A', [-46.8]], ['5동 108A', [-49.65]], ['5동 108B', [-61.3]], ['5동 105A', [-46.55]], ['5동 107A', [-49.4]], ['5동 107B', [-61.4]]],
    '2f': [['5동 202', [-27.3]], ['5동 205A', [-38, -34.8]], ['5동 201A', [-14.2]], ['5동 201B', []], ['5동 201C', []], ['5동 201D', []], ['5동 201E', []], ['201호 묶음의 전실 문', [-21.3]]],
    '3f': [['5남 332', [1.7, 13], 2], ['5남 331', [15.8, 27.35], 2], ['5남 330B', [30.2], 2], ['5남 330A', [41.5], 2], ['5남 333', [8.05, 20.45], 2], ['5남 334', [23], 2], ['5남 335', [30.2, 41.8], 2], ['5서 367', [-32.3]], ['5서 366', [-39.54, -35]], ['5서 363', [-46.76, -42.24]], ['5서 361', [-53.96, -49.46]], ['5서 358', [-61.18, -56.67]], ['5서 357', [-68.39, -63.86]], ['5서 356', [-74.96, -71.09]], ['5서 354', [-78.26]], ['5서 353', [-90, -85.47]], ['5서 351', [-97.2, -92.67]], ['5서 350', [-104.39, -99.88]], ['5서 369', [-39.54, -35.04, -32.45]], ['5서 365', [-53.96, -49.46, -46.76, -42.24]], ['5서 360', [-68.39, -63.86, -61.18, -56.67]], ['5서 355A', [-82.75, -78.3]], ['5서 355B', [-90, -85.47]], ['5서 352', [-104.39, -99.88, -97.2, -92.67]]], '4f': [] }[F];
  const off = D.filter(([n, at, k]) => { const a = o.infos.filter((i) => i[0] === n).map((i) => i[k || 3]).sort((p, q) => p - q); return a.length !== at.length || a.some((v, i) => Math.abs(v - at.slice().sort((p, q) => p - q)[i]) > 0.02); }).map((q) => q[0]);
  if (D.length) T(`[v03] 문 자리가 도면에서 읽은 값과 같음 (${D.length}곳)`, off.length === 0, off.join(', '));
  if (F !== '1f') { const W = { '2f': [-30.1, -70.2, -15.83], '3f': [-31.2, -69.5, -105.6, -15.83], '4f': [-30.1, -15.83] }[F], d = o.infos.filter((i) => /방화문$|쌍여닫이문$/.test(i[0]) && i[2] < 6); T('[v03] 두 짝 문이 도면에 있는 자리에만 있음', d.length === W.length && W.every((z) => d.some((i) => Math.abs(i[3] - z) < 0.2)), d.map((i) => `${i[0]} ${i[3].toFixed(1)}`).join(', ')); }
  if (F === '3f') T('[v03] 5북 3층으로 넘어갈 수 없음', await page.evaluate(() => { for (let z = -113.5; z > -116.4; z -= 0.1) for (const x of [13.75, 13.9, 14.05]) if (!__world.hitAt(x, z, 0) && __world.groundAt(x, z, 0) !== null) return false; return true; }));
  if (F === '2f' || F === '3f') T('[v03] 5서 가운데 계단: 북쪽이 위, 남쪽이 아래', await page.evaluate((x) => { const up = __world.groundAt(x, -74.6, 0.9), dn = __world.groundAt(x, -71.4, -0.9); return up > 0.3 && dn < -0.3; }, F === '2f' ? 11.6 : 10.6));
}
async function phone(browser) {
  const { page, err } = await open(browser, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }); T('휴대폰 가로: 시작 버튼이 화면 안', await page.evaluate(() => { const b = document.getElementById('startBtn').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })); await page.tap('#startBtn');
  const m = await page.evaluate(async () => { const j = document.getElementById('joy'), b = j.getBoundingClientRect(), c = __world.state, a = { ...c }, e = (t, y) => j.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: b.left + 65, clientY: b.top + y, bubbles: true })); j.setPointerCapture = () => {}; e('pointerdown', 10); const t = performance.now(); while (Math.hypot(c.x - a.x, c.z - a.z) < 0.5 && performance.now() - t < 6000) await new Promise((r) => setTimeout(r, 50)); e('pointerup', 10); return Math.hypot(c.x - a.x, c.z - a.z); }); T('휴대폰(에뮬레이션): 조이스틱 이동', m > 0.3, m.toFixed(2) + 'm'); await page.screenshot({ path: path.join(out, `${F}-phone.png`) }); T('휴대폰(에뮬레이션) 오류 0', err.length === 0, err[0]);
}
// 새는 틈: 배경을 자홍색으로 바꾸고 걸을 수 있는 자리 곳곳에서 네 방향을 찍어, 벽 사이로 배경이 보이는지 센다
async function leak(browser) {
  const { page } = await open(browser, { viewport: { width: 240, height: 150 }, deviceScaleFactor: 1 }); await page.evaluate(() => { document.getElementById('startBtn').click(); }); const r = await page.evaluate(`(${flood})(0.5)`);
  const o = await page.evaluate(async (P) => {
    const w = window.__world, cv = document.querySelector('#app canvas'), c = document.createElement('canvas'); c.width = 120; c.height = 75; const g = c.getContext('2d', { willReadFrequently: true }); w.WORLD.sky = 0xff00ff; w.setNight(false);
    const spots = [], used = new Set(); for (const p of P) { if (w.hitAt(p[0], p[2], p[1])) continue; const k = `${Math.round(p[0] / 5)},${Math.round(p[2] / 5)},${Math.round(p[1])}`; if (!used.has(k)) { used.add(k); spots.push(p); } }
    const bad = [], t0 = performance.now(); let shots = 0;
    for (const p of spots) for (let k = 0; k < 4; k++) { if (performance.now() - t0 > 80000) return { bad, shots, spots: spots.length, cut: true }; Object.assign(w.state, { x: p[0], y: p[1], z: p[2], yaw: k * Math.PI / 2 + 0.35, pitch: k % 2 ? 0.25 : -0.25 }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); g.drawImage(cv, 0, 0, 120, 75); const d = g.getImageData(0, 0, 120, 75).data; let n = 0, at = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] > 150) { n++; at = i / 4; } shots++; if (n > 1) bad.push([p.map((q) => +q.toFixed(1)), +(w.state.yaw).toFixed(2), w.state.pitch, n, [at % 120, (at / 120) | 0]]); }
    return { bad, shots, spots: spots.length };
  }, r.pts);
  T(`벽 사이로 배경이 보이는 곳 없음 (${o.spots}자리 × 4방향, ${o.shots}장)`, o.bad.length === 0 && !o.cut, (o.cut ? '시간 초과로 일부만 봄. ' : '') + o.bad.sort((a, b) => b[3] - a[3]).slice(0, 14).map((b) => JSON.stringify(b)).join(' ')); 
}
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
  if (part !== 'leak') { await walk(browser); if (ver !== 'v01') await fixes(browser); await phone(browser); } if (part !== 'walk') await leak(browser);
  await browser.close(); for (const r of results) console.log(r); const f = results.filter((r) => r.startsWith('FAIL')).length; console.log(`=== ${F}: ${results.length - f} PASS, ${f} FAIL ===`); process.exit(f ? 1 : 0);
})();
