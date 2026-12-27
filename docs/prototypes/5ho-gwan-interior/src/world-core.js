// ================= 층별 미리보기 월드 공용 엔진 (B1 · 5남 1층) =================
// 보이는 덩어리가 곧 충돌체다: box·wedge로 만든 부피(volumes)를 재질별로 합쳐 그리고, 같은 부피로 막는다.
// 계단은 기울어진 바닥면(surfaces)으로 걷는다. 단위 1=1m, 북=-z, 서=-x, yaw 0=북·π/2=서.
let renderer, scene, camera, flash, lastT = 0;
const pickables = [];                    // kit.js inst()용
const volumes = [], surfaces = [], infos = [], areas = [], lamps = [], batches = new Map();
const state = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, started: false, night: false, view: -1 };
const keys = {}, joy = { on: false, dx: 0, dy: 0 };
const EYE = 1.62, BODY = 1.72, STEP = 0.5, RADIUS = 0.28;

// ---- 부피 ----
const batchOf = (mat) => { let b = batches.get(mat); if (!b) batches.set(mat, b = { p: [], n: [], u: [] }); return b; };
// 네 점(반시계)으로 면 하나. UV는 미터 단위 좌표 ÷ 재질의 tile(미터) — 큰 벽이든 작은 벽이든 무늬 크기가 같다.
function quad(mat, a, b, c, d) {
  let n = [0, 0, 0]; const pts = [a, b, c, d]; // 한쪽 변이 0인 면(삼각형)도 법선이 나오도록 네 변을 모두 더한다
  for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[(i + 1) % 4]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }
  const l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-9) return;
  n = n.map((v) => v / l);
  const B = batchOf(mat), t = mat.userData.tile || [1, 1];
  const uv = (p) => Math.abs(n[1]) > 0.5 ? [p[0] / t[0], -p[2] / t[1]] : Math.abs(n[0]) > 0.5 ? [-Math.sign(n[0]) * p[2] / t[0], p[1] / t[1]] : [Math.sign(n[2]) * p[0] / t[0], p[1] / t[1]];
  for (const q of [a, b, c, a, c, d]) { B.p.push(q[0], q[1], q[2]); B.n.push(n[0], n[1], n[2]); const w = uv(q); B.u.push(w[0], w[1]); }
}
// 축(axis='z' 또는 'x')을 따라 [위치, 아래, 위] 단면이 이어지는 덩어리. 난간벽·계단 밑면·경사 벽에 쓴다.
function wedge(axis, c0, c1, st, mat, opt) {
  const o = opt || {};
  const P = (c, s, y) => axis === 'z' ? [c, y, s] : [s, y, c];
  const Q = (a, b, c, d) => axis === 'z' ? quad(mat, a, b, c, d) : quad(mat, d, c, b, a);
  for (let i = 0; i + 1 < st.length; i++) {
    const [s0, b0, t0] = st[i], [s1, b1, t1] = st[i + 1];
    Q(P(c0, s1, t1), P(c1, s1, t1), P(c1, s0, t0), P(c0, s0, t0));   // 윗면
    Q(P(c0, s0, b0), P(c1, s0, b0), P(c1, s1, b1), P(c0, s1, b1));   // 밑면
    Q(P(c1, s1, b1), P(c1, s0, b0), P(c1, s0, t0), P(c1, s1, t1));
    Q(P(c0, s0, b0), P(c0, s1, b1), P(c0, s1, t1), P(c0, s0, t0));
  }
  const [sa, ba, ta] = st[0], [sz, bz, tz] = st[st.length - 1];
  Q(P(c1, sa, ba), P(c0, sa, ba), P(c0, sa, ta), P(c1, sa, ta));
  Q(P(c0, sz, bz), P(c1, sz, bz), P(c1, sz, tz), P(c0, sz, tz));
  if (o.solid === false) return;
  volumes.push({ axis, c0, c1, s0: sa, s1: sz, st, name: o.name || '' });
}
const box = (x0, x1, y0, y1, z0, z1, mat, opt) => wedge('z', x0, x1, [[z0, y0, y1], [z1, y0, y1]], mat, opt);
// 보이지 않는 경계: 부딪히면 이유를 알려 준다 (이번에 만들지 않은 곳).
const limit = (x0, x1, y0, y1, z0, z1, why) => volumes.push({ axis: 'z', c0: x0, c1: x1, s0: z0, s1: z1, st: [[z0, y0, y1], [z1, y0, y1]], why });
function flush() {
  for (const [mat, b] of batches) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new Float32BufferAttribute(b.u, 2));
    scene.add(new Mesh(g, mat));
  }
}
const floor = (x0, x1, z0, z1, y, mat, thick) => { box(x0, x1, y - (thick || 0.2), y, z0, z1, mat); surfaces.push({ x0, x1, z0, z1, a: y, b: y, axis: 'z' }); };
// 계단: from(높은 쪽)에서 to(낮은 쪽)로 내려간다. n = 챌면 수, 디딤 폭 = |to-from|/n
function stairs(axis, c0, c1, from, to, yTop, yLow, n, mat, nose, under) {
  const d = (to - from) / n, h = (yTop - yLow) / n;
  for (let i = 1; i < n; i++) {
    const s = from + d * (i - 1), e = s + d, y = yTop - h * i, lo = under === undefined ? yLow : Math.max(yLow, y - under);
    const st = d > 0 ? [[s, lo, y], [e, lo, y]] : [[e, lo, y], [s, lo, y]];
    wedge(axis, c0, c1, st, mat);
    if (nose) { const k = Math.sign(d) * 0.05, a = [e - k, y, y + 0.006], b = [e, y, y + 0.006]; wedge(axis, c0 + 0.03, c1 - 0.03, d > 0 ? [a, b] : [b, a], nose, { solid: false }); }
  }
  if (nose) { const k = Math.sign(d) * 0.05, a = [from - k, yTop, yTop + 0.006], b = [from, yTop, yTop + 0.006]; wedge(axis, c0 + 0.03, c1 - 0.03, d > 0 ? [a, b] : [b, a], nose, { solid: false }); }
  const last = to - d; wedge(axis, c0, c1, d > 0 ? [[last, yLow - 0.2, yLow], [to, yLow - 0.2, yLow]] : [[to, yLow - 0.2, yLow], [last, yLow - 0.2, yLow]], mat); // 맨 아랫단 앞바닥
  const lo = Math.min(from, to), hi = Math.max(from, to), yl = d > 0 ? yTop : yLow, yh = d > 0 ? yLow : yTop;
  surfaces.push(axis === 'z' ? { x0: c0, x1: c1, z0: lo, z1: hi, a: yl, b: yh, axis } : { x0: lo, x1: hi, z0: c0, z1: c1, a: yl, b: yh, axis });
}

