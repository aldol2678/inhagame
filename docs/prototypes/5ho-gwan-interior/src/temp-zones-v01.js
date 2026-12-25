// ================= 임시 구역 v01 — 근거 없음 =================
// 도면도 사진도 없는 자리에 게임을 위해 지어낸 구조다. 실제 5호관이 이렇게 생겼다는 뜻이 아니다. 등급은 모두 T(임시)다.
// 자료를 얻으면 이 파일의 해당 함수만 진짜 구조로 바꾸면 된다. 확인된 구역에서 바뀌는 줄은 temp-zones-v01.edits.mjs에 모아 두었다.
// 끄는 법: TEMP.on을 false로 하거나 주소 뒤에 ?temp=off 를 붙인다. 몇 곳만 끄려면 zones에서 그 줄을 false로 하거나 ?temp=off:5M,B1 처럼 쓴다. 다 끄면 건물이 v05.2와 같다.
const TEMP = {
  on: !/[?&]temp=off(&|$)/.test(location.search),
  zones: { // 층 + 구역(S 5서 · D 5동 · B 5북 · M 5남 가운데와 동쪽)
    '1S': true,                                        // 1층 5서 복도
    '2D': true, '3D': true, '4D': true, '5D': true,    // 5동 뒷부분
    '2B': true, '3B': true, '4B': true, '5B': true,    // 5북 (2층은 뒷부분)
    '4S': true, '5S': true,                            // 5서 뒷부분
    '5M': true,                                        // 5층 5남 가운데와 동쪽 홀
    B1: true,                                          // 지하 1층을 중앙 계단 아래에 잇기, 소강당 안
    T02: true,                                         // 5동 중앙 계단으로 1~5층 잇기
  },
};
for (const id of (/[?&]temp=off:([\w,]+)/.exec(location.search) || ['', ''])[1].split(',')) if (id in TEMP.zones) TEMP.zones[id] = false;
const tempOn = (id) => TEMP.on && !!TEMP.zones[id], B1F = 6; // 지하 1층은 층 배열의 여섯째 칸에 둔다(1~5층의 번호를 그대로 쓰려고)
const TSAY = '도면도 사진도 없는 자리에 게임을 위해 임시로 지어낸 것이다. 실제 5호관의 모습이 아니다.', TBACK = '#6a4a8c';
GRADE.T = '임시 (근거 없음)';

// ---- 잇는 계단: 5동 중앙 계단. 위층의 5동이 켜진 데까지만 잇는다 ----
const T02_TOP = (() => { let k = 1; while (tempOn('T02') && k < 5 && tempOn(k + 1 + 'D')) k++; return k; })();
if (T02_TOP > 1) {
  for (const l of LINKS) if (l.id === 'T02' && l.to <= T02_TOP) { l.grade = '임시'; l.open = true; }
  if (T02_TOP === 5) LINKS.push({ id: 'T02', from: 5, to: 6, arc: '미확인', grade: '미확인', open: false });
  WELL.push(['T02', 128.3, 133.6, -69.8, -62.8]); NEAR.push(['T02', 122, 145, -80, -55, 'D', [1, T02_TOP]]); MAP_STAIRS.find((s) => s[0] === 'T02')[3] = [1, 2, 3, 4, 5].slice(0, T02_TOP);
  if (T02_TOP === 5) CLUES.find((c) => c.id === 'n2').text = '막힌 계단이 더 많다. 5층으로 가는 계단은 남서쪽과 5동 가운데, 둘뿐이다.';
}
if (tempOn('B1')) { const l = LINKS.find((q) => q.id === 'T09' && q.from === 0); l.open = true; l.grade = '임시'; }
const tempDown1F = (id) => id === 'T09' && tempOn('B1') ? true : DOWN_BLOCKED_1F.includes(id) ? false : null; // 지도: 1층에서 내려가는 줄
linkSign = ((f0) => (f, id, n) => {
  if (linkOf(id, n).grade !== '임시') return f0(f, id, n);
  plaque(f, -0.36, 1.95, 0.02, 0.64, 0.16, `▲ ${n + 1}F   ▼ ${n}F`); plaque(f, 0.36, 1.95, 0.02, 0.64, 0.16, '임시 연결', TBACK); info(f, -0.72, 0.72, 1.7, 2.2, 0.15, `${SHAFTS[id].name}: ${n}층과 ${n + 1}층`, '연결 등급: 임시. 두 층이 이 계단으로 이어지는지 확인하지 못했다. ' + TSAY, 'T');
})(linkSign);
stairwell = ((f0) => (x, ...a) => { if (x !== 133.6 || T02_TOP < 2) f0(x, ...a); })(stairwell); // 1층의 반 층짜리 계단 대신 아래 계단실을 쓴다
function tempShafts() {
  if (T02_TOP < 2) return; const c0 = -69.8, c1 = -62.8, x0 = 133.6, end = 128.3, cm = (c0 + c1) / 2, st = P.dong, U = [[cm + 0.08, c1]], D = [[c0, cm - 0.08]], top = T02_TOP === 5 ? FY(5) + HALF + 2.7 : FY(T02_TOP) + HALF + 2.7;
  sWell('T02', { ax: 'x', dir: -1, c0, c1, U, D, run: RUN, end, edge: () => x0, st, first: 1, last: T02_TOP, railU: [cm + 0.06], railD: [cm - 0.06] });
  downHalf('x', -1, x0, RUN, end, c0, c1, D, U, [cm], 0, st, { rails: [[cm - 0.15]], exit: '사진 58의 유리문. 문밖에 주차장이 보인다. 풍경은 그린 것이고 바깥은 만들지 않았다.' });
  for (const [p, q] of [[c0 - WT, c0], [c1, c1 + WT]]) box(end, x0, -HALF - 0.2, top, p, q, st.wall);
}

