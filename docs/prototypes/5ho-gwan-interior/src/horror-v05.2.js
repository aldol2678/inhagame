// 5호관: 없는 복도 v05.2 「불빛과 뒷줄」 — 통합판(1~5층) 위에서 도는 공포 게임. v05.1에 콘텐츠 기획의 묶음 2를 얹었다
// 건물은 통합 월드 v01 소스를 그대로 읽고(horror-v05.0.edits.mjs가 바꾸는 줄만 다르다), 규칙은 게임 v04.1에서 옮겼다.
// v05.0에서 바꾼 것: 기획의 자리와 흐름, 잡히면 이어서 하기, 유령이 플레이어가 쓴 계단으로 따라오기, 지도의 계단 표시, 긁는 소리.
// v05.2에서 더한 것: 불빛잡이, 마지막 줄, 벽 쪽지, 신호 줄(아이콘과 자막), 뒤돌아보기, 어둠의 값, 깜빡임 끄기, WebGL 실패 안내.
// 자리와 유령 종류, 숫자는 horror-data-v05.2.js, 새 그림은 ghost-art-v05.2.js, 새 소리는 ghost-sound-v05.2.js에 있다.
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
  if (tooDark(flatDist(D, state))) { darkMessage(); return; }
  if (D.angle !== (D.closed ? Math.PI / 2 : 0)) return;
  if (sameLevel(state, D) && inDoorWay(D, state.x, state.z)) { showGameMessage('문이 움직일 자리에 서 있다. 한 걸음 물러서야 한다.'); beepGame(160, 0.15); return; }
  setDoor(D, !D.closed); showGameMessage(D.closed ? `${D.title}을 닫았다.` : `${D.title}을 열었다.`, 1800); beepGame(D.closed ? 150 : 210, 0.18);
}
const facingDoor = () => doors.find((D) => { const d = flatDist(D, state); return sameLevel(D, state) && d < RULES.reach && !tooDark(d) && d > 0.01 && (-Math.sin(state.yaw) * (D.x - state.x) - Math.cos(state.yaw) * (D.z - state.z)) / d > 0.75; });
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
  lampman: () => sheetLook('lampman', true), row: () => sheetLook('row', false),
};
// 코드로 그린 그림(ghost-art-v05.2.js)을 세로로 선 판에 붙인다. 판은 늘 보는 쪽으로 돌고, 손전등 빛을 받는다. 눈만은 어둠에서도 희미하게 보인다
function sheetLook(name, eyes) {
  const n = ART_SHEETS[name].frames.length, w = ART.W * ART.m / 2, h = ART.H * ART.m, root = new Object3D(), maps = []; root.visible = false; scene.add(root);
  const plate = (cv, z, make) => { const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestFilter; t.generateMipmaps = false; t.wrapS = RepeatWrapping; t.repeat.set(1 / n, 1); maps.push(t); const p = [], u = [], q = []; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push((a * 2 - 1) * w, b * h, z); q.push(0, 0, 1); u.push(a, b); } const m = new Mesh(geoOf({ p, n: q, u }), make(t)); root.add(m); return m; };
  plate(sheetCanvas(name), 0, (map) => new MeshStandardMaterial({ map, color: 0x7d7d7a, alphaTest: 0.5, roughness: 1 })); const glow = eyes && plate(sheetCanvas(name, true), 0.03, (map) => new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
  return { ready: true, obj: root, show(v) { root.visible = v; }, pose(g) { root.position.set(g.x, g.y, g.z); root.rotation.y = Math.atan2(state.x - g.x, state.z - g.z); for (const t of maps) t.offset.x = g.frame / n; if (glow) glow.material.opacity = Math.max(0.25, Math.min(0.85, 1.15 - flatDist(g, state) / 28)); } };
}
const ghosts = [];
function makeGhost(spawn) {
  const T = GHOST_TYPES[spawn.type], looks = {}; for (const k of new Set(Object.values(T.look))) looks[k] = LOOKS[k]();
  const p = at3(spawn); return { T, spawn, looks, look: null, ...p, yaw: 0, mode: 'idle', t: 0, anim: 0, think: 0, stuck: 0, slip: null, to: null, k: 0, wait: 0, warn: 0, stain: null, scratch: 0, heard: null, floors: new Set(), frame: 0, last: null, why: '', notice: 0, aim: null, side: 0, watched: false };
}
// 천장 얼룩과 먼지: 유령이 매달려 지나간 자리에 얼룩이 남고, 떨어지기 전에 먼지가 떨어진다
const stainMat = new MeshBasicMaterial({ color: 0x120e0a, transparent: true, opacity: 0.6, depthWrite: false }), dustMat = new MeshBasicMaterial({ color: 0xcfc4ac }), speck = new BoxGeometry(0.035, 0.035, 0.035), blot = new BoxGeometry(0.62, 0.004, 0.46);
const stains = Array.from({ length: 14 }, () => { const m = new Mesh(blot, stainMat); m.visible = false; return m; }), dust = Array.from({ length: 16 }, () => { const m = new Mesh(speck, dustMat); m.visible = false; return m; }); let stainAt = 0;
function leaveStain(g) { if (g.stain && Math.hypot(g.x - g.stain.x, g.z - g.stain.z) < 0.7) return; g.stain = { x: g.x, z: g.z }; const m = stains[stainAt++ % stains.length]; m.position.set(g.x, g.y + CEIL - 0.012, g.z); m.rotation.y = stainAt * 2.4; m.visible = true; }
function dropDust(g, k) { dust.forEach((m, i) => { const f = (k * 1.7 + i * 0.37) % 1; m.visible = k >= 0 && k < 1; m.position.set(g.x + Math.sin(i * 2.4) * 0.45, g.y + CEIL - 0.05 - f * f * (CEIL - 0.1), g.z + Math.cos(i * 2.4) * 0.45); }); }

