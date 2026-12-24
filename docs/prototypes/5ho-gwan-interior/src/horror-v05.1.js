// 5호관: 없는 복도 v05.1 「건물 한 바퀴」 — 통합판(1~5층) 위에서 도는 공포 게임
// 건물은 통합 월드 v01 소스를 그대로 읽고(horror-v05.0.edits.mjs가 바꾸는 줄만 다르다), 규칙은 게임 v04.1에서 옮겼다.
// v05.0에서 바꾼 것: 기획의 자리와 흐름, 잡히면 이어서 하기, 유령이 플레이어가 쓴 계단으로 따라오기, 지도의 계단 표시, 긁는 소리.
// 자리와 유령 종류, 숫자는 horror-data-v05.1.js에 모아 두었다.
%%MODULES%%

// ================= 상태 =================
const gameState = { started: false, won: false, lost: false, clues: 0, hasKey: false, startTime: 0, elapsed: 0, caught: 0 };
const survival = { battery: 100, stamina: 100, locked: false };
const taken = {}; // 주운 쪽지
let keySpawned = false, keyTaken = false, exitOpen = false, flashOn = true, pixelOn = true, mapMode = 0, lastSpot = START_AT, lostAt = 0, strode = 0, qaRunning = false;
const playing = () => gameState.started && !gameState.won && !gameState.lost;
const isTouch = () => ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const at3 = (p) => ({ x: p.x, y: FY(p.f) + (p.up || 0), z: p.z });
const flatDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), sameLevel = (a, b, h) => Math.abs(a.y - b.y) < (h || 1.4);

// ================= 여닫는 문과 출구 =================
// 그림은 월드가 다 지어진 뒤에 따로 붙인다(층의 물건은 한 덩어리로 구워지기 때문). 충돌체는 층을 지을 때 넣고, 켜고 끄기만 한다.
const doors = [], DOOR_H2 = 2.1, DOOR_TIME = 0.35, DOOR_REACH = 3; let exitDoor = null, navPass = false;
const lastVol = () => volumes[volumes.length - 1], solid = (x0, x1, y0, y1, z0, z1) => { block(x0, x1, y0, y1, z0, z1); return lastVol(); };
swingDoors = ((f0) => (axis, s, c0, c1, o0, o1, sw, o) => {
  if (axis !== 'z' || !LIVE_DOORS.some((d) => d.f === FLOOR && d.title === o.title)) return f0(axis, s, c0, c1, o0, o1, sw, o);
  const st = P[o.st || 'seo'], mat = o.mat || M.fireDoor || (M.fireDoor = flat(0x67787e, 0.5, 0.15)), t = 0.06, h = 2.12, w = (o1 - o0) / 2 - 0.003; // 문틀은 swingDoors와 같다. 문짝은 닫았을 때 가운데가 맞닿게 조금 넓다
  box(c0, o0, 0, CEIL, s - t, s + t, st.wall); box(o1, c1, 0, CEIL, s - t, s + t, st.wall); box(o0, o1, h + 0.06, CEIL, s - t, s + t, st.wall);
  box(o0 - 0.06, o0, 0, h + 0.06, s - t - 0.02, s + t + 0.02, mat, N0); box(o1, o1 + 0.06, 0, h + 0.06, s - t - 0.02, s + t + 0.02, mat, N0); box(o0 - 0.06, o1 + 0.06, h, h + 0.08, s - t - 0.02, s + t + 0.02, mat, N0);
  const D = { f: FLOOR, x: (o0 + o1) / 2, y: FY(FLOOR), z: s, o0, o1, sw, w, mat, title: o.title, closed: false, angle: 0, leaves: [], open: [], shut: null, infos: [] };
  const body = o.body + ' 문짝과 손잡이 모양은 모식이다. 가까이에서 누르거나 조사(E)하면 여닫을 수 있다.', near = s + sw * t, far = s + sw * (t + w), z0 = Math.min(near, far), z1 = Math.max(near, far);
  for (const [a, b] of [[o0 - 0.05, o0], [o1, o1 + 0.05]]) { D.open.push(solid(a, b, 0.02, h, z0, z1)); infos.push({ x0: a - 0.04, x1: b + 0.04, y0: 0, y1: h, z0, z1, title: o.title, body, grade: o.g || 'B', door: D, when: false }); }
  D.shut = solid(o0, o1, 0, h, s - 0.04, s + 0.04); D.shut.door = true; infos.push({ x0: o0, x1: o1, y0: 0, y1: h, z0: s - 0.06, z1: s + 0.06, title: o.title, body, grade: o.g || 'B', door: D, when: true });
  D.infos = infos.slice(-3); info({ x: D.x, z: s + t, dir: 's' }, -w, w, h - 0.1, CEIL - 0.05, 0.1, o.title, o.body, o.g || 'B'); doors.push(D);
})(swingDoors);
function exitWall(f) { // 중앙 현관의 바깥 유리벽. 가운데 2m가 출구 문이다
  const a = EXIT.w / 2, say = ['바깥 문', '문밖 풍경은 그린 것이다. 캠퍼스와는 잇지 않았다.', 'B']; glassWall(f, -3.7, -a, CEIL, [], ...say); glassWall(f, a, 3.7, CEIL, [], ...say);
  on(f, -a, a, 2.1, 2.18, -0.05, 0.05, M.steelDull, N0); on(f, -a, a, CEIL - 0.06, CEIL, -0.05, 0.05, M.steelDull, N0); const g = panel(f, 0, (2.18 + CEIL - 0.06) / 2, 0, 2 * a, CEIL - 0.06 - 2.18, M.glass); g.userData.zone = 'M';
  surfaces.push({ x0: f.x - a, x1: f.x + a, z0: f.z - 0.05, z1: f.z + 0.6, a: 0, b: 0, axis: 'z' }); box(f.x - a, f.x + a, -0.2, 0, f.z, f.z + 0.6, M.floorDark, N0); limit(f.x - a - 0.3, f.x + a + 0.3, 0, 2.4, f.z + 0.6, f.z + 0.7, '');
  infos.push({ x0: f.x - a, x1: f.x + a, y0: 0, y1: 2.1, z0: f.z - 0.12, z1: f.z + 0.08, title: '중앙 현관 바깥 문 (출구)', body: '1층 피난계획도의 남쪽 비상구. 문 모양은 모식이다. 단서 3개를 모으고 열쇠를 주우면 열린다.', grade: 'B' });
  const v = solid(f.x - a, f.x + a, 0, 2.4, f.z - 0.05, f.z + 0.05); v.exit = true; exitDoor = { x: f.x, y: FY(FLOOR), z: f.z, shut: v, leaves: [], slide: 0 };
}
const applyDoor = (D) => { for (const v of D.open) v.off = D.closed; D.shut.off = !D.closed; for (const i of D.infos) i.off = i.when !== D.closed; };
function buildDoorMeshes() {
  const dark = flat(0x17181a, 0.55), piece = (root, x, y, z, sx, sy, sz, mat) => { const m = new Mesh(new BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); root.add(m); return m; };
  for (const D of doors) {
    for (const side of [1, -1]) { const g = new Object3D(); g.position.set(side > 0 ? D.o0 : D.o1, D.y, D.z); piece(g, D.w / 2, DOOR_H2 / 2 + 0.01, 0, D.w, DOOR_H2, 0.05, D.mat); piece(g, D.w - 0.008, DOOR_H2 / 2 + 0.01, 0, 0.016, DOOR_H2, 0.054, dark); for (const q of [-0.045, 0.045]) piece(g, D.w - 0.1, 1.02, q, 0.05, 0.22, 0.04, M.steel); scene.add(g); D.leaves.push({ g, side }); }
    applyDoor(D); poseDoor(D);
  }
  const E = exitDoor, a = EXIT.w / 2; for (const side of [-1, 1]) { const g = new Object3D(); g.position.set(E.x + side * a / 2, E.y, E.z); for (const [x, y, w, h] of [[0, 0.06, a, 0.12], [0, 2.06, a, 0.08], [-a / 2 + 0.03, 1.05, 0.06, 2.1], [a / 2 - 0.03, 1.05, 0.06, 2.1]]) piece(g, x, y, 0, w, h, 0.05, M.steelDull); piece(g, 0, 1.05, 0, a, 2.1, 0.01, M.glass); piece(g, -side * (a / 2 - 0.12), 1.05, -0.05, 0.04, 0.5, 0.05, M.steel); scene.add(g); E.leaves.push({ g, side, x: g.position.x }); }
}
// 문짝은 경첩에서 90도 돌아 열린다. angle 0 = 열림, PI/2 = 닫힘
function poseDoor(D) { for (const l of D.leaves) { const c = Math.sin(D.angle) * l.side, s = Math.cos(D.angle) * D.sw; l.g.rotation.y = Math.atan2(-s, c); } }
function updateDoors(dt) {
  for (const D of doors) { const to = D.closed ? Math.PI / 2 : 0; if (D.angle !== to) { const s = Math.PI / 2 / DOOR_TIME * dt; D.angle = Math.abs(to - D.angle) <= s ? to : D.angle + Math.sign(to - D.angle) * s; poseDoor(D); } }
  const E = exitDoor; if (exitOpen && E.slide < 1) { E.slide = Math.min(1, E.slide + dt / 0.8); for (const l of E.leaves) { l.g.position.x = l.x + l.side * E.slide * (EXIT.w / 2 - 0.06); l.g.position.z = E.z - 0.09 * Math.min(1, E.slide * 8); } }
}
const inDoorWay = (D, x, z) => { const r = 0.36, q = (z - D.z) * D.sw; return x + r > D.o0 && x - r < D.o1 && q > -r && q < D.w + 0.1 + r; }; // 문짝이 쓸고 지나는 자리나 문턱
function setDoor(D, closed) { D.closed = closed; applyDoor(D); }
function useDoor(D) {
  if (D.angle !== (D.closed ? Math.PI / 2 : 0)) return;
  if (sameLevel(state, D) && inDoorWay(D, state.x, state.z)) { showGameMessage('문이 움직일 자리에 서 있다. 한 걸음 물러서야 한다.'); beepGame(160, 0.15); return; }
  setDoor(D, !D.closed); showGameMessage(D.closed ? `${D.title}을 닫았다.` : `${D.title}을 열었다.`, 1800); beepGame(D.closed ? 150 : 210, 0.18);
}
const facingDoor = () => doors.find((D) => { const d = flatDist(D, state); return sameLevel(D, state) && d < RULES.reach && d > 0.01 && (-Math.sin(state.yaw) * (D.x - state.x) - Math.cos(state.yaw) * (D.z - state.z)) / d > 0.75; });
// 꺼 둔 충돌체는 건너뛴다. 유령은 문을 밀고 다니므로(navPass) 여닫는 문의 상태와 상관없이 '열린 문' 자리로 걷는다
hitAt = (x, z, y) => {
  for (const v of gridV.get(cellKey(x, z)) || NONE) {
    if (navPass ? v.door : v.off) continue; if (v.hi <= y + STEP || v.lo >= y + BODY) continue; const [a0, a1, b0, b1] = v.axis === 'z' ? [v.c0, v.c1, v.s0, v.s1] : [v.s0, v.s1, v.c0, v.c1]; if (x + RADIUS <= a0 || x - RADIUS >= a1 || z + RADIUS <= b0 || z - RADIUS >= b1) continue;
    for (const [dx, dz] of RING) { const s = spanAt(v, x + dx, z + dz); if (s && s[1] > y + STEP && s[0] < y + BODY) return v; }
  } return null;
};
lookInfo = ((f0) => (o, d) => { const off = infos.filter((i) => i.off), y = off.map((i) => i.y0); for (const i of off) i.y0 = 1e9; const r = f0(o, d); off.forEach((i, k) => { i.y0 = y[k]; }); return r; })(lookInfo);
const ghostStep = (p, dx, dz) => { navPass = true; const q = step(p, dx, dz); navPass = false; return q; };

