// 5호관 통합 월드 v01 — 1~5층을 한 파일에서 계단으로 오르내린다.
// 층 내용은 월드 v03(1~4층)과 게임 v04.0(5층 남서쪽) 소스를 그대로 읽어 쌓는다. 층 사이에서만 달라지는 줄은 building-v01.edits.mjs에 모아 두었다.
// 어떤 계단을 잇고 막았는지는 building-stairs-v01.js의 연결표(LINKS)에 있다. B1은 기준점이 달라 따로 둔다.
%%MODULES%%

const FLOORS = [null, { ...FLOOR1, build: build1F }, { ...FLOOR2, build: build2F }, { ...FLOOR3, build: build3F }, { ...FLOOR4, build: build4F }, { ...FLOOR5, build: build5F }];
// ---- 구역: 지금 보일 수 있는 덩어리만 그린다. W 5남 서쪽 · M 5남 가운데 · E 동쪽 홀 · S 5서 · N 북서 홀 · B 5북 · D 5동 · R 532호 ----
const ZONES = ['W', 'M', 'E', 'S', 'N', 'B', 'D', 'R'];
const zoneOf = (x, z) => z > -30.4 ? (x < 51.2 ? 'W' : x < 138.6 ? 'M' : 'E') : x > 120 ? 'D' : x > 15.3 ? 'B' : z > -104 ? 'S' : 'N';
const roots = [], zoneG = []; // roots[층][구역]
const NEAR = [ // 이 네모 안에 있으면 이어진 계단 너머로 위아래 층의 같은 구역이 보인다 [이름, x0, x1, z0, z1, 구역, 보이는 층]
  ['T08', -4, 9, -40, -7.5, 'WS', [1, 5]], ['T10', 30, 70, -14.9, 0, 'WME', [1, 4]], ['T01', 137.5, 152, -26, -7, 'E', [1, 4]], ['T07', 2, 16, -84, -64, 'S', [2, 3]], ['T06', 2, 15, -117, -104, 'NSB', [1, 3]],
];
const ATRIUM = [36, 152, -26, 3]; // 아트리움과 정문 홀, 동쪽 홀에서는 1~4층 가운데와 동쪽이 모두 보인다