function setMode(g, mode) {
  g.mode = mode; g.t = 0; g.think = 0; let want = g.T.look[mode] || g.T.look.any; if (mode === 'hold' && !g.looks[want].ready) want = g.T.look.ceiling; // 복셀을 못 읽었으면 도트로
  g.look = want; poseGhost(g);
}
function poseGhost(g) { const k = g.mode === 'falling' ? Math.min(1, g.t / g.T.fallTime) : g.mode === 'chasing' ? 1 : 0, far = Math.abs(g.y - state.y) > 5; for (const n in g.looks) { const L = g.looks[n], on = n === g.look && !far; L.show(on); if (on) L.pose(g, k); } }
function hideGhost(g) { // 처음 자리로 돌려놓고 감춘다
  Object.assign(g, at3(g.spawn), { mode: 'idle', look: null, t: 0, slip: null, to: null, stuck: 0, k: 0, wait: 0, warn: 0, stain: null, heard: null, frame: 0, last: null, why: '', notice: 0, aim: null, side: 0, watched: false, scratch: 0 }); if (g.T.brain === 'ceiling') { dropDust(g, -1); for (const m of stains) m.visible = false; } g.floors.clear(); for (const n in g.looks) g.looks[n].show(false); }
function spawnGhosts(on, again) { // again: 이어서 하는 참이면 '다시 시작했다'는 안내와 유령 알림을 한 글로 보여 준다 (v05.1에서는 알림이 안내를 바로 덮었다)
  for (const g of ghosts) { if (g.spawn.on !== on || g.mode !== 'idle') continue; g.k = trail.pts.length; g.yaw = Math.atan2(state.x - g.x, state.z - g.z); setMode(g, g.T.start || 'hold'); if (g.T.say.spawn) { showGameMessage(again ? g.T.say.again : g.T.say.spawn, again ? 6000 : 5000); beepGame(180, 0.4); } }
}
const wakeGhosts = () => { spawnGhosts('start'); if (keySpawned && !keyTaken) spawnGhosts('clues'); };
function walkGhost(g, dist, dt, aim) { // 길을 따라 dist만큼 걷는다. aim이 없으면 플레이어를 쫓는다
  if (g.slip) { const p = g.slip, l = flatDist(g, p), k = Math.min(1, dist / (l || 1)); g.x += (p.x - g.x) * k; g.z += (p.z - g.z) * k; const y = groundAt(g.x, g.z, g.y); g.y = k === 1 || y === null ? p.y : y; if (k === 1) { g.slip = null; g.think = 0; } return; }
  const goal = aim || goalOf(g), x0 = g.x, z0 = g.z; g.think -= dt; if (g.think <= 0 || !g.to) { g.think = 0.12; g.to = wayTo(g, goal) || g.to; } if (!g.to) return;
  for (let left = dist, i = 0; left > 1e-4 && i < 3; i++) { const dx = g.to.x - g.x, dz = g.to.z - g.z, l = Math.hypot(dx, dz); if (l < 0.02) { g.to = wayTo(g, goal) || g.to; continue; } const s = Math.min(left, l), q = ghostStep(g, dx / l * s, dz / l * s); g.x = q.x; g.y = q.y; g.z = q.z; left -= s; }
  g.stuck = Math.hypot(g.x - x0, g.z - z0) < dist * 0.25 && flatDist(g, goal) > 0.5 ? g.stuck + dt : 0;
  if (g.stuck > 0.1) { const path = navPath(g, goal); if (path) g.slip = navPoint(path[Math.min(1, path.length - 1)]); g.stuck = 0; } // 모서리에 걸리면 같은 빠르기로 바로 옆 격자점까지 미끄러진다
  g.floors.add(nearFloor(g.y));
}
const doorAhead = (g) => g.to && doors.find((D) => D.closed && sameLevel(g, D) && Math.abs(g.x - D.x) < 1.6 && Math.abs(g.z - D.z) < 1 && (g.z < D.z) !== (g.to.z < D.z));
function pushDoors(g, dt) { // 닫힌 문은 유령을 잠깐 붙들 뿐 막아 주지 않는다 (v04.1은 곧바로 열었다). 붙들려 있으면 true
  const D = doorAhead(g); if (!D) { g.wait = 0; return false; } if (!g.wait) { g.wait = g.T.doorWait; signal('ghost', 'sound', g.T.say.door(D.title), 1600, 2); }
  g.wait -= dt; if (g.wait > 0) return true; g.wait = 0; setDoor(D, false); showGameMessage(`유령이 ${D.title}을 밀어 열었다!`, 1800); beepGame(120, 0.3); return false;
}
function hearGhost(g, dt) { // 가까울수록 크게, 다른 층에서 계단을 타고 올 때는 어느 계단인지 글로도 알린다
  const dy = Math.abs(g.y - state.y), d = Math.hypot(g.x - state.x, dy * 2, g.z - state.z), next = trail.pts.slice(g.k, g.k + 2).find(stairAt), id = dy > 0.7 && dy < 4.2 && (stairAt(g) || next && flatDist(g, next) < 9 && stairAt(next));
  const key = id ? id + trail.pts.length : null; if (id && g.heard !== key) { g.heard = key; signal('ghost', 'sound', g.T.say.stairs(SHAFTS[id].name), 2600, 2); }
  g.scratch -= dt; if (g.scratch <= 0 && d < 32) { g.scratch = g.mode === 'ceiling' ? 0.9 : g.wait ? 0.25 : 0.42; scratchSound(Math.min(0.3, 2.4 / (d + 4)), g.mode === 'ceiling' ? 0.22 : 0.13); if (dy < 0.7 && d < 14) signal('ghost', 'sound', `(${sideOf(g)}에서 긁는 소리)`, 900, 1); }
}
const updateGhost = (g, dt) => { if (g.mode !== 'idle') BRAINS[g.T.brain](g, dt); };
const BRAINS = { ceiling: ceilingBrain, lampman: lampmanBrain, lastrow: lastrowBrain };
function ceilingBrain(g, dt) {
  const T = g.T; const d = flatDist(g, state), level = sameLevel(g, state); g.t += dt; g.anim += dt;
  if (g.mode === 'hold' || g.mode === 'ceiling') {
    g.yaw = Math.atan2(state.x - g.x, state.z - g.z); const off = T.dropOffFloor && !level;
    if (!off && (g.warn || level && d < T.dropDist)) { if (!g.warn) { showGameMessage(T.say.warn, 1200); scratchSound(0.3, 0.6); } g.warn += dt; dropDust(g, g.warn / T.warnTime); if (g.warn < T.warnTime) { poseGhost(g); return; } }
    if (off || g.warn) { g.warn = 0; dropDust(g, -1); setMode(g, 'falling'); showGameMessage(off ? T.say.follow : T.say.drop, 3000); beepGame(140, 0.4); return; }
    if (g.mode === 'hold') { if (g.t >= T.holdTime) { setMode(g, 'ceiling'); g.anim = 0; } } else if (!pushDoors(g, dt)) { walkGhost(g, T.creep * dt, dt); leaveStain(g); }
    hearGhost(g, dt);
    poseGhost(g); return;
  }
  if (g.mode === 'falling') { if (g.t >= T.fallTime) setMode(g, 'chasing'); poseGhost(g); return; }
  const caught = () => sameLevel(g, state, 1.2) && flatDist(g, state) < T.catchDist; if (caught()) { loseGame(g); return; }
  const x = g.x, z = g.z; hearGhost(g, dt); if (!pushDoors(g, dt)) walkGhost(g, T.speed * dt, dt); if (Math.hypot(g.x - x, g.z - z) > 1e-3) g.yaw = Math.atan2(g.x - x, g.z - z); poseGhost(g); if (caught()) loseGame(g);
}