// ================= 길 찾기: 걸을 수 있는 자리를 0.3m 격자로 훑어 다섯 층을 한 장으로 잇는다 =================
// 플레이어와 같은 step()으로 훑으므로 막힌 계단과 닫힌 방은 유령에게도 막혀 있다. 몇 프레임에 나눠 만든다.
const nav = { S: 0.3, x: [], y: [], z: [], next: [], id: new Map(), at: 0, done: false };
const navKey = (i, k, y) => (i + 200) * 4194304 + (k + 1000) * 256 + Math.round(y / 0.4) + 40;
function navAdd(x, y, z) { const S = nav.S, i = Math.round(x / S), k = Math.round(z / S), q = navKey(i, k, y); let n = nav.id.get(q); if (n === undefined) { n = nav.x.length; nav.id.set(q, n); nav.x.push(i * S); nav.y.push(y); nav.z.push(k * S); } return n; }
function navBuild(ms) {
  const t = performance.now(), S = nav.S; if (nav.done) return; if (!nav.x.length) { const a = at3(START_AT); navAdd(a.x, a.y, a.z); }
  while (nav.at < nav.x.length) {
    const n = nav.at++, p = { x: nav.x[n], y: nav.y[n], z: nav.z[n] }; let k = n * 4;
    for (const [dx, dz] of [[S, 0], [-S, 0], [0, S], [0, -S]]) { const q = ghostStep(p, dx, dz); if (Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < S * 0.6) { nav.next[k++] = -1; continue; } let h = p; for (let i = 0; i < 4; i++) h = ghostStep(h, dx / 4, dz / 4); const e = navAdd(q.x, q.y, q.z); nav.next[k++] = Math.abs(h.x - p.x - dx) + Math.abs(h.z - p.z - dz) > 0.01 ? -2 - e : e; } // 중간에 모서리가 스치는 칸은 음수로 적어 두고, 다른 길이 없을 때만 쓴다
    if ((n & 63) === 0 && performance.now() - t > ms) return;
  }
  nav.done = true; nav.next = Int32Array.from(nav.next); nav.from = new Int32Array(nav.x.length); nav.seen = new Int32Array(nav.x.length); nav.queue = new Int32Array(nav.x.length); nav.stamp = 0;
}
function navNear(p) { // 가장 가까운 격자점
  const S = nav.S, i = Math.round(p.x / S), k = Math.round(p.z / S), h = Math.round(p.y / 0.4); let best = -1, bd = 1e9;
  for (let r = 0; r <= 3 && best < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; for (let c = -1; c <= 1; c++) { const n = nav.id.get((i + a + 200) * 4194304 + (k + b + 1000) * 256 + h + c + 40); if (n === undefined) continue; const d = Math.hypot(nav.x[n] - p.x, nav.z[n] - p.z) + Math.abs(nav.y[n] - p.y); if (d < bd) { bd = d; best = n; } } }
  return best;
}
function navPath(a, b) { // a에서 b까지 지나갈 격자점들. b에서 거꾸로 퍼져 나가 a에 닿으면 멈춘다
  navBuild(1e9); const s = navNear(b), e = navNear(a); if (s < 0 || e < 0) return null; const { from, seen, queue, next } = nav; let m;
  for (const tight of [false, true]) { m = ++nav.stamp; let h = 0, t = 0; queue[t++] = s; seen[s] = m; from[s] = -1; while (h < t && seen[e] !== m) { const n = queue[h++]; for (let k = n * 4; k < n * 4 + 4; k++) { let q = next[k]; if (q < -1 && tight) q = -2 - q; if (q >= 0 && seen[q] !== m) { seen[q] = m; from[q] = n; queue[t++] = q; } } } if (seen[e] === m) break; }
  if (seen[e] !== m) return null; const path = []; for (let n = e; n >= 0; n = from[n]) path.push(n); return path;
}
const navPoint = (n) => ({ x: nav.x[n], y: nav.y[n], z: nav.z[n] });
function straight(a, b) { // a에서 b로 곧장 걸어갈 수 있는지
  const d = flatDist(a, b), n = Math.ceil(d / 0.075); if (d > 9) return false; let p = { x: a.x, y: a.y, z: a.z };
  for (let i = 0; i < n; i++) { const x = p.x + (b.x - a.x) / n, z = p.z + (b.z - a.z) / n; p = ghostStep(p, x - p.x, z - p.z); if (Math.abs(p.x - x) + Math.abs(p.z - z) > 0.01) return false; } return Math.abs(p.y - b.y) < 0.5;
}
function wayTo(g, goal) { // 다음에 걸어갈 자리: 곧장 갈 수 있으면 목표, 아니면 길에서 곧장 닿는 가장 먼 점
  if (straight(g, goal)) return { x: goal.x, z: goal.z }; const path = navPath(g, goal); if (!path) return null;
  for (const k of [26, 18, 12, 8, 5, 3, 2]) if (k < path.length && straight(g, navPoint(path[k]))) return navPoint(path[k]);
  const p0 = navPoint(path[0]), p1 = navPoint(path[Math.min(1, path.length - 1)]); return flatDist(g, p0) > 0.05 && !straight(g, p1) ? p0 : p1;
}

