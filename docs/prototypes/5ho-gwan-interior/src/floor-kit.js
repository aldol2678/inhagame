// ================= 층 전체 생성기 (world-core.js 위에 얹는다) =================
// 걸을 수 있는 네모(walk)만 적으면 바깥 테두리를 따라 벽·걸레받이·천장이 생긴다. 벽이 새는 곳이 없도록 손으로 벽을 긋지 않는다.
// 좌표는 모든 층이 같다: x=0은 5남 240호 서쪽 벽, z=0은 5남 남쪽 외벽 안쪽. 1=1m, 북=-z.
// 축척은 도면의 기둥 간격을 B1 도면 치수(7.2m)에 맞춘 것이다. 층 높이 3.96m = 사진에서 센 계단 12단 × 2 × 0.165m (모식).
const CEIL = 2.6, STORY = 3.96, HALF = STORY / 2, RUN = 3.6, WT = 0.12;
const walks = [], opens = [], ends = [], bars = [], posts = [], balls = [], lampSpots = [], signCells = [], signQuads = [];
let P; // 구역별 마감

const mesh2 = (tint) => tiled([0.36, 0.36], [128, 128], (g, w, h) => { g.fillStyle = tint; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(70,66,60,.8)'; g.lineWidth = 3.4; for (const q of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 64, 128); g.moveTo(q + 64, 0); g.lineTo(q, 128); g.stroke(); } }, 0.6);
function buildPalette() {
  const fl = (base, chips, r, s) => terrazzo(base, chips, 'rgba(38,33,28,.7)', r, s);
  const brown = fl('#80756a', ['#5a5047', '#b5a999', '#463e37', '#cabfae'], 0.26, 61), gray = fl('#807c75', ['#5b5852', '#b1ada3', '#45423d', '#cbc7bd'], 0.24, 63);
  const F = (c) => flat(c, 0.6), slit = mesh2('#dfe4dc');
  P = {
    nam: { wall: M.wall, base: M.base, floor: brown, leaf: [F(0xb79d90), F(0xb79d90)], frame: F(0xa58c80), pane: mesh2('#c9d2d2') },              // 5남 서쪽 1·2층: 분홍빛 문 (사진 144·145호, 83)
    mid: { wall: M.wall, base: M.base, floor: brown, leaf: [M.doorGray, M.doorBrown], frame: F(0x6f6a70), pane: M.glassDark },                  // 5남 가운데: 회색·갈색 문 (사진 52~55)
    east: { wall: M.white, base: M.base, floor: fl('#b3a897', ['#7f7566', '#d8cfbe', '#5f574b', '#efe7d6'], 0.3, 65), leaf: [F(0x7e7c86), F(0x7e7c86)], frame: F(0x5d5b60), pane: M.glassDark }, // 5남 동쪽 계단실 (사진 56)
    seo: { wall: plaster('#e9ebe4', 67), base: F(0x80928a), floor: gray, leaf: [F(0xcac4aa), F(0xc9ac86)], frame: F(0xa8b4ad), pane: glow(0xdfe6e0), slit, high: true }, // 5서 2층 (사진 77~79)
    mint: { wall: plaster('#cfe0d5', 69), base: F(0x5d7884), floor: brown, leaf: [F(0x8c8e98), F(0x8c8e98)], frame: F(0x787c84), pane: M.glassDark },   // 승강기 홀 (사진 80~82)
    dong: { wall: plaster('#ebe8dc', 71), base: F(0x5c6f7e), floor: gray, leaf: [F(0xd2cab4), F(0x9aa0a2)], frame: F(0x8f969a), pane: M.glassDark },
    buk: { wall: plaster('#d6e5d8', 73), base: F(0x5f7480), floor: gray, leaf: [F(0xdfe2d6), F(0x9b9ea2)], frame: F(0x9aa3a2), pane: M.glassDark },     // 5북 1층 (사진 71·72)
  };
  vending.m = [0x2f6ea8, 0xc9c9c2, 0xb8423a, 0x3f8f5c].map((c) => flat(c, 0.5));
  M.orange = flat(0xc25a22, 0.35); M.wine = flat(0x8f4526, 0.4); M.step = terrazzo('#7d7a73', ['#5a5751', '#aaa69c', '#47443f', '#c4c0b6'], 'rgba(0,0,0,0)', 0.5, 27); M.nose = flat(0xb4b0a6, 0.45, 0.2); M.bar = flat(0x151619, 0.45, 0.3); M.navy = flat(0x22305e, 0.6); M.soffit = plaster('#e4e2d8', 75);
  M.glass = new MeshStandardMaterial({ color: 0x9fd0c6, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }); M.band = new MeshStandardMaterial({ color: 0xeef4f1, roughness: 0.7, transparent: true, opacity: 0.6, depthWrite: false, side: DoubleSide });
  M.board = flat(0x2a7a4c, 0.9); M.sky = glow(0xe4eef2); M.wood = flat(0xc8913f, 0.4); M.panelWhite = flat(0xdde7e3, 0.16);
}

// 몸통 충돌 점을 안쪽에도 둔다: 바깥 고리(0.28)만으로는 12cm 벽이 점 사이에 끼어, 느린 기기에서 뛰면 벽에 박힌 채 멈출 수 있었다.
for (let i = 0; i < 8; i++) RING.push([Math.cos(i * Math.PI / 4) * RADIUS / 2, Math.sin(i * Math.PI / 4) * RADIUS / 2]);

// ---- 바닥·천장·벽 ----
// o: { y: 바닥 높이, c: 천장 높이(바닥 기준, false면 없음), g: 지도 등급, t: 지도 글자 }
const walk = (x0, x1, z0, z1, st, o) => { o = o || {}; walks.push({ x0, x1, z0, z1, st, y: o.y || 0, c: o.c === undefined ? CEIL : o.c, floor: o.floor }); if (o.g !== null) areas.push({ x0, x1, z0, z1, g: o.g || 'B', label: o.t || '' }); };
const open = (x0, x1, z0, z1) => opens.push([x0 - 0.01, x1 + 0.01, z0 - 0.01, z1 + 0.01]); // 이 선 위에는 벽을 세우지 않는다 (계단·난간·유리문 자리)
function buildShell() {
  const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  const xs = uniq([...walks.flatMap((w) => [w.x0, w.x1]), ...opens.flatMap((o) => [o[0] + 0.01, o[1] - 0.01])]), zs = uniq([...walks.flatMap((w) => [w.z0, w.z1]), ...opens.flatMap((o) => [o[2] + 0.01, o[3] - 0.01])]);
  const at = (x, z) => { for (let i = walks.length - 1; i >= 0; i--) { const w = walks[i]; if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return w; } return null; };
  const isOpen = (x, z) => opens.some((o) => x >= o[0] && x <= o[1] && z >= o[2] && z <= o[3]);
  for (const w of walks) { floor(w.x0, w.x1, w.z0, w.z1, w.y, w.floor || P[w.st].floor); if (w.c) box(w.x0, w.x1, w.y + w.c, w.y + w.c + 0.05, w.z0, w.z1, M.ceil, { solid: w.y !== 0 }); }
  const line = (axis, s, A, B, run0, run1) => { // 한 칸짜리 경계. A=음의 쪽, B=양의 쪽
    const put = (a0, a1, y0, y1, mat, side, thick, solid) => { const n0 = side < 0 ? s - thick : s, n1 = side < 0 ? s : s + thick; axis === 'x' ? box(a0, a1, y0, y1, n0, n1, mat, solid) : box(n0, n1, y0, y1, a0, a1, mat, solid); };
    if (A && B) { if (A.c && B.c && A.y + A.c !== B.y + B.c) { const lo = A.y + A.c < B.y + B.c ? A : B, hi = lo === A ? B : A; put(run0, run1, lo.y + lo.c, hi.y + hi.c, P[hi.st].wall, lo === A ? -1 : 1, WT); } return; }
    const w = A || B, side = A ? 1 : -1; put(run0 - WT, run1 + WT, w.y - 0.2, w.y + (w.c || CEIL), P[w.st].wall, side, WT);
    put(run0, run1, w.y, w.y + 0.14, P[w.st].base, -side, 0.018, { solid: false });
  };
  const scan = (axis, S, R) => { // S: 경계선 위치들, R: 선을 따라 자른 구간들. 같은 벽은 이어 붙인다.
    for (const s of S) { let cur = null; const end = () => { if (cur) line(axis, s, cur.A, cur.B, cur.r0, cur.r1); cur = null; };
      for (let i = 0; i + 1 < R.length; i++) {
        const m = (R[i] + R[i + 1]) / 2, A = axis === 'x' ? at(m, s - 0.004) : at(s - 0.004, m), B = axis === 'x' ? at(m, s + 0.004) : at(s + 0.004, m);
        if (A === B || !A && !B || (axis === 'x' ? isOpen(m, s) : isOpen(s, m)) || A && B && A.c === B.c && A.y === B.y) { end(); continue; }
        if (cur && cur.A === A && cur.B === B) cur.r1 = R[i + 1]; else { end(); cur = { A, B, r0: R[i], r1: R[i + 1] }; }
      } end(); }
  };
  scan('x', zs, xs); scan('z', xs, zs);
  for (const e of ends) { // 계단 입구가 복도보다 넓으면 남는 폭을 벽으로 막는다
    const cut = uniq([e.c0, e.c1, ...(e.axis === 'x' ? zs : xs).filter((v) => v > e.c0 && v < e.c1)]);
    for (let i = 0; i + 1 < cut.length; i++) { const m = (cut[i] + cut[i + 1]) / 2, s = e.s - e.q * 0.004; if (e.axis === 'x' ? at(s, m) : at(m, s)) continue; const a = Math.min(e.s, e.s - e.q * WT), b = a + WT; e.axis === 'x' ? box(a, b, e.y - 0.2, e.y + CEIL, cut[i], cut[i + 1], P[e.st].wall) : box(cut[i], cut[i + 1], e.y - 0.2, e.y + CEIL, a, b, P[e.st].wall); }
  }
}

// ---- 표지판: 글자를 한 장에 모아 그리기 호출 1번으로 끝낸다 ----
function plaque(f, l, y, d, w, h, text, back) {
  const key = text + '|' + (back || ''); let i = signCells.findIndex((c) => c.key === key); if (i < 0) { i = signCells.length; signCells.push({ key, text, back: back || '#1d2f6b' }); if (i > 255) throw new Error('표지판 칸이 모자랍니다'); }
  signQuads.push({ f, l, y, d, w, h, i });
}
function buildSigns() {
  if (!signQuads.length) return;
  const mat = dim(signTex(2048, 2048, (g) => signCells.forEach((c, i) => { const x = (i % 8) * 256, y = (i >> 3) * 64; g.fillStyle = c.back; g.fillRect(x, y, 256, 64); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 248, 56); g.fillStyle = '#fff'; let s = 36; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(c.text).width > 232 && s > 12); g.fillText(c.text, x + 128, y + 34); })));
  const p = [], n = [], u = [];
  for (const q of signQuads) {
    const [lx, lz, dx, dz] = DIRS[q.f.dir], cx = q.f.x + lx * q.l + dx * q.d, cz = q.f.z + lz * q.l + dz * q.d, cy = (q.f.y || 0) + q.y, a = q.w / 2, b = q.h / 2;
    const V = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [cx + lx * s, cy + t, cz + lz * s]), u0 = (q.i % 8) / 8, v1 = 1 - (q.i >> 3) / 32, U = [[u0, v1 - 1 / 32], [u0 + 1 / 8, v1 - 1 / 32], [u0 + 1 / 8, v1], [u0, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...V[k]); n.push(dx, 0, dz); u.push(...U[k]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('normal', new Float32BufferAttribute(n, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); scene.add(new Mesh(g, mat));
}

// ---- 문과 방 ----
const BLD = { nam: '5남', mid: '5남', east: '5남', seo: '5서', mint: '5남', dong: '5동', buk: '5북' };
const PLAN = '번호와 자리는 피난계획도에서 읽었다. 문 모양은 같은 구역 사진을 따른 모식이고, 안쪽은 미확인이다.';
// o: { st, no: 호실 번호, use: 층 안내도에 적힌 용도, body, g: 등급, k: 문 색 번호, w, double, title }
function doorway(x, z, dir, o) {
  const f = { x, z, dir, y: o.y || 0 }, s = P[o.st], w = o.w || 0.92, h = 2.05, top = 2.48, a = -w / 2, b = w / 2, N = { solid: false }, leaf = o.leaf || s.leaf[(o.k || 0) % s.leaf.length], tr = o.transom !== false;
  on(f, a - 0.06, a, 0, tr ? top + 0.05 : h + 0.06, 0, 0.055, s.frame, N); on(f, b, b + 0.06, 0, tr ? top + 0.05 : h + 0.06, 0, 0.055, s.frame, N); on(f, a, b, h, h + 0.06, 0, 0.055, s.frame, N);
  if (tr) { on(f, a, b, top, top + 0.05, 0, 0.055, s.frame, N); on(f, a, b, h + 0.06, top, 0, 0.025, s.pane, N); }
  for (const [p, q, r] of o.double ? [[a, -0.005, 1], [0.005, b, -1]] : [[a, b, o.hinge ? 1 : -1]]) {
    on(f, p, q, 0.01, h, 0, 0.035, leaf, N); const k = r > 0 ? q - 0.09 : p + 0.09, v = r > 0 ? p + 0.16 : q - 0.16;
    on(f, k - 0.028, k + 0.028, 0.94, 1.06, 0.035, 0.045, M.steelDull, N); on(f, k - 0.026, k + 0.026, 0.975, 1.027, 0.045, 0.1, M.steel, N);
    if (s.slit) on(f, Math.min(v, v + r * 0.2), Math.max(v, v + r * 0.2), 1.05, 1.75, 0.035, 0.04, s.slit, N);
  }
  const name = o.title || (o.no ? `${BLD[o.st]} ${o.no}` : '번호 미확인 문'); if (o.no) plaque(f, 0, 1.95, 0.042, 0.27, 0.0675, `${BLD[o.st]} ${o.no}`);
  info(f, a, b, 0, top, 0.14, name, (o.use ? `층 안내도의 용도: ${o.use}. ` : '') + (o.body || PLAN), o.g || 'B');
}
// 복도 한쪽의 방들. dir: 문이 바라보는 쪽, at: 벽 위치, deep: 방 깊이, list: [번호, 시작, 끝, 옵션]. 옵션 at: 문 위치 배열
function rooms(st, dir, at, deep, list, use) {
  list.forEach(([no, p, q, o], i) => {
    o = o || {}; const wide = q - p, spots = o.at || (wide >= 6.5 ? [p + 0.95, q - 0.95] : [p + wide * 0.5]), ns = dir === 's' || dir === 'n';
    const d = dir === 's' || dir === 'e' ? -deep : deep, far = at + d, a0 = Math.min(at, far), a1 = Math.max(at, far);
    areas.push(ns ? { x0: p, x1: q, z0: a0, z1: a1, g: 'C', label: no || '' } : { x0: a0, x1: a1, z0: p, z1: q, g: 'C', label: no || '' });
    if (!o.noDoor) for (const s of spots) doorway(ns ? s : at, ns ? at : s, dir, Object.assign({ st, no, k: i, hinge: s < (p + q) / 2, use: use && use[no] }, o.door));
  });
  if (P[st].high) highWindows(dir, at, list);
}
// 5서 2층 복도 위쪽에 이어진 고창 (사진 77·78)
function highWindows(dir, at, list) {
  const ns = dir === 's' || dir === 'n', f = { x: ns ? 0 : at, z: ns ? at : 0, dir }, sg = dir === 's' || dir === 'w' ? 1 : -1, N = { solid: false };
  for (const [, p, q, o] of list) { if (o && o.noDoor) continue; const a = Math.min(sg * p, sg * q), b = Math.max(sg * p, sg * q); on(f, a, b, 2.1, 2.15, 0, 0.03, P.seo.frame, N); on(f, a, b, 2.15, 2.5, 0, 0.012, P.seo.pane, N); for (let s = a; s <= b + 0.01; s += 1.2) on(f, s - 0.03, s + 0.03, 2.1, CEIL, 0, 0.03, P.seo.frame, N); }
}

// ---- 난간 ----
// 검은 살 + 주황 손잡이 난간 (사진 56·58·71). 경사면은 y0→y1. kind 'wall'이면 낮은 벽에 주황 손잡이 (사진 74)
function guard(axis, c, s0, y0, s1, y1, kind) {
  const a = s0 < s1 ? [s0, y0, s1, y1] : [s1, y1, s0, y0], [p, yp, q, yq] = a, N = { solid: false }, wall = kind === 'wall';
  if (wall) wedge(axis, c - 0.06, c + 0.06, [[p, yp - 0.4, yp + 0.78], [q, yq - 0.4, yq + 0.78]], P.seo.wall, N);
  wedge(axis, c - (wall ? 0.13 : 0.045), c + (wall ? 0.13 : 0.045), [[p, yp + 0.78, yp + 0.9], [q, yq + 0.78, yq + 0.9]], wall ? M.orange : M.wine, N);
  volumes.push({ axis, c0: c - 0.06, c1: c + 0.06, s0: p, s1: q, st: [[p, yp - 0.1, yp + 0.95], [q, yq - 0.1, yq + 0.95]], clear: !wall });
  if (!wall) for (let s = p + 0.08; s < q; s += 0.17) { const y = yp + (yq - yp) * (s - p) / (q - p); bars.push({ p: axis === 'x' ? [s, y + 0.38, c] : [c, y + 0.38, s] }); }
}
// 낮은 벽 + 스테인리스 봉 + 구슬 기둥 (사진 52~55)
function voidRail(axis, c, a, b, y, look) {
  const T = (s, h) => axis === 'x' ? [s, y + h, c] : [c, y + h, s], w = 0.09, B = (y0, y1, m) => axis === 'x' ? box(a, b, y0, y1, c - w, c + w, m) : box(c - w, c + w, y0, y1, a, b, m); // 낮은 벽
  B(y - 0.35, y + 0.5, M.wallWarm); if (!look) axis === 'x' ? block(a, b, y + 0.5, y + 1.1, c - w, c + w) : block(c - w, c + w, y + 0.5, y + 1.1, a, b);
  rail([T(a, 1.06), T(b, 1.06)], 0.03); rail([T(a, 0.76), T(b, 0.76)], 0.026); const n = Math.max(1, Math.round((b - a) / 1.8)); for (let i = 0; i <= n; i++) { const s = a + 0.08 + (b - a - 0.16) * i / n; posts.push({ p: T(s, 0.78) }); balls.push({ p: T(s, 1.06) }); }
}

// ---- 꺾인 계단 ----
// (x, z)에서 d쪽을 보고 섰을 때 왼쪽 끝이 원점, 오른쪽으로 w. up/dn: 'l'|'r'|null. 반층 참까지만 걷고 그 너머는 잇지 않는다.
const NOLINK = '다른 층으로 가는 계단입니다. 층은 아직 잇지 않았습니다.';
function stairwell(x, z, d, w, o) {
  const along = d === 'n' || d === 's' ? 'z' : 'x', sg = d === 's' || d === 'e' ? 1 : -1, cr = d === 'n' || d === 'e' ? 1 : -1, A0 = along === 'z' ? z : x, C0 = along === 'z' ? x : z;
  const S = (a) => A0 + sg * a, C = (b) => C0 + cr * b, y = o.y || 0, st = P[o.st], N = { solid: false }, wall = o.wallMat || st.wall, L = o.land || 1.7, kind = o.rail || 'bars', D = RUN + L;
  const B = (a0, a1, b0, b1, y0, y1, m, opt) => { const s = [S(a0), S(a1)].sort((p, q) => p - q), c = [C(b0), C(b1)].sort((p, q) => p - q); along === 'z' ? box(c[0], c[1], y0, y1, s[0], s[1], m, opt) : box(s[0], s[1], y0, y1, c[0], c[1], m, opt); };
  const surf = (a0, a1, b0, b1, yy) => { const s = [S(a0), S(a1)].sort((p, q) => p - q), c = [C(b0), C(b1)].sort((p, q) => p - q); along === 'z' ? floor(c[0], c[1], s[0], s[1], yy, st.floor) : floor(s[0], s[1], c[0], c[1], yy, st.floor); };
  const why = (a0, a1, b0, b1, y0, y1, t) => { const s = [S(a0), S(a1)].sort((p, q) => p - q), c = [C(b0), C(b1)].sort((p, q) => p - q); along === 'z' ? limit(c[0], c[1], y0, y1, s[0], s[1], t || NOLINK) : limit(s[0], s[1], y0, y1, c[0], c[1], t || NOLINK); };
  const fly = (b0, b1, hi, lo, yh, yl, n, under) => { const c = [C(b0), C(b1)].sort((p, q) => p - q); stairs(along, c[0], c[1], S(hi), S(lo), yh, yl, n || 12, o.step || M.step, M.nose, under); };
  const slope = (b0, b1, a0, y0, a1, y1, t) => { const c = [C(b0), C(b1)].sort((p, q) => p - q), p = [[S(a0), y0 - t, y0 - 0.17], [S(a1), y1 - t, y1 - 0.17]]; if (p[0][0] > p[1][0]) p.reverse(); wedge(along, c[0], c[1], p, M.soffit, N); };
  const half = (s) => s === 'l' ? [0.02, w / 2 - 0.08] : [w / 2 + 0.08, w - 0.02], low = o.dn ? y - HALF : y, high = y + STORY + 1.9;
  // 둘레 벽
  B(-0.0, D, -WT, 0, low - 0.2, high, wall); B(0, D, w, w + WT, low - 0.2, high, wall); B(-WT, 0, 0, w, y + CEIL, high, wall); B(0, D, 0, w, high, high + 0.05, M.ceil, N);
  const farY = o.exit ? y - HALF + 2.5 : low - 0.2; B(D, D + WT, 0, w, farY, high, wall);
  if (o.dn && !o.up) B(-WT, 0, half(o.dn === 'l' ? 'r' : 'l')[0] - 0.08, half(o.dn === 'l' ? 'r' : 'l')[1] + 0.02, y - 0.2, y + CEIL, wall);
  if (o.up) { // 올라가는 쪽
    const [b0, b1] = half(o.up), e = o.up === 'l' ? 'r' : 'l', [q0, q1] = half(e);
    fly(b0, b1, RUN, 0, y + HALF, y, 12, o.dn ? undefined : undefined); surf(RUN, D, 0, w, y + HALF); B(RUN, D, 0, w, y + HALF - 0.32, y + HALF - 0.2, M.soffit, N);
    // 되돌아 올라가는 다음 계단 (모양만)
    { const c = [C(q0), C(q1)].sort((p, q) => p - q), dd = RUN / 12; for (let i = 0; i < 12; i++) { const s = [S(RUN - dd * i), S(RUN - dd * (i + 1))].sort((p, q) => p - q); wedge(along, c[0], c[1], [[s[0], y + HALF + 0.165 * i, y + HALF + 0.165 * (i + 1)], [s[1], y + HALF + 0.165 * i, y + HALF + 0.165 * (i + 1)]], M.step, N); } }
    slope(q0 - 0.08, q1 + 0.08, RUN, y + HALF + 0.17, 0, y + STORY + 0.17, 0.32); why(RUN - 0.5, RUN + 0.02, q0, q1, y + HALF, y + HALF + 2.4);
    guard(along, C(w / 2), S(0.12), y, S(RUN), y + HALF, kind); if (o.dn || o.block) { /* 아래쪽 벽 */ B(0, RUN + 0.02, w / 2 - 0.085, w / 2 + 0.085, low - 0.02, y, wall); }
    guard(along, C(w / 2), S(RUN), y + HALF, S(0.1), y + STORY, kind);
    { const f = { x: along === 'z' ? C(w / 2) : S(D), z: along === 'z' ? S(D) : C(w / 2), dir: { n: 's', s: 'n', e: 'w', w: 'e' }[d], y: y + HALF }; if (o.win !== false) barredWindow(f, -w / 2 + 0.25, w / 2 - 0.25, 0.8, 3.3); if (o.mark) plaque({ ...f, y: 0 }, (o.up === 'l' ? -1 : 1) * w * 0.25, y + HALF + 1.5, 0.02, 0.3, 0.2, o.mark); }
  } else if (o.dn) B(0, D, half(o.dn === 'l' ? 'r' : 'l')[0] - 0.08, half(o.dn === 'l' ? 'r' : 'l')[1] + 0.02, low, high, wall);
  if (o.dn) {
    const [b0, b1] = half(o.dn), [q0, q1] = half(o.dn === 'l' ? 'r' : 'l'); fly(b0, b1, 0, RUN, y, low, 12); surf(RUN, D, o.up ? 0 : b0, o.up ? w : b1, low); if (o.up) guard(along, C(w / 2 + (o.dn === 'l' ? -0.09 : 0.09)), S(0.12), y, S(RUN), low, kind);
    if (o.up) { B(RUN - 0.06, RUN + 0.02, q0 - 0.08, q1 + 0.02, low, y + HALF - 0.3, wall); }
    const ff = { x: along === 'z' ? C(w / 2) : S(D), z: along === 'z' ? S(D) : C(w / 2), dir: { n: 's', s: 'n', e: 'w', w: 'e' }[d], y: low };
    if (o.exit) { glassWall(ff, -w / 2, w / 2, 2.5, [], '바깥으로 나가는 유리문', o.exit); outside(ff, w + 6, 4.2, -2.6, 'park'); }
  }
  // 올라가기 전 노란 띠
  if (o.strip !== false) { const [b0, b1] = o.up ? half(o.up) : half(o.dn); B(-0.42, -0.12, b0, b1, y, y + 0.007, M.yellow, N); }
}
// 창살 있는 계단실 창 (사진 58·71)
function barredWindow(f, l0, l1, y0, y1, back) {
  const N = { solid: false }; on(f, l0, l1, y0, y1, 0, 0.012, back || M.sky, N); const n = Math.max(2, Math.round((l1 - l0) / 0.75)); for (let i = 0; i <= n; i++) { const l = l0 + (l1 - l0) * i / n; on(f, l - 0.025, l + 0.025, y0, y1, 0.012, 0.06, M.dark, N); }
  for (const y of [y0, y0 + (y1 - y0) * 0.48, y1]) on(f, l0 - 0.02, l1 + 0.02, y - 0.03, y + 0.03, 0.012, 0.065, M.dark, N); for (let l = l0 + 0.1; l < l1; l += 0.125) on(f, l - 0.006, l + 0.006, y0, y0 + (y1 - y0) * 0.48, 0.03, 0.042, M.dark, N);
}
// 여닫이 창 (사진 80·81)
function sashWindow(f, l0, l1, y0, y1) { const N = { solid: false }; on(f, l0, l1, y0, y1, 0, 0.012, M.sky, N); for (const l of [l0, (l0 + l1) / 2, l1]) on(f, l - 0.03, l + 0.03, y0, y1, 0.012, 0.05, M.alu, N); for (const y of [y0, y0 + (y1 - y0) * 0.66, y1]) on(f, l0 - 0.03, l1 + 0.03, y - 0.03, y + 0.03, 0.012, 0.05, M.alu, N); on(f, l0 - 0.12, l1 + 0.12, y0 - 0.1, y0 - 0.03, 0, 0.16, M.granite, N); }
// 유리 칸막이. gaps: [가운데 l, ...] 열려 있어 지나갈 수 있는 문 자리(폭 1.1)
function glassWall(f, l0, l1, h, gaps, title, body, g) {
  const N = { solid: false }, cut = [l0]; for (const q of gaps) cut.push(q - 0.55, q + 0.55); cut.push(l1); const ns = f.dir === 's' || f.dir === 'n', [lx, lz, dx, dz] = DIRS[f.dir], y = f.y || 0;
  const pane = (a, b, y0, y1, d, mat) => { const m = new Mesh(new PlaneGeometry(b - a, y1 - y0), mat), l = (a + b) / 2; m.position.set(f.x + lx * l + dx * d, y + (y0 + y1) / 2, f.z + lz * l + dz * d); m.rotation.y = DIRS[f.dir][4]; scene.add(m); };
  on(f, l0, l1, h - 0.06, h, -0.05, 0.05, M.steelDull, N); on(f, l0, l1, 2.1, 2.18, -0.05, 0.05, M.steelDull, N); pane(l0, l1, 2.18, h - 0.06, 0, M.glass);
  for (let i = 0; i < cut.length; i += 2) {
    const a = cut[i], b = cut[i + 1]; if (b - a < 0.02) continue; const n = Math.max(1, Math.round((b - a) / 1.15)); pane(a, b, 0.09, 2.1, 0, M.glass); for (const [p, q] of [[0.98, 1.22], [0.88, 0.91], [1.29, 1.32]]) pane(a, b, p, q, 0.008, M.band); on(f, a, b, 0, 0.09, -0.04, 0.04, M.steelDull, N);
    for (let k = 0; k <= n; k++) { const l = a + (b - a) * k / n; on(f, l - 0.03, l + 0.03, 0, h, -0.045, 0.045, M.steelDull, N); }
    const X = [f.x + lx * a, f.x + lx * b].sort((p, q) => p - q), Z = [f.z + lz * a, f.z + lz * b].sort((p, q) => p - q); ns ? block(X[0], X[1], y, y + 2.4, f.z - 0.05, f.z + 0.05) : block(f.x - 0.05, f.x + 0.05, y, y + 2.4, Z[0], Z[1]);
  }
  for (const q of gaps) { // 열린 문짝
    const s = 0.53, X = f.x + lx * (q - s), Z = f.z + lz * (q - s), leaf = new Mesh(new PlaneGeometry(1.0, 2.0), M.glass); leaf.position.set(X + dx * 0.5, y + 1.05, Z + dz * 0.5); leaf.rotation.y = DIRS[f.dir][4] + Math.PI / 2; scene.add(leaf);
    on(f, q - s - 0.02, q - s + 0.02, 0.02, 2.08, 0.96, 1.02, M.steelDull, N); on(f, q - s - 0.02, q - s + 0.02, 2.04, 2.08, 0, 1, M.steelDull, N); on(f, q - s - 0.02, q - s + 0.02, 0.02, 0.1, 0, 1, M.steelDull, N);
  }
  if (title) info(f, l0, l1, 0, h, 0.15, title, body || '', g || 'A');
}
// 문밖 풍경: 코드로 그린 한 장짜리 그림 (실제 사진 아님). kind 'park' 주차장, 'tree' 가을 나무
const views2 = {};
function outside(f, w, h, d, kind, y) {
  const m = views2[kind] || (views2[kind] = dim(signTex(1024, 512, (g, W, H) => {
    const r = seeded(kind === 'park' ? 81 : 83), G = g.createLinearGradient(0, 0, 0, H * 0.62); G.addColorStop(0, '#cfe2ee'); G.addColorStop(1, '#f3f4ec'); g.fillStyle = G; g.fillRect(0, 0, W, H);
    g.fillStyle = kind === 'tree' ? '#3f8a84' : '#c9ccc8'; g.fillRect(0, H * 0.16, W, H * 0.34); g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 0; x < W; x += 74) g.fillRect(x, H * 0.16, 6, H * 0.34); for (const q of [0.25, 0.36]) g.fillRect(0, H * q, W, 7);
    for (let i = 0; i < 900; i++) { const x = r() * W, t = Math.floor(x / 210) % 2, y0 = H * (0.12 + r() * 0.34); g.fillStyle = ['#c8742b', '#d99a34', '#b4512a', '#8f8a3a', '#e0b04a'][(r() * 5) | 0]; g.globalAlpha = t ? 0.75 : 0.35; g.beginPath(); g.ellipse(x, y0, 6 + r() * 20, 4 + r() * 12, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#5a4433'; for (let x = 90; x < W; x += 210) g.fillRect(x, H * 0.4, 11, H * 0.24); g.fillStyle = kind === 'tree' ? '#a9a296' : '#b2b0aa'; g.fillRect(0, H * 0.6, W, H * 0.4);
    if (kind === 'park') { for (let i = 0; i < 4; i++) { const x = 60 + i * 250; g.fillStyle = ['#f1f2f1', '#3b3f45', '#e8e9e8', '#8d9298'][i]; g.beginPath(); g.moveTo(x, H * 0.72); g.lineTo(x + 14, H * 0.6); g.lineTo(x + 44, H * 0.52); g.lineTo(x + 128, H * 0.52); g.lineTo(x + 162, H * 0.6); g.lineTo(x + 176, H * 0.72); g.fill(); g.fillStyle = '#27323a'; g.fillRect(x + 46, H * 0.535, 82, H * 0.055); g.fillStyle = '#16181a'; for (const q of [38, 138]) { g.beginPath(); g.arc(x + q, H * 0.72, 15, 0, 7); g.fill(); } } g.strokeStyle = '#fff'; g.lineWidth = 5; for (let x = 20; x < W; x += 250) { g.beginPath(); g.moveTo(x, H * 0.74); g.lineTo(x - 50, H); g.stroke(); } }
    else { g.strokeStyle = 'rgba(90,60,50,.35)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(0, H * (0.62 + k * k * 0.0021)); g.lineTo(W, H * (0.62 + k * k * 0.0021)); g.stroke(); } g.fillStyle = '#6d8a55'; g.fillRect(0, H * 0.555, W * 0.36, H * 0.05); g.fillRect(W * 0.64, H * 0.555, W * 0.36, H * 0.05); }
  })));
  panel(f, 0, (y || 0) + h / 2 - 0.3, d, w, h, m);
  const N = { solid: false }, b = (y || 0), g = M.pave || (M.pave = terrazzo('#aaa498', ['#8f897d', '#c4beb1'], 'rgba(60,55,48,.4)', 0.8, 85)); on(f, -w / 2, w / 2, b - 0.12, b - 0.02, d, -0.02, g, N); // 문밖 바닥과 옆·위 하늘빛
  for (const k of [-1, 1]) on(f, Math.min(k * w / 2, k * (w / 2 + 0.1)), Math.max(k * w / 2, k * (w / 2 + 0.1)), b - 0.3, b + h, d, -0.15, M.sky, N); on(f, -w / 2, w / 2, b + h - 0.35, b + h, d, -0.15, M.sky, N);
}

// ---- 물건 ----
function vending(f, l, color, w) { const N = { solid: false }, k = (w || 1) / 2; on(f, l - k, l + k, 0, 1.83, 0, 0.72, color); on(f, l - k + 0.08, l + k - 0.26, 0.75, 1.7, 0.72, 0.73, glow(0xbfd0d8), N); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) on(f, l - k + 0.12 + c * 0.1, l - k + 0.19 + c * 0.1, 0.82 + r * 0.29, 1.0 + r * 0.29, 0.73, 0.74, vending.m[(r + c) % 4], N); on(f, l + k - 0.21, l + k - 0.06, 1.05, 1.5, 0.72, 0.74, M.dark, N); on(f, l - k + 0.1, l + k - 0.28, 0.25, 0.48, 0.72, 0.73, M.black, N); info(f, l - k, l + k, 0, 1.83, 0.8, '자판기', '사진에 보이는 자리다. 상표는 넣지 않았다.', 'A'); }
function coffee(f, l) { const N = { solid: false }; on(f, l - 0.65, l + 0.65, 0, 0.82, 0, 0.6, M.black); on(f, l - 0.55, l + 0.05, 0.82, 1.5, 0.05, 0.55, M.dark); on(f, l + 0.15, l + 0.5, 0.82, 1.55, 0.08, 0.5, M.black); on(f, l - 0.46, l - 0.06, 1.12, 1.4, 0.55, 0.56, glow(0x7fa6bd), N); info(f, l - 0.65, l + 0.65, 0, 1.55, 0.7, '커피 자판기', '검은 받침 위의 커피 자판기. 화면 내용과 상표는 넣지 않았다.', 'A'); }
function extF(f, l) { extinguisher(f, l); }
function boardF(f, l0, l1, y0, y1) { on(f, l0 - 0.04, l1 + 0.04, y0 - 0.04, y1 + 0.04, 0, 0.03, M.alu, { solid: false }); on(f, l0, l1, y0, y1, 0.03, 0.036, M.board, { solid: false }); info(f, l0, l1, y0, y1, 0.1, '초록 게시판', '사진에 보이는 게시판. 실제 공지는 넣지 않고 비워 두었다.', 'A'); }
function roundTable(x, z, y, dark) { // 둥근 탁자와 휜 의자 3개 (사진 42·74)
  const Y = y || 0, t = new Mesh(new CylinderGeometry(0.55, 0.55, 0.045, 36), M.wood); t.position.set(x, Y + 0.74, z); scene.add(t); box(x - 0.05, x + 0.05, Y, Y + 0.72, z - 0.05, z + 0.05, M.bar); box(x - 0.5, x + 0.5, Y + 0.02, Y + 0.07, z - 0.04, z + 0.04, M.bar, { solid: false });
  const seat = roundTable.g || (roundTable.g = (() => { const s = new Shape(); s.absarc(0, 0, 1.05, -0.5, 0.5, false); s.absarc(0, 0, 0.76, 0.5, -0.5, true); return new ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 10 }); })());
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, m = new Mesh(seat, dark ? M.black : M.wood); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, a, 0); m.position.set(x, Y + 0.4, z); scene.add(m); const cx = x + Math.cos(a) * 0.9, cz = z - Math.sin(a) * 0.9; box(cx - 0.05, cx + 0.05, Y, Y + 0.4, cz - 0.05, cz + 0.05, M.bar); block(cx - 0.2, cx + 0.2, Y, Y + 0.6, cz - 0.2, cz + 0.2); }
  block(x - 0.5, x + 0.5, Y, Y + 0.8, z - 0.5, z + 0.5); infos.push({ x0: x - 1, x1: x + 1, y0: Y, y1: Y + 0.8, z0: z - 1, z1: z + 1, title: '둥근 탁자', body: '사진에 보이는 탁자와 의자다. 개수와 자리는 모식이다.', grade: 'A' });
}