// ================= 보기와 듣기: 유령과 플레이어 사이가 트였는지, 어느 쪽인지, 화면 안인지 =================
const motion = { v: 0 }; // 플레이어가 지금 실제로 움직이는 빠르기(m/s). 제자리에서 고개를 돌리는 것은 움직임이 아니다
function clearLine(a, b) { // 벽에 가리지 않는지. 책상과 난간처럼 보이지 않는 막이(clear)는 가리지 않는 것으로 친다
  const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.ceil(l / 0.1);
  for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t; for (const v of gridV.get(cellKey(x, z)) || NONE) { if (v.why !== undefined && !v.door || v.clear || v.off || y <= v.lo || y >= v.hi) continue; const s = spanAt(v, x, z); if (s && y > s[0] && y < s[1]) return false; } } return true;
}
const eyeOf = () => ({ x: state.x, y: state.y + EYE, z: state.z }), chestOf = (g) => ({ x: g.x, y: g.y + 1.3, z: g.z });
const turnTo = (g) => { const a = Math.atan2(-(g.x - state.x), -(g.z - state.z)) - state.yaw; return Math.atan2(Math.sin(a), Math.cos(a)); }; // 화면 가운데에서 왼쪽으로 몇 라디안인지
const sideOf = (g) => { const a = turnTo(g), k = Math.abs(a); return k > 2.1 ? '뒤' : k < 0.7 ? '앞' : a > 0 ? '왼쪽' : '오른쪽'; };
function inView(g) { // 화면 안이면 true. 세로 화면은 좌우가 좁아서 조금 넉넉하게 본다 (기획 4.5)
  const T = g.T, half = camera.fov * Math.PI / 360, wide = Math.max(Math.atan(Math.tan(half) * camera.aspect) + T.viewPad, T.viewMin); if (Math.abs(turnTo(g)) > wide) return false;
  const d = Math.max(0.3, flatDist(g, state)), top = Math.atan2(g.y + 1.7 - state.y - EYE, d) - state.pitch, foot = Math.atan2(g.y - state.y - EYE, d) - state.pitch; return top > -half - T.viewPad && foot < half + T.viewPad && clearLine(eyeOf(), chestOf(g));
}