// ---- 벽에 붙는 물건: frame = { x, z, dir } — dir은 물건이 바라보는 쪽(n·s·e·w). 로컬 (l=왼쪽→오른쪽, d=벽에서 앞으로) ----
const DIRS = { s: [1, 0, 0, 1, 0], n: [-1, 0, 0, -1, Math.PI], e: [0, -1, 1, 0, Math.PI / 2], w: [0, 1, -1, 0, -Math.PI / 2] };
function on(frame, l0, l1, y0, y1, d0, d1, mat, opt) {
  const [lx, lz, dx, dz] = DIRS[frame.dir], b = frame.y || 0;
  const xs = [frame.x + lx * l0 + dx * d0, frame.x + lx * l1 + dx * d1], zs = [frame.z + lz * l0 + dz * d0, frame.z + lz * l1 + dz * d1];
  box(Math.min(...xs), Math.max(...xs), b + y0, b + y1, Math.min(...zs), Math.max(...zs), mat, opt);
}
function panel(frame, l, y, d, w, h, mat) {
  const [lx, lz, dx, dz, ry] = DIRS[frame.dir];
  const m = new Mesh(new PlaneGeometry(w, h), mat);
  m.position.set(frame.x + lx * l + dx * d, (frame.y || 0) + y, frame.z + lz * l + dz * d); m.rotation.y = ry; scene.add(m); return m;
}
function info(frame, l0, l1, y0, y1, depth, title, body, grade) {
  const [lx, lz, dx, dz] = DIRS[frame.dir], b = frame.y || 0;
  const xs = [frame.x + lx * l0 - dx * 0.1, frame.x + lx * l1 + dx * depth], zs = [frame.z + lz * l0 - dz * 0.1, frame.z + lz * l1 + dz * depth];
  infos.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: b + y0, y1: b + y1, z0: Math.min(...zs), z1: Math.max(...zs), title, body, grade });
}
const GRADE = { A: '근거: 현장 사진', B: '근거: 도면·문 사진 (모식)', C: '미확인' };

