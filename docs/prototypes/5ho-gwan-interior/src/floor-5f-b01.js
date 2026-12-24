// ---- 5층 (통합판): 게임 v04.0의 치수·방·문 자리(floor5f-v04.0.js)를 그대로 쓰고, 재질은 1~4층 월드에 맞춰 다시 그렸다 ----
// 게임의 GLB 모델, 퀴즈, 밤 연출은 가져오지 않았다. 532호 안쪽 가구는 room532-v04.0.js를 그대로 불러 쓴다.
const X5 = (x) => x + 7.2, Z5 = (z) => z - 10.8; // 게임 5층 좌표 → 건물 좌표
function build5F() {
  buildPalette(); const W = 'nam', S5 = 'seo', plan = '5층 구역도와 피난계획도에서 자리를 읽었다(게임 v04.0과 같은 값). 문 모양은 모식이고 안쪽은 미확인이다.';
  const x0 = X5(F5.xW) + 0.1, x1 = X5(F5.xe) - 0.1, D = (at) => ({ at, door: { body: plan } }), T = -17.35;
  walk(x0, x1, NZ, SZ, W, { t: '5층 남쪽 복도' }); walk(x0, LE, LN, NZ, W, { g: 'A', t: '접합부' }); walk(1.1, 6.1, -18.4, LN, W); walk(x0, HE, T, LN, W); walk(HX, HE, FD, T, W, { t: '화장실 앞' }); walk(HX, HE, HS, FD, 'mint'); walk(HX, 6.1, HN, HS, 'mint'); walk(WX, EX, Z5(F5.seoEnd) + 0.1, HN, S5, { t: '5서 5층 복도' });
  rooms(W, 's', NZ, 9.25, NORTH_ROOMS.filter((r) => r.key !== '532').map((r) => [r.key, X5(r.x0), X5(r.x1), D(r.doors.map(X5))]));
  rooms(W, 'n', SZ, 9.15, SOUTH_ROOMS.filter((r) => r.key !== '538A').map((r) => [r.key, X5(r.x0), X5(r.x1), r.key === '534' ? { at: [X5(r.door)], door: { g: 'C', body: '피난계획도의 소화기 그림에 가려 문 자리를 읽지 못했다. 자리는 모식이고 안쪽은 미확인이다.' } } : D([X5(r.door)])]));
  { const r = SOUTH_ROOMS[0]; doorway(X5(r.door), SZ, 'n', { st: W, no: r.key, body: plan }); mapArea(X5(r.x0), X5(r.x1), SZ, 0, 'C', r.key); }
  rooms(W, 'e', x0, 4.7, WEST_ROOMS.filter((r) => r.x === F5.xW).map((r) => [r.key, Z5(r.z0), Math.min(Z5(r.z1), SZ), D([Z5(r.door)])]));
  for (const r of WEST_ROOMS.filter((q) => q.plate)) { restroom({ x: HX, z: 0, dir: 'e' }, -Z5(r.door), { sex: r.key === '540' ? 'm' : 'w', flag: r.key === '540', right: r.key === '540', title: `${r.key}호 자리 · ${r.plate}`, body: '5층 구역도에 화장실이 그려져 있고, 현장을 아는 사람이 남녀 화장실로 확인했다. 문 모양은 2층 사진을 따른 모식이다.', g: 'B' }); mapArea(-7.2, HX, Z5(r.z0), Z5(r.z1), 'C', '화장실'); }
  rooms(S5, 'e', WX, 8.7, SEO_ROOMS.filter((r) => r.side === 'W').map((r) => [r.key, Z5(r.z0), Z5(r.z1), D(r.doors.map(Z5))])); rooms(S5, 'w', EX, 8.4, SEO_ROOMS.filter((r) => r.side === 'E').map((r) => [r.key, Z5(r.z0), Math.min(Z5(r.z1), HN), D(r.doors.map(Z5))]));
  swingDoors('z', LN, 1.1, 6.1, X5(F5.stairDoor.at - F5.stairDoor.w / 2), X5(F5.stairDoor.at + F5.stairDoor.w / 2), -1, { st: 'mint', title: '계단실 문', body: '접합부 사진에서 열려 있는 쌍여닫이문. 5F-8 구역도에도 그려져 있다.', g: 'A' });
  swingDoors('z', HN, WX, EX, 2.67, 4.95, 1, { title: '5서 복도 입구의 문', body: '5층 피난계획도에 두 짝 문으로 그려져 있다. 문 모양은 모식이다.' });
  cross({ axis: 'z', a: HS, b: -18.4, c0: 1.1, c1: 6.1, st: 'mint' });
  box(-1.02, HE, 0, CEIL, FD - 0.1, FD + 0.1, P.mint.wall); box(HX, HE, 2.2, CEIL, FD - 0.1, FD + 0.1, P.mint.wall); // 5서관 쪽 방화문
  for (const [x, s] of [[-3.32, 1], [-1.02, -1]]) { box(s > 0 ? HX : x, s > 0 ? x : x + 0.02, 0, 2.2, FD - 0.1, FD + 0.1, P.mint.frame); box(Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), 0.02, 2.12, FD - 1.2, FD - 0.1, P.mint.leaf[0]); }
  const We = { x: HX, z: 0, dir: 'e' }; for (const z of [-13, -15]) sashWindow(We, -Z5(z) - 0.65, -Z5(z) + 0.65, 0.95, 2.35); mapArea(-7.2, HX, Z5(-15.9), Z5(-11), 'C', '뚫린 곳');
  // 막힌 두 끝
  const shut = { st: W, double: true, w: 2, transom: false, leaf: M.fireDoor };
  doorway(x1, Z5(0), 'w', { ...shut, title: '중앙 구간 쪽 방화문 (닫힘)', g: 'A', body: '5층 남쪽 복도 사진과 피난계획도에 있는 방화문이다. 너머의 X자 계단과 5층 중앙 구간은 아직 만들지 않아 닫아 두었다. 4층에서 올라오는 X자 계단도 이 층과 이어지는지 미확인이라 참에서 막았다.' });
  doorway(X5(-3.38), Z5(F5.seoEnd) + 0.1, 's', { ...shut, title: '5서 복도 북쪽 (막힘)', g: 'C', body: '5층 피난계획도 사진이 여기서 끝난다. 실제 복도는 더 이어진다. 이 문은 막으려고 둔 모식이다.' });
  // 접합부 물건 (접합부 사진)
  const F = { x: 0, z: LN, dir: 's' }; lockers(F, -0.36, 9, { rows: 4, h: 1.8, key: 'grayL', css: '#a9aeab', body: 0x9ea3a0, d: 0.45, info: '접합부 사진의 회색 사물함 3동. 각 3열 × 4단이다. 번호와 이름표는 비웠다.' });
  on(F, 5.4, 6.4, 1.22, 1.98, 0, 0.02, M.paper, N0); on(F, 5.4, 6.4, 1.88, 1.98, 0.02, 0.024, flat(0x2f7a4c, 0.8), N0); info(F, 5.4, 6.4, 1.22, 1.98, 0.1, '5층 피난계획도', '접합부 사진에서 계단실 문 오른쪽에 붙어 있다. 내용은 옮기지 않았다.', 'A');
  box(-2.13, -2.09, 0.05, 1.77, -13.4, -12.8, M.paper); box(-2.09, -2.085, 1.35, 1.6, -13.33, -12.87, M.navy, N0); box(-2.3, -1.95, 0, 0.04, -13.35, -12.85, M.dark, N0); info({ x: -2.1, z: -13.1, dir: 'e' }, -0.3, 0.3, 0.05, 1.77, 0.1, '세워 둔 배너', '접합부 사진에서 538B호와 539호 문 사이에 서 있다. 배너 글과 그림은 옮기지 않았다.', 'A');
  boardF({ x: 0, z: NZ, dir: 's' }, 39.25, 40.65, 1.1, 2.05); on({ x: 1.1, z: -17.3, dir: 'e' }, -0.47, 0.47, 0.25, 2.05, 0, 0.05, M.steelDull, N0); info({ x: 1.1, z: -17.3, dir: 'e' }, -0.47, 0.47, 0.25, 2.05, 0.12, '소화전 (추정)', '접합부 사진에서 계단실 서쪽 벽에 보이는 금속 문. 소화전함으로 추정했다.', 'B');
  lampRow('x', 7.4, 43, -10.8, 3.6); for (const [x, z, a] of [[2.4, -11, true], [2.4, -13.8, true], [-1.4, -19.2, false], [-1.7, -24.4, false], [0.8, -28.5, true], [4.6, -28.5, true], [3.6, -17.2, true]]) lampF(x, z, a); lampRow('z', -50, -30.3, 3.82, 3.6);
  place532(); finishFloor();
}
// 532호: 문을 열어 두고 안으로 들어갈 수 있다. 게임 소스가 쓰는 도구를 월드 쪽 도구로 바꿔 끼운다.
function place532() {
  const R0 = [X5(10.9), X5(21.5), Z5(-10.9), Z5(-1.85)], d0 = X5(11.45), d1 = X5(12.45);
  walk(R0[0], R0[1], R0[2], R0[3], 'nam', { g: 'A', c: 2.7, t: '532호' }); walk(d0 - WT, d1 + WT, R0[3], NZ, 'nam', { g: null, c: 2.1 }); open(R0[0], R0[1], R0[2], R0[2]);
  const N = N0, f = { x: 0, z: NZ, dir: 's' }, s = P.nam; for (const [p, q] of [[d0 - 0.06, d0], [d1, d1 + 0.06]]) on(f, p, q, 0, 2.16, -0.2, 0.05, s.frame, N); on(f, d0, d1, 2.1, 2.16, -0.2, 0.05, s.frame, N); box(d0 - 0.05, d0, 0.02, 2.08, R0[3] - 0.95, R0[3], s.leaf[0]); plaque(f, (d0 + d1) / 2, 2.32, 0.03, 0.3, 0.1, '5남 532');
  info(f, d0 - 0.06, d1 + 0.06, 2.1, 2.45, 0.1, '5남 532', '게임 v04.0에 있는 교실이다. 문을 열어 두었다. 5층에서 안쪽 사진(답사 사진 85)이 있는 방은 여기뿐이다.', 'A');
  const root = scene, g = new Object3D(); g.position.set(7.2, 0, -10.8); g.userData.zone = 'R'; root.add(g); scene = g;
  const reg = (i, a) => infos.push({ x0: a[0] + 7.2, x1: a[1] + 7.2, y0: a[2], y1: a[3], z0: a[4] - 10.8, z1: a[5] - 10.8, title: i.title, body: i.body, grade: 'A' });
  const infoFor = (title, body) => ({ title, body }), bx = (x, y, z, sx, sy, sz, mat, i) => { const m = new Mesh(unit, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); if (i) reg(i, [x - sx / 2 - 0.03, x + sx / 2 + 0.03, y - sy / 2, y + sy / 2, z - sz / 2 - 0.03, z + sz / 2 + 0.03]); return m; }, unit = new BoxGeometry(1, 1, 1);
  const seen = new Set(), insts = (geo, mat, items, i) => { inst(geo, mat, items); if (i && i.title === '532호 창') items = items.filter((t) => t.p[1] < 2.4); if (i && !seen.has(i.title)) { seen.add(i.title); for (const t of items.slice(0, 60)) { const q = (t.s && !t.r ? t.s : [0.4, 0.4, 0.4]).map((v) => v / 2 + 0.02); reg(i, [t.p[0] - q[0], t.p[0] + q[0], t.p[1] - q[1], t.p[1] + q[1], t.p[2] - q[2], t.p[2] + q[2]]); } } };
  const col = (a, b, c, d) => block(a + 7.2, b + 7.2, 0, 2.6, c - 10.8, d - 10.8), Dim = class extends Object3D {}; // 점광원은 늘리지 않는다
  make532({ box: bx, inst: insts, addCollider: col, infoFor, ceilSlab: () => {}, loadGLB: () => {}, makeGLBPickable: () => {}, PointLight: Dim, matWall: s.wall, matStep: M.step, geoBox: unit, WALL_H: 2.7, DOOR_H: 2.1, GLB_B64: {}, placedProps: [] });
  const Q = ROOM532_AT; bx(Q.screen.x, Q.screen.y, Q.screen.z, 0.02, Q.screen.h, Q.screen.w, flat(0xeef0ee, 0.8), infoFor('스크린', '사진 85의 내려온 스크린. 게임의 모델 대신 판으로 만들었다.')); bx(Q.projector.x, 2.42, Q.projector.z, 0.32, 0.12, 0.28, M.white, infoFor('프로젝터', '천장의 프로젝터. 게임의 모델 대신 상자로 만들었다.')); bx(Q.projector.x, 2.59, Q.projector.z, 0.04, 0.22, 0.04, M.steelDull);
  // 창밖: 사진 86을 보고 그린 5북관 벽과 가을 나무 (사진 아님)
  const view = dim(signTex(1024, 512, (c, w, h) => { const r = seeded(86), G = c.createLinearGradient(0, 0, 0, h * 0.4); G.addColorStop(0, '#cfe2ee'); G.addColorStop(1, '#f1f3ec'); c.fillStyle = G; c.fillRect(0, 0, w, h); c.fillStyle = '#e6e5dd'; c.fillRect(0, h * 0.2, w, h * 0.52); for (let k = 0; k < 4; k++) { const y = h * (0.23 + k * 0.12); c.fillStyle = '#6e9a94'; for (let x = 6; x < w; x += 64) { c.fillRect(x, y, 50, h * 0.055); c.fillStyle = r() > 0.5 ? '#7fa8a2' : '#62908a'; } c.fillStyle = '#d2d1c8'; c.fillRect(0, y + h * 0.085, w, 3); } c.fillStyle = '#b7b4ab'; c.fillRect(0, h * 0.72, w, h * 0.28);
    for (const [x, y, s, a] of [[120, 350, 88, '#d9a934'], [330, 330, 105, '#6f7f3d'], [520, 372, 80, '#b6452f'], [700, 338, 95, '#dcae3a'], [900, 360, 92, '#a83f2c']]) { c.fillStyle = '#5a4433'; c.fillRect(x - 5, y, 10, 150); for (let i = 0; i < 260; i++) { const t = r() * 6.28, q = Math.sqrt(r()) * s; c.globalAlpha = 0.5 + r() * 0.4; c.fillStyle = i % 5 ? a : '#e6c566'; c.beginPath(); c.ellipse(x + Math.cos(t) * q, y + Math.sin(t) * q * 0.8, 6 + r() * 12, 5 + r() * 8, r() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; } }));
  const pic = new Mesh(new PlaneGeometry(34, 17), view); pic.position.set(16.5, -1.2, -18); g.add(pic);
  scene = root;
  for (const [x, z] of [[21, -19.6], [26, -19.6], [21, -14.8], [26, -14.8]]) lampSpots.push([x, 2.3, z]);
}
const FLOOR5 = {
  places: [['5층 — 532호', 18, 28.8, -21.8, -12.6, -1, 1], ['5층 — 접합부', -2.6, 7.2, -18.5, -12.4, -1, 1], ['5층 화장실 앞', -3.6, 6.2, HN, -15.8, -1, 1], ['5남 5층 — 남쪽 복도', -2.6, 43.2, -12.5, -9.1, -1, 1], ['5서 5층 복도', 2, 6, -51, HN, -1, 1]],
  views: [['접합부와 계단실 문', 3.4, 0, -10.6, 0, -0.03], ['4층과 5층 사이 참의 층 표지', 5.2, -HALF, -22.2, Math.PI / 2 + 0.12, 0.06], ['5남 5층 남쪽 복도', 8, 0, -10.8, -1.57, 0], ['532호', 19.2, 0, -14, -0.75, -0.08], ['532호 창가', 24.4, 0, -15.5, 0.05, -0.02], ['화장실 앞', -1.8, 0, -20.4, 0.1, 0], ['5서 5층 복도', 3.8, 0, -31.8, 0.02, 0], ['중앙 구간 쪽 방화문', 38, 0, -10.8, -1.57, 0]],
};