// ---- 부품 ----
const tDoor = (x, z, dir, st, k, o) => doorway(x, z, dir, { st, k, title: '임시 문 (닫힘)', body: TSAY + ' 안쪽도 만들지 않았다.', g: 'T', ...o });
const tDoors = (st, dir, at, a, b, gap, skip) => { const n = Math.max(1, Math.round((b - a) / gap)), ns = dir === 'n' || dir === 's'; for (let i = 0; i < n; i++) { const s = a + (b - a) * (i + 0.5) / n; if (skip && skip.some(([p, q]) => s > p - 0.8 && s < q + 0.8)) continue; tDoor(ns ? s : at, ns ? at : s, dir, st, i); } };
const tSign = (x, z, dir, name) => { const f = { x, z, dir }; plaque(f, 0, 1.75, 0.02, 0.76, 0.19, '임시 구역 (근거 없음)', TBACK); info(f, -0.4, 0.4, 1.6, 1.9, 0.12, name + ' — 임시 구역', TSAY, 'T'); };
const T = (t) => ({ g: 'T', t: t + ' (임시)' }), SHUT = { double: true, w: 1.8, transom: false, title: '계단실 문 (잠김)', body: '1층에 있는 계단이 이 층까지 이어지는지 확인하지 못해 잠가 두었다. ' + TSAY };