// 플레이어가 층을 옮긴 자취: 떠난 자리 → 반 층 참 → 닿은 자리. 유령은 이 점들을 차례로 밟으므로 플레이어가 쓴 계단으로만 온다
const trail = { pts: [], floor: 0, open: false, mark: 0, half: false, last: null }, stairAt = (p) => { const w = WELL.find(([, a, b, c, d]) => p.x > a - 0.3 && p.x < b + 0.3 && p.z > c - 0.3 && p.z < d + 0.3); return w ? w[0] : null; };
const resetTrail = () => { Object.assign(trail, { pts: [], floor: nearFloor(state.y), open: false, half: false, last: { x: state.x, y: state.y, z: state.z } }); };
function trackPlayer() {
  const p = { x: state.x, y: state.y, z: state.z }, n = nearFloor(p.y), off = Math.abs(p.y - FY(n)); if (!trail.last) resetTrail();
  if (off < 0.06) { if (trail.open) { if (n === trail.floor) trail.pts.length = trail.mark; else trail.pts.push(p); } trail.open = trail.half = false; trail.floor = n; trail.last = p; return; }
  if (!trail.open && Math.abs(p.y - trail.last.y) > 0.3) { trail.open = true; trail.mark = trail.pts.length; trail.pts.push(trail.last); }
  if (trail.open && !trail.half && Math.abs(Math.abs(p.y - FY(trail.floor)) - HALF) < 0.05) { trail.half = true; trail.pts.push(p); }
}
function goalOf(g) { // 유령이 지금 향할 자리. 같은 높이에 있으면 플레이어, 아니면 자취의 다음 점
  g.k = Math.min(g.k, trail.pts.length); if (sameLevel(g, state, 0.7)) { g.k = trail.pts.length; return state; }
  while (g.k < trail.pts.length && flatDist(g, trail.pts[g.k]) < 0.9 && sameLevel(g, trail.pts[g.k], 0.5)) { g.k++; g.think = 0; } return g.k < trail.pts.length ? trail.pts[g.k] : state;
}

// ================= 유령 =================
// 겉모습 셋 (v04.1에서 옮김). make()는 { show, pose }를 돌려준다. t = 천장 자세 0 → 바닥 자세 1, ceil = 천장 높이
const GHOST_SPRITE_B64 = '%%B64:GHOST_SPRITE_B64%%', GHOST_VOXEL_B64 = '%%B64:GHOST_VOXEL_B64%%'; // 두리의 도트와 복셀 (인계 팩). 공개 허가 근거는 아직 확인하지 못했다
const LOOKS = {
  voxel() { // 복셀: 천장에 매달린 채 멈춘 모습
    const L = { ready: false, obj: null, on: false, show(v) { L.on = v; if (L.obj) L.obj.visible = v; }, pose(g) { if (L.obj) { L.obj.position.set(g.x, g.y + CEIL, g.z); L.obj.rotation.y = g.yaw + Math.PI; } } };
    try { const s = atob(GHOST_VOXEL_B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); new GLTFLoader().parse(b.buffer, '', (r) => { L.obj = r.scene; L.obj.visible = L.on; scene.add(L.obj); L.ready = true; }, (e) => console.error('유령 복셀을 읽지 못했습니다', e)); } catch (e) { console.error('유령 복셀을 읽지 못했습니다', e); }
    return L;
  },
  sprite() { // 도트: 기어가기와 낙하
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 96; const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestFilter; t.generateMipmaps = false; t.wrapS = RepeatWrapping; t.repeat.set(0.25, 1);
    const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthTest: true, depthWrite: false })); s.scale.set(1.5, 1.8, 1); s.visible = false; scene.add(s);
    const L = { ready: false, obj: s, show(v) { s.visible = v; }, pose(g, k) { s.position.set(g.x, g.y + (CEIL - 0.9) * (1 - k) + 0.9 * k, g.z); t.offset.x = Math.floor(g.anim * 5.5) % 4 * 0.25; } };
    const img = new Image(); img.onload = () => { cv.getContext('2d').drawImage(img, 0, 0); t.needsUpdate = true; L.ready = true; }; img.src = 'data:image/png;base64,' + GHOST_SPRITE_B64; return L;
  },
  shadow() { // 검은 실루엣: 추격
    const body = new MeshStandardMaterial({ color: 0x14141c, roughness: 0.9, transparent: true, opacity: 0.85 }), hair = new MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 }), eye = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xbfefff, emissiveIntensity: 2 }), root = new Object3D(); root.visible = false; scene.add(root);
    for (const [geo, mat, f, l, y, rz, rx] of [[new CylinderGeometry(0.42, 0.26, 1.05, 10), body, 0, 0, 1.05, 0, 0], [new SphereGeometry(0.3, 16, 12), body, 0, 0, 1.58, 0, 0], [new ConeGeometry(0.3, 1.15, 10), hair, 0.05, 0, 1.05, 0, Math.PI], [new CylinderGeometry(0.05, 0.04, 0.85, 6), body, 0, -0.55, 1.05, 0.25, 0], [new CylinderGeometry(0.05, 0.04, 0.85, 6), body, 0, 0.55, 1.05, -0.25, 0], [new CylinderGeometry(0.06, 0.05, 0.9, 6), body, 0, -0.35, 0.45, 0.12, 0], [new CylinderGeometry(0.06, 0.05, 0.9, 6), body, 0, 0.35, 0.45, -0.12, 0], [new SphereGeometry(0.06, 8, 8), eye, 0.26, -0.11, 1.62, 0, 0], [new SphereGeometry(0.06, 8, 8), eye, 0.26, 0.11, 1.62, 0, 0]]) { const m = new Mesh(geo, mat); m.position.set(l, y, f); m.rotation.set(rx, 0, rz); root.add(m); }
    return { ready: true, obj: root, show(v) { root.visible = v; }, pose(g) { root.position.set(g.x, g.y, g.z); root.rotation.y = g.yaw; } };
  },
};
const ghosts = [];
function makeGhost(spawn) {
  const T = GHOST_TYPES[spawn.type], looks = {}; for (const k of new Set(Object.values(T.look))) looks[k] = LOOKS[k]();
  const p = at3(spawn); return { T, spawn, looks, look: null, ...p, yaw: 0, mode: 'idle', t: 0, anim: 0, think: 0, stuck: 0, slip: null, to: null, k: 0, wait: 0, warn: 0, stain: null, scratch: 0, heard: null, floors: new Set() };
}
// 천장 얼룩과 먼지: 유령이 매달려 지나간 자리에 얼룩이 남고, 떨어지기 전에 먼지가 떨어진다
const stainMat = new MeshBasicMaterial({ color: 0x120e0a, transparent: true, opacity: 0.6, depthWrite: false }), dustMat = new MeshBasicMaterial({ color: 0xcfc4ac }), speck = new BoxGeometry(0.035, 0.035, 0.035), blot = new BoxGeometry(0.62, 0.004, 0.46);
const stains = Array.from({ length: 14 }, () => { const m = new Mesh(blot, stainMat); m.visible = false; return m; }), dust = Array.from({ length: 16 }, () => { const m = new Mesh(speck, dustMat); m.visible = false; return m; }); let stainAt = 0;
function leaveStain(g) { if (g.stain && Math.hypot(g.x - g.stain.x, g.z - g.stain.z) < 0.7) return; g.stain = { x: g.x, z: g.z }; const m = stains[stainAt++ % stains.length]; m.position.set(g.x, g.y + CEIL - 0.012, g.z); m.rotation.y = stainAt * 2.4; m.visible = true; }
function dropDust(g, k) { dust.forEach((m, i) => { const f = (k * 1.7 + i * 0.37) % 1; m.visible = k >= 0 && k < 1; m.position.set(g.x + Math.sin(i * 2.4) * 0.45, g.y + CEIL - 0.05 - f * f * (CEIL - 0.1), g.z + Math.cos(i * 2.4) * 0.45); }); }

