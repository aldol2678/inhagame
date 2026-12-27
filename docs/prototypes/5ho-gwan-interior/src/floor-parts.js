// ================= 5호관 층 부품: X자 계단 · 중앙 계단 · 아트리움 · 북서 홀 · 5남 공통 골격 =================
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
  info(f, l - 0.62, l + 0.62, 0, 2.28, 0.15, '승강기', '사진과 도면에 보이는 승강기. 움직이지 않는다.', 'A');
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
// 서쪽 복도 (2~4층). 1층은 층이 달라 floor-1f.js에 따로 있다.
function namWest(d) {
  const n = d.n, W = 'nam';
  walk(-1.9, 43.2, -12.6, -9, W, { g: n === 2 ? 'A' : 'B', t: `${n}층 복도` }); walk(43.2, 44.2, -12.6, -7.8, W); walk(1.6, 7.2, -17.9, -12.6, W, { t: '계단 앞' }); walk(-1.9, 1.6, -21.6, -12.6, W); walk(-1.9, 1.6, -26.8, -21.6, 'mint', { g: n === 2 ? 'A' : 'B', t: '승강기 홀' }); walk(-1.9, 6, -30, -26.8, 'mint', { g: n === 2 ? 'A' : 'B' });
  walk(2.4, 6, d.seoEnd, -30, n === 2 ? 'seo' : 'seo', { g: n === 2 ? 'A' : 'B', t: `5서 ${n}층 복도` });
  rooms(W, 'n', -9, 9, d.ws); rooms(W, 's', -12.6, 9, d.wn);
  cross({ axis: 'x', a: 44.2, b: 58.2, c0: -12.88, c1: -7.8, y: 0, dn: 'lo', st: W, win: ['hi'], note: '1층 안내판은 이 계단이 X자로 엇갈려 같은 층으로 가려면 올라갔다 내려가거나 내려갔다 올라가라고 알려 준다. 도면의 계단 자리도 같다. 단 수·높이·창은 모식이다.' });
  open(58.2, 58.2, -13, -7.2); box(58.08, 58.2, 0, CEIL, -7.8, -7.2, P.mid.wall);
  cross({ axis: 'z', a: -26.8, b: -17.9, c0: 1.72, c1: 6.7, y: 0, dn: 'lo', st: W, run: 3.3 });
  const E = { x: 1.6, z: 0, dir: 'w' }; elevator(E, -20.2, `${n}F`); box(7.2, 7.32, 0, CEIL, -26.9, -17.9, P.nam.wall);
  // 열어 둔 방화문 (사진 80~82)
  for (const x of [-1.9, 1.6]) { const s = x < 0 ? 1 : -1; box(x, x + s * 0.12, 0, 2.2, -21.7, -21.5, P.mint.frame); box(x + (s > 0 ? 0.02 : -0.07), x + (s > 0 ? 0.07 : -0.02), 0.02, 2.12, -22.7, -21.7, P.mint.leaf[0]); } box(-1.9, 1.6, 2.2, CEIL, -21.7, -21.5, P.mint.wall);
  const Ww = { x: -1.9, z: 0, dir: 'e' }; if (n === 2) { sashWindow(Ww, 23.2, 24.8, 0.95, 2.35); sashWindow(Ww, 25.3, 26.5, 0.95, 2.35); vending({ x: 1.6, z: 0, dir: 'w' }, -25.6, flat(0xdcdedd, 0.5), 0.95); }
  lampRow('x', 1.8, 43.2, -10.8, 3.6); lampRow('z', -21, -13, -0.15, 3.6); lampRow('z', -29.4, -22, -0.15, 3.6); lampF(4.3, -15, true); lampF(4, -28.6, true);
  const S = { x: 0, z: -9, dir: 'n' }; extF(S, -28.8 + 0.25); hydrant({ x: 0, z: -12.6, dir: 's' }, 25.2); if (n !== 2) limit(2.4, 6, 0, 2.4, d.seoEnd - 0.4, d.seoEnd + 0.35, d.seoWhy || '이 너머의 도면이 없어 만들지 않았습니다.');
}
function eastHall(d) { // 2~4층: 5동으로 이어지는 복도의 앞부분
  const n = d.n; walk(138.6, d.hx, d.hz, -7.2, 'east', { t: '동쪽 홀' }); walk(137.6, 141, d.end, d.hz, 'dong', { t: `5동 ${n}층 복도` }); rooms('dong', 'w', 141, 9, d.e); rooms('dong', 'e', 137.6, 8.9, d.w); if (d.he) rooms('dong', 'w', d.hx, 6, d.he);
  if (d.hx < 145.3) walk(d.hx, 145.3, -13, -7.2, 'east'); limit(137.6, 141, 0, 2.4, d.end - 0.4, d.end + 0.35, `5동 ${n}층은 도면이 이 앞까지만 있어 만들지 않았습니다.`); lampRow('z', d.end, d.hz, 139.3, 3.6); lampRow('z', d.hz, -13, 141.5, 4);
}