const PER = [walks, opens, ends, bars, posts, balls, signQuads, glowQuads];
const allSigns = [];
buildPalette = ((f) => () => { if (!P) f(); })(buildPalette);
plaque = (f, l, y, d, w, h, text, back) => { const b = back || '#1d2f6b'; let i = signCells.findIndex((c) => c.text === text && c.back === b); if (i < 0) { i = signCells.length; signCells.push({ text, back: b }); } signQuads.push({ f, l, y, d, w, h, i }); };
buildSigns = () => { allSigns.push(signQuads.map((q) => ({ ...q }))); };
// 표지판 글자는 다섯 층을 한꺼번에 256칸짜리 그림 몇 장에 모은다
function flushSigns() {
  const pages = Math.ceil(signCells.length / 256), mats = [];
  for (let p = 0; p < pages; p++) mats.push(dim(signTex(2048, 2048, (g) => signCells.slice(p * 256, p * 256 + 256).forEach((c, i) => { const x = (i % 8) * 256, y = (i >> 3) * 64; g.fillStyle = c.back; g.fillRect(x, y, 256, 64); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 248, 56); g.fillStyle = '#fff'; let s = 36; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `bold ${s}px sans-serif`; s -= 2; } while (g.measureText(c.text).width > 232 && s > 12); g.fillText(c.text, x + 128, y + 34); }))));
  allSigns.forEach((quads, n) => { const groups = new Map(); // n = 0 계단실, 1~5 층
    for (const q of quads) {
      const [lx, lz, dx, dz] = DIRS[q.f.dir], cx = q.f.x + lx * q.l + dx * q.d, cz = q.f.z + lz * q.l + dz * q.d, cy = (q.f.y || 0) + q.y, a = q.w / 2, b = q.h / 2, i = q.i % 256, k = (q.i >> 8) + zoneOf(cx, cz); if (!groups.has(k)) groups.set(k, { p: [], n: [], u: [] }); const G = groups.get(k);
      const V = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [cx + lx * s, cy + t, cz + lz * s]), u0 = (i % 8) / 8, v1 = 1 - (i >> 3) / 32, U = [[u0, v1 - 1 / 32], [u0 + 1 / 8, v1 - 1 / 32], [u0 + 1 / 8, v1], [u0, v1]]; for (const c of [0, 1, 2, 0, 2, 3]) { G.p.push(...V[c]); G.n.push(dx, 0, dz); G.u.push(...U[c]); }
    }
    for (const [k, b] of groups) roots[n][k.slice(-1)].add(new Mesh(geoOf(b), mats[Number(k.slice(0, -1))]));
  });
}
const geoOf = (b) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(b.p, 3)); if (b.n) g.setAttribute('normal', new Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new Float32BufferAttribute(b.u, 2)); return g; };
// 재질별 덩어리를 구역별로 나눠 굽는다. 무늬 없는 단색 재질은 꼭짓점 색으로 바꿔 몇 덩어리로 합친다 (그리기 호출을 줄이려고)
const mergedMats = new Map(), pickMat = (k, f) => { if (!mergedMats.has(k)) mergedMats.set(k, f()); return mergedMats.get(k); };
function mergedMat(m) {
  if (m.map || m.emissive && m.emissive.getHex()) return [m, null];
  if (m.transparent) return [pickMat(`t${m.type}${m.color.getHex()}${m.opacity}${m.roughness}${m.depthWrite}${m.side}`, () => m), null];
  if (m.side) return [m, null];
  if (m.type === 'MeshBasicMaterial') return [m.userData.glow && !m.userData.sign ? pickMat(`g${m.userData.glow.getHex()}`, () => m) : m, null];
  const r = Math.round(m.roughness * 5) / 5, k = Math.round(m.metalness * 4) / 4; return [pickMat(`f${r},${k}`, () => new MeshStandardMaterial({ roughness: r, metalness: k, vertexColors: true })), m.color];
}
function flushZones(G) {
  const by = new Map(); for (const [mat, b] of batches) {
    const [m, c] = mergedMat(mat); if (!by.has(m)) by.set(m, {}); const part = by.get(m);
    for (let i = 0; i < b.p.length; i += 9) { const k = zoneOf((b.p[i] + b.p[i + 3] + b.p[i + 6]) / 3, (b.p[i + 2] + b.p[i + 5] + b.p[i + 8]) / 3), q = part[k] || (part[k] = { p: [], n: [], u: [], c: c && [] }); for (let j = 0; j < 9; j++) { q.p.push(b.p[i + j]); q.n.push(b.n[i + j]); } for (let j = i / 3 * 2; j < i / 3 * 2 + 6; j++) q.u.push(b.u[j]); if (c) for (let j = 0; j < 3; j++) q.c.push(c.r, c.g, c.b); }
  }
  for (const [m, part] of by) for (const k in part) { const g = geoOf(part[k]); if (part[k].c) g.setAttribute('color', new Float32BufferAttribute(part[k].c, 3)); G[k].add(new Mesh(g, m)); }
  batches.clear();
}
// 빛 웅덩이는 층마다 한 장, 진짜 점광원 6개는 건물 전체에서 하나만 둔다
let glowMat = null;
const poolLights = buildLights;
buildLights = () => {
  if (!glowMat) { const t = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 62); r.addColorStop(0, 'rgba(255,250,236,.62)'); r.addColorStop(0.4, 'rgba(255,248,230,.24)'); r.addColorStop(1, 'rgba(255,248,230,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); glowMat = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.55 }); glowMat.userData.glow = new Color(0xffffff); lamps.push(glowMat); }
  const part = {}; for (const [x, y, z, a, b] of glowQuads) { const k = zoneOf(x, z), q = part[k] || (part[k] = { p: [], u: [] }); for (const [s, t] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { q.p.push(x + s * a, y, z + t * b); q.u.push((s + 1) / 2, (t + 1) / 2); } }
  for (const k in part) { const m = new Mesh(geoOf(part[k]), glowMat); m.renderOrder = 1; m.userData.zone = k; scene.add(m); }
};
finishFloor = () => {
  buildShell(); const parts = [[new CylinderGeometry(0.024, 0.024, 0.56, 8), M.steel, posts], [new SphereGeometry(0.05, 10, 8), M.steel, balls], [new BoxGeometry(0.026, 0.8, 0.026), M.bar, bars]];
  for (const [geo, mat, list] of parts) { const by = {}; for (const q of list) (by[zoneOf(q.p[0], q.p[2])] ||= []).push(q); for (const k in by) inst(geo, mat, by[k]).userData.zone = k; }
  buildSigns(); buildLights();
};
// ---- 아트리움: 실제 층이 위아래에 있으므로 흉내 낸 층은 만들지 않는다. 자료가 없는 5층만 v03처럼 모식으로 남긴다 ----
const atrium0 = atrium, voids0 = groundVoids, front0 = frontVoid;
groundVoids = (n) => { if (n === 1) voids0(1); };
atrium = (n, x0, x1, openEnds) => {
  for (const [c, s] of [[VS, 1], [VN, -1]]) box(x0, x1, CEIL, STORY - 0.35, Math.min(c, c - s * 0.18), Math.max(c, c - s * 0.18), M.wallWarm, N0);
  [[x0, -1, openEnds[0]], [x1, 1, openEnds[1]]].forEach(([x, d, op]) => { const a = Math.min(x, x + d * 0.1), b = Math.max(x, x + d * 0.1); box(a, b, CEIL + 0.06, STORY - (op === 'wall' ? 0 : 0.34), VN - 0.18, VS + 0.18, M.wall, N0); if (n === 1) box(a, b, -2, -0.35, -14.9, -7.2, M.wall, N0); if (op === 'rail') voidRail('z', x, VN, VS, 0); else if (op === 'wall') box(a, b, -0.4, CEIL + 0.1, VN, VS, M.wall); });
  voidRail('x', VS - 0.09, x0, x1, 0); voidRail('x', VN + 0.09, x0, x1, 0); open(x0, x1, VS, VS); open(x0, x1, VN, VN); open(x0, x0, VN, VS); open(x1, x1, VN, VS); for (let x = x0 + 3; x < x1; x += 7.2) lampSpots.push([x, 3.4, (VS + VN) / 2]);
  if (n > 1) { mapArea(x0, x1, VN, VS, 'B', '아트리움 (아래가 보임)'); infos.push({ x0, x1, y0: -0.3, y1: 0.45, z0: VN + 0.02, z1: VS - 0.02, title: '아트리움', body: '1~5층 피난계획도에 같은 자리의 긴 개구부가 그려져 있다. 난간과 색은 1층 사진 52~55를 따랐다. 아래로 보이는 것은 이 건물의 실제 아래층이고, 5층 높이만 모식이다.', grade: 'B' }); }
  if (n < 4) return;
  const y = STORY, N = N0; for (const [c, s, wall, dir] of [[VS, 1, -7.2, 'n'], [VN, -1, -14.9, 's']]) { // 5층 가운데: 자료가 없어 아트리움에서 보이는 면만
    const a = Math.min(c, c - s * 0.18), b = Math.max(c, c - s * 0.18), w0 = Math.min(c, wall), w1 = Math.max(c, wall), f = { x: 0, z: wall, dir, y }, q = dir === 's' ? 1 : -1; box(x0, x1, y - 0.35, y + 0.5, a, b, M.wallWarm, N); for (const [h, r] of [[1.06, 0.03], [0.76, 0.026]]) box(x0, x1, y + h - r, y + h + r, (a + b) / 2 - r, (a + b) / 2 + r, M.steel, N); for (let x = x0 + 0.9; x < x1; x += 1.8) { posts.push({ p: [x, y + 0.78, (a + b) / 2] }); balls.push({ p: [x, y + 1.06, (a + b) / 2] }); }
    box(x0, x1, y + CEIL, 2 * STORY, a, b, M.wallWarm, N); box(x0, x1, y - 0.2, y, w0, w1, M.floor, N); box(x0, x1, y + CEIL, y + CEIL + 0.04, w0, w1, M.ceil, N); box(x0, x1, y, y + CEIL, s > 0 ? wall : wall - 0.1, s > 0 ? wall + 0.1 : wall, M.wall, N); let i = 0; for (let x = x0 + 1.8; x < x1 - 1; x += 3.6, i++) { const l = q * x; on(f, l - 0.52, l + 0.52, 0, 2.53, 0, 0.05, P.mid.frame, N); on(f, l - 0.46, l + 0.46, 0, 2.05, 0.05, 0.06, P.mid.leaf[i % 2], N); lamp(x, (w0 + w1) / 2, y + CEIL, true); }
  }
  for (const [x, d] of [[x0, -1], [x1, 1]]) box(Math.min(x, x + d * 0.1), Math.max(x, x + d * 0.1), STORY - 0.4, 2 * STORY, -14.9, -7.2, M.wall, N); box(x0, x1, 2 * STORY, 2 * STORY + 0.02, -15, -7.2, M.skyGlow || (M.skyGlow = glow(0xdfe6e6)), N);
};
// 정문 홀 위 뚫린 자리: 2층이 유리벽을, 2·3층이 자기 난간과 옆벽을 만든다
frontVoid = (n) => {
  const N = N0, bot = n === 2 ? -STORY + CEIL : -0.35, top = n === 3 ? CEIL : STORY - 0.35; open(95.4, 109.8, -7.2, -7.2); voidRail('x', -7.11, 95.4, 109.8, 0); for (const [a, b] of [[95.3, 95.4], [109.8, 109.9]]) box(a, b, bot, top, -7.2, -1.7, M.wall, N); if (n === 2) box(95.4, 109.8, bot, -0.35, -7.2, -7.1, M.wall, N); if (n === 2) box(95.4, 109.8, CEIL, top, -7.2, -7.1, M.wall, N); if (n === 3) box(95.4, 109.8, CEIL, CEIL + 0.05, -7.2, -1.6, M.ceil, N);
  const g0 = n === 2 ? -STORY + 3.2 : -0.35; if (n === 2) box(95.4, 109.8, bot, g0, -1.8, -1.7, M.wall, N); box(95.4, 109.8, g0, top, -1.68, -1.66, M.sky, N); for (let x = 95.4; x <= 109.9; x += 1.2) box(x - 0.04, x + 0.04, g0, top, -1.78, -1.68, M.alu, N); for (let h = g0; h < top; h += 1.3) box(95.4, 109.8, h - 0.03, h + 0.03, -1.77, -1.69, M.alu, N);
  info({ x: 102.6, z: -1.7, dir: 'n' }, -7, 7, -0.6, 2.2, 0.3, '뚫린 공간 (OPEN)', '도면에 OPEN으로 적힌 자리다. 아래로 1층 중앙 홀이 보인다. 유리벽 모양은 모식이다.', 'B'); mapArea(95.4, 109.8, -7.2, -1.8, 'B', 'OPEN');
};
// 1층 X자 계단 밑: 정문 쪽 홀이 참 아래로 지나간다. 양 끝의 방향은 xWell이 정하고, 여기서는 6단과 막는 벽만 만든다.
function x1F(LOB) {
  const nam = P.nam.wall, cm = -10.34, c0 = -12.88, c1 = -7.8; open(44.2, 44.2, c0, cm - 0.07); open(58.2, 58.2, -13, -7.2); open(56.4, 56.4, c0, cm - 0.08); ends.push({ axis: 'x', s: 44.2, q: 1, c0, c1: cm - 0.07, y: 0, st: 'nam' }, { axis: 'x', s: 58.2, q: -1, c0, c1, y: 0, st: 'nam' });
  stairs('x', c0, cm - 0.07, 58.2, 56.4, 0, LOB, 6, M.step, M.nose); wedge('x', cm - 0.07, cm + 0.07, [[44.2, LOB - 0.1, 3.72], [47.8, LOB - 0.1, 1.9]], nam); wedge('x', cm - 0.07, cm + 0.07, [[54.6, LOB - 0.1, 1.9], [58.2, LOB - 0.1, 0]], nam); box(56.28, 56.4, 1.6, 2.85, c0, cm - 0.07, nam); box(58.08, 58.2, 0, CEIL, -7.8, -7.2, P.mid.wall); box(58.1, 58.2, LOB - 0.2, -0.2, c0, c1, nam, N0);
  guard('x', cm - 0.13, 56.4, LOB, 58.1, 0); mapArea(44.2, 58.2, c0, cm, 'B', stairLabel('T10', 1)); mapArea(47.9, 58.2, cm, c1, 'B', ''); lampSpots.push([51, 1.3, -9]); for (const x of [49.6, 53]) lamp(x, -10.2, LOB + 2.65, true);
}

// ---- 쌓기 ----
const tag = (list, from, n, y) => { for (let i = from; i < list.length; i++) { const v = list[i]; if (y) { if (v.st && !v.title) v.st = v.st.map(([s, a, b]) => [s, a + y, b + y]); if (v.a !== undefined) { v.a += y; v.b += y; } if (v.y0 !== undefined) { v.y0 += y; v.y1 += y; } } v.f = n; } };
function sort2zones(g, G) { // 낱개 물건을 구역으로 보낸다
  const box3 = (m) => { if (m.isInstancedMesh) return m.boundingSphere ? m.boundingSphere.center : null; m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center; return { x: c.x * m.scale.x * Math.cos(m.rotation.y) + m.position.x, z: m.position.z + (m.rotation.y ? 0 : c.z) }; };
  const loose = new Map(); for (const m of [...g.children]) {
    if (G.all.includes(m)) continue; const c = m.userData.zone ? null : m.geometry ? box3(m) : m.position, k = m.userData.zone || zoneOf(c.x, c.z); if (!m.isMesh || m.isInstancedMesh || m.renderOrder || m.children.length || m.material.vertexColors) { G[k].add(m); continue; }
    const [mat] = m.material.transparent ? mergedMat(m.material) : [m.material], q = k + mat.uuid; if (!loose.has(q)) loose.set(q, { k, mat, list: [] }); loose.get(q).list.push(m); // 손잡이·유리처럼 같은 재질의 낱개는 한 덩어리로 굽는다
  }
  for (const { k, mat, list } of loose.values()) {
    if (list.length === 1) { list[0].material = mat; G[k].add(list[0]); continue; } const b = { p: [], n: [], u: [] };
    for (const m of list) { m.updateMatrix(); const o = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); o.applyMatrix4(m.matrix); const { position: P0, normal: N1, uv: U0 } = o.attributes; for (let i = 0; i < P0.count; i++) { b.p.push(P0.getX(i), P0.getY(i), P0.getZ(i)); b.n.push(N1.getX(i), N1.getY(i), N1.getZ(i)); b.u.push(U0 ? U0.getX(i) : 0, U0 ? U0.getY(i) : 0); } g.remove(m); }
    G[k].add(new Mesh(geoOf(b), mat));
  }
}
function buildBuilding() {
  const world = scene; for (let n = 0; n <= 5; n++) {
    const g = new Object3D(), G = { all: [] }; g.position.y = n ? FY(n) : 0; for (const k of ZONES) { G[k] = new Object3D(); G.all.push(G[k]); g.add(G[k]); } world.add(g); roots.push(G); scene = g; FLOOR = n; for (const a of PER) a.length = 0;
    const from = [volumes.length, surfaces.length, infos.length, areas.length, lampSpots.length];
    if (n) FLOORS[n].build(); else { buildPalette(); buildStairs(); finishFloor(); }
    flushZones(G); sort2zones(g, G); tag(volumes, from[0], n, g.position.y); tag(surfaces, from[1], n, g.position.y); tag(infos, from[2], n, g.position.y); tag(areas, from[3], n, 0); for (let i = from[4]; i < lampSpots.length; i++) lampSpots[i][1] += g.position.y;
  }
  for (const a of PER) a.length = 0; flushSigns(); scene = world; poolLights(); buildGrid();
}

// ---- 충돌: 층이 다섯 배라 6m 칸으로 나눠 가까운 것만 본다 ----
const CELL = 6, gridV = new Map(), gridS = new Map(), cellKey = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL), NONE = [];
function buildGrid() {
  const put = (G, v, x0, x1, z0, z1) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++) { const q = i * 4096 + k; if (!G.has(q)) G.set(q, []); G.get(q).push(v); } };
  for (const v of volumes) { v.lo = Math.min(...v.st.map((p) => p[1])); v.hi = Math.max(...v.st.map((p) => p[2])); const [x0, x1, z0, z1] = v.axis === 'z' ? [v.c0, v.c1, v.s0, v.s1] : [v.s0, v.s1, v.c0, v.c1]; put(gridV, v, x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4); }
  for (const s of surfaces) put(gridS, s, s.x0, s.x1, s.z0, s.z1);
}
groundAt = (x, z, y) => { let best = null; for (const s of gridS.get(cellKey(x, z)) || NONE) { if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const t = s.axis === 'z' ? (z - s.z0) / (s.z1 - s.z0) : (x - s.x0) / (s.x1 - s.x0), h = s.a + (s.b - s.a) * t; if (h <= y + STEP && (best === null || h > best)) best = h; } return best; };
hitAt = (x, z, y) => {
  for (const v of gridV.get(cellKey(x, z)) || NONE) {
    if (v.hi <= y + STEP || v.lo >= y + BODY) continue; const [a0, a1, b0, b1] = v.axis === 'z' ? [v.c0, v.c1, v.s0, v.s1] : [v.s0, v.s1, v.c0, v.c1]; if (x + RADIUS <= a0 || x - RADIUS >= a1 || z + RADIUS <= b0 || z - RADIUS >= b1) continue;
    for (const [dx, dz] of RING) { const s = spanAt(v, x + dx, z + dz); if (s && s[1] > y + STEP && s[0] < y + BODY) return v; }
  } return null;
};
lookInfo = (o, d) => {
  let best = null, bt = 9; for (const i of infos) { if (i.y0 > o.y + 9 || i.y1 < o.y - 9 || i.x0 > o.x + 9 || i.x1 < o.x - 9 || i.z0 > o.z + 9 || i.z1 < o.z - 9) continue; const t = rayBox(o, d, i); if (t !== null && t < bt) { bt = t; best = i; } } if (!best) return null;
  for (let t = 0.1; t < bt - 0.12; t += 0.05) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; for (const v of gridV.get(cellKey(x, z)) || NONE) { if (v.why || v.clear || y <= v.lo || y >= v.hi) continue; const s = spanAt(v, x, z); if (s && y > s[0] && y < s[1]) return null; } } return best;
};