function setMode(g, mode) {
  g.mode = mode; g.t = 0; g.think = 0; let want = g.T.look[mode]; if (mode === 'hold' && !g.looks[want].ready) want = g.T.look.ceiling; // 복셀을 못 읽었으면 도트로
  g.look = want; poseGhost(g);
}
function poseGhost(g) { const k = g.mode === 'falling' ? Math.min(1, g.t / g.T.fallTime) : g.mode === 'chasing' ? 1 : 0, far = Math.abs(g.y - state.y) > 5; for (const n in g.looks) { const L = g.looks[n], on = n === g.look && !far; L.show(on); if (on) L.pose(g, k); } }
function hideGhost(g) { Object.assign(g, at3(g.spawn), { mode: 'idle', look: null, t: 0, slip: null, to: null, stuck: 0, k: 0, wait: 0, warn: 0, stain: null, heard: null }); dropDust(g, -1); for (const m of stains) m.visible = false; g.floors.clear(); for (const n in g.looks) g.looks[n].show(false); }
function spawnGhosts(on) { for (const g of ghosts) if (g.spawn.on === on && g.mode === 'idle') { g.k = trail.pts.length; g.yaw = Math.atan2(state.x - g.x, state.z - g.z); setMode(g, 'hold'); showGameMessage(g.T.say.spawn, 5000); beepGame(180, 0.4); } }
function walkGhost(g, dist, dt) { // 길을 따라 dist만큼 걷는다
  if (g.slip) { const p = g.slip, l = flatDist(g, p), k = Math.min(1, dist / (l || 1)); g.x += (p.x - g.x) * k; g.z += (p.z - g.z) * k; const y = groundAt(g.x, g.z, g.y); g.y = k === 1 || y === null ? p.y : y; if (k === 1) { g.slip = null; g.think = 0; } return; }
  const goal = goalOf(g), x0 = g.x, z0 = g.z; g.think -= dt; if (g.think <= 0 || !g.to) { g.think = 0.12; g.to = wayTo(g, goal) || g.to; } if (!g.to) return;
  for (let left = dist, i = 0; left > 1e-4 && i < 3; i++) { const dx = g.to.x - g.x, dz = g.to.z - g.z, l = Math.hypot(dx, dz); if (l < 0.02) { g.to = wayTo(g, goal) || g.to; continue; } const s = Math.min(left, l), q = ghostStep(g, dx / l * s, dz / l * s); g.x = q.x; g.y = q.y; g.z = q.z; left -= s; }
  g.stuck = Math.hypot(g.x - x0, g.z - z0) < dist * 0.25 && flatDist(g, goal) > 0.5 ? g.stuck + dt : 0;
  if (g.stuck > 0.1) { const path = navPath(g, goal); if (path) g.slip = navPoint(path[Math.min(1, path.length - 1)]); g.stuck = 0; } // 모서리에 걸리면 같은 빠르기로 바로 옆 격자점까지 미끄러진다
  g.floors.add(nearFloor(g.y));
}
const doorAhead = (g) => g.to && doors.find((D) => D.closed && sameLevel(g, D) && Math.abs(g.x - D.x) < 1.6 && Math.abs(g.z - D.z) < 1 && (g.z < D.z) !== (g.to.z < D.z));
function pushDoors(g, dt) { // 닫힌 문은 유령을 잠깐 붙들 뿐 막아 주지 않는다 (v04.1은 곧바로 열었다). 붙들려 있으면 true
  const D = doorAhead(g); if (!D) { g.wait = 0; return false; } if (!g.wait) { g.wait = g.T.doorWait; showGameMessage(g.T.say.door(D.title), 1600); }
  g.wait -= dt; if (g.wait > 0) return true; g.wait = 0; setDoor(D, false); showGameMessage(`유령이 ${D.title}을 밀어 열었다!`, 1800); beepGame(120, 0.3); return false;
}
function hearGhost(g, dt) { // 가까울수록 크게, 다른 층에서 계단을 타고 올 때는 어느 계단인지 글로도 알린다
  const dy = Math.abs(g.y - state.y), d = Math.hypot(g.x - state.x, dy * 2, g.z - state.z), next = trail.pts.slice(g.k, g.k + 2).find(stairAt), id = dy > 0.7 && dy < 4.2 && (stairAt(g) || next && flatDist(g, next) < 9 && stairAt(next));
  const key = id ? id + trail.pts.length : null; if (id && g.heard !== key) { g.heard = key; showGameMessage(g.T.say.stairs(SHAFTS[id].name), 2200); }
  g.scratch -= dt; if (g.scratch <= 0 && d < 32) { g.scratch = g.mode === 'ceiling' ? 0.9 : g.wait ? 0.25 : 0.42; scratchSound(Math.min(0.3, 2.4 / (d + 4)), g.mode === 'ceiling' ? 0.22 : 0.13); }
}
function updateGhost(g, dt) {
  const T = g.T; if (g.mode === 'idle') return; const d = flatDist(g, state), level = sameLevel(g, state); g.t += dt; g.anim += dt;
  if (g.mode === 'hold' || g.mode === 'ceiling') {
    g.yaw = Math.atan2(state.x - g.x, state.z - g.z); const off = T.dropOffFloor && !level;
    if (!off && (g.warn || level && d < T.dropDist)) { if (!g.warn) { showGameMessage(T.say.warn, 1200); scratchSound(0.3, 0.6); } g.warn += dt; dropDust(g, g.warn / T.warnTime); if (g.warn < T.warnTime) { poseGhost(g); return; } }
    if (off || g.warn) { g.warn = 0; dropDust(g, -1); setMode(g, 'falling'); showGameMessage(off ? T.say.follow : T.say.drop, 3000); beepGame(140, 0.4); return; }
    if (g.mode === 'hold') { if (g.t >= T.holdTime) { setMode(g, 'ceiling'); g.anim = 0; } } else if (!pushDoors(g, dt)) { walkGhost(g, T.creep * dt, dt); leaveStain(g); }
    hearGhost(g, dt);
    poseGhost(g); return;
  }
  if (g.mode === 'falling') { if (g.t >= T.fallTime) setMode(g, 'chasing'); poseGhost(g); return; }
  const caught = () => sameLevel(g, state, 1.2) && flatDist(g, state) < T.catchDist; if (caught()) { loseGame(); return; }
  const x = g.x, z = g.z; hearGhost(g, dt); if (!pushDoors(g, dt)) walkGhost(g, T.speed * dt, dt); if (Math.hypot(g.x - x, g.z - z) > 1e-3) g.yaw = Math.atan2(g.x - x, g.z - z); poseGhost(g); if (caught()) loseGame();
}