// ② 불빛잡이. stand 서 있음 → lure 다가옴 → pass 불빛을 본 자리를 지나쳐 감 → linger 서성임 → back 제자리로
function lampmanBrain(g, dt) {
  const T = g.T, d = flatDist(g, state), level = sameLevel(g, state, 1), lit = flashOn && level && d < T.sight && clearLine(eyeOf(), chestOf(g)), stir = level && motion.v > 0.2 && d < (motion.v > 4.5 ? T.touchRun : T.touch), [x0, x1, z0, z1] = T.box, mid = (T.doorX[0] + T.doorX[1]) / 2, inBoxZ = (z) => Math.max(z0, Math.min(z1, z)); g.t += dt; g.anim += dt;
  g.notice = lit ? 0 : stir ? g.notice + dt : Math.max(0, g.notice - dt * 2); const aware = lit || g.notice >= T.noticeTime, go = (m) => { if (g.mode !== m) setMode(g, m); };
  if (aware) { const why = lit ? 'lure' : 'blind'; if (g.mode !== 'lure' || g.why !== why) signal('lamp', lit ? 'light' : 'eye', lit ? T.say.lure : T.say.notice, 2600, 3); g.why = why; g.last = { x: state.x, z: state.z }; go('lure'); }
  else if (g.mode === 'lure') { const dir = Math.sign(g.last.z - g.z) || 1; g.aim = { x: mid, z: inBoxZ(g.last.z + dir * T.passBy) }; go('pass'); }
  const x = g.x, z = g.z, walk = (tx, tz, speed) => { // 5서 복도는 곧은 외길이라 길 찾기 없이 걷는다. 벽과 방화문 옆은 폭을 좁혀 지난다
    const near = T.doors.some((q) => Math.abs(g.z - q) < 2.2), a = near ? T.doorX[0] : x0, b = near ? T.doorX[1] : x1; tx = Math.max(a, Math.min(b, tx)); tz = inBoxZ(tz); const dx = tx - g.x, dz = tz - g.z, l = Math.hypot(dx, dz), s = Math.min(l, speed * dt); if (l > 1e-4) { g.x += dx / l * s; g.z += dz / l * s; } return l <= s + 1e-3; };
  const lane = (tz) => { // 어둠 속에 멈춰 선 플레이어 곁은 반대쪽 벽으로 비켜 지난다
    if (!level || Math.abs(state.z - g.z) > 4 || (state.z - g.z) * (tz - g.z) < 0 && Math.abs(state.z - g.z) > 1) { g.side = 0; return mid; } if (!g.side) g.side = state.x > (x0 + x1) / 2 ? -1 : 1; return g.side < 0 ? x0 : x1; };
  const toward = (tz, speed) => { const lx = lane(tz), k = Math.sign(tz - g.z), far = Math.abs(tz - g.z); return walk(lx, g.z + k * Math.min(far, Math.max(0.5, Math.abs(lx - g.x) * 0.8)), speed) && far < 0.05; };
  if (g.mode === 'lure') walk(state.x, state.z, T.speed); else if (g.mode === 'pass') { if (toward(g.aim.z, T.speed)) go('linger'); }
  else if (g.mode === 'linger') { walk(g.x, g.aim.z + Math.sin(g.t * 1.6) * 0.7, 1); if (g.t >= T.linger) go('back'); } else if (g.mode === 'back' && toward(at3(g.spawn).z, T.backSpeed)) { Object.assign(g, at3(g.spawn)); go('stand'); }
  const moved = Math.hypot(g.x - x, g.z - z) > 1e-4; g.frame = moved ? 1 + Math.floor(g.anim * (g.mode === 'lure' ? 5 : 3.6)) % 4 : 0; poseGhost(g);
  if (level && d < T.caption) signal('hum', 'sound', T.say.hum, 500, 0); if (sameLevel(g, state, 1.2) && flatDist(g, state) < T.catchDist && (lit || motion.v > 0.2 && aware)) loseGame(g);
}

// ③ 마지막 줄. sit 앉아 있음 → rise 일어남 → hunt 화면 밖일 때만 다가옴 → home 제자리로
function lastrowBrain(g, dt) {
  const T = g.T, R = KEY_ROOM, inside = inBox(state, R.f, R.box), seat = at3(g.spawn); g.t += dt; g.anim += dt; const drag = (v, dur) => chairSound(v, dur, -Math.sin(turnTo(g)));
  if (g.mode === 'sit') { g.frame = 0; if (gameState.hasKey && inside) { setMode(g, 'rise'); signal('row', 'sound', T.say.rise, 2600, 3); drag(0.5, 1.4); } poseGhost(g); return; }
  if (g.mode === 'rise') { const k = Math.max(0, Math.min(1, (g.t - 0.4) / (T.riseTime - 0.5))); g.x = seat.x + (T.riseTo.x - seat.x) * k; g.z = seat.z + (T.riseTo.z - seat.z) * k; g.frame = g.t < 0.4 ? 0 : 1; if (g.t >= T.riseTime) { g.to = null; g.think = 0; setMode(g, 'hunt'); } poseGhost(g); return; }
  const dDoor = sameLevel(state, g) ? flatDist(state, T.door) : 1e9, x = g.x, z = g.z;
  if (g.mode === 'home') { if (flatDist(g, T.riseTo) < 0.2) { Object.assign(g, seat, { frame: 0 }); setMode(g, 'sit'); return; } walkGhost(g, T.speed * dt, dt, { ...T.riseTo, y: seat.y }); poseGhost(g); return; }
  if (dDoor > T.leash) { g.slip = g.to = null; g.think = 0; setMode(g, 'home'); return; }
  const d = flatDist(g, state), level = sameLevel(g, state, 1.2), seen = inView(g);
  if (seen) { if (!g.watched) { g.watched = true; g.t = 0; } if (g.t < 0.1 || d < 6) signal('row', 'eye', T.say.watch, 900, 2); if (level && d < T.bump) loseGame(g); poseGhost(g); return; }
  g.watched = false; const K = T.keepOut, old = { x: g.x, y: g.y, z: g.z }, block = inside && dDoor > K.from; walkGhost(g, T.speed * dt, dt, { x: state.x, y: state.y, z: state.z });
  if (block && g.x < K.x && g.z > K.z) { Object.assign(g, old); g.slip = g.to = null; g.think = 0; } // 플레이어가 아직 문에서 멀면 문 앞에 서서 길을 막지 않는다
  if (Math.hypot(g.x - x, g.z - z) > 1e-3) { g.scratch -= dt; if (g.scratch <= 0) { g.scratch = 0.62; drag(Math.min(0.55, 2.2 / (d + 1.5)), 0.5); } signal('row', 'sound', T.say.drag(sideOf(g)), 700, 3); }
  g.frame = d < T.reachAt ? 2 : 1; poseGhost(g); if (level && flatDist(g, state) < T.catchDist) loseGame(g); // 자세는 눈을 뗀 동안에만 바뀐다
}