// ---- 재질: 모두 코드가 그린 무늬다 ----
const flat = (color, rough, metal) => new MeshStandardMaterial({ color, roughness: rough === undefined ? 0.8 : rough, metalness: metal || 0 });
const glow = (color) => { const m = new MeshBasicMaterial({ color }); m.userData.glow = new Color(color); lamps.push(m); return m; };
function tiled(tile, px, draw, rough, seed) {
  const t = canvasTex(px[0], px[1], (g, w, h) => draw(g, w, h, seeded(seed || 7)), [1, 1]);
  const m = new MeshStandardMaterial({ map: t, roughness: rough === undefined ? 0.85 : rough }); m.userData.tile = tile; return m;
}
const terrazzo = (base, chips, joint, rough, seed) => tiled([1.8, 1.8], [512, 512], (g, w, h, r) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) { g.fillStyle = chips[(r() * chips.length) | 0]; g.globalAlpha = 0.35 + r() * 0.6; const s = 1 + r() * 3.6; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 0.05; for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? '#000' : '#fff'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 80, 20 + r() * 50, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = joint; for (const q of [0, 256]) { g.fillRect(q, 0, 2, h); g.fillRect(0, q, w, 2); }
}, rough, seed);
const plaster = (base, seed) => tiled([3.2, 3.2], [512, 512], (g, w, h, r) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.globalAlpha = 0.025; g.fillStyle = r() > 0.45 ? '#6b5a3a' : '#fff'; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 110, 14 + r() * 70, r() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 0.12; g.fillStyle = '#4a4030'; for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 1 + r() * 5, 1);
  g.globalAlpha = 1;
}, 0.92, seed);
const acoustic = (base, seed) => tiled([1.2, 1.2], [512, 512], (g, w, h, r) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  speckle(g, w, h, r, 1500, ['rgba(70,66,56,.5)', 'rgba(90,86,74,.32)', 'rgba(255,255,255,.4)'], 6, 3);
  g.fillStyle = 'rgba(80,76,66,.5)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 256, w, 2); g.fillRect(0, 0, 2, 256); g.fillRect(256, 256, 2, 256);
}, 0.96, seed);
function signTex(w, h, draw) { return new MeshBasicMaterial({ map: canvasTex(w, h, draw) }); }
const dim = (m) => { lamps.push(m); m.userData.glow = new Color(0xffffff); m.userData.sign = true; return m; };
const plate = (text, w, h, size) => dim(signTex(w || 256, h || 72, (g, W, H) => { g.fillStyle = '#1d2f6b'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6); g.fillStyle = '#fff'; g.font = `bold ${size || 40}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 2); }));

// ---- 자주 쓰는 물건 ----
let M; // 공용 재질: 아래 buildMaterials()
function buildMaterials() {
  M = {
    wall: plaster('#ebe4cf', 3), wallWarm: plaster('#e0d3bb', 5), white: plaster('#eceae2', 8), ceil: acoustic('#dcdad0', 11),
    floor: terrazzo('#c9c2b0', ['#8d8674', '#6f6a5c', '#efe9da', '#a89c84', '#524e44'], 'rgba(60,54,44,.75)', 0.34, 21),
    floorDark: terrazzo('#7f7768', ['#5a5448', '#a39a86', '#3f3b33', '#c2b8a2'], 'rgba(40,36,30,.7)', 0.3, 23),
    granite: terrazzo('#a08c80', ['#6e5a50', '#c9b8ac', '#54463f', '#8a766a'], 'rgba(0,0,0,0)', 0.4, 25),
    step: terrazzo('#a79d88', ['#7c7362', '#d2c8b2', '#5a5346'], 'rgba(0,0,0,0)', 0.6, 27),
    base: flat(0x17181a, 0.55), nose: flat(0x33292a, 0.7), steel: flat(0xc3c6c8, 0.24, 0.22), steelDull: flat(0x9a9d9f, 0.42, 0.2), alu: flat(0x9aa09c, 0.5, 0.4),
    doorGray: flat(0x8b93a6, 0.55), doorBrown: flat(0x84767a, 0.6), frameGray: flat(0x6e7484, 0.6), dark: flat(0x1b1d20, 0.5), black: flat(0x0c0d0e, 0.6),
    yellow: tiled([0.3, 0.3], [64, 64], (g, w, h) => { g.fillStyle = '#e3b414'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4980c'; for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(8 + i * 16, 8 + k * 16, 4.5, 0, 7); g.fill(); } }, 0.75),
    red: flat(0xb3241c, 0.5), glassDark: flat(0x2b3a44, 0.15, 0.2), frost: flat(0xd6dcd8, 0.5), tube: glow(0xf6f8ff), paper: flat(0xf0efe8, 0.9),
  };
}
const baseboard = (frame, l0, l1, h) => on(frame, l0, l1, 0, h || 0.13, 0, 0.018, M.base, { solid: false });
function lamp(x, z, y, alongX, len) { const L = (len || 1.2) / 2, w = 0.15; box(x - (alongX ? L : w), x + (alongX ? L : w), y - 0.045, y - 0.004, z - (alongX ? w : L), z + (alongX ? w : L), M.tube, { solid: false }); }
// 사무실형 외문: 문틀·손잡이·도어클로저. o = { w, h, mat, text, transom, info, grade, vent }
function door(frame, l, o) {
  const w = o.w || 0.95, h = o.h || 2.08, mat = o.mat || M.doorGray, a = l - w / 2, b = l + w / 2, top = h + (o.transom || 0);
  for (const [p, q] of [[a - 0.07, a], [b, b + 0.07]]) on(frame, p, q, 0, top + 0.07, 0, 0.07, M.frameGray, { solid: false });
  on(frame, a - 0.07, b + 0.07, top, top + 0.07, 0, 0.07, M.frameGray, { solid: false });
  if (o.transom) { on(frame, a, b, h, h + 0.06, 0, 0.06, M.frameGray, { solid: false }); on(frame, a, b, h + 0.06, top, 0, 0.03, M.glassDark, { solid: false }); }
  const leaves = o.double ? [[a, l - 0.006, 1], [l + 0.006, b, -1]] : [[a, b, o.hinge === 'l' ? 1 : -1]];
  for (const [p, q, s] of leaves) {
    on(frame, p, q, 0.01, h, 0, 0.045, mat, { solid: false });
    const k = s > 0 ? q - 0.1 : p + 0.1;
    on(frame, k - 0.03, k + 0.03, 0.93, 1.07, 0.045, 0.06, M.steelDull, { solid: false }); on(frame, k - 0.028, k + 0.028, 0.97, 1.026, 0.06, 0.11, M.steel, { solid: false });
  }
  if (o.text) panel(frame, o.signAt || l, top + 0.14, 0.03, 0.34, 0.1, plate(o.text));
  info(frame, a, b, 0, top, 0.14, o.title || o.text || '문', o.info || '문이 닫혀 있다. 내부는 미확인이라 그리지 않았다.', o.grade || 'A');
}
function extinguisher(frame, l) {
  const g = new CylinderGeometry(0.075, 0.08, 0.42, 14), [lx, lz, dx, dz] = DIRS[frame.dir], y = frame.y || 0;
  const m = new Mesh(g, M.red); m.position.set(frame.x + lx * l + dx * 0.12, y + 0.33, frame.z + lz * l + dz * 0.12); scene.add(m);
  on(frame, l - 0.03, l + 0.03, 0.54, 0.62, 0.09, 0.15, M.black, { solid: false }); on(frame, l - 0.07, l + 0.05, 0.62, 0.65, 0.1, 0.14, M.black, { solid: false });
  on(frame, l - 0.09, l + 0.09, 0.8, 0.96, 0, 0.008, M.red, { solid: false }); on(frame, l - 0.06, l + 0.06, 0.84, 0.92, 0.008, 0.01, M.paper, { solid: false });
}
function hydrant(frame, l) {
  on(frame, l - 0.34, l + 0.34, 0.35, 1.62, 0, 0.09, M.steelDull, { solid: false }); on(frame, l - 0.31, l + 0.31, 0.38, 1.28, 0.09, 0.1, M.steel, { solid: false }); on(frame, l - 0.31, l + 0.31, 1.31, 1.59, 0.09, 0.1, M.alu, { solid: false });
  on(frame, l - 0.2, l - 0.06, 1.38, 1.52, 0.1, 0.12, M.red, { solid: false }); on(frame, l + 0.04, l + 0.12, 1.42, 1.5, 0.1, 0.14, M.red, { solid: false }); on(frame, l - 0.27, l - 0.23, 0.75, 0.95, 0.1, 0.12, M.black, { solid: false });
  info(frame, l - 0.34, l + 0.34, 0.35, 1.62, 0.14, '옥내소화전', '사진에 보이는 자리에 놓았다. 안내 문구는 옮기지 않았다.', 'A');
}
// 사물함: cols×rows 칸. 정면 무늬는 그린 것이고 번호·이름은 넣지 않는다.
const lockerFront = {};
function lockers(frame, l0, n, o) {
  const cw = o.cw || 0.3, rows = o.rows, h = o.h, d = o.d || 0.45, key = o.key;
  const body = lockerFront[key + 'b'] || (lockerFront[key + 'b'] = flat(o.body, 0.6));
  const front = lockerFront[key] || (lockerFront[key] = tiled([cw * 3, h / 1], [384, 512], (g, W, H, r) => {
    g.fillStyle = o.css; g.fillRect(0, 0, W, H); const c = W / 3, q = H / rows;
    for (let i = 0; i < 3; i++) for (let k = 0; k < rows; k++) {
      const x = i * c + 5, y = k * q + 5; g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.05})`; g.fillRect(x, y, c - 10, q - 10);
      g.strokeStyle = 'rgba(0,0,0,.42)'; g.lineWidth = 3; g.strokeRect(x, y, c - 10, q - 10); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1.5; g.strokeRect(x + 3, y + 3, c - 16, q - 16);
      g.fillStyle = 'rgba(0,0,0,.34)'; for (let v = 0; v < 3; v++) g.fillRect(x + c * 0.28, y + q * 0.1 + v * 7, c * 0.36, 3);
      g.fillStyle = 'rgba(240,240,232,.8)'; g.fillRect(x + c * 0.26, y + q * 0.32, c * 0.4, q * 0.1); g.fillStyle = '#3b3f40'; g.fillRect(x + c * 0.1, y + q * 0.42, c * 0.13, q * 0.2);
    }
  }, 0.55, 31));
  const w = cw * n; on(frame, l0, l0 + w, 0, h, 0, d, body);
  // 정면 판: 무늬 원점을 물건에 맞춘다
  const g = new PlaneGeometry(w, h), uv = g.attributes && g.attributes.uv; if (uv) for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n / 3);
  const [lx, lz, dx, dz, ry] = DIRS[frame.dir], m = new Mesh(g, front); m.position.set(frame.x + lx * (l0 + w / 2) + dx * (d + 0.004), (frame.y || 0) + h / 2, frame.z + lz * (l0 + w / 2) + dz * (d + 0.004)); m.rotation.y = ry; scene.add(m);
  info(frame, l0, l0 + w, 0, h, d + 0.05, '사물함', o.info || '사진의 색과 칸 배열을 따랐다. 번호와 이름표는 비웠다.', 'A');
}
function bell(frame, l, y) { // 둥근 경종
  const [lx, lz, dx, dz, ry] = DIRS[frame.dir], m = new Mesh(new CylinderGeometry(0.1, 0.12, 0.07, 20), M.red);
  m.rotation.order = 'YXZ'; m.rotation.set(Math.PI / 2, ry, 0); m.position.set(frame.x + lx * l + dx * 0.035, (frame.y || 0) + y, frame.z + lz * l + dz * 0.035); scene.add(m);
}
const block = (x0, x1, y0, y1, z0, z1) => volumes.push({ axis: 'z', c0: x0, c1: x1, s0: z0, s1: z1, st: [[z0, y0, y1], [z1, y0, y1]], clear: true }); // 보이지 않는 막이 (난간 사이)
// 스테인리스 손잡이 레일: 점을 잇는 관
const rail = (pts, r) => scene.add(new Mesh(tubeThrough(pts, r || 0.022, Math.max(8, pts.length * 8), 8), M.steel));