// ================= 단서와 열쇠 =================
const clueMesh = {}; let keyMesh = null, keyLight = null;
function buildEscapeGame() {
  const paper = new MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe6a0, emissiveIntensity: 0.55, side: DoubleSide }), ink = new MeshBasicMaterial({ color: 0x5a4c34 }), gold = new MeshStandardMaterial({ color: 0xffd76a, emissive: 0xc88a00, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.4 });
  for (const c of CLUES) { Object.assign(c, { y: at3(c).y }); const m = new Object3D(); m.add(new Mesh(new BoxGeometry(0.3, 0.42, 0.006), paper)); for (let i = 0; i < 5; i++) for (const q of [-0.005, 0.005]) { const l = new Mesh(new BoxGeometry(i === 4 ? 0.12 : 0.21, 0.012, 0.002), ink); l.position.set(i === 4 ? -0.045 : 0, 0.12 - i * 0.055, q); m.add(l); } m.position.set(c.x, c.y + 1.25, c.z); /* 떠 있는 종이 한 장. 글씨는 줄만 그었다 */ scene.add(m); clueMesh[c.id] = m; }
  KEY.y = at3(KEY).y; keyMesh = new Object3D(); const ring = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; ring.push([Math.cos(a) * 0.09, 0.2 + Math.sin(a) * 0.09, 0]); } // 열쇠는 모델 없이 코드로 만든다
  keyMesh.add(new Mesh(tubeThrough(ring, 0.022, 40, 8), gold)); for (const [x, y, w, h] of [[0, -0.05, 0.036, 0.34], [0.05, -0.19, 0.08, 0.035], [0.042, -0.12, 0.062, 0.03]]) { const m = new Mesh(new BoxGeometry(w, h, 0.03), gold); m.position.set(x, y, 0); keyMesh.add(m); }
  keyMesh.position.set(KEY.x, KEY.y + 1.1, KEY.z); keyMesh.visible = false; scene.add(keyMesh); keyLight = new PointLight(0xffc400, 0, 6, 1.5); keyLight.position.set(KEY.x, KEY.y + 1.2, KEY.z); scene.add(keyLight);
  const red = new PointLight(0xff2a1a, 3, 9, 1.5); red.position.set(EXIT.x, FY(EXIT.f) + 2.3, EXIT.z - 1); scene.add(red); // 출구 쪽 빨간 비상등 (v04.1)
  for (const s of GHOST_SPAWNS) ghosts.push(makeGhost(s)); for (const m of [...stains, ...dust]) scene.add(m);
}
const inBox = (p, f, [x0, x1, z0, z1]) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && sameLevel({ y: FY(f) }, p);
const left = () => CLUES.filter((c) => !taken[c.id]);
function nearestItem() {
  let best = null, bd = RULES.reach; for (const c of left()) { const d = flatDist(c, state); if (d < bd && sameLevel(c, state)) { best = c; bd = d; } }
  if (keySpawned && !keyTaken && flatDist(KEY, state) < bd && sameLevel(KEY, state)) return KEY; return best;
}
const atExit = () => sameLevel({ y: FY(EXIT.f) }, state) && flatDist(EXIT, state) < EXIT.near;
let lastClueAt = -1e9;
function tryInteract() {
  if (!playing() || qaRunning) return; const it = nearestItem();
  if (it === KEY) { keyTaken = true; gameState.hasKey = true; keyMesh.visible = false; keyLight.intensity = 0; exitOpen = true; exitDoor.shut.off = true; showGameMessage(KEY.text); beepGame(990, 0.2); lastSpot = RETRY_AT; updateGameHUD(); spawnGhosts('key'); return; }
  if (it) {
    taken[it.id] = true; gameState.clues++; lastSpot = it; let note = `쪽지 ${gameState.clues}/${CLUES.length}`; clueMesh[it.id].visible = false; beepGame(760, 0.15); scratchSound(0.16, 0.18);
    if (gameState.clues === CLUES.length) { keySpawned = true; keyMesh.visible = true; keyLight.intensity = 6; note += ` · ${KEY.where}에 열쇠가 나타났습니다`; } updateGameHUD(); showNote(it.text, note); lastClueAt = performance.now(); return;
  }
  if (atExit() && !exitOpen) { showGameMessage(`문이 잠겨 있습니다. 쪽지 ${CLUES.length}장과 열쇠가 필요합니다.`); beepGame(160, 0.2); return; }
  if (performance.now() - lastClueAt < 1200) return; const D = facingDoor(); if (D) useDoor(D); else pick(innerWidth / 2, innerHeight / 2); // 쪽지를 주운 직후의 연타로 쪽지 글이 덮이지 않게 잠깐 쉰다
}
function startEscapeGame() { if (gameState.started) return; gameState.started = state.started = true; gameState.startTime = performance.now(); showGameMessage('손전등(F)은 배터리를 씁니다. 목표에 적힌 자리를 찾아가세요.'); updateGameHUD(); beepGame(760, 0.12); }
function endGame(title, text, more) { $('endTitle').textContent = title; $('endText').textContent = text; $('endContinue').style.display = more ? '' : 'none'; $('endRestart').textContent = more ? '처음부터' : '다시 플레이'; $('endRestart').classList.toggle('second', !!more); $('endOverlay').style.display = 'flex'; hideInfo(); }
const clock = () => { const s = Math.floor(gameState.elapsed); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const deadEnd = () => /막힘|아래 참/.test(place()) && stairAt(state) !== 'T10'; // 막힌 계단이나 1층 아래 참에 서 있는지. X자 계단은 위가 막혀도 참을 가로질러 반대쪽으로 나갈 수 있어 뺀다
function loseGame() {
  if (gameState.lost || gameState.won) return; gameState.lost = true; gameState.caught++; lostAt = performance.now();
  const why = deadEnd() ? '막힌 계단이라 더 갈 곳이 없었습니다. 가 본 계단이 막혔으면 지도(M)에 빨간 ×가 남습니다.' : survival.locked ? '체력이 바닥나 뛸 수 없었습니다. 체력은 걷는 동안 다시 찹니다.' : '걸어서는 따라잡힙니다. 뛸 때와 걸을 때를 나눠 거리를 벌리세요.';
  endGame('유령에게 잡혔다', `${why} 쪽지 ${gameState.clues}/${CLUES.length}${gameState.hasKey ? '과 열쇠' : ''}는 그대로 있습니다. ${lastSpot === RETRY_AT ? '532호 문 앞' : lastSpot.where || '시작한 자리'}에서 이어서 할 수 있습니다.`, true); beepGame(110, 0.5);
}
function continueGame() { // 잡힌 뒤 이어서: 마지막 쪽지 자리(열쇠를 들었으면 532호 문 앞). 쪽지와 열쇠는 그대로, 유령은 처음 자리로
  if (!gameState.lost) return; for (const g of ghosts) hideGhost(g); const p = lastSpot, a = at3(p); Object.assign(state, { x: a.x, y: a.y, z: a.z, yaw: p.yaw || 0, pitch: 0 }); survival.battery = Math.max(survival.battery, RETRY.battery); survival.stamina = RETRY.stamina; survival.locked = false; setFlash(true); resetTrail();
  for (const k in keys) keys[k] = false; gameState.startTime += performance.now() - lostAt; gameState.lost = false; $('endOverlay').style.display = 'none'; updateGameHUD(); updateSurvivalHUD(); showGameMessage(gameState.hasKey ? '532호 문 앞. 열쇠는 그대로 있다.' : '마지막 쪽지 자리에서 이어서 합니다.', 1500);
}
function winGame() { if (gameState.lost || gameState.won) return; gameState.won = true; endGame('탈출 성공', `없는 복도를 지나 5호관을 빠져나왔습니다. 쪽지 ${gameState.clues}/${CLUES.length}, 잡힌 횟수 ${gameState.caught}, 걸린 시간 ${clock()}.`); beepGame(880, 0.3); setTimeout(() => beepGame(1320, 0.3), 180); }

// ================= 화면 표시 =================
function setText(id, t) { const e = $(id); if (e.textContent !== t) e.textContent = t; }
function updateGameHUD() {
  setText('gameClues', `쪽지 ${gameState.clues} / ${CLUES.length}`); setText('gameKey', gameState.hasKey ? '열쇠 있음' : '열쇠 없음');
  setText('gameObjective', gameState.hasKey ? `목표: ${EXIT.where}으로 탈출하세요.` : keySpawned ? `목표: ${KEY.where}에 나타난 열쇠를 주우세요.` : `남은 쪽지: ${left().map((c) => c.where).join(' · ')}`);
}
function updateSurvivalHUD() { const b = Math.ceil(survival.battery), on = Math.ceil(survival.battery / 20); setText('batText', b + '%'); for (let i = 0; i < 5; i++) $('batSeg' + i).classList.toggle('on', i < on); setText('stamText', Math.round(survival.stamina) + '%' + (survival.locked ? ' 지침' : '')); $('stamFill').style.width = survival.stamina + '%'; }
function showNote(text, foot) { showGameMessage('', 6000); const e = $('gameMessage'); e.classList.add('note'); for (const [t, s] of [['p', text], ['small', foot]]) { const c = document.createElement(t); c.textContent = s; e.appendChild(c); } } // 집은 쪽지는 종이 모양으로 보여 준다
function showGameMessage(text, ms) { const e = $('gameMessage'); e.classList.remove('note'); e.textContent = text; e.style.display = 'block'; if (isTouch()) $('infoPanel').classList.remove('show'); clearTimeout(showGameMessage.t); showGameMessage.t = setTimeout(() => { e.style.display = 'none'; }, ms || 3600); }
toast = (t) => { if (t) showGameMessage(t, 2600); };
let lastHideAt = -1e9; const hideInfo = () => { $('infoPanel').classList.remove('show'); lastHideAt = performance.now(); };
showInfo = (i) => { if (i.door && flatDist(i.door, state) < DOOR_REACH) { $('infoPanel').classList.remove('show'); useDoor(i.door); return; } setText('infoTitle', i.title); setText('infoBody', i.body); setText('infoGrade', GRADE[i.grade]); $('infoGrade').dataset.g = i.grade; $('infoPanel').classList.add('show'); if (isTouch()) $('gameMessage').style.display = 'none'; };
const upOpen = (id, n) => { const l = linkOf(id, n); return l ? l.open : null; }, seen = new Set(), stairMarks = (n) => MAP_STAIRS.filter((s) => s[3].includes(n)).map(([id, x, z]) => ({ id, x, z, known: seen.has(id + n), up: n < 5 ? upOpen(id, n) : null, down: n > 1 ? upOpen(id, n - 1) : DOWN_BLOCKED_1F.includes(id) ? false : null }));
function seeStairs() { const n = nearFloor(state.y); if (Math.abs(state.y - FY(n)) < 1) for (const [id, x, z, f] of MAP_STAIRS) if (f.includes(n) && Math.hypot(state.x - x, state.z - z) < SEE) seen.add(id + n); }
function stairMark(g, x, y, m, s) { // 위쪽 세모 = 올라가는 줄, 아래쪽 세모 = 내려가는 줄. 초록 = 이어짐, 빨강과 × = 막힘
  g.fillStyle = 'rgba(8,12,10,.88)'; g.fillRect(x - s, y - s * 1.25, s * 2, s * 2.5); if (!m.known) { g.fillStyle = '#aab4ae'; g.font = `bold ${Math.round(s * 1.7)}px sans-serif`; g.fillText('?', x, y + 1); return; }
  for (const [on, k] of [[m.up, -1], [m.down, 1]]) { if (on === null) continue; const c = y + k * s * 0.6, h = s * 0.42; g.fillStyle = on ? '#3fd07a' : '#8c2b22'; g.beginPath(); g.moveTo(x, c + k * h); g.lineTo(x - s * 0.7, c - k * h); g.lineTo(x + s * 0.7, c - k * h); g.fill(); if (on) continue; g.strokeStyle = '#ff6a58'; g.lineWidth = Math.max(3, s * 0.2); g.beginPath(); g.moveTo(x - s * 0.55, c - h); g.lineTo(x + s * 0.55, c + h); g.moveTo(x + s * 0.55, c - h); g.lineTo(x - s * 0.55, c + h); g.stroke(); }
}
const floorFit = {}, mapView = (n) => { // 층 전체 지도의 축척과 가운데: 그 층의 네모가 다 들어가게 맞춘다
  if (mapMode !== 2) return { k: 11, cx: state.x, cz: state.z }; if (floorFit[n]) return floorFit[n]; const A = areas.filter((a) => a.f === n), lo = (k) => Math.min(...A.map((a) => a[k])), hi = (k) => Math.max(...A.map((a) => a[k])), x0 = lo('x0'), x1 = hi('x1'), z0 = lo('z0'), z1 = hi('z1'); return floorFit[n] = { k: Math.min(7, 490 / (x1 - x0), 410 / (z1 - z0)), cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
};
drawMap = () => { // 1 = 내 둘레, 2 = 지금 층 전체
  const cv = $('map'), g = cv.getContext('2d'), W = cv.width, H = cv.height, all = mapMode === 2, n = hereFloor(), { k, cx, cz } = mapView(n), X = (x) => W / 2 + (x - cx) * k, Z = (z) => H / 2 + (z - cz) * k; g.fillStyle = '#0c100e'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const a of areas) { if (a.f !== n) continue; const x = X(a.x0), z = Z(a.z0), w = (a.x1 - a.x0) * k, h = (a.z1 - a.z0) * k; if (x > W || z > H || x + w < 0 || z + h < 0) continue; g.fillStyle = { A: '#cfe3d6', B: '#b9c3d8', C: '#6d727c' }[a.g]; g.fillRect(x, z, w, h); if (all) continue; g.strokeStyle = '#20302a'; g.lineWidth = a.g === 'C' ? 1 : 0.3; g.strokeRect(x, z, w, h); const label = (a.label || '').split(/ [▲▼]/)[0]; /* 이어짐과 막힘은 아래의 계단 표시로만 알린다 */ if (!label) continue; g.fillStyle = a.g === 'C' ? '#fff' : '#14211b'; let s = 21; do { g.font = `600 ${s}px sans-serif`; s--; } while (g.measureText(label).width > w - 4 && s > 13); if (g.measureText(label).width <= w + 6) g.fillText(label, x + w / 2, z + h / 2); }
  for (const m of stairMarks(n)) stairMark(g, X(m.x), Z(m.z), m, all ? 17 : 24);
  g.save(); g.translate(X(state.x), Z(state.z)); g.rotate(-state.yaw); g.fillStyle = '#ffd23f'; g.strokeStyle = '#1a1206'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 12); g.lineTo(-12, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
  g.fillStyle = 'rgba(10,14,12,.85)'; g.fillRect(8, 8, 128, 36); g.fillRect(8, H - 44, W - 16, 36); g.font = 'bold 21px sans-serif'; g.fillStyle = '#ffd968'; g.fillText(`${n}층 · 북 ↑`, 72, 27); g.fillStyle = '#3fd07a'; g.fillText('▲▼ 이어짐', W * 0.2, H - 25); g.fillStyle = '#ff7d6c'; g.fillText('× 막힘', W * 0.5, H - 25); g.fillStyle = '#aab4ae'; g.fillText('? 안 가 봄', W * 0.79, H - 25);
};
// 픽셀 필터: 낮은 해상도로 그린 뒤 뭉개지 않고 키운다 (v04.1과 같은 1/3)
function applyPixelFilter() {
  const cv = renderer.domElement; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (pixelOn) { renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.floor(innerWidth / RULES.pixel)), Math.max(2, Math.floor(innerHeight / RULES.pixel)), false); cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px'; cv.style.imageRendering = 'pixelated'; }
  else { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch() ? 1.5 : 2)); renderer.setSize(innerWidth, innerHeight); cv.style.imageRendering = ''; }
}
function togglePixel() { pixelOn = !pixelOn; applyPixelFilter(); $('btnPixel').classList.toggle('active', pixelOn); showGameMessage(pixelOn ? '픽셀 필터 켜짐 — 도트 질감으로 보인다.' : '픽셀 필터 꺼짐 — 선명한 화면으로 보인다.'); }
function setFlash(on) { flashOn = on; flash.intensity = on ? RULES.flash.power : 0; $('btnFlash').classList.toggle('active', on); }
function toggleFlash() { if (!flashOn && survival.battery <= 0) { showGameMessage('배터리가 없어 손전등을 켤 수 없다.'); beepGame(120, 0.2); return; } setFlash(!flashOn); }
function toggleMap() { mapMode = (mapMode + 1) % 3; const on = mapMode > 0; $('mapWrap').classList.toggle('show', on); $('btnMap').classList.toggle('active', on); $('infoPanel').classList.toggle('withMap', on); if (on) drawMap(); } // 끔 → 내 둘레 → 층 전체
setNight = () => { state.night = true; hemi.color.set(0xffffff); hemi.groundColor.set(0x8a8f7a); hemi.intensity = RULES.ambient; for (const p of points) p.intensity = 0; for (const m of lamps) m.color.copy(m.userData.glow).multiplyScalar(m.userData.sign ? 0.22 : 0.12); scene.background = new Color(RULES.dark); scene.fog = new Fog(RULES.dark, ...RULES.fog); };

