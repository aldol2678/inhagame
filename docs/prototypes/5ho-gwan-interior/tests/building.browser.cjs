// 통합 월드(1~5층) 검사. 층 사이 보행, 막은 곳, 떨어짐, 새는 틈, 휴대폰 화면, 부담을 실제 페이지에서 잰다.
//   node tests/building.browser.cjs <dist 폴더> <화면 폴더> <walk|same|keys|look|phone|shots|leak1~leak5> [배율=1]   (나눠서 동시에 돌리면 빠르다)
// same은 같은 dist 폴더에 있는 1~4층 월드 v03과 걸을 수 있는 자리를 비교한다.
const path = require('path'); const fs = require('fs'); const { chromium } = require('playwright');
const [, , dist, out, part, scale] = process.argv; fs.mkdirSync(out, { recursive: true });
const NAME = '5ho-gwan-building-v01', results = [], T = (n, ok, d) => { const r = `${ok ? 'PASS' : 'FAIL'}  [${part}] ${n}${d === undefined || d === '' ? '' : ' — ' + d}`; results.push(r); console.log(r); };
const ORIGINAL = /사용금지|전공박람회|오픈런|openlearn|포카리|POCARI|하나은행|ITTC|AMANO|항상연주회|화우미전|INHA UNIV/i;
const flood = (S, box) => { // box가 있으면 그 네모 안에서만 걷는다. box.from = 시작점들
  const w = window.__world, seen = new Map(), key = (p) => `${Math.round(p.x / S)},${Math.round(p.z / S)},${Math.round(p.y / 0.4)}`, q = [], bad = [], v = w.WORLD.views[0];
  for (const f of box ? box.from : [[v[1], v[2], v[3]]]) { const p = { x: Math.round(f[0] / S) * S, y: f[1], z: Math.round(f[2] / S) * S }, g = w.groundAt(p.x, p.z, p.y); if (g === null || Math.abs(g - p.y) > 0.1 || w.hitAt(p.x, p.z, p.y)) continue; q.push(p); seen.set(key(p), p); }
  while (q.length && seen.size < 600000) { const p = q.pop(); for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { if (box && (p.x + dx < box.x0 || p.x + dx > box.x1 || p.z + dz < box.z0 || p.z + dz > box.z1)) continue; const n = w.step(p, dx, dz); if (Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < S * 0.6) continue; n.x = Math.round(n.x / S) * S; n.z = Math.round(n.z / S) * S; if (Math.abs(n.y - p.y) > 0.35) bad.push(`${(n.y - p.y).toFixed(2)}m @ ${n.x.toFixed(1)},${n.z.toFixed(1)},${p.y.toFixed(1)}`); const k = key(n); if (!seen.has(k)) { seen.set(k, n); q.push(n); } } }
  return { bad, pts: [...seen.values()].map((p) => [+p.x.toFixed(2), +p.y.toFixed(3), +p.z.toFixed(2)]) };
};
async function open(browser, opt, name = NAME) {
  const page = await (await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: Number(scale || 1) }, opt))).newPage(), err = [], net = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /THREE/.test(m.text())) err.push(m.text()); }); page.on('pageerror', (e) => err.push(e.message)); page.on('request', (r) => { if (/^https?:/.test(r.url())) net.push(r.url()); });
  const t = Date.now(); await page.goto('file://' + path.resolve(dist, name + '.html')); await page.waitForFunction(() => window.__world, null, { timeout: 60000 }); await page.waitForTimeout(300); return { page, err, net, ms: Date.now() - t };
}
const FY = (n) => (n - 1) * 3.96, small = { viewport: { width: 320, height: 200 } };
// 꼭 갈 수 있어야 하는 곳 [이름, 층, x, z, 층 바닥에서의 높이]
const MUST = [['5층 접합부', 5, 2, -13, 0], ['5층 532호 안', 5, 23, -14.2, 0], ['5층 방화문 앞', 5, 42.5, -10.8, 0], ['5층 534호 앞', 5, 38, -10, 0], ['5층 화장실 앞', 5, -1.8, -24, 0], ['5층 북쪽 홀', 5, 3, -28.4, 0], ['5층 5서 복도 끝', 5, 3.8, -49.4, 0], ['4층 437호 앞', 4, -1, -1, 0], ['4층 동쪽 홀', 4, 144, -18, 0], ['3층 5서 북서 홀', 3, 5, -112, 0], ['3층 가운데 계단실', 3, 7.5, -73, 0], ['2층 연결통로 끝', 2, -26, -10.8, 0], ['2층 5서 휴게 홀', 2, 8, -111, 0], ['1층 정문 쪽 홀', 1, 48, -3, -0.99], ['1층 X자 계단 밑 북쪽', 1, 52, -11.6, -0.99], ['1층 중앙 홀', 1, 101, -3, 0], ['1층 5동', 1, 139.5, -60, 0], ['1층 5북 북서 홀', 1, 9, -112, 0], ['1층 북쪽 유리문 앞', 1, 3, -22.5, -1.98], ['1층 아트리움 아래층 끝', 1, 138, -11.6, -1.815]];