// ---- 북서 모서리 홀 (5서 2층 사진 74·75, 5북 1층 도면의 같은 자리) ----
function nwHall(st, photo) {
  const N = { solid: false }, g = photo ? 'A' : 'B'; walk(2.4, 10.8, -116.8, -109.5, st, { g, t: photo ? '휴게 홀' : '북서 홀' }); walk(10.8, 14.1, -116.8, -113.9, st, { g }); walk(2.4, 6.7, -109.5, -106.1, st, { g });
  flight('z', 10.92, 14.1, -113.9, 1, true, 0, { st, low: 'lo', run: 4.2, land: 3.4 }); flight('x', -109.38, -106.1, 6.7, 1, false, 0, { st, run: 4, land: 0.05 }); box(6.7, 10.8, CEIL, CEIL + 0.3, -109.5, -106.1, M.soffit, N); box(6.7, 10.8, 0, CEIL + 0.2, -109.5, -109.38, P[st].wall);
  open(10.8, 10.8, -113.9, -109.5); open(10.8, 10.92, -113.9, -113.9); box(10.79, 10.93, -0.06, -0.002, -113.9, -109.5, P[st].floor, N);
  // 비스듬한 창 (사진 75)
  const [xa, za, xb, zb] = [2.4, -112.4, 7.6, -116.8]; diagWall(xa, za, xb, zb, 0.9, 0, P[st].wall); diagWall(xa, za, xb, zb, CEIL - 2.42, 2.42, P[st].wall); const { L } = diagWall(xa, za, xb, zb, 1.52, 0.9, M.sky, 0.03), n = 26;
  const ux = (xb - xa) / L, uz = (zb - za) / L, ry = -Math.atan2(zb - za, xb - xa), B = []; for (let i = 0; i <= n; i++) B.push({ p: [xa + ux * L * i / n, 1.66, za + uz * L * i / n], r: [0, ry, 0], s: [i % 4 ? 0.016 : 0.05, 1.52, 0.06] }); for (const y of [0.92, 1.65, 2.4]) B.push({ p: [(xa + xb) / 2, y, (za + zb) / 2], r: [0, ry, 0], s: [L, 0.05, 0.07] }); inst(new BoxGeometry(1, 1, 1), M.dark, B);
  for (let i = 0; i < 26; i++) { const x = xa + (xb - xa) * i / 26, z = za + (zb - za) * (i + 1) / 26; block(xa - 0.1, x + 0.2, 0, 2.6, Math.min(z, z + 0.17), z + 0.17); }
  for (const [x, z] of [[4.2, -108], [6.5, -111.5], [9.6, -115.3], [12.4, -115.3], [4.2, -111.2]]) lampF(x, z, true);
  if (!photo) return;
  roundTable(8.2, -111.6, 0); on({ x: 10.8, z: -111.7, dir: 'w' }, -1.5, 1.5, 0.36, 0.44, 0.02, 0.5, M.black); for (const l of [-1.3, 1.3]) on({ x: 10.8, z: -111.7, dir: 'w' }, l - 0.03, l + 0.03, 0, 0.36, 0.06, 0.46, M.bar, N);
  boardF({ x: 2.4, z: -108.6, dir: 'e' }, -1.5, 1.5, 1.0, 2.1); const V = { x: 7.9, z: -116.8, dir: 's' }; vending(V, 0.6, flat(0xdfe2e0, 0.5), 1); vending(V, 1.65, flat(0xf0f1ee, 0.5), 1); coffee(V, 2.85); box(7.6, 7.75, 0.0, 0.006, -115.6, -115.2, M.yellow, N);
}

// 남쪽 정문 홀 위의 뚫린 자리 (도면 표기 OPEN)
function frontVoid(n) {
  const N = { solid: false }, y = (1 - n) * STORY; open(95.4, 109.8, -7.2, -7.2); voidRail('x', -7.11, 95.4, 109.8, 0); box(95.4, 109.8, y - 0.02, y, -7.2, -1.8, P.mid.floor, N); box(95.3, 95.4, y, 2 * STORY, -7.2, -1.8, M.wall, N); box(109.8, 109.9, y, 2 * STORY, -7.2, -1.8, M.wall, N);
  box(95.4, 109.8, y, y + 3.2, -1.8, -1.7, M.wall, N); box(95.4, 109.8, STORY * (3 - n) + 2.6, STORY * (3 - n) + 2.65, -7.2, -1.6, M.ceil, N); box(95.4, 109.8, y + CEIL, -0.35, -7.2, -7.1, M.wall, N); box(95.4, 109.8, CEIL, STORY * (3 - n) + 2.6, -7.2, -7.1, M.wall, N);
  const f = { x: 102.6, z: -1.7, dir: 'n' }; box(95.4, 109.8, y + 3.2, STORY * (3 - n) + 2.6, -1.68, -1.66, M.sky, N); for (let x = 95.4; x <= 109.9; x += 1.2) box(x - 0.04, x + 0.04, y + 3.2, STORY * (3 - n) + 2.6, -1.78, -1.68, M.alu, N); for (let h = y + 3.2; h < STORY * (3 - n) + 2.6; h += 1.3) box(95.4, 109.8, h - 0.03, h + 0.03, -1.77, -1.69, M.alu, N);
  info(f, -7, 7, -0.6, 2.2, 0.3, '뚫린 공간 (OPEN)', '도면에 OPEN으로 적힌 자리다. 1층 중앙 홀 위로 뚫린 곳으로 보고 만들었다. 유리벽 모양은 모식이다.', 'B'); mapArea(95.4, 109.8, -7.2, -1.8, 'B', 'OPEN');
}