// ================= 소리 (v04.1) =================
let audio = null, beepWaiting = null;
function wakeAudio() { // 브라우저가 멈춰 둔 소리를 다시 켠다. 켜지면 1초 안에 났어야 할 마지막 소리만 낸다
  const a = audio; if (!a || a.state === 'running' || a.state === 'closed') return;
  Promise.resolve(a.resume()).then(() => { const b = beepWaiting; beepWaiting = null; if (b && a.state === 'running' && performance.now() - b.at < 1000) beepGame(b.freq, b.dur); }).catch(() => { /* 다음 터치나 키 입력에서 다시 시도한다 */ });
}
function beepGame(freq, dur) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') { beepWaiting = { freq, dur, at: performance.now() }; wakeAudio(); return; }
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.value = freq; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.start(); o.stop(t + dur);
  } catch (e) { /* 소리 실패는 게임 진행을 막지 않는다 */ }
}

let noise = null;
function scratchSound(vol, dur) { // 긁는 소리: 녹음 없이 잡음을 걸러 만든다. 소리가 멈춰 있으면 밀리지 않게 그냥 넘어간다
  try {
    const a = audio; if (!a || a.state !== 'running') return; if (!noise) { noise = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = noise; f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(700 + Math.random() * 500, t); f.frequency.linearRampToValueAtTime(1900, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random() * 0.7, dur + 0.02);
  } catch (e) { /* 소리 실패는 게임 진행을 막지 않는다 */ }
}

// ================= 조작 (v04.1) =================
const pickAt = (x, y) => { if (performance.now() - lastHideAt < 350) return; pickHit = false; pick(x, y); if (!pickHit) $('infoPanel').classList.remove('show'); }; let pickHit = false; // X로 닫은 직후의 더블클릭이 창을 다시 열지 않게
pick = (cx, cy) => { // world-core의 pick과 같은 계산
  const f = Math.tan(camera.fov * Math.PI / 360), nx = (cx / innerWidth * 2 - 1) * f * camera.aspect, ny = -(cy / innerHeight * 2 - 1) * f, cp = Math.cos(state.pitch), sp = Math.sin(state.pitch), c = Math.cos(state.yaw), s = Math.sin(state.yaw), v = { x: nx, y: ny * cp + sp, z: ny * sp - cp }, w = { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c }, l = Math.hypot(w.x, w.y, w.z);
  const i = lookInfo({ x: state.x, y: state.y + EYE, z: state.z }, { x: w.x / l, y: w.y / l, z: w.z / l }); if (i && playing()) { pickHit = true; showInfo(i); } else $('infoPanel').classList.remove('show');
};
bind = () => {
  const cv = renderer.domElement, turn = (dx, dy, k) => { state.yaw -= dx * k; state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch - dy * k)); };
  addEventListener('keydown', (e) => { keys[e.code] = true; if (e.repeat) return; if (e.code === 'KeyF') toggleFlash(); if (e.code === 'KeyE') tryInteract(); if (e.code === 'KeyM') toggleMap(); if (e.code === 'KeyP') togglePixel(); if (e.code === 'KeyQ') runAutoQA(); if (e.code === 'Escape') hideInfo(); });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  let drag = null; cv.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') drag = { x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; });
  addEventListener('pointermove', (e) => { if (!drag || e.pointerType === 'touch') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); turn(dx, dy, 0.0032); });
  addEventListener('pointerup', (e) => { if (drag && e.pointerType !== 'touch' && e.target === cv && drag.m < 6 && performance.now() - drag.t < 400) pickAt(e.clientX, e.clientY); drag = null; });
  let look = null; const mine = (e, f) => { for (const t of e.changedTouches) if (look && t.identifier === look.id) f(t); }, quiet = { passive: true }; // 시점은 먼저 닿은 손가락 하나만 움직인다
  cv.addEventListener('touchstart', (e) => { if (!look) { const t = e.changedTouches[0]; look = { id: t.identifier, x: t.clientX, y: t.clientY, m: 0, t: performance.now() }; } }, quiet);
  cv.addEventListener('touchmove', (e) => mine(e, (t) => { const dx = t.clientX - look.x, dy = t.clientY - look.y; look.x = t.clientX; look.y = t.clientY; look.m += Math.abs(dx) + Math.abs(dy); turn(dx, dy, 0.0042); }), quiet);
  cv.addEventListener('touchend', (e) => mine(e, (t) => { const tap = look.m < 8 && performance.now() - look.t < 400; look = null; if (tap) pickAt(t.clientX, t.clientY); }), quiet);
  cv.addEventListener('touchcancel', (e) => mine(e, () => { look = null; }), quiet); // 끊긴 터치는 놓기만 한다
  const j = $('joy'), knob = $('joyKnob'); let id = null; const stay = { passive: false };
  const move = (t) => { const r = j.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.dx = x; joy.dy = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; }, reset = () => { id = null; joy.on = false; joy.dx = joy.dy = 0; knob.style.transform = 'translate(0,0)'; };
  j.addEventListener('touchstart', (e) => { e.preventDefault(); if (id !== null) return; const t = e.changedTouches[0]; id = t.identifier; joy.on = true; move(t); }, stay); j.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === id) move(t); }, stay);
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === id) reset(); }; j.addEventListener('touchend', end); j.addEventListener('touchcancel', end);
  const release = () => { for (const k in keys) keys[k] = false; drag = null; look = null; reset(); }; addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); }); // 창을 벗어나면 누르던 것을 모두 놓는다
  for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, wakeAudio, quiet);
  for (const [b, f] of [['btnFlash', toggleFlash], ['btnPixel', togglePixel], ['btnMap', toggleMap], ['btnInteract', tryInteract], ['btnQA', runAutoQA], ['qaClose', () => $('qaPanel').classList.remove('show')], ['btnRun', () => $('btnRun').classList.toggle('active')], ['infoClose', (e) => { e.stopPropagation(); hideInfo(); }], ['endRestart', () => location.reload()], ['endContinue', continueGame], ['startBtn', () => { $('startOverlay').style.display = 'none'; startEscapeGame(); }]]) $(b).addEventListener('click', f);
  if (isTouch()) { $('touchUI').style.display = 'block'; $('sideBtns').classList.add('touch'); } addEventListener('resize', applyPixelFilter);
};