// ---- 이동 ----
function spanAt(v, x, z) {
  const c = v.axis === 'z' ? x : z, s = v.axis === 'z' ? z : x;
  if (c <= v.c0 || c >= v.c1 || s <= v.s0 || s >= v.s1) return null;
  for (let i = 0; i + 1 < v.st.length; i++) { const p = v.st[i], q = v.st[i + 1]; if (s <= q[0]) { const t = (s - p[0]) / (q[0] - p[0] || 1); return [p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; } }
  return null;
}
function groundAt(x, z, y) {
  let best = null;
  for (const s of surfaces) {
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
    const t = s.axis === 'z' ? (z - s.z0) / (s.z1 - s.z0) : (x - s.x0) / (s.x1 - s.x0), h = s.a + (s.b - s.a) * t;
    if (h <= y + STEP && (best === null || h > best)) best = h;
  }
  return best;
}
const RING = [[0, 0]]; for (let i = 0; i < 8; i++) RING.push([Math.cos(i * Math.PI / 4) * RADIUS, Math.sin(i * Math.PI / 4) * RADIUS]);
function hitAt(x, z, y) {
  for (const v of volumes) {
    const [a0, a1, b0, b1] = v.axis === 'z' ? [v.c0, v.c1, v.s0, v.s1] : [v.s0, v.s1, v.c0, v.c1];
    if (x + RADIUS <= a0 || x - RADIUS >= a1 || z + RADIUS <= b0 || z - RADIUS >= b1) continue;
    for (const [dx, dz] of RING) { const s = spanAt(v, x + dx, z + dz); if (s && s[1] > y + STEP && s[0] < y + BODY) return v; }
  }
  return null;
}
// 한 축씩 움직인다. 막히거나 발 디딜 곳이 없으면 그 축만 되돌린다.
function step(p, dx, dz) {
  const q = { x: p.x, y: p.y, z: p.z, why: '' };
  for (const [ax, az] of [[dx, 0], [0, dz]]) {
    if (!ax && !az) continue;
    const x = q.x + ax, z = q.z + az, y = groundAt(x, z, q.y);
    if (y === null || y < q.y - 0.6) continue;
    const v = hitAt(x, z, y);
    if (v) { if (v.why) q.why = v.why; continue; }
    q.x = x; q.z = z; q.y = y;
  }
  return q;
}
// 화면 중앙(또는 누른 곳)의 안내 대상: 벽에 가리면 고르지 않는다.
function rayBox(o, d, b) {
  let t0 = 0, t1 = 9;
  for (const [k, a, z] of [['x', b.x0, b.x1], ['y', b.y0, b.y1], ['z', b.z0, b.z1]]) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < a || o[k] > z) return null; continue; }
    let p = (a - o[k]) / d[k], q = (z - o[k]) / d[k]; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return null;
  }
  return t0;
}
function lookInfo(o, d) {
  let best = null, bt = 9;
  for (const i of infos) { const t = rayBox(o, d, i); if (t !== null && t < bt) { bt = t; best = i; } }
  if (!best) return null;
  for (let t = 0.1; t < bt - 0.12; t += 0.05) for (const v of volumes) { if (v.why || v.clear) continue; const s = spanAt(v, o.x + d.x * t, o.z + d.z * t), y = o.y + d.y * t; if (s && y > s[0] && y < s[1]) return null; }
  return best;
}