// 5동 뒷부분: 1층 5동 피난계획도의 복도 벽선(x 137.6~141, z −113.4까지)을 위로 올렸다
const DONG_FROM = { 2: -38.7, 3: -42, 4: -44, 5: -18.8 }, NZ1 = -113.4, NZ0 = -116.8;
function tempDong(n) {
  const z1 = DONG_FROM[n], hall = T02_TOP >= n ? [[-69.8, -62.8]] : null; walk(137.6, 141, NZ1, z1, 'dong', T(`5동 ${n}층 복도`)); tSign(141, z1 - 1.2, 'w', `5동 ${n}층 뒷부분`);
  tDoors('dong', 'w', 141, NZ1 + 0.6, z1 - 2, 7.2); tDoors('dong', 'e', 137.6, -104, z1 - 2, 7.2, hall); tDoor(137.6, -108.6, 'e', 'dong', 0, { ...SHUT, leaf: M.fireDoor }); lampRow('z', NZ1 + 0.4, z1 - 0.6, 139.3, 3.6);
  if (hall) { walk(133.6, 137.6, -69.8, -62.8, 'dong', T('계단 앞')); open(133.6, 133.6, -69.8, -62.8); mapArea(128.3, 133.6, -69.8, -62.8, 'T', '5동 중앙 계단 ' + stairLabel('T02', n)); lampF(135.6, -66.3, false); }
}
// 5북: 1층 5북 피난계획도의 복도 벽선(z −116.8~−113.4)을 위로 올렸다
function tempBuk(n) {
  const x0 = { 2: 33.4, 3: 13.9 }[n] || WX, a = n === 3 ? 15 : x0; for (const [p, q] of [[x0, 15.3], [Math.max(x0, 15.3), 120], [120, 141]]) if (p < q) walk(p, q, NZ0, NZ1, 'buk', p === 120 || p < 15.3 ? { g: 'T' } : T(`5북 ${n}층 복도`)); /* 그리는 구역의 경계에서 나눈다 */ tSign(Math.max(a, 6) + 1.6, NZ0, 's', `5북 ${n}층`);
  const from = Math.max(a, 7) + 2.4; tDoors('buk', 'n', NZ1, from, 136, 7.2); tDoors('buk', 's', NZ0, from, 140, 7.2, [[43.7, 45.5], [90, 91.8]]); for (const x of [44.6, 90.9]) tDoor(x, NZ0, 's', 'buk', 0, { ...SHUT, leaf: M.fireDoor }); lampRow('x', x0 + 0.6, 140.6, -115.1, 3.6);
  if (n === 2) box(128.5, 131.6, 0, CEIL, NZ1 - 0.14, NZ1, P.buk.wall); // 1층 북동쪽 계단실의 벽 윗부분이 2층 바닥 위로 24cm 솟는다. 벽기둥으로 감싼다
  if (n === 3) { // 5서 3층 평면도의 쌍여닫이문을 열어 둔 문으로 바꾼다. 문 자리는 그대로고, 문 뒤에 튀어나오는 북서 계단실 벽은 기둥처럼 감싼다
    swingDoors('x', 13.9, NZ0 + 0.14, NZ1, -116.05, -114.05, 1, { title: '5북으로 가는 쌍여닫이문', body: '5서 3층 평면도(2005.06)에 그려져 있는 문이다. 너머의 5북 3층은 임시 구역이라 열어 두었다. 문 모양은 모식이다.' }); box(14, 14.32, 0, CEIL, -113.96, NZ1, P.buk.wall);
  }
}
// 5서 뒷부분: 2·3층 5서 복도의 벽선(x 2.19~5.45)을 따랐다. 북서 모서리에서 5북과 만난다
function tempSeo(n) {
  const [z0, z1] = { 1: [-36.4, -106.1], 4: [NZ1, -48.5], 5: [NZ1, Z5(F5.seoEnd) + 0.1] }[n], a = Math.min(z0, z1), b = Math.max(z0, z1); walk(WX, EX, a, b, 'seo', T(`5서 ${n}층 복도`)); if (n > 1 && !tempOn(n + 'B')) walk(WX, EX, NZ0, NZ1, 'seo', { g: 'T' });
  tDoors('seo', 'e', WX, a + 1.5, b - 2, 7.2); tDoors('seo', 'w', EX, a + 1.5, b - 2, 7.2); lampRow('z', a + 0.4, b - 0.4, 3.82, 3.6); tSign(EX, n === 1 ? -104.6 : b - 1.3, 'w', `5서 ${n}층`);
  if (n === 1) tDoor(3.82, b, 'n', 'seo', 0, { double: true, w: 2, transom: false, leaf: M.fireDoor, title: '남쪽 끝 문 (잠김)', body: '5서 1층의 남쪽 끝이 어디로 이어지는지 모른다. ' + TSAY });
  if (n === 5) swingDoors('z', b, WX, EX, 2.88, 4.76, 1, { title: '5서 복도 북쪽 문', body: '5층 피난계획도 사진이 여기서 끝난다. 너머가 임시 구역이라 열어 두었다. 문은 모식이다.', g: 'T' });
}
// 5층 5남 가운데와 동쪽 홀: 4층의 벽선을 올렸다. X자 계단과 중앙·남동 계단실의 지붕이 5층 바닥보다 0.72m 높아 그 자리는 비켜 간다
function tempMid5() {
  const W = 'mid', x1 = X5(F5.xe) - 0.1, t = T('5층 복도'), z0 = -14.9, z1 = -7.2;
  swingDoors('x', x1, NZ, SZ, -11.8, -9.8, -1, { st: 'nam', title: '중앙 구간 쪽 방화문', body: '5층 남쪽 복도 사진과 피난계획도에 있는 방화문이다. 너머가 임시 구역이라 열어 두었다.', g: 'A' });
  walk(x1, 44.04, z0, SZ, 'nam', { g: 'T' }); walk(44.04, 58.34, z0, -13.04, W, T('X자 계단 옆길')); walk(58.34, 66, z0, z1, W, t); walk(66, 87, z0, VN, W, t); walk(66, 87, VS, z1, W, t); walk(87, 88.9, z0, z1, W, { g: 'T' });
  walk(88.9, 115.4, -12.84, z1, W, T('중앙 계단 위')); walk(115.4, 117, z0, z1, W, { g: 'T' }); walk(117, 138.6, z0, VN, W, t); walk(117, 138.6, VS, z1, W, t); walk(138.6, 145.14, DONG_FROM[5], z1, 'east', T('동쪽 홀')); if (!tempOn('5D')) walk(137.6, 138.6, DONG_FROM[5], z0, 'east', { g: 'T' });
  for (const [a, b, e] of [[66, 87, ['rail', 'rail']], [117, 138.6, ['rail', 'wall']]]) { // 아트리움의 자리와 5층 난간은 5층 피난계획도의 개구부를 따른다. 지붕은 모식이다
    atrium(5, a, b, e); for (const [c, s] of [[VS, 1], [VN, -1]]) box(a, b, STORY - 0.35, STORY, Math.min(c, c - s * 0.18), Math.max(c, c - s * 0.18), M.wallWarm, N0); for (const [x, d] of [[a, -1], [b, 1]]) box(Math.min(x, x + d * 0.1), Math.max(x, x + d * 0.1), STORY - 0.34, STORY, VN - 0.18, VS + 0.18, M.wall, N0); box(a, b, STORY, STORY + 0.02, -15, z1, M.skyGlow || (M.skyGlow = glow(0xdfe6e6)), N0);
  }
  tDoors(W, 'n', z1, 59.4, 95.4, 7.2); tDoors(W, 'n', z1, 109.8, 137, 7.2); tDoors(W, 's', z0, 45.6, 87.6, 7.2); tDoors(W, 's', z0, 117.6, 137, 7.2); tDoors('east', 'n', z1, 139, 145, 6); tDoor(145.14, -10.2, 'w', 'east', 0, { ...SHUT, leaf: M.fireDoor }); tDoor(102.6, -12.84, 's', W, 0, { ...SHUT, leaf: M.fireDoor });
  tSign(48, z0, 's', '5층 5남 가운데'); lampRow('x', 45, 88, -13.95, 3.6); lampRow('x', 59, 88.2, -8.7, 3.6); lampRow('x', 89, 116, -10, 4.5); lampRow('x', 117, 138.6, -13.95, 3.6); lampRow('x', 117, 138.6, -8.7, 3.6); lampRow('z', DONG_FROM[5], -8, 142, 3.6);
}
function tempFloor(n) {
  if (n < 1 || n > 5) return; if (tempOn(n + 'D') && (n < 5 || tempOn('5M') || tempOn('5B'))) tempDong(n); if (tempOn(n + 'B')) tempBuk(n); if (tempOn(n + 'S')) tempSeo(n); if (n === 5 && tempOn('5M')) tempMid5();
}
finishFloor = ((f0) => () => { tempFloor(FLOOR); f0(); })(finishFloor);