// ---- 지금 층과 보일 층 ----
const floorAt = (y) => Math.max(1, Math.min(5, Math.floor((y + 0.12) / STORY) + 1)); // 계단 위에서는 아래쪽 층
const nearFloor = (y) => Math.max(1, Math.min(5, Math.round(y / STORY) + 1));
const WELL = [['T08', 1.1, 6.1, -26.8, -18.4], ['T10', 44.2, 58.2, -12.88, -7.8], ['T09', 95.4, 109.8, -20.6, -13], ['T01', 145.3, 150.6, -13, -7.4], ['T07', 8.83, 15.1, -76.4, -70], ['T06', 6.34, 14.1, -113.9, -106.1]];
// 지금 밟고 있는 바닥이 어느 층 파일의 것인지로 층을 정한다. 층을 잇는 계단 위에서만 높이로 정한다
const stairFloor = (x, y, z) => { const n = floorAt(y); if (n === 1 && y > HALF - 0.1 && z < -60 && x < (z < -100 ? 10.76 : 16)) return 2; /* 2층에서 내려가는 막힌 줄 */ const w = WELL.find(([, a, b, c, d]) => x > a - 0.3 && x < b + 0.3 && z > c - 0.3 && z < d + 0.3), l = w && linkOf(w[0], n); return l && !l.open ? n : nearFloor(y); };
const floorOf = (x, y, z) => { let b = null; for (const s of gridS.get(cellKey(x, z)) || NONE) { if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const t = s.axis === 'z' ? (z - s.z0) / (s.z1 - s.z0) : (x - s.x0) / (s.x1 - s.x0), h = s.a + (s.b - s.a) * t; if (Math.abs(h - y) < 0.12 && (!b || s.f)) b = s; } return b && b.f || stairFloor(x, y, z); };
const hereFloor = () => floorOf(state.x, state.y, state.z);
let shown = '';
function updateVisible() {
  const n = hereFloor(), set = new Set(ZONES.map((k) => n + k)), { x, z } = state; if (n !== 5) set.delete(n + 'R');
  for (const [, a, b, c, d, k, [lo, hi]] of NEAR) if (n >= lo && n <= hi && x > a && x < b && z > c && z < d) for (const m of [n - 1, n + 1]) if (m >= lo && m <= hi) for (const z of k) set.add(m + z);
  if (n < 5 && x > ATRIUM[0] && x < ATRIUM[1] && z > ATRIUM[2] && z < ATRIUM[3]) for (const m of [1, 2, 3, 4]) for (const k of 'WME') set.add(m + k);
  const key = [...set].sort().join(); if (key === shown) return; shown = key; for (let f = 1; f <= 5; f++) for (const k of ZONES) roots[f][k].visible = set.has(f + k); for (let f = 1; f <= 5; f++) $('f' + f).classList.toggle('active', f === n);
}
runLights = (dt) => {
  const near = []; lampSpots.forEach((s, i) => { const dy = s[1] - state.y - 1.5; if (dy > 3.6 || dy < -3.6) return; const d = Math.hypot(s[0] - state.x, dy * 2, s[2] - state.z); if (d < 30) near.push([d, i]); }); near.sort((a, b) => a[0] - b[0]); const top = near.slice(0, POOL).map((q) => q[1]);
  for (const q of pool) { const on = q.s !== null && top.includes(q.s); q.k = Math.max(0, Math.min(1, q.k + (on ? 1 : -1) * dt * 3.2)); if (!on && (q.k === 0 || q.s === null)) { const free = top.find((i) => !pool.some((o) => o.s === i)); q.s = free === undefined ? null : free; if (q.s !== null) q.p.position.set(...lampSpots[q.s]); } q.p.intensity = state.night ? 0 : 7 * q.k; }
};
place = () => {
  const { x, y, z } = state, n = floorAt(y), up = y - FY(n); for (const [id, a, b, c, d] of WELL) if (x > a && x < b && z > c && z < d && (up > 0.2 || y < -0.2)) { if (y < 0 && !(id === 'T10')) return `${SHAFTS[id].name} · 1층 아래 참`; const l = linkOf(id, n); if (y > 0 && l) return `${SHAFTS[id].name} · ${n}층–${n + 1}층 (${l.open ? l.grade + ' 연결' : '막힘'})`; }
  const m = floorOf(x, y, z), yy = y - FY(m); for (const p of FLOORS[m].places) if (x >= p[1] && x <= p[2] && z >= p[3] && z <= p[4] && yy >= p[5] && yy <= p[6]) return p[0]; return `5호관 ${m}층`;
};
const viewsOf = (n) => FLOORS[n].views.map((v) => [`${n}층 · ${v[0]}`, v[1], v[2] + FY(n), ...v.slice(3)]), VIEWS = [];
const goFloor = (n) => { Object.assign(state, { x: 3.6, y: FY(n), z: -14.2, yaw: 0, pitch: -0.05, view: VIEWS.findIndex((v) => v[0].startsWith(`${n}층`)) - 1 }); toast(`${n}층 — 남서 계단 앞`); };
const WORLD = {
  name: '5호관', ambient: 1.2, sky: 0xcfd8da, build: buildBuilding, places: [], get views() { return VIEWS; },
};
VIEWS.push(['1층 · 남서 계단 앞 (5층까지 이어짐)', 3.6, 0, -13.4, 0, -0.02], ...[1, 2, 3, 4, 5].flatMap(viewsOf));
startFloor();
{
  const t0 = tick, draw0 = drawMap, every = areas.slice(); tick = () => { updateVisible(); t0(); };
  drawMap = () => { const n = hereFloor(), all = areas.splice(0, areas.length, ...every.filter((a) => a.f === n)); draw0(); areas.splice(0, areas.length, ...all); const g = $('map').getContext('2d'); g.fillStyle = 'rgba(10,14,12,.8)'; g.fillRect(72, 8, 46, 28); g.fillStyle = '#ffd968'; g.fillText(`${n}층`, 79, 23); };
  for (let n = 1; n <= 5; n++) $('f' + n).addEventListener('click', () => { if (state.started) goFloor(n); }); addEventListener('keydown', (e) => { if (state.started && /^Digit[1-5]$/.test(e.code)) goFloor(Number(e.code.slice(5))); });
  updateVisible(); Object.assign(window.__world, { LINKS, SHAFTS, WELL, FY, FLOORS, goFloor, renderer, roots, pool, nearFloor, floorOf, step, groundAt, hitAt, lookInfo, place, zoneOf });
}