// ---- 화면 ----
const $ = (id) => document.getElementById(id);
let toastTimer = 0;
function toast(t) { const e = $('toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.style.display = 'none'; }, 2600); }
function showInfo(i) { $('infoTitle').textContent = i.title; $('infoBody').textContent = i.body; $('infoGrade').textContent = GRADE[i.grade]; $('infoGrade').dataset.g = i.grade; $('info').classList.add('show'); }
function pick(cx, cy) {
  const f = Math.tan(camera.fov * Math.PI / 360), nx = (cx / innerWidth * 2 - 1) * f * camera.aspect, ny = -(cy / innerHeight * 2 - 1) * f;
  const cp = Math.cos(state.pitch), sp = Math.sin(state.pitch), cy2 = Math.cos(state.yaw), sy = Math.sin(state.yaw);
  let v = { x: nx, y: ny * cp + sp, z: ny * sp - cp }; v = { x: v.x * cy2 + v.z * sy, y: v.y, z: -v.x * sy + v.z * cy2 };
  const l = Math.hypot(v.x, v.y, v.z), i = lookInfo({ x: state.x, y: state.y + EYE, z: state.z }, { x: v.x / l, y: v.y / l, z: v.z / l });
  if (i) showInfo(i); else $('info').classList.remove('show');
}
function goView(i) { const v = WORLD.views[i]; if (!v) return; Object.assign(state, { x: v[1], y: v[2], z: v[3], yaw: v[4], pitch: v[5] || 0, view: i }); toast(v[0]); }
let hemi, points = [];
function setNight(on) {
  state.night = on; $('btnNight').classList.toggle('active', on);
  hemi.intensity = on ? 0.09 : WORLD.ambient; flash.intensity = on ? 60 : 0;
  for (const p of points) p.intensity = on ? 0 : p.userData.day;
  for (const m of lamps) m.color.copy(m.userData.glow).multiplyScalar(on ? (m.userData.sign ? 0.22 : 0.12) : 1);
  scene.background = new Color(on ? 0x050607 : WORLD.sky);
}
function light(x, y, z, power, dist, color) { const p = new PointLight(color || 0xfff4e0, power, dist, 1.6); p.position.set(x, y, z); p.userData.day = power; points.push(p); scene.add(p); }
function drawMap() {
  const cv = $('map'), g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  const list = areas.filter((a) => !a.zone || state.x >= a.zone[0] && state.x <= a.zone[1]);
  const x0 = Math.min(...list.map((a) => a.x0)), x1 = Math.max(...list.map((a) => a.x1)), z0 = Math.min(...list.map((a) => a.z0)), z1 = Math.max(...list.map((a) => a.z1));
  const k = Math.min((W - 16) / (x1 - x0), (H - 16) / (z1 - z0)), X = (x) => W / 2 + (x - (x0 + x1) / 2) * k, Z = (z) => H / 2 + (z - (z0 + z1) / 2) * k;
  for (const a of list) {
    g.fillStyle = { A: '#cfe3d6', B: '#b9c3d8', C: '#6d727c' }[a.g]; g.fillRect(X(a.x0), Z(a.z0), (a.x1 - a.x0) * k, (a.z1 - a.z0) * k);
    g.strokeStyle = '#20302a'; g.lineWidth = 1; g.strokeRect(X(a.x0), Z(a.z0), (a.x1 - a.x0) * k, (a.z1 - a.z0) * k);
    if (a.label) { g.fillStyle = a.g === 'C' ? '#fff' : '#14211b'; g.font = '600 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.label, X((a.x0 + a.x1) / 2), Z((a.z0 + a.z1) / 2)); }
  }
  g.save(); g.translate(X(state.x), Z(state.z)); g.rotate(-state.yaw); g.fillStyle = '#e8412f'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 6); g.lineTo(-6, 6); g.fill(); g.restore();
}
function place() { let n = WORLD.name; for (const p of WORLD.places) if (state.x >= p[1] && state.x <= p[2] && state.z >= p[3] && state.z <= p[4] && state.y >= p[5] && state.y <= p[6]) { n = p[0]; break; } return n; }
let bumpAt = 0;
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.1); lastT = now;
  if (state.started) {
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (joy.on) { f -= joy.dy; s += joy.dx; }
    const l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
    if (l > 0.05) {
      const v = (keys.ShiftLeft || keys.ShiftRight || $('btnRun').classList.contains('active') ? 5.2 : 2.8) * dt, a = Math.sin(state.yaw), c = Math.cos(state.yaw);
      const q = step(state, (-a * f + c * s) * v, (-c * f - a * s) * v);
      state.x = q.x; state.y = q.y; state.z = q.z;
      if (q.why && performance.now() - bumpAt > 2600) { bumpAt = performance.now(); toast(q.why); }
    }
  }
  const ty = state.y + EYE; camera.position.x = state.x; camera.position.z = state.z;
  camera.position.y = Math.abs(ty - camera.position.y) > 0.9 ? ty : camera.position.y + (ty - camera.position.y) * Math.min(1, dt * 14);
  camera.rotation.y = state.yaw; camera.rotation.x = state.pitch;
  $('place').textContent = place(); if ($('mapWrap').classList.contains('show')) drawMap();
  renderer.render(scene, camera);
}
function bind() {
  const cv = renderer.domElement, look = (dx, dy, k) => { state.yaw -= dx * k; state.pitch = Math.max(-1.4, Math.min(1.4, state.pitch - dy * k)); };
  const night = () => setNight(!state.night), map = () => $('btnMap').classList.toggle('active', $('mapWrap').classList.toggle('show'));
  const next = () => goView((state.view + 1) % WORLD.views.length), run = () => $('btnRun').classList.toggle('active');
  addEventListener('keydown', (e) => { if (e.repeat) return; keys[e.code] = true; if (!state.started) return; if (e.code === 'KeyN') night(); if (e.code === 'KeyM') map(); if (e.code === 'KeyV') next(); if (e.code === 'KeyE') pick(innerWidth / 2, innerHeight / 2); if (e.code === 'Escape') $('info').classList.remove('show'); });
  addEventListener('keyup', (e) => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const drag = new Map();
  cv.addEventListener('pointerdown', (e) => { drag.set(e.pointerId, { x: e.clientX, y: e.clientY, m: 0 }); if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const d = drag.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); look(dx, dy, e.pointerType === 'touch' ? 0.0042 : 0.0032); });
  const up = (e) => { const d = drag.get(e.pointerId); drag.delete(e.pointerId); if (d && d.m < 7 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const j = $('joy'), knob = $('knob'); let id = null;
  const mv = (e) => { const r = j.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.dx = x; joy.dy = y; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
  j.addEventListener('pointerdown', (e) => { id = e.pointerId; joy.on = true; if (j.setPointerCapture) j.setPointerCapture(id); mv(e); }); j.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); });
  const end = (e) => { if (e.pointerId !== id) return; id = null; joy.on = false; joy.dx = joy.dy = 0; knob.style.transform = ''; }; j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  $('btnNight').addEventListener('click', night); $('btnMap').addEventListener('click', map); $('btnView').addEventListener('click', next); $('btnRun').addEventListener('click', run); $('infoClose').addEventListener('click', () => $('info').classList.remove('show'));
  $('startBtn').addEventListener('click', () => { $('start').style.display = 'none'; state.started = true; });
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) $('joy').style.display = 'block';
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
}
function boot() {
  renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 'ontouchstart' in window ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; $('app').appendChild(renderer.domElement);
  scene = new Scene(); camera = new PerspectiveCamera(66, innerWidth / innerHeight, 0.05, 90); camera.rotation.order = 'YXZ'; lastT = performance.now();
  hemi = new HemisphereLight(0xffffff, 0xb8ab90, WORLD.ambient); scene.add(hemi);
  flash = new SpotLight(0xffe8b0, 0, 26, 0.52, 0.5, 1.3); camera.add(flash); camera.add(flash.target); flash.target.position.set(0, 0, -4); scene.add(camera);
  buildMaterials(); WORLD.build(); flush(); setNight(false);
  const s = WORLD.views[0]; Object.assign(state, { x: s[1], y: s[2], z: s[3], yaw: s[4], pitch: s[5] || 0, view: 0 }); camera.position.y = state.y + EYE;
  bind(); window.__world = { WORLD, state, volumes, surfaces, infos, areas, step, groundAt, hitAt, spanAt, lookInfo, goView, setNight, place }; tick();
}