// ================= 자동 QA =================
async function runAutoQA() {
  if (qaRunning) return; qaRunning = true; hideInfo(); const save = { x: state.x, y: state.y, z: state.z, yaw: state.yaw, pitch: state.pitch }, grid = $('qaGrid'); grid.innerHTML = '';
  for (const [i, [name, f, x, z, yaw, pitch, up]] of QA_VIEWS.entries()) {
    $('qaStatus').textContent = `자동 QA 촬영 중… ${i + 1}/${QA_VIEWS.length} — ${name}`; $('qaStatus').style.display = 'block'; Object.assign(state, { x, y: FY(f) + (up || 0), z, yaw, pitch }); await new Promise((r) => setTimeout(r, 450)); renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png'), fig = document.createElement('figure'), img = document.createElement('img'), cap = document.createElement('figcaption'), a = document.createElement('a'); fig.className = 'qaShot'; img.src = url; img.alt = name; cap.textContent = name; a.href = url; a.download = `qa-${String(i + 1).padStart(2, '0')}.png`; a.textContent = '⬇ PNG 저장'; fig.append(img, cap, a); grid.appendChild(fig);
  }
  Object.assign(state, save); qaRunning = false; $('qaStatus').style.display = 'none'; $('qaCount').textContent = `자동 QA — 주요 지점 ${QA_VIEWS.length}곳`; $('qaPanel').classList.add('show');
}