async function walk(browser) {
  const { page, err } = await open(browser, small), S = 0.25, r = await page.evaluate(`(${flood})(${S})`), P = r.pts;
  T('갑자기 떨어지거나 뛰어오르는 곳 없음', r.bad.length === 0, r.bad.slice(0, 6).join(' / ')); T('훑기가 끝까지 돌았음', P.length < 600000, `걸을 수 있는 넓이 ${(P.length * S * S).toFixed(0)}㎡`);
  for (const [n, f, x, z, y] of MUST) T(`갈 수 있음: ${n}`, P.some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.8 && Math.abs(p[1] - FY(f) - y) < 0.1));
  // 연결표 44곳: 계단실 네모 안에서만 걸어서 두 층이 이어지는지
  const W = await page.evaluate(() => ({ L: __world.LINKS, W: __world.WELL })); T('연결표가 44곳이고 아크 등급 수가 맞음 (확인 3 · 추정 12 · 미확인 29)', W.L.length === 44 && ['확인', '추정', '미확인'].map((g) => W.L.filter((l) => l.arc === g).length).join() === '3,12,29'); const wrong = [];
  for (const [id, x0, x1, z0, z1] of W.W) for (let n = 1; n <= 5; n++) {
    const l = W.L.find((q) => q.id === id && q.from === n), M = 1.2, b = { x0: x0 - M, x1: x1 + M, z0: z0 - M, z1: z1 + M }, from = P.filter((p) => p[0] > b.x0 && p[0] < b.x1 && p[2] > b.z0 && p[2] < b.z1 && Math.abs(p[1] - FY(n)) < 0.05); if (!from.length) { if (l && l.open) wrong.push(`${id} ${n}층에서 계단에 닿지 못함`); continue; }
    const q = await page.evaluate(`(${flood})(0.2, ${JSON.stringify({ ...b, from: from.slice(0, 40) })})`), up = q.pts.some((p) => Math.abs(p[1] - FY(n + 1)) < 0.05); if (up !== !!(l && l.open)) wrong.push(`${id} ${n}→${n + 1}: ${up ? '이어짐' : '안 이어짐'}`);
  }
  T('이은 계단은 걸어서 이어지고, 미확인 계단은 걸어서 넘을 수 없음', wrong.length === 0, wrong.join(' / ')); console.log('      이은 곳: ' + W.L.filter((l) => l.open).map((l) => `${l.id} ${l.from}–${l.to}(${l.grade}${l.arc === l.grade ? '' : ', 아크 ' + l.arc})`).join(', '));
  const off = await page.evaluate((P) => { // 이은 계단실을 빼고 걸으면 한 층에만 머물러야 한다 (T02~T05 같은 미확인 계단)
    const w = window.__world, S = 0.25, K = (x, y, z) => `${Math.round(x / S)},${Math.round(z / S)},${Math.round(y / 0.4)}`, inW = (x, z) => w.WELL.some((q) => x > q[1] && x < q[2] && z > q[3] && z < q[4]), done = new Map(), bad = new Set(); let id = 0;
    for (const s of P) { if (inW(s[0], s[2]) || done.has(K(...s))) continue; id++; const q = [{ x: s[0], y: s[1], z: s[2] }], fl = new Set(); done.set(K(...s), id); while (q.length) { const p = q.pop(); if (Math.abs(p.y / 3.96 - Math.round(p.y / 3.96)) < 0.01) fl.add(Math.round(p.y / 3.96) + 1); for (const [a, b] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const n = w.step(p, a, b); if (Math.abs(n.x - p.x) + Math.abs(n.z - p.z) < S * 0.6 || inW(n.x, n.z)) continue; n.x = Math.round(n.x / S) * S; n.z = Math.round(n.z / S) * S; const k = K(n.x, n.y, n.z); if (!done.has(k)) { done.set(k, id); q.push(n); } } } if (fl.size > 1) bad.add([...fl].join('-')); }
    return [...bad];
  }, P); T('이은 계단실 여섯 곳 말고는 층을 옮겨 다닐 수 없음', off.length === 0, off.join(', '));
  const o = await page.evaluate((P) => {
    const w = window.__world, o = { rooms: [], empty: [], edge: [], place: [] }, has = (a, p) => w.floorOf(p[0], p[1], p[2]) === a.f && p[0] > a.x0 + 0.05 && p[0] < a.x1 - 0.05 && p[2] > a.z0 + 0.05 && p[2] < a.z1 - 0.05;
    for (const a of w.areas) { const i = P.find((p) => has(a, p)); if (a.g === 'C') { if (i && !/흰 평판/.test(a.label)) o.rooms.push(`${a.f}층 ${a.label || '빈칸'}@${i}`); } else if (!i && !/OPEN|아트리움 \(|안전망/.test(a.label)) o.empty.push(`${a.f}층 ${a.label || '이름 없음'} ${[a.x0, a.z0].map((q) => q.toFixed(1))}`); }
    const seen = new Set(); for (const [x, y, z] of P) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx * 0.3, Z = z + dz * 0.3; if (w.hitAt(X, Z, y)) continue; const g = w.groundAt(X, Z, y); if (g === null || g < y - 0.6) { const k = `${Math.round(X)},${Math.round(Z)},${y.toFixed(1)}`; if (!seen.has(k)) { seen.add(k); o.edge.push(k); } } }
    return o;
  }, P);
  const cut = await page.evaluate((P) => { // 충돌은 없는데 몸을 지나가는 면(그림만 있는 판)이 있는지: 서 있는 자리에서 위로 선을 그어 본다
    const w = window.__world, C = new Map(), key = (x, z) => Math.floor(x) * 4096 + Math.floor(z), o = new Set(); w.roots.forEach((G, f) => { const oy = f ? w.FY(f) : 0; for (const k in G) if (k !== 'all') for (const m of G[k].children) { if (!m.isMesh || m.isInstancedMesh || m.renderOrder) continue; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count; if (m.rotation.x || m.rotation.y || m.rotation.z) continue;
      for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((j) => { const q = ix ? ix.getX(i + j) : i + j; return [p.getX(q) * m.scale.x + m.position.x, p.getY(q) * m.scale.y + m.position.y + oy, p.getZ(q) * m.scale.z + m.position.z]; }), A = (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[2][0] - t[0][0]) * (t[1][2] - t[0][2]); if (Math.abs(A) < 1e-4) continue; t.push(A, m.material.color ? m.material.color.getHexString() : ''); const X = t.slice(0, 3).map((q) => q[0]), Z = t.slice(0, 3).map((q) => q[2]); for (let a = Math.floor(Math.min(...X)); a <= Math.max(...X); a++) for (let b = Math.floor(Math.min(...Z)); b <= Math.max(...Z); b++) { const c = a * 4096 + b; if (!C.has(c)) C.set(c, []); C.get(c).push(t); } } } });
    // 무릎 아래(0.5m)의 의자와 아트리움 서쪽 끝 난간 모서리(x 117)는 v03에서 온 것이라 뺀다
    for (const [x0, y, z0] of P) { const x = x0 + 0.013, z = z0 + 0.017; for (const [a, b, c, A] of C.get(key(x, z)) || []) { const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / A, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / A; if (u < 0 || v < 0 || u + v > 1) continue; const h = a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v - y; if (h > 0.5 && h < 1.72 && !(x < 117.3 && x > 116.7)) o.add(`${x.toFixed(0)},${y.toFixed(1)},${z.toFixed(0)}(+${h.toFixed(1)})`); } } return [...o]; }, P);
  T('걷는 자리에서 몸을 지나가는 판이 없음', cut.length === 0, `${cut.length}곳 ${cut.slice(0, 14).join(' ')}`);
  T('방과 미확인 구역에 들어갈 수 없음', o.rooms.length === 0, o.rooms.slice(0, 10).join(' ')); T('지도에 있는 길은 모두 갈 수 있음', o.empty.length === 0, o.empty.slice(0, 12).join(' / ')); T('난간이나 벽 없이 뚫린 가장자리 없음', o.edge.length === 0, `${o.edge.length}곳 ${o.edge.slice(0, 14).join(' ')}`); T('콘솔 오류 0', err.length === 0, err[0]);
}
async function same(browser) { // 층 안쪽은 v03 그대로인지
  const { page } = await open(browser, small), W = await page.evaluate(() => __world.WELL), A = (await page.evaluate(`(${flood})(0.25)`)).pts, key = (x, y, z) => `${Math.round(x * 4)},${Math.round(z * 4)},${Math.round(y * 5)}`;
  const V = []; for (let n = 1; n <= 4; n++) { const q = await open(browser, small, `5ho-gwan-${n}f-world-v03`); V.push((await q.page.evaluate(`(${flood})(0.25)`)).pts); await q.page.close(); }
  const all = new Set(V.flatMap((b, i) => b.map((p) => key(p[0], p[1] + FY(i + 1), p[2])))), mine = new Set(A.map((p) => key(...p))); // 반 층 참은 위아래 두 층 파일에 모두 나온다
  for (let n = 1; n <= 4; n++) {
    const B = V[n - 1].map((p) => [p[0], p[1] + FY(n), p[2]]), inW = (x, z) => W.some((w) => x > w[1] - 0.6 && x < w[2] + 0.6 && z > w[3] - 0.6 && z < w[4] + 0.6) || n === 1 && x > 44 && x < 58.6 && z > -13 && z < 0, near = (set, x, y, z) => { for (const a of [0, -0.25, 0.25]) for (const b of [0, -0.25, 0.25]) for (const c of [0, -0.2, 0.2]) if (set.has(key(x + a, y + c, z + b))) return true; return false; };
    const a = A.filter((p) => p[1] > FY(n) - 1.99 && p[1] < FY(n) + 1.9 && !inW(p[0], p[2])), b = B.filter((p) => !inW(p[0], p[2])), lost = b.filter((p) => !near(mine, ...p)), more = a.filter((p) => !near(all, ...p)); T(`${n}층: 계단실 밖의 걷는 자리가 v03과 같음 (${(b.length / 16).toFixed(0)}㎡)`, !lost.length && !more.length, `없어진 자리 ${lost.length} ${lost.slice(0, 4).join(' | ')} · 늘어난 자리 ${more.length} ${more.slice(0, 4).join(' | ')}`);
  }
}
// 실제 키 입력으로 계단 오르내리기. [이름, 시작 [x,y,z], 지나갈 점들, 끝 높이]
const up8 = (n) => [[4.9, -18.2], [4.9, -22.4], [2.3, -22.8], [2.3, -17.4]], ROUTES = [
  ['T08 1층→5층', [3.6, 0, -15.2], [1, 2, 3, 4].flatMap((n) => [[4.9, -16.6], [4.9, -22.6], [2.3, -22.6], [2.3, -16.6]]), 4], ['T08 5층→1층', [3.6, FY(5), -15.2], [1, 2, 3, 4].flatMap(() => [[2.3, -16.6], [2.3, -22.6], [4.9, -22.6], [4.9, -16.6]]), 0],
  ['T08 북쪽 홀 4층→5층', [3.6, FY(4), -28.4], [[2.3, -27.6], [2.3, -22.6], [4.9, -22.6], [4.9, -27.6]], 4],
  ['T10 서쪽 1층→4층', [43.6, 0, -10.8], [1, 2, 3].flatMap(() => [[43.5, -11.6], [51, -11.6], [51, -9], [43.5, -9]]), 3], ['T10 건너가기 2층 서쪽→3층 동쪽', [43.6, FY(2), -10.8], [[43.5, -11.6], [51, -11.6], [58.9, -11.6]], 2], ['T10 4층 동쪽→2층 동쪽', [59, FY(4), -10], [1, 2].flatMap(() => [[59, -11.6], [51, -11.6], [51, -9], [59, -9]]), 1],
  ['T09 1층→4층', [102.6, 0, -11.9], [1, 2, 3].flatMap(() => [[102.6, -12.5], [102.6, -18.6], [97.1, -18.6], [97.1, -11.9], [102.6, -11.9]]), 3], ['T09 4층→1층 동쪽 줄', [102.6, FY(4), -11.9], [1, 2, 3].flatMap(() => [[108, -11.9], [108, -18.6], [102.6, -18.6], [102.6, -11.9]]), 0],
  ['T01 1층→4층', [144.6, 0, -10.2], [1, 2, 3].flatMap(() => [[144.6, -8.8], [149.8, -8.8], [149.8, -11.6], [144.6, -11.6]]), 3], ['T01 4층→1층', [144.6, FY(4), -10.2], [1, 2, 3].flatMap(() => [[144.6, -11.6], [149.8, -11.6], [149.8, -8.8], [144.6, -8.8]]), 0],
  ['T07 2층→3층', [8.2, FY(2), -73], [[8.6, -74.6], [14.2, -74.6], [14.2, -71.4], [7.8, -71.4]], 2], ['T07 3층→2층', [7.8, FY(3), -73], [[7.8, -71.4], [14.2, -71.4], [14.2, -74.6], [8.6, -74.6]], 1],
  ['T06 2층→3층', [9.4, FY(2), -114.8], [[12.5, -114.7], [12.5, -108], [5.6, -108]], 2], ['T06 3층→2층', [5.6, FY(3), -108], [[12.5, -108], [12.5, -114.7]], 1],
];
async function keys(browser) {
  const { page, err } = await open(browser, small); T('시작 전에는 움직이지 않음', await page.evaluate(async () => { const s = __world.state, a = [s.x, s.z]; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); await new Promise((r) => setTimeout(r, 300)); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); return s.x === a[0] && s.z === a[1]; })); await page.click('#startBtn');
  for (const [name, at, pts, end] of ROUTES) {
    await page.evaluate(([x, y, z]) => Object.assign(__world.state, { x, y, z, pitch: 0 }), at); await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
    const r = await page.evaluate(async (Q) => { const s = __world.state, fl = new Set(); let jump = 0, py = s.y; for (const [x, z] of Q) { const t = performance.now(); while (Math.hypot(s.x - x, s.z - z) > 0.35) { if (performance.now() - t > 15000) return { stuck: [x, z], at: [s.x, s.y, s.z].map((v) => +v.toFixed(2)), place: __world.place() }; s.yaw = Math.atan2(-(x - s.x), -(z - s.z)); await new Promise((k) => requestAnimationFrame(k)); jump = Math.max(jump, Math.abs(s.y - py)); py = s.y; fl.add(__world.nearFloor(s.y)); } } return { y: s.y, jump, fl: [...fl] }; }, pts);
    await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); T(`키보드로 ${name}`, !r.stuck && Math.abs(r.y - end * 3.96) < 0.05, r.stuck ? JSON.stringify(r) : `층 ${r.fl.join('→')}`);
  }
  await page.keyboard.press('Digit4'); await page.waitForTimeout(200); T('숫자 키와 층 단추로 층 이동', await page.evaluate(async () => { const a = Math.abs(__world.state.y - 11.88) < 0.01; document.getElementById('f2').click(); await new Promise((r) => setTimeout(r, 200)); return a && Math.abs(__world.state.y - 3.96) < 0.01 && document.getElementById('f2').classList.contains('active'); })); T('콘솔 오류 0', err.length === 0, err[0]);
}
async function look(browser) {
  const { page, err, net } = await open(browser, small), P = (await page.evaluate(`(${flood})(0.25)`)).pts; const v = await page.evaluate((P) => {
    const w = window.__world, o = { views: [], infos: [], n: w.infos.length };
    for (const q of w.WORLD.views) { const y = w.groundAt(q[1], q[3], q[2]); if (y === null || Math.abs(y - q[2]) > 0.05 || w.hitAt(q[1], q[3], y)) o.views.push(q[0]); }
    const cell = new Map(); for (const p of P) { const k = Math.floor(p[0] / 9) + ',' + Math.floor(p[2] / 9); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(p); }
    for (const i of w.infos) { const c = [(i.x0 + i.x1) / 2, (i.y0 + i.y1) / 2, (i.z0 + i.z1) / 2], near = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const p of cell.get((Math.floor(c[0] / 9) + a) + ',' + (Math.floor(c[2] / 9) + b)) || []) { const d = Math.hypot(c[0] - p[0], c[1] - p[1] - 1.62, c[2] - p[2]); if (d > 0.5 && d < 8.5) near.push([d, p]); } near.sort((a, b) => a[0] - b[0]); const st = Math.max(1, Math.floor(near.length / 260)); let ok = false;
      for (let k = 0; k < near.length && !ok; k += st) { const [l, p] = near[k]; ok = w.lookInfo({ x: p[0], y: p[1] + 1.62, z: p[2] }, { x: (c[0] - p[0]) / l, y: (c[1] - p[1] - 1.62) / l, z: (c[2] - p[2]) / l }) === i; } if (!ok) o.infos.push(`${i.f}층 ${i.title}@${c.map((q) => q.toFixed(1))}`); }
    o.grades = w.infos.every((i) => ['A', 'B', 'C'].includes(i.grade)); o.text = JSON.stringify([w.infos, w.WORLD, w.areas]) + document.body.innerText; return o;
  }, P);
  T('시점 자리가 모두 바닥 위이고 벽에 끼지 않음', v.views.length === 0, v.views.join(', ')); T(`안내 ${v.n}개를 모두 볼 수 있음`, v.infos.length === 0, `${v.infos.length}개 ${v.infos.slice(0, 16).join(', ')}`); T('안내마다 근거 등급이 있음', v.grades); T('실제 게시물 문구 없음', !ORIGINAL.test(v.text), (v.text.match(ORIGINAL) || [])[0]);
  const src = fs.readFileSync(path.join(dist, NAME + '.game.js'), 'utf8'); T('사진·모델 데이터 없음 (코드로 그린 것만)', !/data:image|glTF|TextureLoader|[A-Za-z0-9+/]{400}/.test(src)); T('콘솔 오류 0', err.length === 0, err[0]); T('외부 요청 0', net.length === 0, net[0]);
}
async function phone(browser) {
  for (const [n, w, h] of [['가로', 844, 390], ['세로', 390, 844], ['작은 가로', 667, 375]]) {
    const { page, err } = await open(browser, { viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); T(`휴대폰 ${n}: 시작 버튼이 화면 안`, await page.evaluate(() => { const b = document.getElementById('startBtn').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })); await page.screenshot({ path: path.join(out, `phone-${w}-start.png`) }); await page.tap('#startBtn'); await page.waitForTimeout(400);
    const m = await page.evaluate(async () => { const j = document.getElementById('joy'), b = j.getBoundingClientRect(), c = __world.state, a = { ...c }, X = b.left + b.width / 2, Y = b.top + b.height / 2, e = (t, y) => j.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: X, clientY: y, bubbles: true })); j.setPointerCapture = () => {}; e('pointerdown', Y); e('pointermove', Y - 50); const t = performance.now(); while (Math.hypot(c.x - a.x, c.z - a.z) < 0.5 && performance.now() - t < 8000) await new Promise((r) => setTimeout(r, 50)); e('pointerup', Y - 50); return Math.hypot(c.x - a.x, c.z - a.z); }); T(`휴대폰 ${n}: 조이스틱으로 움직임`, m >= 0.5, m.toFixed(2) + 'm');
    await page.tap('#f3'); await page.waitForTimeout(500); const o = await page.evaluate(() => { const vis = [...document.querySelectorAll('button, #joy')].filter((e) => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return c.visibility !== 'hidden' && c.display !== 'none' && b.width && !e.closest('#start'); }).map((e) => [e.id, e.getBoundingClientRect()]), bad = []; vis.forEach(([a, p], i) => { if (p.left < 0 || p.top < 0 || p.right > innerWidth || p.bottom > innerHeight) bad.push(a + ' 화면 밖'); vis.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad.push(a + '×' + b); }); }); return { bad, y: __world.state.y, n: vis.length }; });
    T(`휴대폰 ${n}: 층 단추로 3층`, Math.abs(o.y - 7.92) < 0.01); T(`휴대폰 ${n}: 단추 ${o.n}개가 겹치거나 화면 밖으로 나가지 않음`, o.bad.length === 0, o.bad.join(', ')); await page.waitForTimeout(3200); await page.screenshot({ path: path.join(out, `phone-${w}.png`) }); T(`휴대폰 ${n}: 콘솔 오류 0`, err.length === 0, err[0]); await page.close();
  }
}
async function shots(browser) {
  const { page, ms } = await open(browser), n = await page.evaluate(() => __world.WORLD.views.length); await page.click('#startBtn'); let most = [0, ''], tri = [0, ''];
  for (let i = 0; i < n; i++) { const r = await page.evaluate(async (k) => { __world.goView(k); document.getElementById('toast').style.display = 'none'; await new Promise((r) => setTimeout(r, 450)); const q = __world.renderer.info.render; return [q.calls, q.triangles, __world.WORLD.views[k][0]]; }, i); if (r[0] > most[0]) most = [r[0], r[2]]; if (r[1] > tri[0]) tri = [r[1], r[2]]; await page.screenshot({ path: path.join(out, `v-${String(i).padStart(2, '0')}.png`) }); }
  T('그리기 호출이 400보다 적음', most[0] < 400, `최대 ${most.join(' @ ')}`); T('삼각형이 20만 개보다 적음', tri[0] < 200000, `최대 ${tri.join(' @ ')}`); const mb = fs.statSync(path.join(dist, NAME + '.html')).size / 1e6; T('파일 크기가 3MB보다 작음', mb < 3, mb.toFixed(2) + 'MB'); console.log(`      여는 시간 ${ms}ms (이 컨테이너, 소프트웨어 렌더링)`);
}
// 새는 틈: 배경을 자홍색으로 바꾸고 걸을 수 있는 자리 곳곳에서 네 방향을 찍는다. 층이 안 보이게 꺼진 곳도 여기서 잡힌다
async function leak(browser, n) {
  const { page } = await open(browser, { viewport: { width: 240, height: 150 }, deviceScaleFactor: 1 }); await page.click('#startBtn'); const P = (await page.evaluate(`(${flood})(0.5)`)).pts.filter((p) => Math.max(1, Math.floor((p[1] + 0.12) / 3.96) + 1) === n);
  const o = await page.evaluate(async (P) => {
    const w = window.__world, cv = document.querySelector('#app canvas'), c = document.createElement('canvas'); c.width = 120; c.height = 75; const g = c.getContext('2d', { willReadFrequently: true }); w.WORLD.sky = 0xff00ff; w.setNight(false); const spots = [], used = new Set(); for (const p of P) { if (w.hitAt(p[0], p[2], p[1])) continue; const s = w.WELL.some((q) => p[0] > q[1] - 1 && p[0] < q[2] + 1 && p[2] > q[3] - 1 && p[2] < q[4] + 1) ? 1.7 : 5, k = `${Math.round(p[0] / s)},${Math.round(p[2] / s)},${Math.round(p[1])},${s}`; if (!used.has(k)) { used.add(k); spots.push(p); } }
    const bad = [], t0 = performance.now(); let shots = 0, calls = 0;
    for (const p of spots) for (let k = 0; k < 8; k++) { if (performance.now() - t0 > 500000) return { bad, shots, spots: spots.length, cut: true, calls }; Object.assign(w.state, { x: p[0], y: p[1], z: p[2], yaw: k * Math.PI / 2 + 0.35, pitch: k < 4 ? 0.35 : -0.35 }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); calls = Math.max(calls, w.renderer.info.render.calls); g.drawImage(cv, 0, 0, 120, 75); const d = g.getImageData(0, 0, 120, 75).data; let m = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 170 && d[i + 1] < 90 && d[i + 2] > 170) m++; shots++; if (m > 3) bad.push([...p.map((v) => +v.toFixed(1)), k, m]); }
    return { bad, shots, spots: spots.length, calls };
  }, P);
  T(`${n}층: 배경이 새어 보이는 곳 없음 (${o.spots}자리 × 8방향, ${o.shots}장)`, o.bad.length === 0 && !o.cut, (o.cut ? '시간 초과로 일부만 봄. ' : '') + `${o.bad.length}장 ` + o.bad.sort((a, b) => b[4] - a[4]).slice(0, 24).map((b) => JSON.stringify(b)).join(' ')); T(`${n}층: 어디서 봐도 그리기 호출이 450보다 적음`, o.calls < 450, `최대 ${o.calls}`);
}
(async () => {
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] }); const m = part.match(/^leak(\d)$/);
  if (m) await leak(browser, Number(m[1])); else await { walk, same, keys, look, phone, shots }[part](browser);
  await browser.close(); const f = results.filter((r) => r.startsWith('FAIL')).length; console.log(`=== ${part}: ${results.length - f} PASS, ${f} FAIL ===`); process.exit(f ? 1 : 0);
})();