// ---- 지하 1층: B1 월드 v02(사진 43~51)를 중앙 계단 아래로 옮긴다. 좌표를 맞추는 법만 임시다 ----
// 동서는 두 좌표가 맞는다(옆 계단 폭 3.5m, 가운데에서 3.7m). 높이도 5단 + 반 층으로 맞는다. 남북이 안 맞아, 그 차이를 중간층 홀의 깊이로 흡수했다:
//   패널 벽(B1의 z 0) → 중앙 계단 참의 북쪽 벽(−20.6), 5단 계단부터 남쪽 → 18.6m 북으로. 홀 깊이가 2.55m에서 4.55m로 2m 늘어난다.
//   남쪽을 18.6으로 잡은 것은 1층 서쪽 개구부(z −13~−10.2) 밑바닥과 B1 복도(z −10.15~−6.9)가 겹치지 않는 가장 가까운 자리라서다.
const B1MAP = { x: 102.6, y: -HALF - 5 * 0.165, north: -20.6, south: -18.6, hall: 2.55, X: (x) => x + 102.6, Y: (y) => y - HALF - 5 * 0.165, Z: (z) => z <= 0 ? z - 20.6 : z >= 2.55 ? z - 18.6 : -20.6 + z * (2.55 - 18.6 + 20.6) / 2.55 };
// 중앙 계단의 1층 아래 반 층. downHalf와 같되 가운데 밑을 막던 벽, 북쪽 벽의 아랫부분, 참 바닥(B1 쪽이 만든다)을 비운다
function tempT09(ax, dir, s0, run, end, c0, c1, D, U, cuts, y, st, o) {
  const A = AX(ax), i = s0 + dir * run, low = y - HALF; for (const d of D) { fly(ax, ...d, i, low, s0, y); strip(A, s0, dir, ...d, y); const a = Math.max(d[0], cuts[1] - 0.085), b = Math.min(d[1], cuts[0] + 0.085); A.box(s0, s0 - dir * WT, d[0] < cuts[0] ? d[0] : a, d[0] < cuts[0] ? b : d[1], low - 0.2, y - 0.2, st.wall); }
  for (const c of cuts) tilt(ax, c - 0.085, c + 0.085, [[s0, low - 0.2, y], [i, low - 0.2, y + HALF - 0.1]], st.wall); for (const [g, q] of o.rails) guard(ax, g, s0 + dir * 0.1, y, i, low, o.rail); A.box(end, end + dir * WT, c0 - WT, c1 + WT, B1MAP.Y(4.1), y + HALF, st.wall);
}
// 소강당 안: 125호 문(뒤쪽, 높은 자리)과 025호 문(앞쪽, 낮은 자리)이 한 방으로 통하고 동쪽 끝에 무대가 있다고 지어냈다. 좌표는 B1 월드의 것
function tempHall(UP, LOW) {
  const T1 = WT, z0 = -13.2, z1 = -3.22, top = 4.6, wall = M.wallWarm, cloth = flat(0x4a2f3c, 0.85), curtain = flat(0x5a1f26, 0.95), leaf = flat(0x33261f, 0.55), lev = (x) => UP - 0.165 * Math.max(0, Math.min(5, Math.ceil((x + 2) / 1.6)));
  floor(-6.6, -3.6, -3.22, -0.08, UP, M.floor); box(-6.72, -6.6, UP - 0.2, top, z0, 0, wall); box(-6.6, -3.72, UP - 0.2, 4.3, -0.08, 0.04, wall); box(-6.6, -3.6, 4.2, 4.24, -3.1, 0, M.ceil, N0); // 125호 문 안쪽 앞칸
  floor(-6.6, -2, z0, z1, UP, M.floor); for (let k = 1; k < 5; k++) floor(-3.6 + 1.6 * k, -2 + 1.6 * k, z0, z1, UP - 0.165 * k, M.floor); floor(4.4, 16, z0, z1, LOW, M.floor); floor(7.68, 9.52, -3.22, -3.1, LOW, M.floor);
  box(-6.6, 16, top, top + 0.05, z0, -3.1, M.ceil); box(-6.72, 16.12, LOW - 0.2, top, z0 - T1, z0, wall); box(16, 16 + T1, LOW - 0.2, top, z0, -3.1, wall); box(11, 16, LOW - 0.2, top, -3.22, -3.1, wall); box(-6.6, 11, 4.2, top, -3.22, -3.1, wall);
  floor(12.6, 16, z0, z1, LOW + 0.66, M.wood, 0.66); stairs('x', -12.9, -11.7, 12.6, 11.4, LOW + 0.66, LOW, 4, M.step, M.nose); box(15.75, 15.9, LOW + 0.66, top, z0, z1, curtain); for (const [a, b] of [[z0, z0 + 1], [z1 - 1, z1]]) box(12.6, 12.75, LOW + 0.66, top, a, b, curtain);
  for (let r = 0; r < 9; r++) { const x = -1.2 + r, y = Math.max(lev(x - 0.3), lev(x + 0.25)); for (const [a, b] of [[-12.2, -8.8], [-7.6, -4.3]]) { box(x - 0.25, x + 0.25, y - 0.17, y + 0.43, a, b, cloth); box(x - 0.31, x - 0.23, y + 0.4, y + 0.92, a, b, cloth); } }
  box(6.76, 7.68, LOW + 0.01, LOW + 2.1, -3.28, -3.22, leaf); box(9.52, 10.44, LOW + 0.01, LOW + 2.1, -3.28, -3.22, leaf); for (const z of [-2.5, -0.65]) box(-4.64, -3.72, UP + 0.01, UP + 2.1, z, z + 0.05, leaf);
  for (const x of [-4, 0, 4, 8, 12]) for (const z of [-5.9, -10.5]) lamp(x, z, top, true); lamp(-5.1, -1.6, 4.2, true);
  info({ x: 12.6, z: -8.2, dir: 'w', y: LOW }, -4.9, 4.9, 0, 2.6, 0.1, '소강당 무대 (임시)', TSAY, 'T'); info({ x: 16, z: z0, dir: 's', y: LOW }, -22, -4, 0, 2.6, 0.1, '소강당 안 (임시)', TSAY + ' 125호와 025호가 같은 방인지도 모른다.', 'T'); info({ x: -6.6, z: -1.6, dir: 'e', y: UP }, -1.4, 1.4, 0.2, 2.4, 0.1, '소강당 125호 안쪽 (임시)', TSAY, 'T');
  areas.push({ x0: -6.6, x1: 16, z0, z1, g: 'T', label: '소강당 (임시)' }, { x0: -6.6, x1: -3.6, z0: z1, z1: 0, g: 'T', label: '' });
}
function tempB1(world) {
  if (!tempOn('B1')) return; const g = new Object3D(), G = { all: [] }, { X, Y, Z } = B1MAP; for (const k of ZONES) { G[k] = new Object3D(); G.all.push(G[k]); g.add(G[k]); } world.add(g); roots.push(G); scene = g; FLOOR = B1F;
  const from = [volumes.length, surfaces.length, infos.length, areas.length], B = b1Parts(); B.buildB1(); tempHall(B.B1.UP125, B.B1.HALL); for (const s of [-1, 1]) box(Math.min(s * 3.53, s * 3.67), Math.max(s * 3.53, s * 3.67), 0, 2.6, 2.5, 6.05, M.wall); box(-7.2, 7.2, 4.1, 4.5, 2.5, 2.55, M.wall, N0);
  for (const b of batches.values()) for (let i = 0; i < b.p.length; i += 3) { b.p[i] = X(b.p[i]); b.p[i + 1] = Y(b.p[i + 1]); b.p[i + 2] = Z(b.p[i + 2]); }
  for (const v of volumes.slice(from[0])) { const S = v.axis === 'z' ? Z : X, C = v.axis === 'z' ? X : Z; v.c0 = C(v.c0); v.c1 = C(v.c1); v.s0 = S(v.s0); v.s1 = S(v.s1); v.st = v.st.map(([s, a, b]) => [S(s), Y(a), Y(b)]); }
  for (const a of [...surfaces.slice(from[1]), ...infos.slice(from[2]), ...areas.slice(from[3])]) { a.x0 = X(a.x0); a.x1 = X(a.x1); a.z0 = Z(a.z0); a.z1 = Z(a.z1); if (a.a !== undefined) { a.a = Y(a.a); a.b = Y(a.b); } if (a.y0 !== undefined) { a.y0 = Y(a.y0); a.y1 = Y(a.y1); } }
  const m4 = camera.matrixWorld.clone(); for (const m of g.children) { if (G.all.includes(m)) continue;
    if (m.isInstancedMesh) { for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); const e = m4.elements; e[12] = X(e[12]); e[13] = Y(e[13]); e[14] = Z(e[14]); m.setMatrixAt(i, m4); } m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); } else if (m.position.lengthSq() > 0) m.position.set(X(m.position.x), Y(m.position.y), Z(m.position.z));
    else { const q = m.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, X(q.getX(i)), Y(q.getY(i)), Z(q.getZ(i))); q.needsUpdate = true; m.geometry.computeBoundingSphere(); }
  }
  flushZones(G); sort2zones(g, G); tag(volumes, from[0], B1F, 0); tag(surfaces, from[1], B1F, 0); tag(infos, from[2], B1F, 0); tag(areas, from[3], B1F, 0);
  FLOORS[B1F] = { views: [], places: [['소강당 (임시)', -6.7, 16.1, -13.3, -3.2, 0, 4], ['소강당 125호 문 안쪽 (임시)', -6.7, -3.65, -3.3, 0, 0, 4], ...B.places].map(([n, a, b, c, d, e, f]) => [n, X(a), X(b), Z(c), Z(d), Y(e), Y(f)]) };
}

