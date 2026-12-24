// ================= 5호관 층 부품 v03: X자 계단 · 중앙 계단 · 아트리움 · 북서 홀 · 5남 공통 골격 =================
// v02(floor-parts-v02.js)에서 바뀐 것: 서쪽 계단 앞 쌍여닫이문, 5서 복도 입구 방화문(2~4층 피난계획도에 모두 그려져 있다). 3층 5서 복도는 floor-3f-v03.js가 직접 만든다.
// 서쪽 끝 치수는 5남 3층 공사도면과 5서 3층 평면도(2005.06)에서 쟀다. 두 도면이 서로 맞는다. 기둥 간격 7.2m가 축척이다.
const NZ = -12.45, SZ = -9.15;                       // 5남 서쪽 복도의 북·남 벽: 유효 폭 3.3m (기둥 중심 간격은 4.0m)
const WX = 2.19, EX = 5.45;                          // 5서 복도의 서·동 벽: 유효 폭 3.26m
const HX = -3.5, HE = -0.1, RX = -2.08, LE = 7.1;    // 화장실 앞 홀의 서·동 벽, 방 쪽 벽, 계단 앞 홀의 동쪽 벽
const HN = -30.1, HS = -26.8, FD = -21.85, CZ = -19.45, LN = -15.83; // 홀 북쪽 벽, 계단 북쪽 끝, 방화문, 남자화장실 앞 문, 계단 앞 홀의 북쪽 벽
const lampAt = (x, z, y, alongX, spotY) => { lamp(x, z, y, alongX); lampSpots.push([x, spotY === undefined ? y - 0.45 : spotY, z]); };
const mapArea = (x0, x1, z0, z1, g, label) => areas.push({ x0, x1, z0, z1, g, label: label || '' });
const AX = (axis) => ({
  box: (s0, s1, c0, c1, y0, y1, m, o) => { const a = Math.min(s0, s1), b = Math.max(s0, s1), c = Math.min(c0, c1), d = Math.max(c0, c1); axis === 'x' ? box(a, b, y0, y1, c, d, m, o) : box(c, d, y0, y1, a, b, m, o); },
  floor: (s0, s1, c0, c1, y, m) => { const a = Math.min(s0, s1), b = Math.max(s0, s1); axis === 'x' ? floor(a, b, c0, c1, y, m) : floor(c0, c1, a, b, y, m); },
  limit: (s0, s1, c0, c1, y0, y1, t) => { const a = Math.min(s0, s1), b = Math.max(s0, s1); axis === 'x' ? limit(a, b, y0, y1, c0, c1, t) : limit(c0, c1, y0, y1, a, b, t); },
  slope: (s0, y0, s1, y1, c0, c1, t, m, o) => { const p = [[s0, y0 - t, y0], [s1, y1 - t, y1]]; if (s0 > s1) p.reverse(); wedge(axis, c0, c1, p, m, o || { solid: false }); },
  open: (s, c0, c1) => axis === 'x' ? open(s, s, c0, c1) : open(c0, c1, s, s),
});
const under = (A, t, y, i, hi, c0, c1) => { A.slope(t, y - 0.02, i, hi - 0.17, c0, c1, 0.12, M.step); A.slope(t, y - 0.14, i, hi - 0.29, c0, c1, 0.02, M.soffit); }; // 뜬 계단의 옆면과 밑면
// 두 복도 사이의 X자 계단. a·b = 양쪽 꼭대기 끝, c0~c1 = 폭. 내려가는 쪽(dn)으로 반 층 내려갔다 다시 올라오면 건너편 같은 층이다.
function cross(o) {
  const { axis, a, b, c0, c1, y } = o, A = AX(axis), run = o.run || RUN, cm = (c0 + c1) / 2, st = P[o.st], N = { solid: false };
  const D = o.dn === 'lo' ? [c0, cm - 0.07] : [cm + 0.07, c1], U = o.dn === 'lo' ? [cm + 0.07, c1] : [c0, cm - 0.07], gd = o.dn === 'lo' ? cm - 0.06 : cm + 0.06, gu = o.dn === 'lo' ? cm + 0.1 : cm - 0.1, lo = y - HALF, hi = y + HALF, top = hi + 2.7;
  const la = a + run, lb = b - run;
  for (const [t, i] of [[a, la], [b, lb]]) {
    const q = Math.sign(i - t);
    stairs(axis, D[0], D[1], t, i, y, lo, 12, M.step, M.nose); stairs(axis, U[0], U[1], i, t, hi, y, 12, M.step, M.nose, 0.2); stairs(axis, U[0], U[1], i, t, lo, lo - HALF, 12, M.step, M.nose);
    under(A, t, y, i, hi, U[0], U[1]); A.slope(i, hi - 0.02, t, y + STORY - 0.02, D[0], D[1], 0.3, M.soffit);
    A.box(t + q * 0.02, i, cm - 0.07, cm + 0.07, lo - HALF, lo, st.wall); A.box(t, t - q * WT, c0, c1, lo - HALF, y - 0.2, st.wall); A.box(t, t - q * WT, c0, c1, y + CEIL, top, st.wall);
    guard(axis, gd, t + q * 0.1, y, i, lo); guard(axis, gu, t + q * 0.1, y, i, hi); guard(axis, gd, i, hi, t + q * 0.1, y + STORY);
    A.limit(t + q * 0.02, t + q * 0.4, U[0], U[1], y, y + 2.3, NOLINK); A.limit(i, i - q * 0.35, U[0], U[1], lo, lo + 1.9, NOLINK); A.open(t, c0, c1); ends.push({ axis, s: t, q, c0, c1, y, st: o.st });
    A.box(t - q * 0.42, t - q * 0.12, D[0], D[1], y, y + 0.007, M.yellow, N);
  }
  A.floor(la, lb, c0, c1, lo, st.floor); A.box(la, lb, c0, c1, hi - 0.3, hi, M.soffit); A.box(la, lb, c0, c1, hi, hi + 0.01, st.floor, N);
  A.box(a, b, c0 - WT + 0.02, c0, lo - HALF, top, st.wall); A.box(a, b, c1, c1 + WT - 0.02, lo - HALF, top, st.wall); A.box(a, b, c0, c1, top, top + 0.05, M.ceil, N);
  const m = (la + lb) / 2, put = axis === 'x' ? [m, cm] : [cm, m]; lampAt(put[0], put[1], hi - 0.3, axis === 'x', lo + 2.3);
  for (const s of o.win || []) { const w = Math.min(3, (lb - la) / 2 - 0.3), f = axis === 'x' ? { x: m, z: s === 'lo' ? c0 : c1, dir: s === 'lo' ? 's' : 'n', y: lo } : { x: s === 'lo' ? c0 : c1, z: m, dir: s === 'lo' ? 'e' : 'w', y: lo }; barredWindow(f, -w, w, 0.95, 3.1); }
  const f = axis === 'x' ? { x: m, z: c1, dir: 'n', y: lo } : { x: c0, z: m, dir: 'e', y: lo }; info(f, -0.9, 0.9, 0.9, 2.3, 0.2, 'X자 계단의 반 층 참', o.note || '도면에 양쪽 계단이 이 참에서 만나는 모습으로 그려져 있다. 내려갔다가 건너편으로 올라가면 같은 층이다. 단 수·높이·창은 모식이다.', 'B');
  axis === 'x' ? mapArea(a, b, c0, c1, 'B', 'X자 계단') : mapArea(c0, c1, a, b, 'B', '계단');
}
// 한 줄 계단 + 막힌 참 (사진 61·71·74). s0에서 dir(±1)로 간다.
function flight(axis, c0, c1, s0, dir, up, y, o) {
  const A = AX(axis), run = o.run || RUN, land = o.land || 1.8, e = s0 + dir * run, z = e + dir * land, st = P[o.st], N = { solid: false }, h = up ? y + HALF : y - HALF, top = y + (up ? HALF + 2.7 : CEIL + 1.6), bot = Math.min(y, h) - 0.2;
  up ? stairs(axis, c0, c1, e, s0, h, y, 12, M.step, M.nose) : stairs(axis, c0, c1, s0, e, y, h, 12, M.step, M.nose); A.floor(e, z, c0, c1, h, st.floor); if (up) A.box(e, z, c0, c1, y - 0.2, h - 0.2, st.wall);
  const gap = o.low; // 낮은 벽만 있는 쪽 ('lo'|'hi'), 계단참부터는 막힌 벽
  for (const [k, c, d] of [['lo', c0, -WT], ['hi', c1, WT]]) if (gap === k) { A.box(e, z, c, c + d, bot, top, st.wall); guard(axis, c + d / 2, s0, y, e, h, 'wall'); A.box(s0, e, c, c + d, y + CEIL, top, st.wall); } else A.box(s0, z, c, c + d, bot, top, st.wall);
  A.box(z, z + dir * WT, c0, c1, bot, top, st.wall); A.box(s0, s0 - dir * WT, c0, c1, y + CEIL, top, st.wall); A.box(s0, z, c0, c1, top, top + 0.05, M.ceil, N); if (!up) A.box(s0, s0 - dir * WT, c0, c1, h - 0.2, y - 0.2, st.wall);
  A.open(s0, c0, c1); A.box(s0 - dir * 0.42, s0 - dir * 0.12, c0, c1, y, y + 0.007, M.yellow, N);
  const cm = (c0 + c1) / 2, f = axis === 'x' ? { x: z, z: cm, dir: dir > 0 ? 'w' : 'e', y: h } : { x: cm, z, dir: dir > 0 ? 'n' : 's', y: h }, w = (c1 - c0) / 2 - 0.2;
  if (o.win) barredWindow(f, -w, w, 0.5, 2.3); info(f, -w, w, 0.4, 2.3, 0.15, up ? '위층으로 가는 계단' : '아래층으로 가는 계단', '계단 자리는 피난계획도와 사진을 따랐다. 참 다음은 잇지 않았다.', 'B');
  const pz = (e + z) / 2; axis === 'x' ? lampAt(pz, cm, top, false) : lampAt(cm, pz, top, true);
  axis === 'x' ? mapArea(Math.min(s0, z), Math.max(s0, z), c0, c1, 'B', up ? '계단 UP' : '계단 DN') : mapArea(c0, c1, Math.min(s0, z), Math.max(s0, z), 'B', up ? '계단 UP' : '계단 DN');
}
function elevator(f, l, text) {
  const N = { solid: false }; on(f, l - 0.62, l + 0.62, 0, 2.28, 0, 0.05, M.steelDull, N); for (const s of [-1, 1]) on(f, l + (s < 0 ? -0.5 : 0.006), l + (s < 0 ? -0.006 : 0.5), 0.02, 2.1, 0.05, 0.06, M.steel, N);
  on(f, l + 0.75, l + 0.87, 1.0, 1.24, 0, 0.02, M.steelDull, N); on(f, l - 0.18, l + 0.18, 2.13, 2.25, 0.05, 0.065, M.black, N); if (text) plaque(f, l, 2.43, 0.02, 0.5, 0.125, text, '#2a4f9e');
  info(f, l - 0.62, l + 0.62, 0, 2.28, 0.15, '승강기', '사진 62의 5북 1층 승강기. 5호관 승강기는 이곳 한 대뿐인 것으로 확인했다. 움직이지 않는다.', 'A');
}
// ---- 화장실 문 (사진 80·81, 1층 144·145호 앞 사진): 스테인리스 틀에 외여닫이 문 한 짝. 문에 있던 로고는 넣지 않았다 ----
// o: { sex: 'm'|'w'|'x'(남녀를 확인하지 못해 빈 판)|null 벽 그림 표지, flag: 'm' 벽에서 튀어나온 표지, right: 표지를 문 오른쪽에, steel: 불투명한 문짝, title, body, g }
function person(g, x, y, s, c, sex) { g.fillStyle = c; g.beginPath(); g.arc(x, y - 0.4 * s, 0.1 * s, 0, 7); g.fill(); if (sex === 'w') { g.beginPath(); g.moveTo(x, y - 0.3 * s); g.lineTo(x + 0.2 * s, y + 0.14 * s); g.lineTo(x - 0.2 * s, y + 0.14 * s); g.fill(); } else g.fillRect(x - 0.13 * s, y - 0.28 * s, 0.26 * s, 0.4 * s); g.fillRect(x - 0.1 * s, y + 0.1 * s, 0.085 * s, 0.38 * s); g.fillRect(x + 0.015 * s, y + 0.1 * s, 0.085 * s, 0.38 * s); }
const restSign = {};
function restroom(f, l, o) {
  const N = { solid: false }, w = 0.46, top = 2.5, leaf = o.steel ? M.steelDull : M.satin || (M.satin = tiled([1.2, 2.6], [128, 256], (g, W, H) => { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#b9ae97'); q.addColorStop(0.5, '#a3977f'); q.addColorStop(1, '#8d826e'); g.fillStyle = q; g.fillRect(0, 0, W, H); }, 0.32, 93));
  for (const s of [-1, 1]) on(f, Math.min(l + s * w, l + s * (w + 0.06)), Math.max(l + s * w, l + s * (w + 0.06)), 0, top + 0.06, 0, 0.07, M.steel, N); on(f, l - w, l + w, top, top + 0.06, 0, 0.07, M.steel, N);
  on(f, l - w, l + w, 0.02, 2.0, 0, 0.03, leaf, N); on(f, l - w, l + w, 2.02, top, 0, 0.03, leaf, N); on(f, l - w, l + w, 0.02, 0.13, 0.03, 0.036, M.steelDull, N); on(f, l - w, l + w, 2.0, 2.02, 0, 0.02, M.dark, N); on(f, l + w - 0.17, l + w, 1.94, 2.08, 0.03, 0.05, M.steel, N);
  on(f, l - 0.36, l - 0.31, 0.92, 1.56, 0.06, 0.1, flat(0x4a2a20, 0.5), N); for (const y of [0.9, 1.54]) on(f, l - 0.362, l - 0.308, y, y + 0.05, 0.03, 0.102, M.steel, N); on(f, l - 0.37, l - 0.3, 1.63, 1.7, 0.03, 0.045, M.steel, N);
  const side = o.right ? 1 : -1, pic = (k, sex) => restSign[k] || (restSign[k] = dim(signTex(128, 160, (g) => { g.fillStyle = '#2b1d14'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#b98a5e'; g.fillRect(6, 6, 116, 148); if (sex !== 'x') person(g, 64, 78, 120, '#5a2f1c', sex); })));
  if (o.sex) { on(f, l + side * 0.72 - 0.075, l + side * 0.72 + 0.075, 1.46, 1.65, 0, 0.012, M.dark, N); panel(f, l + side * 0.72, 1.555, 0.014, 0.14, 0.175, pic(o.sex, o.sex)); }
  if (o.flag) { // 양면 표지: 벽에서 직각으로 나온다
    const [lx, lz, dx, dz] = DIRS[f.dir], q = l + side * 0.6, m = restSign.flag || (restSign.flag = dim(signTex(256, 240, (g) => { g.fillStyle = '#f2f4f0'; g.fillRect(0, 0, 256, 240); g.fillStyle = '#1f5da8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(150, 0); g.quadraticCurveTo(30, 40, 0, 170); g.fill(); person(g, 176, 120, 160, '#1f5da8', 'm'); g.fillStyle = '#2a2a2a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText('남자', 76, 200); })));
    const at = { x: f.x + lx * q + dx * 0.27, z: f.z + lz * q + dz * 0.27, y: f.y || 0 }, turn = { e: ['n', 's'], s: ['e', 'w'], w: ['s', 'n'], n: ['w', 'e'] }[f.dir]; on(f, q - 0.012, q + 0.012, 2.06, 2.36, 0.02, 0.44, M.white, N); for (const d of turn) panel({ ...at, dir: d }, 0, 2.21, 0.014, 0.32, 0.3, m);
  }
  const t = o.right ? 0.05 : -0.78; on(f, l + t, l + t + 0.6, 0, 0.007, 0.28, 0.58, M.yellow, N); info(f, l - w, l + w, 0, top, 0.15, o.title, o.body, o.g);
}
// 비스듬한 벽: 보이는 면은 하나, 충돌은 잘게 나눈 보이지 않는 막이
function diagWall(xa, za, xb, zb, h, y, mat, thick) {
  const L = Math.hypot(xb - xa, zb - za), m = new Mesh(new BoxGeometry(L, h, thick || 0.12), mat); m.position.set((xa + xb) / 2, y + h / 2, (za + zb) / 2); m.rotation.y = -Math.atan2(zb - za, xb - xa); scene.add(m); return { m, L };
}

// ---- 중앙 계단 (사진 43과 1~4층 도면): 가운데는 위로, 양옆은 아래로 ----
function centerStair(n) {
  const y = 0, z0 = -13, z1 = -16.6, z2 = -20.6, st = P.mid, N = { solid: false }, hi = HALF, top = STORY + 2.7, X = [95.4, 98.9, 99.8, 105.4, 106.3, 109.8], down = n === 1 ? '소강당과 지하 1층은 B1 월드에 따로 있습니다. 월드끼리는 아직 잇지 않았습니다.' : NOLINK;
  open(X[0], X[5], z0, z0); stairs('z', X[2], X[3], z1, z0, hi, y, 12, M.step, M.nose); floor(X[0], X[5], z2, z1, hi, st.floor); box(X[0], X[5], hi - 0.32, hi - 0.2, z2, z1, M.soffit, N);
  for (const [a, b, g] of [[X[0], X[1], X[1] + 0.12], [X[4], X[5], X[4] - 0.12]]) {
    stairs('z', a, b, z0, z1, y, y - HALF, 12, M.step, M.nose); floor(a, b, z2, z1, y - HALF, st.floor); limit(a, b, y - 1, y + 2.4, z0 - 0.35, z0 - 0.02, down); limit(a, b, hi, hi + 2.4, z1, z1 + 0.35, NOLINK);
    wedge('z', a, b, [[z1, hi - 0.3, hi], [z0, y + STORY - 0.3, y + STORY]], M.soffit, N); for (let i = 0; i < 12; i++) box(a, b, hi + 0.165 * i, hi + 0.165 * (i + 1), z1 + 0.3 * i, z1 + 0.3 * (i + 1), M.step, N);
    guard('z', g, z0 - 0.05, y, z1, hi); a === X[0] ? box(X[1], X[2], y - HALF - 0.2, y + 0.01, z1, z0, st.wall) : box(X[3], X[4], y - HALF - 0.2, y + 0.01, z1, z0, st.wall); guard('z', a === X[0] ? b + 0.03 : a - 0.03, z1, hi, z0 - 0.05, y + STORY); 
  }
  for (const [a, b] of [[X[1], X[2]], [X[3], X[4]]]) { box(a, b, y, y + 0.9, z0 - 0.12, z0, st.wall); block(a, b, y, y + 3, z1, z0); box(a, b, y - HALF - 0.2, hi - 0.32, z2, z1, st.wall); } // 계단 사이 좁은 틈
  box(X[0] - WT, X[0], -HALF - 0.2, top, z2, z0, st.wall); box(X[5], X[5] + WT, -HALF - 0.2, top, z2, z0, st.wall); box(X[0], X[5], -HALF - 0.2, top, z2 - WT, z2, st.wall); box(X[0], X[5], CEIL, top, z0, z0 + WT, st.wall); box(X[0], X[5], top, top + 0.05, z2, z0, M.ceil, N);
  const B = { x: 102.6, z: z2, dir: 's', y: hi }; n === 1 ? boardF(B, -3.2, 3.2, 1.0, 1.75) : barredWindow(B, -4.5, 4.5, 0.9, 2.6);
  lampAt(99, -18.6, top, true, hi + 2.4); lampAt(106, -18.6, top, true, hi + 2.4); mapArea(X[0], X[5], z2, z0, 'B', '중앙 계단');
}

// ---- 아트리움: 피난계획도 1~5층에 모두 그려진 긴 개구부. 다른 층은 보이는 만큼만 만든다 ----
const VS = -10.2, VN = -13.0;
function groundVoids(n) { // 1층 바닥의 두 개구부 (사진 52~55)
  const y = (1 - n) * STORY, low = y - 11 * 0.165, N = { solid: false }, S = n === 1 ? undefined : N, zs = VS - 0.09, zn = VN + 0.09, zc = (VS + VN) / 2;
  const tile = tiled([0.6, 0.6], [128, 128], (g, w, h, r) => { g.fillStyle = '#77756c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { const v = 206 + r() * 22; g.fillStyle = `rgb(${v},${v},${v - 7})`; g.fillRect(i * 32 + 1, k * 32 + 1, 30, 30); } }, 0.45, 51);
  const wood = tiled([1.2, 0.3], [256, 64], (g, w, h, r) => { g.fillStyle = '#a8662e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 80; i++) { g.fillStyle = r() > 0.5 ? 'rgba(70,30,8,.14)' : 'rgba(240,180,110,.12)'; g.fillRect(r() * w, r() * h, 40 + r() * 100, 1 + r()); } }, 0.42, 53);
  // 서쪽: 안전망 → 흰 평판
  box(66, 87, low - 0.2, low, VN, VS, tile, S); for (const [a, b] of [[VN, zn], [zs, VS]]) box(66, 87, low, y - 0.3, a, b, M.wallWarm, S);
  box(73.8, 87, y - 0.14, y - 0.1, zn, zs, flat(0xe6e8e4, 0.55), S); for (let x = 73.8; x < 87; x += 1.2) box(x - 0.008, x + 0.008, y - 0.1, y - 0.097, zn, zs, M.dark, N); netPlane(66, 73.8, zn, zs, y - 0.12);
  // 동쪽: 나무 계단과 아래층 사물함
  if (n === 1) { stairs('x', zn, zs, 117, 120.3, 0, low, 11, wood); floor(120.3, 138.6, zn, zs, low, tile); } else { box(120.3, 138.6, low - 0.2, low, zn, zs, tile, N); for (let i = 0; i < 11; i++) box(117 + 0.3 * i, 117.3 + 0.3 * i, low, y - 0.165 * (i + 1) + 0.0, zn, zs, wood, N); }
  for (const [a, b] of [[VN, zn], [zs, VS]]) box(117, 138.6, low - 0.2, y - 0.3, a, b, M.wallWarm, S); box(116.88, 117, low - 0.2, y - 0.2, VN, VS, M.wallWarm, S);
  const strip = flat(0x54564f, 0.85); for (let i = 1; i < 11; i++) box(117 + i * 0.3 - 0.13, 117 + i * 0.3 - 0.03, y - i * 0.165, y - i * 0.165 + 0.005, zn + 0.03, zs - 0.03, strip, N);
  if (n === 1) {
    const L = { x: 0, z: zn, dir: 's', y: low }, R = { x: 0, z: zs, dir: 'n', y: low };
    for (const s of [zn + 0.2, zs - 0.2]) rail([[116.7, 0.86, s], [117, 0.86, s], [120.3, low + 0.86, s], [120.7, low + 0.86, s]], 0.024);
    vending(L, 121.5, flat(0xdcdedd, 0.5), 1); vending(R, -121.5, flat(0x1f3f92, 0.5), 1);
    for (let i = 0; i < 4; i++) { lockers(L, 122.6 + i * 4, 12, { rows: 4, h: 1.5, key: 'deep', css: '#3c7d4e', body: 0xd9dbd6, d: 0.42 }); lockers(R, -(122.6 + i * 4) - 3.6, 12, { rows: 4, h: i % 2 ? 1.5 : 1.62, key: i % 2 ? 'deep' : 'pale', css: i % 2 ? '#3c7d4e' : '#a9b3ae', body: 0xc9ccc8, d: 0.42 }); }
    infos.push({ x0: 73.8, x1: 87, y0: -0.2, y1: -0.05, z0: VN, z1: VS, title: '흰 평판 덮개', body: '사진 53·54에 보인다. 아래층 천장인지 개구부 덮개인지는 미확인이라 보이는 면만 만들었다.', grade: 'C' }, { x0: 66, x1: 73.8, y0: -0.2, y1: -0.05, z0: VN, z1: VS, title: '안전망과 아래층', body: '사진 52에서 망 아래로 바닥이 보인다. 그 바닥으로 가는 길은 미확인이다.', grade: 'C' });
    mapArea(66, 87, VN, VS, 'A', '안전망 · 흰 평판'); mapArea(117, 138.6, VN, VS, 'A', '나무 계단 · 아래층 사물함');
  }
}
let netMap;
function netPlane(x0, x1, z0, z1, y) {
  netMap = netMap || canvasTex(128, 128, (g) => { g.strokeStyle = 'rgba(214,214,206,.95)'; g.lineWidth = 3; for (const q of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 64, 128); g.moveTo(q + 64, 0); g.lineTo(q, 128); g.stroke(); } }, [1, 1]);
  const t = netMap.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 0.22, (z1 - z0) / 0.3); const m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), new MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.08, depthWrite: false, side: DoubleSide, roughness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m);
}
function atrium(n, x0, x1, openEnds) {
  const N = { solid: false }, F = 5, bot = (1 - n) * STORY - 2, top = (F - n) * STORY + STORY, side = [[VS, 1, -7.2, 'n'], [VN, -1, -14.9, 's']];
  for (let L = 1; L <= F; L++) {
    const y = (L - n) * STORY, here = L === n;
    for (const [c, s, wall, dir] of side) {
      const a = Math.min(c, c - s * 0.18), b = Math.max(c, c - s * 0.18), w0 = Math.min(c, wall), w1 = Math.max(c, wall);
      box(x0, x1, y + CEIL, y + STORY - 0.35, a, b, M.wallWarm, N); // 층과 층 사이 띠
      if (here) continue;
      box(x0, x1, y - 0.35, y + 0.5, a, b, M.wallWarm, N); for (const [h, r] of [[1.06, 0.03], [0.76, 0.026]]) box(x0, x1, y + h - r, y + h + r, (a + b) / 2 - r, (a + b) / 2 + r, M.steel, N);
      for (let x = x0 + 0.9; x < x1; x += 1.8) { posts.push({ p: [x, y + 0.78, (a + b) / 2] }); balls.push({ p: [x, y + 1.06, (a + b) / 2] }); }
      box(x0, x1, y - 0.2, y, w0, w1, M.floor, N); box(x0, x1, y + CEIL, y + CEIL + 0.04, w0, w1, M.ceil, N); box(x0, x1, y, y + CEIL, s > 0 ? wall : wall - 0.1, s > 0 ? wall + 0.1 : wall, M.wall, N);
      const f = { x: 0, z: wall, dir, y }, q = dir === 's' ? 1 : -1; let i = 0; for (let x = x0 + 1.8; x < x1 - 1; x += 3.6, i++) { const l = q * x; on(f, l - 0.52, l + 0.52, 0, 2.53, 0, 0.05, P.mid.frame, N); on(f, l - 0.46, l + 0.46, 0, 2.05, 0.05, 0.06, P.mid.leaf[i % 2], N); on(f, l - 0.46, l + 0.46, 2.11, 2.47, 0.05, 0.06, M.glassDark, N); lamp(x, (w0 + w1) / 2, y + CEIL, true); }
    }
  }
  for (const [x, d, op] of [[x0, -1, openEnds[0]], [x1, 1, openEnds[1]]]) {
    const a = Math.min(x, x + d * 0.1), b = Math.max(x, x + d * 0.1); box(a, b, bot, -0.35, -14.9, -7.2, M.wall, N); box(a, b, CEIL + 0.06, top, -14.9, -7.2, M.wall, N);
    if (op === 'rail') voidRail('z', x, VN, VS, 0); else if (op === 'wall') box(a, b, -0.4, CEIL + 0.1, VN, VS, M.wall);
  }
  voidRail('x', VS - 0.09, x0, x1, 0); voidRail('x', VN + 0.09, x0, x1, 0); open(x0, x1, VS, VS); open(x0, x1, VN, VN); open(x0, x0, VN, VS); open(x1, x1, VN, VS);
  box(x0, x1, top, top + 0.02, -15, -7.2, M.skyGlow || (M.skyGlow = glow(0xdfe6e6)), N);
  for (let x = x0 + 3; x < x1; x += 7.2) lampSpots.push([x, 3.4, (VS + VN) / 2]);
  if (n > 1) { mapArea(x0, x1, VN, VS, 'B', '아트리움 (아래가 보임)'); infos.push({ x0, x1, y0: -0.3, y1: 0.45, z0: VN + 0.02, z1: VS - 0.02, title: '아트리움', body: '1~5층 피난계획도에 같은 자리의 긴 개구부가 그려져 있다. 난간과 색은 1층 사진 52~55를 따랐고, 다른 층의 모습은 모식이다.', grade: 'B' }); }
}

// ---- 5남 공통 골격 (1~4층 피난계획도의 같은 자리) ----
// 열어 둔 두 짝 문. axis 방향의 s 자리에 문틀이 서고, 가로 c0~c1 벽 가운데 o0~o1이 트인다. sw: 문짝이 열린 쪽(±1)
function swingDoors(axis, s, c0, c1, o0, o1, sw, o) {
  const A = AX(axis), st = P[o.st || 'seo'], mat = o.mat || M.fireDoor || (M.fireDoor = flat(0x67787e, 0.5, 0.15)), N = { solid: false }, t = 0.06, h = 2.12, w = (o1 - o0) / 2 - 0.02;
  A.box(s - t, s + t, c0, o0, 0, CEIL, st.wall); A.box(s - t, s + t, o1, c1, 0, CEIL, st.wall); A.box(s - t, s + t, o0, o1, h + 0.06, CEIL, st.wall);
  A.box(s - t - 0.02, s + t + 0.02, o0 - 0.06, o0, 0, h + 0.06, mat, N); A.box(s - t - 0.02, s + t + 0.02, o1, o1 + 0.06, 0, h + 0.06, mat, N); A.box(s - t - 0.02, s + t + 0.02, o0 - 0.06, o1 + 0.06, h, h + 0.08, mat, N);
  for (const [c, q] of [[o0, -1], [o1, 1]]) { A.box(s + sw * t, s + sw * (t + w), c, c + q * 0.05, 0.02, h - 0.02, mat); A.box(s + sw * (t + w - 0.12), s + sw * (t + w - 0.06), c - q * 0.05, c, 0.95, 1.1, M.steel, N); }
  const x = axis === 'x', m = (o0 + o1) / 2, r = (o1 - o0) / 2; info(x ? { x: s - t, z: m, dir: 'w' } : { x: m, z: s + t, dir: 's' }, -r, r, h - 0.1, CEIL - 0.05, 0.1, o.title, o.body, o.g || 'B');
}
const seq = (names, x, w) => names.map((q, i) => [q, x + w * i, x + w * (i + 1)]);
// d: { n: 층, ws, wn: 서쪽 복도 남·북 방, s1, s2: 가운데 남쪽, n2: 동쪽 아트리움 북쪽, use }
function namCenter(d) {
  const n = d.n, W = 'mid', H = n * 100;
  walk(58.2, 66, -13, -7.2, W); walk(48.6, 88.9, -14.9, -13, W); walk(66, 87, VS, -7.2, W, { g: n === 1 ? 'A' : 'B', t: `${n}층 복도` }); walk(87, 88.9, -13, -7.2, W);
  walk(88.9, 115.4, -13, -7.2, W, { t: '중앙 계단 앞' }); walk(115.4, 117, -14.9, -7.2, W); walk(117, 138.6, -14.9, VN, W, { g: n === 1 ? 'A' : 'B', t: `${n}층 복도` }); walk(117, 138.6, VS, -7.2, W, { t: `${n}층 복도` });
  rooms(W, 'n', -7.2, 7.2, d.s1); rooms(W, 'n', -7.2, 7.2, d.s2);
  rooms(W, 's', -14.9, 6.5, seq([72, 71, 70, 69, 68, 67, 66, 65, 64, 63, 62].map((q) => `${H + q}`), 48.6, 3.6).concat(d.n2));
  rooms(W, 's', -13, 8.4, [[`${H + 61}`, 88.9, 95.4, { at: [91.2] }], [`${H + 57}`, 109.8, 115.4, { at: [112.6] }]]);
  atrium(n, 66, 87, ['rail', 'rail']); atrium(n, 117, 138.6, [n === 1 ? 'stair' : 'rail', 'wall']); groundVoids(n); centerStair(n);
  for (const x of [110.6, 113.6]) box(x - 0.22, x + 0.22, 0, CEIL, -10.5, -10.06, P.mid.wall);
  const Ns = { x: 0, z: -14.9, dir: 's' }, Sn = { x: 0, z: -7.2, dir: 'n' };
  hydrant(Ns, 70.2); bell(Ns, 70.2, 2.1); hydrant(Ns, 120.6); hydrant(Sn, -84.6); for (const x of [59.9, 91.2]) extF(Sn, -x + 0.15); extF(Sn, -116.8);
  lampRow('x', 59.4, 66, -10, 3.3); lampRow('x', 49, 88, -13.95, 3.6); lampRow('x', 66, 88.2, -8.7, 3.6); lampRow('x', 89, 116, -8.9, 4.5); lampRow('x', 91, 115, -11.6, 6); lampRow('x', 117, 138.6, -13.95, 3.6); lampRow('x', 117, 138.6, -8.7, 3.6);
}
function namEast(d) { // 동쪽 계단과 5동으로 꺾이는 홀
  stairwell(145.3, -13, 'e', 5.6, { up: 'r', dn: 'l', st: 'east', mark: null }); open(145.3, 145.3, -13, -7.4); mapArea(145.3, 150.6, -13, -7.4, d.n === 1 ? 'A' : 'B', '동쪽 계단');
  lampRow('x', 138.6, 145.3, -9.2, 3.2); lampF(142, -12.2, true); extF({ x: 145.3, z: 0, dir: 'w' }, -13.4);
}
// 서쪽 복도와 화장실 앞 홀 (2~4층). 1층은 달라서 floor-1f-v02.js에 따로 있다.
const REST = { // 층마다 화장실 자리의 근거가 다르다
  2: { w: ['270호 자리 · 화장실', '사진 80의 문. 피난계획도의 270 자리이고, 3층 도면에는 같은 자리가 여자화장실로 적혀 있다. 2층 표지의 남녀는 사진이 작아 확정하지 못했다. 문에 있는 로고는 넣지 않았다.', 'A'], m: ['247호 자리 · 남자화장실', '사진 81의 방화문 안쪽 오른쪽에 남자화장실 표지가 보인다. 피난계획도의 247 자리다. 문 모양은 사진 80을 따른 모식이다.', 'A'], c: 'A' },
  3: { w: ['370호 자리 · 여자화장실', '5서 3층 평면도(2005)에 여자화장실, "370 : W.C"로 적혀 있다. 3층 사진은 없어서 문 모양은 2층 사진 80을 따른 모식이다.', 'B'], m: ['347호 자리 · 남자화장실', '3층 도면 두 장에 남자화장실로 그려져 있다. 피난계획도에서는 347 자리다. 문 모양은 2층을 따른 모식이다.', 'B'], c: 'B' },
  4: { w: ['470호 자리 · 화장실로 보임', '3층 도면에서 같은 자리가 여자화장실이다. 4층은 사진도 치수 도면도 없어 확인하지 못했다. 문 모양은 2층을 따른 모식이다.', 'C'], m: ['442호 자리 · 화장실로 보임', '3층 도면에서 같은 자리가 남자화장실이다. 4층은 사진도 치수 도면도 없어 확인하지 못했다. 문 모양은 2층을 따른 모식이다.', 'C'], c: 'C' },
};
function namWest(d) {
  const n = d.n, W = 'nam', N = { solid: false }, g = n === 2 ? 'A' : 'B', T = REST[n];
  walk(RX, 43.2, NZ, SZ, W, { g, t: `${n}층 복도` }); walk(43.2, 44.2, -12.88, -7.8, W); walk(RX, LE, LN, NZ, W, { t: '계단 앞' }); walk(1.1, 6.1, -18.4, LN, W); walk(RX, HE, CZ, LN, W); walk(HX, HE, FD, CZ, W, { g }); walk(HX, HE, HS, FD, 'mint', { g, t: '화장실 앞 홀' }); walk(HX, 6.1, HN, HS, 'mint', { g });
  if (!d.ownSeo) { walk(WX, EX, d.seoEnd, HN, 'seo', { g, t: `5서 ${n}층 복도` }); swingDoors('z', HN, WX, EX, 2.67, 4.95, 1, { title: '5서 복도 입구의 방화문', body: `5남 ${n}층 피난계획도${n === 2 ? '와 5서 2층 피난계획도' : ''}에 두 짝 문으로 그려져 있다. 색과 열린 정도는 모식이다.` }); }
  swingDoors('z', LN, 1.1, 6.1, 2.38, 4.63, -1, { mat: P.nam.frame, st: 'nam', title: '서쪽 계단 앞 쌍여닫이문', body: { 2: '5남·5서 2층 피난계획도에 그려져 있다. 위치와 폭은 3층 공사도면을 따랐다.', 3: '5남 3층 공사도면과 5서 3층 평면도에 그려져 있다.', 4: '4층 피난계획도에는 현 위치 표시에 가려 문짝 한쪽만 보인다. 위치와 폭은 3층 공사도면을 따랐다.' }[n] + ' 문 모양은 모식이다.', g: n === 4 ? 'C' : 'B' });
  rooms(W, 'n', SZ, 9.15, d.ws); rooms(W, 's', NZ, 8.7, d.wn);
  cross({ axis: 'x', a: 44.2, b: 58.2, c0: -12.88, c1: -7.8, y: 0, dn: 'lo', st: W, win: ['hi'], note: '1층 안내판은 이 계단이 X자로 엇갈려 같은 층으로 가려면 올라갔다 내려가거나 내려갔다 올라가라고 알려 준다. 도면의 계단 자리도 같다. 단 수·높이·창은 모식이다.' });
  open(58.2, 58.2, -13, -7.2); box(58.08, 58.2, 0, CEIL, -7.8, -7.2, P.mid.wall);
  cross({ axis: 'z', a: HS, b: -18.4, c0: 1.1, c1: 6.1, y: 0, dn: 'lo', st: W, run: 3.3 });
  // 화장실 두 곳과 그 사이의 뚫린 자리 (도면 표기 OPEN). 승강기는 없다.
  const Ww = { x: HX, z: 0, dir: 'e' }; restroom(Ww, 28.05, { sex: n === 4 ? null : n === 3 ? 'w' : 'x', title: T.w[0], body: T.w[1], g: T.w[2] }); restroom(Ww, 21.13, { flag: n < 4, right: true, title: T.m[0], body: T.m[1], g: T.m[2] });
  mapArea(-7.2, HX, HN, HS, 'C', '화장실'); mapArea(-7.2, HX, HS, FD, 'C', 'OPEN'); mapArea(-7.2, HX, FD, -17.37, 'C', '화장실'); mapArea(HX, RX, CZ, -17.37, 'C', '');
  if (n < 4) for (const [a, b] of [[22.2, 23.6], [25.1, 26.4]]) sashWindow(Ww, a, b, 0.95, 2.35);
  doorway(-2.83, CZ, 'n', { st: W, title: '번호 없는 문', leaf: flat(0x8f8672, 0.6), transom: false, g: T.c, body: n === 2 ? '사진 81에서 남자화장실 바로 앞에 보이는 문. 도면에도 있다. 용도는 미확인이다.' : '3층 도면에서 남자화장실 바로 앞에 있는 문. 용도는 미확인이고 문 모양은 2층 사진 81을 따른 모식이다.' });
  // 열어 둔 방화문 (사진 81). 트인 폭은 도면에서 2.3m
  box(-1.02, HE, 0, CEIL, FD - 0.1, FD + 0.1, P.mint.wall); box(HX, HE, 2.2, CEIL, FD - 0.1, FD + 0.1, P.mint.wall);
  for (const [x, s] of [[-3.32, 1], [-1.02, -1]]) { box(s > 0 ? HX : x, s > 0 ? x : x + 0.02, 0, 2.2, FD - 0.1, FD + 0.1, P.mint.frame); box(Math.min(x, x + s * 0.06), Math.max(x, x + s * 0.06), 0.02, 2.12, FD - 1.2, FD - 0.1, P.mint.leaf[0]); }
  if (n === 2) { vending({ x: 0, z: HN, dir: 's' }, -2.98, flat(0xdcdedd, 0.5), 0.95); extF(Ww, 26.75); }
  lampRow('x', 1.8, 43.2, -10.8, 3.6); lampF(-1.1, -17.6, false); lampF(-1.8, -20.6, false); lampF(-1.8, -24.2, false); lampF(-1.2, -28.5, true); lampF(3.6, -14.2, true); lampF(3.6, -17.2, true); lampF(3.8, -28.5, true);
  extF({ x: 0, z: SZ, dir: 'n' }, -28.8 + 0.25); hydrant({ x: 0, z: NZ, dir: 's' }, 25.2); if (n !== 2 && !d.ownSeo) limit(WX, EX, 0, 2.4, d.seoEnd - 0.4, d.seoEnd + 0.35, d.seoWhy || '이 너머의 도면이 없어 만들지 않았습니다.');
}
function eastHall(d) { // 2~4층: 5동으로 이어지는 복도의 앞부분
  const n = d.n; walk(138.6, d.hx, d.hz, -7.2, 'east', { t: '동쪽 홀' }); walk(137.6, 141, d.end, d.hz, 'dong', { t: `5동 ${n}층 복도` }); rooms('dong', 'w', 141, 9, d.e); rooms('dong', 'e', 137.6, 8.9, d.w); if (d.he) rooms('dong', 'w', d.hx, 6, d.he);
  if (d.hx < 145.3) walk(d.hx, 145.3, -13, -7.2, 'east'); limit(137.6, 141, 0, 2.4, d.end - 0.4, d.end + 0.35, `5동 ${n}층은 도면이 이 앞까지만 있어 만들지 않았습니다.`); lampRow('z', d.end, d.hz, 139.3, 3.6); lampRow('z', d.hz, -13, 141.5, 4);
}

// ---- 북서 모서리 홀 (5서 2층 사진 74·75, 5북 1층 도면의 같은 자리) ----
function nwHall(st, photo) {
  const N = { solid: false }, g = photo ? 'A' : 'B'; walk(WX, 10.8, -116.8, -109.5, st, { g, t: photo ? '휴게 홀' : '북서 홀' }); walk(10.8, 14.1, -116.8, -113.9, st, { g }); walk(WX, 6.7, -109.5, -106.1, st, { g });
  flight('z', 10.92, 14.1, -113.9, 1, true, 0, { st, low: 'lo', run: 4.2, land: 3.4 }); flight('x', -109.38, -106.1, 6.7, 1, false, 0, { st, run: 4, land: 0.05 }); box(6.7, 10.8, CEIL, CEIL + 0.3, -109.5, -106.1, M.soffit, N); box(6.7, 10.8, 0, CEIL + 0.2, -109.5, -109.38, P[st].wall);
  open(10.8, 10.8, -113.9, -109.5); open(10.8, 10.92, -113.9, -113.9); box(10.79, 10.93, -0.06, -0.002, -113.9, -109.5, P[st].floor, N);
  // 비스듬한 창 (사진 75)
  const [xa, za, xb, zb] = [WX, -112.4, 7.6, -116.8]; diagWall(xa, za, xb, zb, 0.9, 0, P[st].wall); diagWall(xa, za, xb, zb, CEIL - 2.42, 2.42, P[st].wall); const { L } = diagWall(xa, za, xb, zb, 1.52, 0.9, M.sky, 0.03), n = 26;
  const ux = (xb - xa) / L, uz = (zb - za) / L, ry = -Math.atan2(zb - za, xb - xa), B = []; for (let i = 0; i <= n; i++) B.push({ p: [xa + ux * L * i / n, 1.66, za + uz * L * i / n], r: [0, ry, 0], s: [i % 4 ? 0.016 : 0.05, 1.52, 0.06] }); for (const y of [0.92, 1.65, 2.4]) B.push({ p: [(xa + xb) / 2, y, (za + zb) / 2], r: [0, ry, 0], s: [L, 0.05, 0.07] }); inst(new BoxGeometry(1, 1, 1), M.dark, B);
  for (let i = 0; i < 26; i++) { const x = xa + (xb - xa) * i / 26, z = za + (zb - za) * (i + 1) / 26; block(xa - 0.1, x + 0.2, 0, 2.6, Math.min(z, z + 0.17), z + 0.17); }
  for (const [x, z] of [[4.2, -108], [6.5, -111.5], [9.6, -115.3], [12.4, -115.3], [4.2, -111.2]]) lampF(x, z, true);
  if (!photo) return;
  roundTable(8.2, -111.6, 0); on({ x: 10.8, z: -111.7, dir: 'w' }, -1.5, 1.5, 0.36, 0.44, 0.02, 0.5, M.black); for (const l of [-1.3, 1.3]) on({ x: 10.8, z: -111.7, dir: 'w' }, l - 0.03, l + 0.03, 0, 0.36, 0.06, 0.46, M.bar, N);
  boardF({ x: WX, z: -108.6, dir: 'e' }, -1.5, 1.5, 1.0, 2.1); const V = { x: 7.9, z: -116.8, dir: 's' }; vending(V, 0.6, flat(0xdfe2e0, 0.5), 1); vending(V, 1.65, flat(0xf0f1ee, 0.5), 1); coffee(V, 2.85); box(7.6, 7.75, 0.0, 0.006, -115.6, -115.2, M.yellow, N);
}

// 남쪽 정문 홀 위의 뚫린 자리 (도면 표기 OPEN)
function frontVoid(n) {
  const N = { solid: false }, y = (1 - n) * STORY; open(95.4, 109.8, -7.2, -7.2); voidRail('x', -7.11, 95.4, 109.8, 0); box(95.4, 109.8, y - 0.02, y, -7.2, -1.8, P.mid.floor, N); box(95.3, 95.4, y, 2 * STORY, -7.2, -1.8, M.wall, N); box(109.8, 109.9, y, 2 * STORY, -7.2, -1.8, M.wall, N);
  box(95.4, 109.8, y, y + 3.2, -1.8, -1.7, M.wall, N); box(95.4, 109.8, STORY * (3 - n) + 2.6, STORY * (3 - n) + 2.65, -7.2, -1.6, M.ceil, N); box(95.4, 109.8, y + CEIL, -0.35, -7.2, -7.1, M.wall, N); box(95.4, 109.8, CEIL, STORY * (3 - n) + 2.6, -7.2, -7.1, M.wall, N);
  const f = { x: 102.6, z: -1.7, dir: 'n' }; box(95.4, 109.8, y + 3.2, STORY * (3 - n) + 2.6, -1.68, -1.66, M.sky, N); for (let x = 95.4; x <= 109.9; x += 1.2) box(x - 0.04, x + 0.04, y + 3.2, STORY * (3 - n) + 2.6, -1.78, -1.68, M.alu, N); for (let h = y + 3.2; h < STORY * (3 - n) + 2.6; h += 1.3) box(95.4, 109.8, h - 0.03, h + 0.03, -1.77, -1.69, M.alu, N);
  info(f, -7, 7, -0.6, 2.2, 0.3, '뚫린 공간 (OPEN)', '도면에 OPEN으로 적힌 자리다. 1층 중앙 홀 위로 뚫린 곳으로 보고 만들었다. 유리벽 모양은 모식이다.', 'B'); mapArea(95.4, 109.8, -7.2, -1.8, 'B', 'OPEN');
}