// ================= 한 프레임 =================
let bumped = 0;
tick = () => {
  requestAnimationFrame(tick); const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.05), on = playing() && !qaRunning; lastT = now; navBuild(5); updateDoors(dt);
  let f = 0, s = 0; if (on) { f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); s = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); if (joy.on) { f -= joy.dy; s += joy.dx; } }
  const l = Math.hypot(f, s), moving = l > 0.05, want = keys.ShiftLeft || keys.ShiftRight || $('btnRun').classList.contains('active') || joy.on && Math.hypot(joy.dx, joy.dy) > 0.85, run = want && survival.stamina > 0 && !survival.locked;
  if (moving) { const k = (run ? RULES.run : RULES.walk) * dt / Math.max(1, l), a = Math.sin(state.yaw), c = Math.cos(state.yaw), q = step(state, (-a * f + c * s) * k, (-c * f - a * s) * k); state.x = q.x; state.y = q.y; state.z = q.z; if (q.why && now - bumped > 2600) { bumped = now; toast(q.why); } }
  const ty = state.y + EYE; camera.position.x = state.x; camera.position.z = state.z; camera.position.y = Math.abs(ty - camera.position.y) > 0.9 ? ty : camera.position.y + (ty - camera.position.y) * Math.min(1, dt * 14); camera.rotation.y = state.yaw; camera.rotation.x = state.pitch;
  updateVisible(); for (const c of CLUES) clueMesh[c.id].visible = !taken[c.id] && Math.abs(c.y - state.y) < 5; keyMesh.visible = keySpawned && !keyTaken && Math.abs(KEY.y - state.y) < 5;
  if (on) {
    gameState.elapsed = (now - gameState.startTime) / 1000; setText('gameTime', '시간 ' + clock());
    if (flashOn) { survival.battery = Math.max(0, survival.battery - RULES.batteryDrain * dt); if (survival.battery <= 0) { setFlash(false); showGameMessage('배터리가 다 됐다! 손전등이 꺼졌다.'); } }
    if (run && moving) { survival.stamina = Math.max(0, survival.stamina - RULES.staminaDrain * dt); if (survival.stamina <= 0) survival.locked = true; } else { survival.stamina = Math.min(100, survival.stamina + RULES.staminaRegen * dt); if (survival.stamina >= RULES.staminaUnlock) survival.locked = false; }
    updateSurvivalHUD(); keyMesh.rotation.y += dt; const it = nearestItem(), D = !it && facingDoor(), locked = !it && !D && !exitOpen && atExit(); $('gamePrompt').style.display = it || D || locked ? 'block' : 'none'; if (it || D || locked) setText('gamePrompt', D ? (D.closed ? '문 열기 (E)' : '문 닫기 (E)') : '조사하기 (E)');
    if (moving && (strode += (run ? RULES.run : RULES.walk) * Math.min(1, l) * dt) > (run ? 1.5 : 0.95)) { strode = 0; scratchSound(run ? 0.07 : 0.035, 0.05); } // 내 발소리
    trackPlayer(); if (gameState.hasKey && !inBox(state, KEY_ROOM.f, KEY_ROOM.box)) spawnGhosts('leave'); for (const c of CLUES) clueMesh[c.id].rotation.y = Math.sin(now / 900) * 0.5 + (c.face || 0);
    for (const g of ghosts) if (playing()) updateGhost(g, dt); const [x0, x1, z0, z1] = EXIT.box; if (exitOpen && playing() && state.x > x0 && state.x < x1 && state.z > z0 && state.z < z1 && sameLevel({ y: FY(EXIT.f) }, state)) winGame();
  } else if (!qaRunning) $('gamePrompt').style.display = 'none';
  seeStairs(); setText('floorName', place()); if (mapMode) drawMap(); renderer.render(scene, camera);
};

// ================= 시작 =================
{
  const build0 = WORLD.build; WORLD.build = () => { build0(); buildDoorMeshes(); buildEscapeGame(); }; VIEWS.unshift(['시작', START_AT.x, at3(START_AT).y, START_AT.z, START_AT.yaw, START_AT.pitch]); goView = () => {};
  boot(); camera.fov = 68; camera.far = 160; const F = RULES.flash; flash.color.set(F.color); flash.distance = F.dist; flash.angle = F.angle; flash.penumbra = F.soft; flash.decay = F.decay; setFlash(true); $('btnPixel').classList.add('active'); applyPixelFilter(); updateGameHUD(); updateSurvivalHUD();
  Object.assign(window.__world, { LINKS, SHAFTS, WELL, FY, FLOORS, renderer, roots, nearFloor, floorOf, step, groundAt, hitAt, lookInfo, place, zoneOf });
  window.__game = { gameState, survival, taken, ghosts, doors, nav, navPath, navPoint, navBuild, wayTo, keys, joy, state, RULES, CLUES, KEY, EXIT, START_AT, GHOST_SPAWNS, QA_VIEWS, updateGhost, trackPlayer, trail, stairAt, resetTrail, stairMarks, mapView, seen, deadEnd, stains, dust, loseGame, spawnGhosts, hideGhost, continueGame, KEY_ROOM, RETRY_AT, RETRY, get mapMode() { return mapMode; }, tryInteract, useDoor, setDoor, facingDoor, nearestItem, showGameMessage, showNote, exitDoor, camera, scene, flash, get keySpawned() { return keySpawned; }, get exitOpen() { return exitOpen; }, get flashOn() { return flashOn; }, get pixelOn() { return pixelOn; }, get audio() { return audio; }, clueMesh, get keyMesh() { return keyMesh; } };
}