// ---- 등: 천장 등마다 바닥에 비친 빛을 깔고, 진짜 점광원은 가까운 등 6개에만 켠다 ----
const glowQuads = [];
function lampF(x, z, alongX, y, len, off) {
  const Y = y || 0, L = (len || 1.2) / 2, w = 0.15; if (off) { box(x - (alongX ? L : w), x + (alongX ? L : w), Y + CEIL - 0.045, Y + CEIL - 0.004, z - (alongX ? w : L), z + (alongX ? w : L), M.steelDull, { solid: false }); return; }
  lamp(x, z, Y + CEIL, alongX, len); lampSpots.push([x, Y + 2.15, z]); glowQuads.push([x, Y + 0.013, z, alongX ? 1.5 : 0.95, alongX ? 0.95 : 1.5]);
}
const lampRow = (axis, a, b, c, gap, alongX, y) => { const n = Math.max(1, Math.round((b - a) / gap)); for (let i = 0; i < n; i++) { const s = a + (b - a) * (i + 0.5) / n; axis === 'x' ? lampF(s, c, alongX !== false, y) : lampF(c, s, alongX === true, y); } };
const POOL = 6, pool = [];
function buildLights() {
  const t = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,250,236,.62)'); r.addColorStop(0.4, 'rgba(255,248,230,.24)'); r.addColorStop(1, 'rgba(255,248,230,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const m = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 }); m.userData.glow = new Color(0xffffff); lamps.push(m); const p = [], u = [];
  for (const [x, y, z, a, b] of glowQuads) for (const [s, q] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { p.push(x + s * a, y, z + q * b); u.push((s + 1) / 2, (q + 1) / 2); }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(u, 2)); const mm = new Mesh(g, m); mm.renderOrder = 1; scene.add(mm); buildLights.m = m;
  for (let i = 0; i < POOL; i++) { light(0, -50, 0, 7, 11); pool.push({ p: points[points.length - 1], s: null, k: 0 }); }
}
function runLights(dt) {
  const near = lampSpots.map((s, i) => [Math.hypot(s[0] - state.x, (s[1] - state.y - 1.5) * 2, s[2] - state.z), i]).sort((a, b) => a[0] - b[0]).slice(0, POOL).map((q) => q[1]);
  for (const q of pool) {
    const keep = q.s !== null && near.includes(q.s); q.k = Math.max(0, Math.min(1, q.k + (keep ? 1 : -1) * dt * 3.2));
    if (!keep && (q.k === 0 || q.s === null)) { const free = near.find((i) => !pool.some((o) => o.s === i)); q.s = free === undefined ? null : free; if (q.s !== null) q.p.position.set(...lampSpots[q.s]); }
    q.p.intensity = state.night ? 0 : 7 * q.k;
  }
}