// ================= 단서와 열쇠 =================
const clueMesh = {}; let keyMesh = null, keyLight = null, paperMat = null;
function buildEscapeGame() {
  const paper = new MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffe6a0, emissiveIntensity: 0.55, side: DoubleSide }), ink = new MeshBasicMaterial({ color: 0x5a4c34 }), gold = new MeshStandardMaterial({ color: 0xffd76a, emissive: 0xc88a00, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.4 });
  paperMat = paper; for (const w of MEMOS) { w.y = FY(w.f); w.read = false; const m = new Object3D(); m.add(new Mesh(new BoxGeometry(0.3, 0.4, 0.004), paper)); for (let i = 0; i < 4; i++) { const l = new Mesh(new BoxGeometry(i === 3 ? 0.1 : 0.2, 0.012, 0.002), ink); l.position.set(i === 3 ? -0.05 : 0, 0.1 - i * 0.06, 0.003); m.add(l); } m.position.set(w.x, w.y + 1.5, w.z); m.rotation.set(0, { s: 0, e: Math.PI / 2, n: Math.PI }[w.dir], 0.03); scene.add(m); w.mesh = m; } // 벽 쪽지
  for (const c of CLUES) { Object.assign(c, { y: at3(c).y }); const m = new Object3D(); m.add(new Mesh(new BoxGeometry(0.3, 0.42, 0.006), paper)); for (let i = 0; i < 5; i++) for (const q of [-0.005, 0.005]) { const l = new Mesh(new BoxGeometry(i === 4 ? 0.12 : 0.21, 0.012, 0.002), ink); l.position.set(i === 4 ? -0.045 : 0, 0.12 - i * 0.055, q); m.add(l); } m.position.set(c.x, c.y + 1.25, c.z); /* 떠 있는 종이 한 장. 글씨는 줄만 그었다 */ scene.add(m); clueMesh[c.id] = m; }
  KEY.y = at3(KEY).y; keyMesh = new Object3D(); const ring = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI * 2; ring.push([Math.cos(a) * 0.09, 0.2 + Math.sin(a) * 0.09, 0]); } // 열쇠는 모델 없이 코드로 만든다
  keyMesh.add(new Mesh(tubeThrough(ring, 0.022, 40, 8), gold)); for (const [x, y, w, h] of [[0, -0.05, 0.036, 0.34], [0.05, -0.19, 0.08, 0.035], [0.042, -0.12, 0.062, 0.03]]) { const m = new Mesh(new BoxGeometry(w, h, 0.03), gold); m.position.set(x, y, 0); keyMesh.add(m); }
  keyMesh.position.set(KEY.x, KEY.y + 1.1, KEY.z); keyMesh.visible = false; scene.add(keyMesh); keyLight = new PointLight(0xffc400, 0, 6, 1.5); keyLight.position.set(KEY.x, KEY.y + 1.2, KEY.z); scene.add(keyLight);
  const red = new PointLight(0xff2a1a, 3, 9, 1.5); red.position.set(EXIT.x, FY(EXIT.f) + 2.3, EXIT.z - 1); scene.add(red); // 출구 쪽 빨간 비상등 (v04.1)
  for (const s of GHOST_SPAWNS) ghosts.push(makeGhost(s)); for (const m of [...stains, ...dust]) scene.add(m);
}
const inBox = (p, f, [x0, x1, z0, z1]) => p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && sameLevel({ y: FY(f) }, p);
const left = () => CLUES.filter((c) => !taken[c.id]);
// 어둠의 값(기획 4.4): 손전등이 꺼져 있으면 쪽지와 문 손잡이가 보이지 않는다. 배터리가 다 되었을 때만 바로 앞에서 더듬어 찾을 수 있다 (그러지 않으면 더 할 수 있는 것이 없어진다)
const tooDark = (d) => !flashOn && d > (survival.battery <= 0 ? 1.3 : 0), darkMessage = () => { showGameMessage(survival.battery > 0 ? '어두워서 보이지 않는다. 손전등(F)을 켜야 한다.' : '어두워서 보이지 않는다. 바로 앞까지 가서 더듬어야 한다.', 2200); beepGame(120, 0.12); };
const atMemo = () => MEMOS.find((w) => sameLevel(w, state) && flatDist(w, state) < MEMO.near && !tooDark(flatDist(w, state)) && (w.dir === 's' ? state.z > w.z : w.dir === 'n' ? state.z < w.z : state.x > w.x));
function readMemo(w) { w.read = true; showNote(MEMO.text, MEMO.foot); scratchSound(0.12, 0.16); lastClueAt = performance.now(); if (!gameState.hasKey) lastSpot = { ...w.at, f: w.f, where: w.where }; }
function nearestItem(dark) { // dark: 어두워서 안 보이는 것까지
  let best = null, bd = RULES.reach; for (const c of left()) { const d = flatDist(c, state); if (d < bd && sameLevel(c, state) && (dark || !tooDark(d))) { best = c; bd = d; } }
  if (keySpawned && !keyTaken && flatDist(KEY, state) < bd && sameLevel(KEY, state)) return KEY; return best;
}
const atExit = () => sameLevel({ y: FY(EXIT.f) }, state) && flatDist(EXIT, state) < EXIT.near;
let lastClueAt = -1e9;
function tryInteract() {
  if (!playing() || qaRunning) return; const it = nearestItem();
  if (it === KEY) { keyTaken = true; gameState.hasKey = true; keyMesh.visible = false; keyLight.intensity = 0; exitOpen = true; exitDoor.shut.off = true; showGameMessage(KEY.text); beepGame(990, 0.2); lastSpot = RETRY_AT; updateGameHUD(); return; }
  if (it) {
    taken[it.id] = true; gameState.clues++; lastSpot = it; let note = `쪽지 ${gameState.clues}/${CLUES.length}`; clueMesh[it.id].visible = false; beepGame(760, 0.15); scratchSound(0.16, 0.18);
    if (gameState.clues === CLUES.length) { keySpawned = true; keyMesh.visible = true; keyLight.intensity = 6; note += ` · ${KEY.where}에 열쇠가 나타났습니다`; } updateGameHUD(); showNote(it.text, note); lastClueAt = performance.now(); wakeGhosts(); return;
  }
  if (atExit() && !exitOpen) { showGameMessage(`문이 잠겨 있습니다. 쪽지 ${CLUES.length}장과 열쇠가 필요합니다.`); beepGame(160, 0.2); return; }
  if (performance.now() - lastClueAt < 1200) return; const D = facingDoor(), w = !D && atMemo(); if (D) useDoor(D); else if (w) readMemo(w); else if (nearestItem(true)) darkMessage(); else pick(innerWidth / 2, innerHeight / 2); // 쪽지를 주운 직후의 연타로 쪽지 글이 덮이지 않게 잠깐 쉰다
}
function startEscapeGame() { if (gameState.started) return; gameState.started = state.started = true; gameState.startTime = performance.now(); showGameMessage('손전등(F)은 배터리를 씁니다. 목표에 적힌 자리를 찾아가세요.'); updateGameHUD(); beepGame(760, 0.12); wakeGhosts(); }
function endGame(title, text, more) { $('endTitle').textContent = title; $('endText').textContent = text; $('endContinue').style.display = more ? '' : 'none'; $('endRestart').textContent = more ? '처음부터' : '다시 플레이'; $('endRestart').classList.toggle('second', !!more); $('endOverlay').style.display = 'flex'; hideInfo(); }
const clock = () => { const s = Math.floor(gameState.elapsed); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const deadEnd = () => /막힘|아래 참/.test(place()) && stairAt(state) !== 'T10'; // 막힌 계단이나 1층 아래 참에 서 있는지. X자 계단은 위가 막혀도 참을 가로질러 반대쪽으로 나갈 수 있어 뺀다
function loseGame(g) { // g = 잡은 유령. 유령마다 잡힌 이유가 다르다
  if (gameState.lost || gameState.won) return; gameState.lost = true; gameState.caught++; lostAt = performance.now();
  setHum(0); const L = g && g.T.lost, why = L ? L[g.why] || L.any : deadEnd() ? '막힌 계단이라 더 갈 곳이 없었습니다. 가 본 계단이 막혔으면 지도(M)에 빨간 ×가 남습니다.' : survival.locked ? '체력이 바닥나 뛸 수 없었습니다. 체력은 걷는 동안 다시 찹니다.' : '걸어서는 따라잡힙니다. 뛸 때와 걸을 때를 나눠 거리를 벌리세요.';
  endGame('유령에게 잡혔다', `${why} 쪽지 ${gameState.clues}/${CLUES.length}${gameState.hasKey ? '과 열쇠' : ''}는 그대로 있습니다. ${lastSpot === RETRY_AT ? '532호 문 앞' : lastSpot.where || '시작한 자리'}에서 이어서 할 수 있습니다.`, true); beepGame(110, 0.5);
}
function continueGame() { // 잡힌 뒤 이어서: 마지막 쪽지 자리(열쇠를 들었으면 532호 문 앞). 쪽지와 열쇠는 그대로, 유령은 처음 자리로
  if (!gameState.lost) return; for (const g of ghosts) hideGhost(g); const p = lastSpot, a = at3(p); Object.assign(state, { x: a.x, y: a.y, z: a.z, yaw: p.yaw || 0, pitch: 0 }); survival.battery = Math.max(survival.battery, RETRY.battery); survival.stamina = RETRY.stamina; survival.locked = false; setFlash(true); resetTrail();
  for (const k in keys) keys[k] = false; back.left = 0; clearSignals(); gameState.startTime += performance.now() - lostAt; gameState.lost = false; $('endOverlay').style.display = 'none'; updateGameHUD(); updateSurvivalHUD(); wakeGhosts();
  if (gameState.hasKey) spawnGhosts('leave', true); else showGameMessage(`${lastSpot.where || '시작한 자리'}에서 이어서 합니다. 쪽지는 그대로 있습니다.`, 4000);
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
// 신호 줄: 소리마다 아이콘과 자막을 화면 위쪽에 띄운다 (소리를 끄고 해도 알 수 있게). rank가 높은 것이 앞에 온다. 터치 기기에서는 하나만 보인다
const signals = new Map(); let signalKey = '';
function signal(id, icon, text, ms, rank) { signals.set(id, { icon, text, rank, until: performance.now() + ms }); }
const clearSignals = () => { signals.clear(); drawSignals(); };
function drawSignals() {
  const now = performance.now(); for (const [k, s] of signals) if (s.until < now) signals.delete(k); const list = [...signals.values()].sort((a, b) => b.rank - a.rank).slice(0, isTouch() ? 1 : 2), key = list.map((s) => s.icon + s.text).join('|'); if (key === signalKey) return; signalKey = key;
  const e = $('signals'); e.replaceChildren(...list.map((s) => { const d = document.createElement('div'); d.className = 'signal'; d.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${SIGNAL_ICONS[s.icon]}</svg>`; const t = document.createElement('span'); t.textContent = s.text; d.appendChild(t); return d; })); e.classList.toggle('show', list.length > 0);
}
// 화면 가장자리: 가까울수록 진해진다. 깜빡이지 않는다
let edgeNow = ''; function drawEdge() {
  let k = 0, c = '190,230,205'; if (playing()) for (const g of ghosts) { if (g.mode === 'idle' || !sameLevel(g, state, 1.2)) continue; const d = flatDist(g, state); if (g.T.brain === 'lampman') k = Math.max(k, 0.55 * (1 - d / g.T.flicker)); else if (g.T.brain === 'lastrow' && g.mode === 'hunt' && !g.watched && d < 7) { const q = 0.8 * (1 - d / 8); if (q > k) { k = q; c = '205,40,30'; } } }
  const s = k <= 0.02 ? '0' : k.toFixed(1) + '|' + c; if (s === edgeNow) return; edgeNow = s; const e = $('edge'); e.style.opacity = s === '0' ? 0 : k.toFixed(1); if (s !== '0') e.style.boxShadow = `inset 0 0 90px 24px rgb(${c})`;
}
// 손전등 떨림: 불빛잡이가 가까우면 짧게 어두워진다. 1초에 3번을 넘지 않는다. 깜빡임을 끄면 떨지 않고 어두운 채로 있다
let calm = false, shake = 0; function setCalm(on, save) { calm = on; document.body.classList.toggle('calm', on); for (const id of ['calmStart', 'calmEnd']) $(id).checked = on; if (save) try { localStorage.setItem('5ho-calm', on ? '1' : '0'); } catch (e) { /* 저장이 막힌 브라우저에서는 이번 판에만 쓴다 */ } }
function updateFlash(dt) {
  if (!flashOn) return; let near = 0; for (const g of ghosts) if (g.T.brain === 'lampman' && g.mode !== 'idle' && sameLevel(g, state, 1)) near = Math.max(near, 1 - flatDist(g, state) / g.T.flicker);
  const S = RULES.tremble, P = RULES.flash.power; if (near <= 0) { shake = 0; flash.intensity = P; return; } if (calm) { flash.intensity = P * (1 - 0.35 * Math.min(1, near * 2)); return; }
  shake -= dt; if (shake <= -S.len) { shake = S.gap - S.len + Math.random() * S.spread * (1.4 - near); updateFlash.at = performance.now(); updateFlash.n = (updateFlash.n || 0) + 1; } flash.intensity = shake < 0 ? P * (0.55 - 0.25 * near) : P;
}
function updateHum() { let v = 0; if (playing() && !qaRunning) for (const g of ghosts) if (g.T.brain === 'lampman' && g.mode !== 'idle' && sameLevel(g, state, 1)) v = Math.max(v, 0.2 * Math.max(0, 1 - flatDist(g, state) / g.T.hear) ** 2); setHum(v); }
const back = { left: 0 }; function lookBack() { if (playing()) back.left += back.left > 0 ? -Math.PI : Math.PI; } // 뒤돌아보기: 반 바퀴. 다시 누르면 앞으로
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
function setFlash(on) { flashOn = on; flash.intensity = on ? RULES.flash.power : 0; if (paperMat) paperMat.emissiveIntensity = on ? 0.55 : 0.02; $('btnFlash').classList.toggle('active', on); }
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
  addEventListener('keydown', (e) => { keys[e.code] = true; if (e.repeat) return; if (e.code === 'KeyF') toggleFlash(); if (e.code === 'KeyR') lookBack(); if (e.code === 'KeyE') tryInteract(); if (e.code === 'KeyM') toggleMap(); if (e.code === 'KeyP') togglePixel(); if (e.code === 'KeyQ') runAutoQA(); if (e.code === 'Escape') hideInfo(); });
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
  for (const [b, f] of [['btnFlash', toggleFlash], ['btnBack', lookBack], ['btnPixel', togglePixel], ['btnMap', toggleMap], ['btnInteract', tryInteract], ['btnQA', runAutoQA], ['qaClose', () => $('qaPanel').classList.remove('show')], ['btnRun', () => $('btnRun').classList.toggle('active')], ['infoClose', (e) => { e.stopPropagation(); hideInfo(); }], ['endRestart', () => location.reload()], ['endContinue', continueGame], ['startBtn', () => { $('startOverlay').style.display = 'none'; startEscapeGame(); }]]) $(b).addEventListener('click', f);
  for (const id of ['calmStart', 'calmEnd']) $(id).addEventListener('change', (e) => setCalm(e.target.checked, true));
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
  if (moving) { const k = (run ? RULES.run : RULES.walk) * dt / Math.max(1, l), a = Math.sin(state.yaw), c = Math.cos(state.yaw), q = step(state, (-a * f + c * s) * k, (-c * f - a * s) * k); motion.v = dt > 0 ? Math.hypot(q.x - state.x, q.z - state.z) / dt : 0; state.x = q.x; state.y = q.y; state.z = q.z; if (q.why && now - bumped > 2600) { bumped = now; toast(q.why); } } else motion.v = 0;
  if (back.left) { const k = Math.sign(back.left) * Math.min(Math.abs(back.left), Math.PI / RULES.back * dt); state.yaw += k; back.left -= k; }
  const ty = state.y + EYE; camera.position.x = state.x; camera.position.z = state.z; camera.position.y = Math.abs(ty - camera.position.y) > 0.9 ? ty : camera.position.y + (ty - camera.position.y) * Math.min(1, dt * 14); camera.rotation.y = state.yaw; camera.rotation.x = state.pitch;
  updateVisible(); for (const c of CLUES) clueMesh[c.id].visible = !taken[c.id] && Math.abs(c.y - state.y) < 5; keyMesh.visible = keySpawned && !keyTaken && Math.abs(KEY.y - state.y) < 5;
  if (on) {
    gameState.elapsed = (now - gameState.startTime) / 1000; setText('gameTime', '시간 ' + clock());
    if (flashOn) { survival.battery = Math.max(0, survival.battery - RULES.batteryDrain * dt); if (survival.battery <= 0) { setFlash(false); showGameMessage('배터리가 다 됐다! 손전등이 꺼졌다.'); } }
    if (run && moving) { survival.stamina = Math.max(0, survival.stamina - RULES.staminaDrain * dt); if (survival.stamina <= 0) survival.locked = true; } else { survival.stamina = Math.min(100, survival.stamina + RULES.staminaRegen * dt); if (survival.stamina >= RULES.staminaUnlock) survival.locked = false; }
    updateSurvivalHUD(); keyMesh.rotation.y += dt; const it = nearestItem(), D = !it && facingDoor(), w = !it && !D && atMemo(), locked = !it && !D && !exitOpen && atExit(); if (w && !w.read) readMemo(w); $('gamePrompt').style.display = it || D || w || locked ? 'block' : 'none'; if (it || D || w || locked) setText('gamePrompt', D ? (D.closed ? '문 열기 (E)' : '문 닫기 (E)') : '조사하기 (E)');
    if (moving && (strode += (run ? RULES.run : RULES.walk) * Math.min(1, l) * dt) > (run ? 1.5 : 0.95)) { strode = 0; scratchSound(run ? 0.07 : 0.035, 0.05); } // 내 발소리
    trackPlayer(); if (gameState.hasKey && !inBox(state, KEY_ROOM.f, KEY_ROOM.box)) spawnGhosts('leave'); for (const c of CLUES) clueMesh[c.id].rotation.y = Math.sin(now / 900) * 0.5 + (c.face || 0);
    for (const g of ghosts) if (playing()) updateGhost(g, dt); const [x0, x1, z0, z1] = EXIT.box; if (exitOpen && playing() && state.x > x0 && state.x < x1 && state.z > z0 && state.z < z1 && sameLevel({ y: FY(EXIT.f) }, state)) winGame();
  } else if (!qaRunning) $('gamePrompt').style.display = 'none';
  updateFlash(dt); updateHum(); drawSignals(); drawEdge(); for (const w of MEMOS) w.mesh.visible = Math.abs(w.y - state.y) < 2.5;
  seeStairs(); setText('floorName', place()); if (mapMode) drawMap(); renderer.render(scene, camera);
};

// ================= 시작 =================
{
  const build0 = WORLD.build; WORLD.build = () => { build0(); buildDoorMeshes(); buildEscapeGame(); }; VIEWS.unshift(['시작', START_AT.x, at3(START_AT).y, START_AT.z, START_AT.yaw, START_AT.pitch]); goView = () => {};
  let saved = null; try { saved = localStorage.getItem('5ho-calm'); } catch (e) { /* 저장이 막힌 브라우저 */ }
  $('bootRetry').addEventListener('click', () => location.reload()); const fail = (title, text) => { $('bootTitle').textContent = title; $('bootText').textContent = text; $('bootFail').style.display = 'flex'; };
  try { boot(); } catch (e) { // 전에는 여기서 멈춰 시작 단추가 아무 반응도 하지 않았다
    fail('화면을 그릴 수 없습니다', '이 브라우저에서 3D 그래픽(WebGL)을 시작하지 못했습니다. 다른 탭이나 앱을 닫고 다시 시도해 보세요. 그래도 안 되면 브라우저 설정에서 하드웨어 가속(그래픽 가속)을 켜거나, 최신 크롬·사파리·엣지에서 열어 주세요.'); $('startOverlay').style.display = 'none'; throw e;
  }
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('화면이 끊겼습니다', '기기가 3D 그래픽을 잠시 거두어 갔습니다. 잠깐 기다리면 돌아올 수 있습니다. 돌아오지 않으면 다시 시도를 눌러 주세요. 다시 시도하면 처음부터 시작합니다.'); }); renderer.domElement.addEventListener('webglcontextrestored', () => { $('bootFail').style.display = 'none'; });
  setCalm(saved ? saved === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches); camera.fov = 68; camera.far = 160; const F = RULES.flash; flash.color.set(F.color); flash.distance = F.dist; flash.angle = F.angle; flash.penumbra = F.soft; flash.decay = F.decay; setFlash(true); $('btnPixel').classList.add('active'); applyPixelFilter(); updateGameHUD(); updateSurvivalHUD();
  Object.assign(window.__world, { LINKS, SHAFTS, WELL, FY, FLOORS, renderer, roots, nearFloor, floorOf, step, groundAt, hitAt, lookInfo, place, zoneOf });
  window.__game = { gameState, survival, taken, ghosts, doors, nav, navPath, navPoint, navBuild, wayTo, keys, joy, state, RULES, CLUES, KEY, EXIT, START_AT, GHOST_SPAWNS, QA_VIEWS, updateGhost, inView, clearLine, sideOf, motion, signals, signal, MEMOS, MEMO, back, lookBack, setCalm, get calm() { return calm; }, tremble: updateFlash, updateFlash, chairSound, get hum() { return hum; }, setFlash, wakeGhosts, trackPlayer, trail, stairAt, resetTrail, stairMarks, mapView, seen, deadEnd, stains, dust, loseGame, spawnGhosts, hideGhost, continueGame, KEY_ROOM, RETRY_AT, RETRY, get mapMode() { return mapMode; }, tryInteract, useDoor, setDoor, facingDoor, nearestItem, showGameMessage, showNote, exitDoor, camera, scene, flash, get keySpawned() { return keySpawned; }, get exitOpen() { return exitOpen; }, get flashOn() { return flashOn; }, get pixelOn() { return pixelOn; }, get audio() { return audio; }, clueMesh, get keyMesh() { return keyMesh; } };
}