// ---- 자리 이름과 보이는 구역 ----
const TPLACES = [['1S', 1, '5서 1층 (임시)', 2, 6, -106.1, -36], ...[2, 3, 4, 5].flatMap((n) => [[n + 'D', n, `5동 ${n}층 (임시)`, 133, 141.2, NZ1, DONG_FROM[n]], [n + 'B', n, `5북 ${n}층 (임시)`, { 2: 33.4, 3: 13.9 }[n] || 2, 141.2, -117, NZ1]]), ['4S', 4, '5서 4층 (임시)', 2, 6, NZ1, -48.5], ['5S', 5, '5서 5층 북쪽 (임시)', 2, 6, NZ1, -50.1], ['5M', 5, '5남 5층 — 가운데 (임시)', 43.1, 138.6, -15, -7], ['5M', 5, '5남 5층 — 동쪽 홀 (임시)', 138.6, 145.3, -18.8, -7]];
place = ((f0) => () => {
  const { x, y, z } = state, n = floorOf(x, y, z); if (n === B1F) { for (const p of FLOORS[B1F].places) if (x >= p[1] && x <= p[2] && z >= p[3] && z <= p[4] && y >= p[5] - 0.3 && y <= p[6]) return p[0]; return '5남관 지하 1층'; }
  if (tempOn('B1') && y < -0.2 && x > 95.3 && x < 109.9 && z > -20.7 && z < -12.9) return '중앙 계단 · 지하–1층 (임시)';
  if (n >= 1 && Math.abs(y - FY(n)) < 0.2) for (const [id, f, name, a, b, c, d] of TPLACES) if (f === n && tempOn(id) && x >= a && x <= b && z >= c && z <= d) return name; return f0().replace('임시 연결', '임시'); // 폰 세로 화면에 한 줄로 들어가게
})(place);
// 층이 넓어진 만큼, 서 있는 구역에서 벽에 가려 보일 수 없는 구역은 그리지 않는다 (긴 복도끼리는 모서리로만 만난다)
const SIGHT = { W: (k, x) => 'WMRS'.includes(k) || x < 14 && k === 'N', M: (k, x) => 'WMER'.includes(k) || k === 'D' && x > 130, E: (k) => 'MED'.includes(k), D: (k, x, z) => 'DEM'.includes(k) || k === 'B' && z < -60, B: (k, x) => 'BDN'.includes(k) || k === 'S' && x < 30, N: (k) => 'NSBW'.includes(k), S: (k) => 'SNW'.includes(k) };
function tempSee(n, set) {
  const { x, y, z } = state, low = roots[B1F], well = x > 90 && x < 115 && z > -26; if (!TEMP.on) return;
  if (low) { const on = n === B1F || y < 3.9 && well; for (const g of low.all) g.visible = on; }
  if (n === B1F) { set.clear(); if (well) for (const k of ['1M', '2M']) set.add(k); for (const k of ZONES) roots[0][k].visible = k === 'M'; return; }
  if (tempOn('5M') && x > ATRIUM[0] && x < ATRIUM[1] && z > ATRIUM[2]) for (const k of x > 100 ? 'ME' : 'MW') if (n < 5) set.add('5' + k); else for (const m of [1, 2, 3, 4]) set.add(m + k);
  if (n === 5 && x > 60 && z > -30.4) for (const k of ['5W', '5R']) set.delete(k); // X자 계단 옆길이 꺾여 있어 532호 쪽은 보이지 않는다
  const see = SIGHT[zoneOf(x, z)]; for (const q of [...set]) if (!see(q[1], x, z)) set.delete(q); for (const k of ZONES) roots[0][k].visible = see(k, x, z) || k === 'B' && z < -30; // 5서와 5동 계단실의 창밖 그림은 5북 구역에 들어 있다
}