// ---- 마무리: 층 전체용 지도(내 둘레만 크게)와 먼 거리까지 보이는 카메라 ----
function finishFloor() { buildShell(); inst(new CylinderGeometry(0.024, 0.024, 0.56, 8), M.steel, posts.length ? posts : [{ p: [0, -90, 0] }]); inst(new SphereGeometry(0.05, 10, 8), M.steel, balls.length ? balls : [{ p: [0, -90, 0] }]); inst(new BoxGeometry(0.026, 0.8, 0.026), M.bar, bars.length ? bars : [{ p: [0, -90, 0] }]); buildSigns(); buildLights(); }
function startFloor() {
  boot(); hemi.groundColor.set(0xe2dfd6); camera.far = 260; camera.updateProjectionMatrix();
  const tick0 = tick; let last = performance.now(); tick = () => { const n = performance.now(); runLights(Math.min(0.1, (n - last) / 1000)); last = n; tick0(); };
  drawMap = () => {
    const cv = $('map'), g = cv.getContext('2d'), W = cv.width, H = cv.height, k = 11, X = (x) => W / 2 + (x - state.x) * k, Z = (z) => H / 2 + (z - state.z) * k; g.clearRect(0, 0, W, H);
    for (const a of areas) { const x = X(a.x0), z = Z(a.z0), w = (a.x1 - a.x0) * k, h = (a.z1 - a.z0) * k; if (x > W || z > H || x + w < 0 || z + h < 0) continue;
      g.fillStyle = { A: '#cfe3d6', B: '#b9c3d8', C: '#6d727c' }[a.g]; g.fillRect(x, z, w, h); g.strokeStyle = '#20302a'; g.lineWidth = a.g === 'C' ? 1 : 0.3; g.strokeRect(x, z, w, h);
      if (a.label) { g.fillStyle = a.g === 'C' ? '#fff' : '#14211b'; let s = 18; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `600 ${s}px sans-serif`; s--; } while (g.measureText(a.label).width > w - 4 && s > 9); if (g.measureText(a.label).width <= w + 6) g.fillText(a.label, x + w / 2, z + h / 2); } }
    g.save(); g.translate(W / 2, H / 2); g.rotate(-state.yaw); g.fillStyle = '#e8412f'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(-8, 8); g.fill(); g.restore();
    g.fillStyle = 'rgba(10,14,12,.8)'; g.fillRect(8, 8, 58, 28); g.fillStyle = '#fff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('북 ↑', 17, 23);
  };
}
