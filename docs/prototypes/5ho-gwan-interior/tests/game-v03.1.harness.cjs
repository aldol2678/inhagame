// v03.1: v03.0 하네스에 단서 안내 검사를 더했다. 더하거나 바꾼 검사는 [v03.1]로 표시한다.
// v03.0: v02.9 하네스를 바탕으로 한다. 배치 변경으로 뜻이 바뀐 검사만 [v03.0]으로 바꾸거나 더했다.
// v02.9: v02.8 하네스 188개를 바탕으로 한다. 532호 재배치로 뜻이 바뀐 검사만 [v02.9]로 바꾸거나 더했다.
// 5호관 탈출 게임 v02.8 Node 하네스 — v02.7 하네스 170개 전수 회귀 + 복셀 GLB 천장 스폰 + 스프라이트 기어가기 하이브리드 테스트
// v02.7과 달라진 검사 (의도된 변경, verify.md에 명시): 스폰 직후 비주얼이 스프라이트가 아니라 복셀 —
// '천장 스폰 시 스프라이트 보임' 검사는 '복셀 보임'으로, 프레임 애니메이션 검사는 전시 1.2초 뒤로 미뤘다.
// 사용법: node 5ho-gwan-game-v02.7-harness.js [game.js 경로]
// Three.js 클래스 + DOM을 스텁으로 두고 game.js를 vm에서 실행해 initWorld() 뒤
// 탈출 흐름(시작 전 이동 불가 → 단서 3개 → 열쇠 생성 → 유령 스폰 → 출구 개방 → 승리)을 실제로 돌린다.
// 렌더링·WebGL은 스텁이라 실제 화면은 안 나온다. 종료 코드: 전부 PASS면 0, 하나라도 FAIL이면 1.
// 잡힘 테스트(패배 후 이동 불가)는 패배 상태가 뒤의 승리 흐름을 막으므로 두 번째 부팅(B)에서 따로 돌린다.
const fs = require('fs');
const vm = require('vm');

const path = require('path');
const DIST = path.resolve(process.argv[2] || path.join(__dirname, '..', 'dist'));
const GAME = path.join(DIST, '5ho-gwan-game-v03.1.game.js');
const HTML = path.join(DIST, '5ho-gwan-game-v03.1.html');
const src = fs.readFileSync(GAME, 'utf-8');
const KEPT_LIGHTS = 3; // 열쇠(keyLight) + 출구 비상등(exitRedLight) + 532호 실내등(roomLight)

function makeCtx() {
  const calls = [];
  return {
    calls, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
    clearRect() {}, fillRect(...a) { calls.push({ m: 'fillRect', a }); },
    fillText(...a) { calls.push({ m: 'fillText', a }); },
    strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    fill() {}, stroke() {}, arc() {}, save() {}, translate() {}, rotate() {}, restore() {}, drawImage() {}, rect() {}, clip() {},
  };
}
let activeElements = null;
function makeElement(id) {
  const el = {
    id, style: {}, dataset: {}, textContent: '', innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, appendChild() {}, append() {},
    width: 0, height: 0, src: '', _ctx: null,
    getContext() { if (!this._ctx) this._ctx = makeCtx(); return this._ctx; },
  };
  if (id === 'minimap') { el.width = 260; el.height = 260; }
  return el;
}
function getElementById(id) {
  if (!activeElements[id]) activeElements[id] = makeElement(id);
  return activeElements[id];
}
const glbObj = () => ({
  traverse(cb) { cb({ isMesh: true, userData: {} }); },
  position: { set() {}, x: 0, y: 0, z: 0 },
  scale: { set() {}, x: 1, y: 1, z: 1 },
  rotation: { x: 0, y: 0, z: 0 },
  userData: {}, add() {},
});
const meshStub = () => ({
  scale: { set() {}, x: 1, y: 1, z: 1 },
  position: { set() {}, x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  userData: {}, add() {},
});
class StubMat { constructor(o) { Object.assign(this, o || {}); } }
class StubMesh {
  constructor() { const m = meshStub(); Object.assign(this, m); this.visible = true; }
}
class StubTex {
  constructor() { this.repeat = { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } }; this.offset = { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } }; this.needsUpdate = false; }
  clone() { return new StubTex(); }
}
class StubSprite {
  constructor(mat) {
    this.material = mat; this.visible = true;
    this.position = { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 0, y: 0, z: 0 };
    this.scale = { set(x, y, z) { this.x = x; this.y = y; this.z = z; }, x: 1, y: 1, z: 1 };
    this.center = { set() {} };
  }
}
class StubSpriteMaterial { constructor(o) { Object.assign(this, o || {}); } }
class StubImage {
  constructor() { this._src = ''; this.onload = null; this.onerror = null; }
  set src(v) { this._src = v; if (this.onload) this.onload(); }
  get src() { return this._src; }
}
class StubLight {
  constructor() {
    this.intensity = 0;
    this.position = { set() {}, x: 0, y: 0, z: 0 };
    this.target = { position: { set() {}, x: 0, y: 0, z: 0 }, updateMatrixWorld() {} };
  }
}
class StubRenderer {
  constructor() { this.domElement = makeElement('__renderer'); this.sizeCalls = []; this.pixelRatioCalls = []; }
  setPixelRatio(v) { this.pixelRatioCalls.push(v); } setSize(w, h, u) { this.sizeCalls.push([w, h, u]); } render() {}
}
class StubCamera {
  constructor() {
    this.position = { set() {}, x: 0, y: 0, z: 0 };
    this.rotation = { x: 0, y: 0, z: 0, order: '' };
  }
  add() {}
}
class StubScene { constructor() { this.background = null; this.fog = null; } add() {} }
class StubClock { getDelta() { return 0.016; } }
class StubRaycaster { setFromCamera() {} intersectObjects() { return []; } }
class StubGLTFLoader { parse(_buf, _p, onLoad) { onLoad({ scene: glbObj() }); } }
class StubGeo { constructor() { this.attributes = { position: { count: 0 } }; } computeVertexNormals() {} }
class StubInst extends StubMesh { constructor(g, m, n) { super(); this.count = n; this.instanceMatrix = {}; this.items = []; } setMatrixAt(i, m) { this.items[i] = m; } computeBoundingSphere() {} }
class StubObj3D { constructor() { const v = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }); this.position = v(); this.rotation = v(); this.scale = v(); }
  updateMatrix() { this.matrix = { x: this.position.x, y: this.position.y, z: this.position.z }; } }
class StubShape { constructor() { this.holes = []; } moveTo() {} lineTo() {} quadraticCurveTo() {} }
class StubCurve { constructor() {} }

function bootGame() {
  activeElements = {};
  const sandbox = {
    console,
    document: { getElementById, createElement: (tag) => makeElement(tag) },
    window: { addEventListener() {}, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1 },
    navigator: { maxTouchPoints: 0 },
    requestAnimationFrame: () => {},
    performance, setTimeout, clearTimeout,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    Mesh: StubMesh, MeshStandardMaterial: StubMat, MeshBasicMaterial: StubMat,
    Sprite: StubSprite, SpriteMaterial: StubSpriteMaterial, Image: StubImage,
    NearestFilter: 1003, RepeatWrapping: 1000,
    BoxGeometry: StubGeo, PlaneGeometry: StubGeo, CylinderGeometry: StubGeo, ConeGeometry: StubGeo,
    SphereGeometry: StubGeo, IcosahedronGeometry: StubGeo, ExtrudeGeometry: StubGeo, TubeGeometry: StubGeo,
    InstancedMesh: StubInst, Object3D: StubObj3D, Shape: StubShape, Path: StubShape, CatmullRomCurve3: StubCurve, Vector3: StubCurve,
    CanvasTexture: StubTex, Scene: StubScene, PerspectiveCamera: StubCamera,
    WebGLRenderer: StubRenderer, Color: class { constructor(v) { this.v = v; } },
    Fog: class { constructor() {} }, HemisphereLight: StubLight, PointLight: StubLight,
    SpotLight: StubLight, Clock: StubClock, Raycaster: StubRaycaster,
    GLTFLoader: StubGLTFLoader, Uint8Array, Promise, Date,
    SRGBColorSpace: 1, ACESFilmicToneMapping: 2, RepeatWrapping: 3,
  };
  vm.createContext(sandbox);
  const initCall = /\ninitWorld\(\);\s*$/;
  if (!initCall.test(src)) { console.error('FATAL: trailing initWorld(); not found — abort'); process.exit(2); }
  vm.runInContext(src.replace(initCall, '\n'), sandbox);
  vm.runInContext('initWorld();', sandbox);
  const E = sandbox.window.__escape;
  if (!E) { console.error('FATAL: window.__escape 없음 — buildEscapeGame 미실행'); process.exit(2); }
  vm.runInContext('globalThis.__h = { colliders, floorMaps, playerState, collideMove, drawMinimap, tick, keysDown, gameState, clueTaken, renderer };', sandbox);
  const H = sandbox.__h;
  return { sandbox, E, H, elements: activeElements };
}

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log(`PASS  ${name}${detail ? ' — ' + detail : ''}`); }
  else { fail++; console.log(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
}
function walk(b, x0, z0, waypoints) {
  let x = x0, z = z0;
  for (const [tx, tz] of waypoints) {
    let stall = 0;
    for (let i = 0; i < 20000; i++) {
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
      if (d < 0.05) { x = tx; z = tz; break; }
      const step = Math.min(0.05, d);
      const res = b.H.collideMove(x, z, (dx / d) * step, (dz / d) * step);
      if (Math.abs(res.x - x) < 1e-9 && Math.abs(res.z - z) < 1e-9) { if (++stall > 20) break; }
      else stall = 0;
      x = res.x; z = res.z;
    }
  }
  return { x, z };
}
const dist = (p, q) => Math.hypot(p.x - q[0], p.z - q[1]);
function s2matBoardUnused() {
  // matBoard가 등장하는 행 중 주석이 아닌 행은 정의 1행뿐이어야 한다
  const rows = src.split('\n').filter((l) => l.includes('matBoard') && !l.trim().startsWith('//'));
  return rows.length === 1 && rows[0].includes('const matBoard = new MeshStandardMaterial');
}
const hasCollider = (b, x0, x1, z0, z1) => b.H.colliders.some((c) => c.x0 === x0 && c.x1 === x1 && c.z0 === z0 && c.z1 === z1);
function teleport(b, x, z) { vm.runInContext(`playerState.x = ${x}; playerState.z = ${z};`, b.sandbox); }
function runCtx(b, code) { return vm.runInContext(code, b.sandbox); }
function interact(b) { vm.runInContext('tryInteract();', b.sandbox); }
function tickN(b, n) { for (let i = 0; i < n; i++) vm.runInContext('tick();', b.sandbox); }
function setKey(b, code, v) { vm.runInContext(`keysDown[${JSON.stringify(code)}] = ${v};`, b.sandbox); }
function collectAll(b) {
  vm.runInContext('startEscapeGame();', b.sandbox);
  teleport(b, -6.25, -3.5); interact(b);
  teleport(b, -4.35, -0.6); interact(b);
  teleport(b, -3.9, -3.5); interact(b);
  teleport(b, 9, 0); interact(b);
}

// ================= 부팅 A: v02.3 67개 전수 회귀 + 유령 스폰·추격·추격 중 승리 =================
console.log('--- 부팅 A: v02.7 회귀 170 (유령 스폰 검사만 v02.8로 갱신) ---');
const A = bootGame();
const { E, H } = A;
const elements = A.elements;

// ---- 1. 시작점 ----
check('시작점 서쪽 복도 북쪽 끝 (-2.5, -28), 남쪽 보기 (yaw PI)',
  H.playerState.x === -2.5 && H.playerState.z === -28 && H.playerState.yaw === Math.PI,
  `(${H.playerState.x}, ${H.playerState.z}, yaw ${H.playerState.yaw})`);

// ---- 2. 출구 문 기록 ----
check('출구 이중문 메쉬 2개 기록됨', E.exitDoorMeshes.length === 2, `실제 ${E.exitDoorMeshes.length}개`);
check('출구 콜라이더 인덱스 기록됨', E.exitColliderIndex >= 0, `인덱스 ${E.exitColliderIndex}`);
check('출구 콜라이더 존재 (19.4..19.6, -1..1)', hasCollider(A, 19.4, 19.6, -1, 1));

// ---- 2b. sand3d 에셋 교체·배치 (게임 v02.3) ----
check('사물함 GLB가 sand3d 버전 (b64 353296)', E.glbSizes.locker === 353296, `실제 ${E.glbSizes.locker}`);
check('530문 GLB가 sand3d 버전 (b64 83760)', E.glbSizes.door === 83760, `실제 ${E.glbSizes.door}`);
check('계단실 GLB가 sand3d 버전 (b64 141152)', E.glbSizes.stairwell === 141152, `실제 ${E.glbSizes.stairwell}`);
check('열쇠 GLB 내장됨 (b64 126480)', E.glbSizes.key === 126480, `실제 ${E.glbSizes.key}`);
check('안내판 GLB 내장됨 (b64 4256)', E.glbSizes.sign === 4256, `실제 ${E.glbSizes.sign}`);
check('시계 GLB 내장됨 (b64 164492)', E.glbSizes.clock === 164492, `실제 ${E.glbSizes.clock}`);
const prop = (n) => E.placedProps.find((p) => p.name === n);
check('안내판 배치 (5, 1.6, -1.87)', prop('sign') && prop('sign').x === 5 && prop('sign').y === 1.6 && prop('sign').z === -1.87, JSON.stringify(prop('sign')));
check('벽 시계 배치 (15, 2.2, -1.88)', prop('clock') && prop('clock').x === 15 && prop('clock').y === 2.2 && prop('clock').z === -1.88, JSON.stringify(prop('clock')));
check('열쇠 GLB 오브젝트 로드됨', E.keyMesh !== null);
check('열쇠는 생성 전 숨김', E.keyMesh && E.keyMesh.visible === false);

// ---- 2c. 532호 내부 개방 (게임 v02.3) ----
check('프로젝터 GLB 내장됨 (b64 33964)', E.glbSizes.projector === 33964, `실제 ${E.glbSizes.projector}`);
check('스크린 GLB 내장됨 (b64 5724)', E.glbSizes.screen === 5724, `실제 ${E.glbSizes.screen}`);
check('[v03.0] 532호 문 메쉬가 벽면으로 밀림 (x 7.925, z -1.85)',
  E.door532Mesh && Math.abs(E.door532Mesh.position.x - 7.925) < 1e-9 && E.door532Mesh.position.z === -1.85,
  E.door532Mesh ? `(${E.door532Mesh.position.x}, ${E.door532Mesh.position.z})` : '문 메쉬 없음');
check('532호 문 콜라이더 제거됨', !hasCollider(A, 6.375, 7.375, -2.1, -1.9));
check('532호 문 개방 기록됨', E.placedProps.some((p) => p.name === 'door532open'));
check('532호 바닥·천장·조명 기록됨',
  ['room532floor', 'room532ceiling', 'room532light'].every((n) => E.placedProps.some((p) => p.name === n)));
check('[v03.0] 스크린은 동쪽 앞벽 (11.56, z -5.9)', prop('screen532') && prop('screen532').x === 11.56 && prop('screen532').z === -5.9, JSON.stringify(prop('screen532')));
// ---- 2d. 532호 화이트보드 (게임 v02.5, 합병 결정 C1) ----
const wb = E.whiteboard;
check('[v03.0] 화이트보드 규격 (동쪽 벽, 4.9×1.25)', wb && wb.face === 'W' && wb.x === 11.66 && wb.z === -6.95 && wb.w === 4.9 && wb.h === 1.25, JSON.stringify(wb));
check('화이트보드 색은 흰색 계열 (0xF7F7F5, 채널 전부 ≥ 0xF0)',
  wb && ((wb.color >> 16) & 255) >= 0xF0 && ((wb.color >> 8) & 255) >= 0xF0 && (wb.color & 255) >= 0xF0,
  wb ? '0x' + wb.color.toString(16) : '규격 없음');
check('화이트보드 메쉬 존재·표시됨', E.whiteboardMesh !== null && E.whiteboardMesh.visible === true);
check('화이트보드 pickable 등록 (info 제목 화이트보드)',
  E.whiteboardMesh && E.whiteboardMesh.userData.info && E.whiteboardMesh.userData.info.title === '화이트보드',
  E.whiteboardMesh && E.whiteboardMesh.userData.info ? E.whiteboardMesh.userData.info.title : 'info 없음');
check('화이트보드 info에 C1 결정 문구 (사진 85번 녹색 칠판 → 알돌 선택 흰 보드)',
  E.whiteboardMesh && E.whiteboardMesh.userData.info &&
    E.whiteboardMesh.userData.info.body.includes('C1') &&
    E.whiteboardMesh.userData.info.body.includes('85번') &&
    E.whiteboardMesh.userData.info.body.includes('흰 보드'),
  E.whiteboardMesh && E.whiteboardMesh.userData.info ? E.whiteboardMesh.userData.info.body : 'info 없음');
check('[v03.0] 화이트보드 배치 기록됨 (11.66, -6.95)', prop('whiteboard532') && prop('whiteboard532').x === 11.66 && prop('whiteboard532').z === -6.95, JSON.stringify(prop('whiteboard532')));
check('[v02.9] 스크린은 보드의 오른쪽(남쪽) 절반 앞 — 사진 85', E.room532.screen.x < wb.x && E.room532.screen.z > wb.z && E.room532.screen.z + 1.3 < wb.z + wb.w / 2 + 0.01);
check('[v02.9] 화이트보드가 앞벽 폭 안에 있음', wb.z - wb.w / 2 > E.room532.z0 && wb.z + wb.w / 2 < E.room532.z1);
check('녹색 칠판 메쉬 없음 (placedProps에 chalkboard/greenboard 없음)',
  !E.placedProps.some((pp) => /chalk|greenboard/i.test(pp.name)), JSON.stringify(E.placedProps.filter((pp) => /board/i.test(pp.name)).map((pp) => pp.name)));
check('matBoard 녹색 재질 사용처 없음 (정의 1행만, 코드에서 미사용)',
  s2matBoardUnused(), 'matBoard 등장 행 중 비주석 행 ' + src.split('\n').filter((l) => l.includes('matBoard') && !l.trim().startsWith('//')).length + '행');
check('[v02.9] 프로젝터는 스크린과 같은 z에서 서쪽', prop('projector532') && prop('projector532').z === E.room532.screen.z && prop('projector532').x < E.room532.screen.x, JSON.stringify(prop('projector532')));
check('[v03.0] 책상 16개·의자 32개 (4열×4줄)', E.placedProps.filter((p) => p.name === 'desk532').length === 16 && E.placedProps.filter((p) => p.name === 'chair532').length === 32);
check('[v02.9] 책상 열 콜라이더 4개', E.room532.deskZ.every((z) => H.colliders.some((c) => Math.abs(c.z0 - (z - 0.55)) < 1e-9 && Math.abs(c.z1 - (z + 0.55)) < 1e-9)));

// ---- 3. 시작 전에는 상호작용·이동 불가 ----
teleport(A, -6.25, -3.5); interact(A);
check('시작 전 tryInteract는 단서를 안 줌', H.gameState.clues === 0);
setKey(A, 'KeyW', true); tickN(A, 1); setKey(A, 'KeyW', false);
check('시작 전 tick(W)은 플레이어를 안 움직임',
  H.playerState.x === -6.25 && H.playerState.z === -3.5,
  `(${H.playerState.x.toFixed(2)}, ${H.playerState.z.toFixed(2)})`);

// ---- 4. 단서까지 보행 경로 개통 (시작점 → 각 단서 → 열쇠 → 출구) ----
const r1 = walk(A, -2.5, -28, [[-3.9, -28], [-3.9, -2.55], [-2.2, -2.55], [-2.2, -1], [-6.5, -1], [-6.5, -3.5]]);
check('보행: 시작점 → 보행로 단서 c1 개통', dist(r1, [-6.5, -3.5]) < 0.15, `도착 (${r1.x.toFixed(2)}, ${r1.z.toFixed(2)})`);
const r2 = walk(A, -6.5, -3.5, [[-6.5, -1], [-4.35, -0.6]]);
check('보행: c1 → 사물함 앞 단서 c2 개통', dist(r2, [-4.35, -0.6]) < 0.15, `도착 (${r2.x.toFixed(2)}, ${r2.z.toFixed(2)})`);
const r3 = walk(A, -4.35, -0.6, [[-2.2, -1], [-2.2, -2.55], [-3.9, -2.55], [-3.9, -3.5]]);
check('보행: c2 → 계단복도 단서 c3 개통', dist(r3, [-3.9, -3.5]) < 0.15, `도착 (${r3.x.toFixed(2)}, ${r3.z.toFixed(2)})`);
const r4 = walk(A, -3.9, -3.5, [[-3.9, -2.55], [-2.2, -2.55], [-2.2, 0], [9, 0]]);
check('보행: c3 → 남쪽 복도 열쇠 자리 개통', dist(r4, [9, 0]) < 0.15, `도착 (${r4.x.toFixed(2)}, ${r4.z.toFixed(2)})`);
const ways = [
  ['복도 → 532호 문 안쪽', [6.875, 0], [[6.875, -2.7]]],
  ['문 → 앞쪽 통로 → 보드 앞', [6.875, -2.7], [[10.5, -2.7], [10.5, -6.95]]],
  ['앞쪽 통로 → 창가 (안뜰 보기)', [10.5, -6.95], [[10.5, -10.5], [9.2, -10.5]]],
  ['열 사이 통로 1 (창가 쪽)', [10.5, -8.6], [[6.6, -8.6]]],
  ['열 사이 통로 2 (가운데)', [10.5, -6.7], [[6.6, -6.7]]],
  ['열 사이 통로 3 (문 쪽)', [10.5, -4.8], [[6.6, -4.8]]],
  ['532호 → 복도로 나오기', [10.5, -4.8], [[10.5, -2.7], [6.875, -2.7], [6.875, 0]]],
  ['계단 입구를 가로질러 서쪽 통로로', [-2.2, -1], [[-2.2, -2.8], [-3.9, -2.8], [-3.9, -8]]],
  ['계단 입구 안쪽 끝(z -3.1)에서 동서로', [-3.9, -3.1], [[-0.9, -3.1], [-3.9, -3.1]]],
  ['계단 입구 바깥쪽 끝(z -2.5)에서 동서로', [-3.9, -2.5], [[-0.9, -2.5], [-3.9, -2.5]]],
  ['배너 옆으로 538B호 문 앞', [-6.5, 1.2], [[-7.2, 1.2], [-7.2, 0]]],
];
for (const [name, from, pts] of ways) { const r = walk(A, from[0], from[1], pts), to = pts[pts.length - 1]; check('[v02.9] 보행: ' + name, dist(r, to) < 0.15, `도착 (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`); }
for (const [name, from, to] of [['창밖으로 못 나감', [9.2, -10.5], [9.2, -13]], ['책상 열을 못 뚫음', [10.5, -5.75], [7, -5.75]], ['앞벽을 못 뚫음', [10.5, -6.95], [13, -6.95]], ['뒷벽을 못 뚫음', [6.6, -2.75], [4.5, -2.75]], ['교탁을 못 뚫음', [10.4, -8.85], [11.7, -8.85]], ['내려가는 계단 구멍에 못 들어감', [-1.1, -2.8], [-1.1, -6]], ['올라가는 계단에 못 들어감', [-2.7, -2.8], [-2.7, -6]], ['배너를 못 뚫음', [-6.5, 1.25], [-8.6, 1.25]]]) {
  const r = walk(A, from[0], from[1], [to]); check('[v02.9] 차단: ' + name, dist(r, to) > 0.8, `정지 (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`); }
// ---- v03.0 배치 정정 ----
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const treads = [...Array(10).keys()];
check('[v03.0] 입구 벽(z -2.1)과 첫 단 사이 1.4m (전에는 0.4m)', E.stairZ === -3.5 && near(-2.1 - E.stairZ, 1.4));
check('[v03.0] 단 20개 모두 콜라이더 있음', [[-3.3, -2.1], [-1.7, -0.5]].every(([x0, x1]) => treads.every((i) => H.colliders.some((c) => near(c.x0, x0) && near(c.x1, x1) && near(c.z1, -3.5 - i * 0.25) && near(c.z0, -3.75 - i * 0.25)))));
check('[v03.0] 옛 계단 자리에 남은 콜라이더 없음', !H.colliders.some((c) => c.x0 < -0.6 && c.x1 > -3.2 && c.x1 < -0.4 && c.x0 > -3.4 && c.z0 > -3.45 && c.z1 < -2.15));
const nr = E.northRooms, PLAN = { 533: 375, 532: 355, 531: 362, 530: 113 };
check('[v03.0] 북쪽 네 방의 폭 비율이 피난계획도와 1% 이내', nr.length === 4 && nr.every((r) => near((r.x1 - r.x0) / 19.5, PLAN[r.key] / 1205, 0.01)), nr.map((r) => `${r.key} ${(r.x1 - r.x0).toFixed(2)}m`).join(', '));
check('[v03.0] 네 방이 빈틈없이 이어지고 문이 자기 방 안에 있음', nr[0].x0 === 0 && nr[3].x1 === 19.5 && nr.every((r, i) => (i === 0 || r.x0 === nr[i - 1].x1) && r.door - 0.5 > r.x0 + 0.1 && r.door + 0.5 < r.x1 - 0.1));
check('[v03.0] 칸막이 콜라이더가 방 경계와 같음', nr.slice(1).every((r) => H.colliders.some((c) => near((c.x0 + c.x1) / 2, r.x0) && near(c.x1 - c.x0, 0.2) && c.z0 <= -10.9 && c.z1 >= -2.1)));
check('[v03.0] 532호 안쪽 면이 칸막이에 맞음', near(E.room532.x0, nr[1].x0 + 0.1) && near(E.room532.x1, nr[1].x1 - 0.1) && near((E.room532.door.x0 + E.room532.door.x1) / 2, nr[1].door));
const nd = nr.map((r) => [r.door - 0.5, r.door + 0.5]).concat([[7.375, 8.475]]); // 마지막은 옆으로 밀린 532호 문짝
check('[v03.0] 북쪽 벽 게시판·안내판·시계가 문과 안 겹침', [[16.53, 17.93], [4.35, 5.65], [14.8, 15.2]].every(([a, b]) => nd.every(([c, d]) => b <= c || a >= d)));
check('[v03.0] 게시판은 531호 문과 530호 문 사이', src.includes('board.position.set(17.23, 1.6, -1.86)') && nr[2].door < 16.53 && nr[3].door > 17.93);
check('[v03.0] 배너는 접합부 서쪽 벽, 538B호 문(z -0.5..0.5) 밖', prop('banner538B') && prop('banner538B').x === -7.7 && prop('banner538B').z - 0.3 > 0.5);
check('[v03.0] 방화문은 복도 동쪽 끝 출구 문', prop('fireDoor') && prop('fireDoor').x === 19.5 && prop('fireDoor').z === 0);
check('[v03.0] 남쪽 벽의 옛 배너·방화문 패널·안내문 없음', !/flatPanel\((4\.3|2\.16|-1\.5),/.test(src) && !src.includes('교육사'));
check('[v03.0] 켜지지 않던 복도 조명 코드가 남아 있지 않음', !/\bpl[1-6]\b(?!~)(?=[ .])/.test(src.replace(/\/\/.*$/gm, '')) && [...src.matchAll(/new PointLight\(/g)].length === KEPT_LIGHTS, [...src.matchAll(/new PointLight\(/g)].length);
check('[v02.9] 창·교탁·안뜰 배치 기록됨', ['window532', 'lectern532', 'podium532', 'courtyard'].every((n) => E.placedProps.some((p) => p.name === n)));
check('[v02.9] 개인 수업 시간 문구 없음', !/수업실|\d{1,2}:\d{2}-\d{1,2}:\d{2}/.test(src));
check('[v02.9] 배너 문구는 어학상담실 (사진 확대 확인)', src.includes('어학상담실') && !src.includes('여학생상담실'));
check('[v02.9] 모델에 없는 층·방을 새로 만들지 않음 (방 목록 v02.8과 같음)', [...src.matchAll(/^  '(5\d\d[A-C]?)': \[/gm)].length === 20, [...src.matchAll(/^  '(5\d\d[A-C]?)': \[/gm)].length);

// ---- 5. 탈출 흐름 ----
vm.runInContext('startEscapeGame();', A.sandbox);
check('게임 시작 후 started=true', H.gameState.started === true);
// ---- 5a. v02.6 생존: 손전등·배터리·체력 ----
check('손전등 기본 켜짐 (주 광원)', E.flashOn === true);
check('배터리 초기 100%', E.battery === 100, `실제 ${E.battery}`);
check('체력 초기 100%', E.stamina === 100, `실제 ${E.stamina}`);
runCtx(A, 'toggleFlash();');
check('F 토글: 손전등 꺼짐', E.flashOn === false);
runCtx(A, 'toggleFlash();');
check('F 토글: 손전등 다시 켜짐', E.flashOn === true);
const b0 = E.battery; tickN(A, 120); // 손전등 켜고 1.92초 — 0.5%/s면 약 0.96 소모
check('배터리 소모: 손전등 켜면 감소 (0.5%/s)', E.battery < b0 && E.battery > 98, `${b0} → ${E.battery}`);
runCtx(A, 'toggleFlash();'); const b1 = E.battery; tickN(A, 120);
check('배터리 소모 중단: 손전등 끄면 감소 안 함', Math.abs(E.battery - b1) < 1e-9, `${b1} → ${E.battery}`);
runCtx(A, 'toggleFlash();');
setKey(A, 'ShiftLeft', true); setKey(A, 'KeyW', true);
const s0 = E.stamina; tickN(A, 60); // 달리기 0.96초 — 12%/s면 약 11.5 소모
setKey(A, 'ShiftLeft', false); setKey(A, 'KeyW', false);
check('체력 소모: 달리기 시 감소 (12%/s)', E.stamina < s0 && E.stamina > 80, `${s0} → ${E.stamina}`);
const s1 = E.stamina; tickN(A, 60);
check('체력 회복: 쉬면 회복 (8%/s)', E.stamina > s1, `${s1} → ${E.stamina}`);
runCtx(A, 'survivalState.battery = 0.4;'); tickN(A, 60); // 0.96초 더 켜면 0.48 소모해 0에 도달
check('배터리 0: 손전등 강제 꺼짐', E.flashOn === false && E.battery === 0, `flashOn=${E.flashOn}, battery=${E.battery}`);
runCtx(A, 'toggleFlash();');
check('배터리 0: 토글해도 켜지지 않음', E.flashOn === false);
check('배터리 0 토글 시 경고 메시지', elements.gameMessage.textContent.includes('배터리가 없어'), elements.gameMessage.textContent);
runCtx(A, 'survivalState.battery = 100;'); runCtx(A, 'toggleFlash();');
check('배터리 복원 후 손전등 켜짐', E.flashOn === true);
teleport(A, -2.5, -28); runCtx(A, 'playerState.yaw = Math.PI;');
setKey(A, 'ShiftLeft', true); setKey(A, 'KeyW', true); tickN(A, 600); // 달리기 입력 9.6초 — 체력 0까지 소모
setKey(A, 'ShiftLeft', false); setKey(A, 'KeyW', false);
check('체력 0에서 달리기 잠금 (히스테리시스)', E.staminaLocked === true && E.stamina < 20, `locked=${E.staminaLocked}, stamina=${E.stamina}`);
teleport(A, 9, 0); runCtx(A, 'playerState.yaw = Math.PI / 2;'); // 서쪽 보기 — 달리기면 1.04m, 걷기면 0.56m 이동
const px = H.playerState.x, pz = H.playerState.z;
setKey(A, 'ShiftLeft', true); setKey(A, 'KeyW', true); tickN(A, 10);
setKey(A, 'ShiftLeft', false); setKey(A, 'KeyW', false);
const moved = Math.hypot(H.playerState.x - px, H.playerState.z - pz);
check('체력 0이면 달리기 불가 (걷기 속도 수준)', moved < 0.7 && moved > 0.4, `이동 ${moved.toFixed(2)}m (걷기 기대 0.56m)`);
tickN(A, 120);
check('체력 잠금 해제: 쉬면 20까지 회복돼 달리기 가능', E.stamina >= 20 && E.staminaLocked === false, `stamina=${E.stamina}, locked=${E.staminaLocked}`);
// ---- 5a2. v02.7 픽셀 필터 (기본 ON, P키·버튼 토글) ----
const lastSize = () => H.renderer.sizeCalls[H.renderer.sizeCalls.length - 1];
check('픽셀 필터 기본 ON', E.pixelFilter === true, `실제 ${E.pixelFilter}`);
check('픽셀 필터 ON: 렌더러가 1/3 해상도(426x266)로 렌더링',
  JSON.stringify(lastSize()) === '[426,266,false]', `sizeCalls=${JSON.stringify(lastSize())}`);
check('픽셀 필터 ON: 캔버스 CSS가 pixelated로 전체 크기 확대',
  H.renderer.domElement.style.imageRendering === 'pixelated' && H.renderer.domElement.style.width === '1280px' && H.renderer.domElement.style.height === '800px',
  `imageRendering=${H.renderer.domElement.style.imageRendering}, ${H.renderer.domElement.style.width}x${H.renderer.domElement.style.height}`);
check('픽셀 필터 버튼 존재 (btnPixel)', !!elements.btnPixel);
runCtx(A, 'togglePixelFilter();');
check('픽셀 필터 토글: 끄면 전체 해상도(1280x800)로 복귀·pixelated 해제',
  E.pixelFilter === false && JSON.stringify(lastSize()) === '[1280,800,null]' && H.renderer.domElement.style.imageRendering === '',
  `pixelFilter=${E.pixelFilter}, size=${JSON.stringify(lastSize())}, imageRendering='${H.renderer.domElement.style.imageRendering}'`);
runCtx(A, 'togglePixelFilter();');
check('픽셀 필터 토글: 다시 켜면 1/3 해상도·pixelated로 복귀',
  E.pixelFilter === true && JSON.stringify(lastSize()) === '[426,266,false]' && H.renderer.domElement.style.imageRendering === 'pixelated',
  `pixelFilter=${E.pixelFilter}, size=${JSON.stringify(lastSize())}`);
check('소스에 픽셀 필터 상수·함수 존재 (PIXEL_FACTOR 3·applyPixelFilter)', src.includes('const PIXEL_FACTOR = 3') && src.includes('function applyPixelFilter()'));
check("소스에 P키 토글 (KeyP)", src.includes("if (e.code === 'KeyP') togglePixelFilter();"));
check('HUD 단서 표시 0/3', elements.gameClues.textContent === '단서 0 / 3', elements.gameClues.textContent);
teleport(A, 19.0, 0); interact(A);
check('열쇠 없이 출구 문을 조사하면 잠김 메시지', elements.gameMessage.textContent.includes('잠겨'), elements.gameMessage.textContent);
check('잠긴 문 앞에서는 출구가 안 열림', E.exitOpen === false);
check('잠긴 문 앞에서는 콜라이더가 그대로', hasCollider(A, 19.4, 19.6, -1, 1));
teleport(A, -6.25, -3.5); interact(A);
check('c1 획득 → 단서 1/3', H.gameState.clues === 1 && H.clueTaken.c1 === true, elements.gameClues.textContent);
teleport(A, -4.35, -0.6); interact(A);
check('c2 획득 → 단서 2/3', H.gameState.clues === 2 && H.clueTaken.c2 === true);
teleport(A, -3.9, -3.5); interact(A);
check('c3 획득 → 단서 3/3', H.gameState.clues === 3 && H.clueTaken.c3 === true);
check('단서 3개 후 열쇠 생성됨', E.keySpawned === true);
check('[v03.1] 세 번째 안내에 쪽지·3/3·열쇠 위치가 함께 있음', ['계단 쪽지', '단서 3/3 획득', '남쪽 복도 한가운데에 열쇠'].every((s) => elements.gameMessage.textContent.includes(s)), elements.gameMessage.textContent);
check('열쇠 생성 후 GLB 열쇠 표시됨', E.keyMesh && E.keyMesh.visible === true);
tickN(A, 1);
check('열쇠가 tick에서 회전함', E.keyMesh && E.keyMesh.rotation.y > 0, `rotation.y=${E.keyMesh && E.keyMesh.rotation.y}`);
check('HUD 목표가 열쇠 찾기로 바뀜', elements.gameObjective.textContent.includes('열쇠를 주우세요'), elements.gameObjective.textContent);
teleport(A, -6.25, -3.5); interact(A);
check('[v03.1] 쪽지 문구에 개수를 적어 두지 않음', !/획득!' }/.test(src) && !/단서 [123]\/3 획득/.test(src));
check('이미 먹은 단서 재조사 시 단서 수 안 늘어남', H.gameState.clues === 3);
// ---- 5b. 유령: 열쇠 전 스폰 안 됨 (테스트 1) ----
check('열쇠 획득 전에는 유령 스폰 안 됨', E.ghostSpawned === false);
check('스프라이트 존재·스폰 전 숨김', E.ghostSprite !== null && E.ghostSpriteVisible === false);
check('유령 속도 4.8 m/s', E.ghostSpeed === 4.8, `실제 ${E.ghostSpeed}`);
check('유령 메쉬 생성됨 (스폰 전 숨김)', E.ghostMesh !== null && E.ghostMesh.visible === false);
check('복셀 오브젝트 존재·스폰 전 숨김 (부팅 시 GLB 로드됨)', E.ghostVoxel !== null && E.ghostVoxelLoaded === true && E.ghostVoxelVisible === false);
// 열쇠 획득 → 출구 개방 + 유령 스폰
teleport(A, 9, 0); interact(A);
check('열쇠 획득 → hasKey=true', H.gameState.hasKey === true);
check('열쇠 획득 후 GLB 열쇠 숨김', E.keyMesh && E.keyMesh.visible === false);
check('열쇠 획득 → 출구 열림', E.exitOpen === true);
check('출구 개방 후 콜라이더 제거됨', !hasCollider(A, 19.4, 19.6, -1, 1));
check('출구 문짝이 옆으로 밀림 (z -1.45 / +1.45)',
  E.exitDoorMeshes[0].position.z === -1.45 && E.exitDoorMeshes[1].position.z === 1.45,
  `(${E.exitDoorMeshes[0].position.z}, ${E.exitDoorMeshes[1].position.z})`);
check('HUD 열쇠 표시 바뀜', elements.gameKey.textContent === '열쇠 있음', elements.gameKey.textContent);
// ---- 5c. 유령: 스폰 위치·추격 (테스트 2·3) ----
check('열쇠 획득 후 유령 스폰됨', E.ghostSpawned === true);
check('유령 스폰 위치 (2, 0)', E.ghostPos.x === 2 && E.ghostPos.z === 0, `(${E.ghostPos.x}, ${E.ghostPos.z})`);
check('유령 메쉬 스폰 후 표시됨', E.ghostMesh && E.ghostMesh.visible === true);
check('유령은 천장 모드로 스폰됨', E.ghostMode === 'ceiling', `실제 ${E.ghostMode}`);
check('천장 유령 머리 높이 1.48m (천장에 거꾸로 매달림)', E.ghostHeadY === 1.48, `실제 ${E.ghostHeadY}`);
check('유령 낙하 거리 4m', E.ghostDropDist === 4, `실제 ${E.ghostDropDist}`);
check('유령 스폰 시 경고 메시지', elements.gameMessage.textContent.includes('유령이 나타났다'), elements.gameMessage.textContent);
// ---- 5e. v02.7 두리 도트 스프라이트 빌보드 ----
// 시트(320x96, 80x96/프레임)를 base64로 내장했고, 스프라이트는 천장·낙하 때만 보인다.
const spec = E.ghostSpriteSpec;
check('스프라이트 규격 (80x96/프레임, 4프레임, 5.5fps, 세로 1.8m·가로 1.5m)',
  spec && spec.cellW === 80 && spec.cellH === 96 && spec.frames === 4 && spec.fps === 5.5 && spec.height === 1.8 && spec.width === 1.5, JSON.stringify(spec));
check('추격은 하이브리드 (절차적 실루엣으로 교체)', spec && spec.chase === 'hybrid-procedural', spec && spec.chase);
check('스프라이트 존재 (천장 스폰 후)', E.ghostSprite !== null);
check('스프라이트 이미지 로드됨 (data URL onload)', E.ghostSpriteLoaded === true);
check('스프라이트 재질은 투명·depthTest 켜짐 (벽을 뚫고 안 보임)',
  E.ghostSprite.material.transparent === true && E.ghostSprite.material.depthTest === true,
  `transparent=${E.ghostSprite.material.transparent}, depthTest=${E.ghostSprite.material.depthTest}`);
check('스프라이트 텍스처 NearestFilter (픽셀 질감 유지)',
  E.ghostSprite.material.map.magFilter === 1003 && E.ghostSprite.material.map.minFilter === 1003,
  `mag=${E.ghostSprite.material.map.magFilter}, min=${E.ghostSprite.material.map.minFilter}`);
check('스프라이트 텍스처는 4프레임 시트 (repeat.x 0.25)', E.ghostSprite.material.map.repeat.x === 0.25,
  `repeat.x=${E.ghostSprite.material.map.repeat.x}`);
check('스프라이트 크기 세로 1.8m·가로 1.5m', E.ghostSprite.scale.y === 1.8 && E.ghostSprite.scale.x === 1.5,
  `(${E.ghostSprite.scale.x}, ${E.ghostSprite.scale.y})`);
// ---- 5e2. v02.8 복셀 천장 스폰 + 스프라이트 기어가기 전환 ----
// 스폰 직후 1.2초(75틱)는 복셀 정지 전시: 움직이지 않고 프레임도 0 유지. 그 뒤 스프라이트로 교체.
const vspec = E.ghostVoxelSpec;
check('복셀 규격 (세로 1.8m·가로 1.5m·두께 0.094m·천장 2.7m·전시 1.2초·얼굴 -Z·yaw 오프셋 PI)',
  vspec && vspec.height === 1.8 && vspec.width === 1.5 && vspec.depth === 0.094 && vspec.ceilY === 2.7 && vspec.holdTime === 1.2 && vspec.face === '-Z' && vspec.yawOffset === Math.PI, JSON.stringify(vspec));
check('복셀 GLB base64 내장됨 (GHOST_VOXEL_B64, 길이 = GLB 파일 base64 길이)',
  src.includes('GHOST_VOXEL_B64') && vspec && vspec.b64Len === 1476620, `b64Len=${vspec && vspec.b64Len}`);
check('복셀 오브젝트 존재·로드됨 (스폰 후)', E.ghostVoxel !== null && E.ghostVoxelLoaded === true);
check('스폰 직후 비주얼은 복셀', E.ghostVisual === 'voxel', `visual=${E.ghostVisual}`);
check('스폰 직후 복셀 보임·스프라이트 숨김·절차적 숨김', E.ghostVoxelVisible === true && E.ghostSpriteVisible === false && E.ghostProcVisible === false,
  `voxel=${E.ghostVoxelVisible}, sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}`);
check('복셀 앵커: 원점이 천장 2.7m (x 2, z 0)', E.ghostVoxelPos && E.ghostVoxelPos.y === 2.7 && E.ghostVoxelPos.x === 2 && E.ghostVoxelPos.z === 0, JSON.stringify(E.ghostVoxelPos));
check('복셀 얼굴이 플레이어를 향함 (rotY = yaw + PI)', Math.abs(E.ghostVoxelRotY - (Math.PI / 2 + Math.PI)) < 1e-9, `rotY=${E.ghostVoxelRotY}`);
check('스폰 직후 ghostMesh는 복셀을 돌려줌', E.ghostMesh === E.ghostVoxel && E.ghostMesh.visible === true);
check('복셀 전시 중에는 안 움직임 (12틱 뒤에도 x 2 그대로)', (() => { tickN(A, 12); return E.ghostPos.x === 2; })(), `x=${E.ghostPos.x}`);
check('복셀 전시 중 프레임 0 유지 (애니메이션 안 돎)', E.ghostFrame === 0, `frame=${E.ghostFrame}`);
check('복셀 전시 시간 0.192초 누적 (spawnT)', Math.abs(E.ghostSpawnT - 0.192) < 1e-9, `spawnT=${E.ghostSpawnT}`);
tickN(A, 63); // 누적 75틱 = 1.2초 — 전시 종료
check('전시 1.2초 뒤 비주얼이 스프라이트로 전환', E.ghostVisual === 'sprite', `visual=${E.ghostVisual}`);
check('전환 시 복셀 숨김·스프라이트 보임·절차적 숨김', E.ghostVoxelVisible === false && E.ghostSpriteVisible === true && E.ghostProcVisible === false,
  `voxel=${E.ghostVoxelVisible}, sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}`);
check('전환 시 위치 일치 (복셀과 스프라이트 같은 x·z, 전시 중 안 움직임)', E.ghostPos.x === 2 && E.ghostPos.z === 0, `(${E.ghostPos.x}, ${E.ghostPos.z})`);
check('전환 시 크기 일치 (스프라이트 1.5×1.8m = 복셀 1.5×1.8m)', E.ghostSprite.scale.x === 1.5 && E.ghostSprite.scale.y === 1.8,
  `(${E.ghostSprite.scale.x}, ${E.ghostSprite.scale.y})`);
check('전환 시 스프라이트 윗변이 천장 2.7m에 닿음 (중심 y 1.8m)', E.ghostSprite.position.y === 1.8, `y=${E.ghostSprite.position.y}`);
check('전환 직후 애니메이션 프레임 0 (기어가기 시작점)', E.ghostFrame === 0, `frame=${E.ghostFrame}`);
tickN(A, 12); // 기어가기 0.192초 — 5.5fps면 1프레임 전진
check('기어가기 애니메이션: 전환 후 12틱 뒤 프레임 1', E.ghostFrame === 1, `frame=${E.ghostFrame}`);
const g0 = E.ghostPos;
const d0 = Math.hypot(H.playerState.x - g0.x, H.playerState.z - g0.z);
tickN(A, 10);
const g1 = E.ghostPos;
const d1 = Math.hypot(H.playerState.x - g1.x, H.playerState.z - g1.z);
check('유령이 플레이어 쪽으로 이동함 (x 증가, 거리 감소)',
  g1.x > g0.x && d1 < d0,
  `(${g0.x.toFixed(2)} → ${g1.x.toFixed(2)}, 거리 ${d0.toFixed(2)} → ${d1.toFixed(2)})`);
// ---- 5d. 천장→낙하→추격: 4m 이내 접근 시 낙하, 0.45초 뒤 추격 모드 ----
teleport(A, 5, 0); tickN(A, 1); // 유령(약 2.1, 0)에서 2.9m 거리
check('4m 이내 접근 시 유령 낙하 시작', E.ghostMode === 'falling', `실제 ${E.ghostMode}`);
check('낙하 중에도 스프라이트 보임·절차적 메쉬 숨김·복셀 숨김', E.ghostSpriteVisible === true && E.ghostProcVisible === false && E.ghostVoxelVisible === false,
  `sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}, voxel=${E.ghostVoxelVisible}`);
tickN(A, 5); // 낙하 0.08초 경과 — fallT 0.096, 보간 t 0.21, 중심 약 1.61m (전환 틱 당시는 fallT=0이라 y가 아직 1.8m)
check('낙하 중 스프라이트 중심이 1.8m 아래로 내려감', E.ghostSprite.position.y < 1.8 && E.ghostSprite.position.y > 0.9, `y=${E.ghostSprite.position.y}`);
teleport(A, 12, 0); tickN(A, 30); // 낙하 0.45초(28틱) 경과 — 유령이 멀리서 추격해도 안 잡힘
check('낙하 후 추격 모드로 전환', E.ghostMode === 'chasing', `실제 ${E.ghostMode}`);
check('추격 상태 머리 높이 1.58m', E.ghostHeadY === 1.58, `실제 ${E.ghostHeadY}`);
check('추격 전환 시 스프라이트 숨김·절차적 실루엣 보임 (하이브리드)', E.ghostSpriteVisible === false && E.ghostProcVisible === true,
  `sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}`);
// 출구까지 보행 (문 열린 뒤)
const r5 = walk(A, 9, 0, [[19.2, 0]]);
check('보행: 열쇠 자리 → 출구 문턱 (x 19.2) 개통', dist(r5, [19.2, 0]) < 0.15, `도착 (${r5.x.toFixed(2)}, ${r5.z.toFixed(2)})`);
// 승리 판정 (tick) — 유령이 쫓는 와중에도 출구에 닿으면 승리 (테스트 5)
teleport(A, 19.3, 0);
tickN(A, 1);
check('출구 문턱(x>19.2)에서 승리', H.gameState.won === true);
check('유령이 쫓는 와중에 승리함 (스폰됨 + 승리)', E.ghostSpawned === true && H.gameState.won === true);
check('승리 후 종료 오버레이 표시', elements.endOverlay.style.display === 'flex');
check('종료 문구에 단서·시간 포함', elements.endText.textContent.includes('단서 3/3'), elements.endText.textContent.slice(0, 60));
check('승리 문구에 유령 언급', elements.endText.textContent.includes('유령'), elements.endText.textContent.slice(0, 80));
setKey(A, 'KeyW', true); tickN(A, 1); setKey(A, 'KeyW', false);
check('승리 후 tick(W)은 플레이어를 안 움직임',
  H.playerState.x === 19.3 && H.playerState.z === 0,
  `(${H.playerState.x.toFixed(2)}, ${H.playerState.z.toFixed(2)})`);

// ---- 6. v02.1 회귀 (월드 불변) ----
check('floorMaps 총 25개 유지', H.floorMaps.length === 25, `실제 ${H.floorMaps.length}개`);
check("소스에 'INSPIRE' 없음", !/INSPIRE/i.test(src));
check('이중문 콜라이더 북쪽 끝 유지', hasCollider(A, -3.5, -1.5, -30.1, -29.9));

// ---- 7. HTML 셸 ----
const htmlSrc = fs.readFileSync(HTML, 'utf-8');
check('[v03.1] HTML 타이틀에 게임 v03.1', htmlSrc.includes('<title>5호관: 없는 복도 — 게임 v03.1 (5층 남서쪽 월드 + sand3d 에셋 + 532호 + 어두운 손전등 + 복셀+도트 하이브리드 유령 + 픽셀 필터)</title>'));
check('HTML에 픽셀 필터 버튼 (btnPixel)', htmlSrc.includes('id="btnPixel"') && htmlSrc.includes('픽셀 필터(P)'));
check("HTML 시작 오버레이에 '픽셀 필터'", htmlSrc.includes('픽셀 필터'));
check("HTML 시작 오버레이에 '화이트보드'", htmlSrc.includes('화이트보드'));
check("HTML 시작 오버레이에 '532호'", htmlSrc.includes('532호'));
check("HTML 시작 오버레이에 'sand3d 에셋'", htmlSrc.includes('sand3d 에셋'));
check("HTML 시작 오버레이에 '단서 3개'", htmlSrc.includes('단서 3개'));
check("HTML 시작 오버레이에 '유령'", htmlSrc.includes('유령'));
check("HTML 시작 오버레이에 '복셀 유령'", htmlSrc.includes('복셀 유령'));
check("HTML 시작 오버레이에 '하이브리드'", htmlSrc.includes('하이브리드'));
check("HTML 시작 오버레이에 '게임이 아니다' 없음", !htmlSrc.includes('게임이 아니다'));
check('HTML에 조사 버튼·종료 오버레이·게임 HUD 존재',
  htmlSrc.includes('id="btnInteract"') && htmlSrc.includes('id="endOverlay"') && htmlSrc.includes('id="gameHud"'));
check('HTML 인라인 게임이 game.js 파일과 일치',
  htmlSrc.includes(src.trimEnd().split('\n').slice(0, 3).join('\n')) && htmlSrc.includes('window.__escape'));
// ---- 7b. v02.6 HTML: 생존 HUD·캠코더 프레임 ----
check('HTML에 배터리 HUD (survivalHud·batSeg 5칸·batText)', htmlSrc.includes('id="survivalHud"') && htmlSrc.includes('id="batSeg0"') && htmlSrc.includes('id="batSeg4"') && htmlSrc.includes('id="batText"'));
check('HTML에 체력 HUD (stamBar·stamFill·stamText)', htmlSrc.includes('id="stamBar"') && htmlSrc.includes('id="stamFill"') && htmlSrc.includes('id="stamText"'));
check('HTML에 캠코더 프레임 (camFrame·모서리 4개)', htmlSrc.includes('id="camFrame"') && htmlSrc.includes('camCorner tl') && htmlSrc.includes('camCorner br'));
check('HTML에 REC 배지', htmlSrc.includes('id="recBadge"') && htmlSrc.includes('REC'));
check('HTML에 캠코더 시간 12:00 · 5호관', htmlSrc.includes('id="camTime"') && htmlSrc.includes('12:00 · 5호관'));
check("HTML 시작 오버레이에 '천장'", htmlSrc.includes('천장'));
check("HTML 시작 오버레이에 '배터리'", htmlSrc.includes('배터리'));
// ---- 7c. v02.6 어둡기 (소스 기준) ----
check('반구광 0.55→0.14로 하향', src.includes('HemisphereLight(0xFFFFFF, 0x8A8F7A, 0.14)'));
check('배경·안개가 어두운 색 (0x07080C)', src.includes('new Color(0x07080C)') && src.includes('new Fog(0x07080C'));
check('[v03.0] 복도 조명 추가 없음 (흰 점광원은 532호 실내등 하나)', [...src.matchAll(/new PointLight\(0xFFF2DD/g)].length === 1);
check('출구 빨간 비상등 기록됨 (exitRedLight, 18.5, 2.3, 0)', E.exitRedLight && E.exitRedLight.x === 18.5 && E.exitRedLight.intensity === 3 && E.exitRedLight.color === 0xFF2A1A, JSON.stringify(E.exitRedLight));
check('빨간 비상등 배치 기록됨', E.placedProps.some((pp) => pp.name === 'exitRedLight'));
check('소스에 도트 스프라이트 base64 내장됨 (GHOST_SPRITE_B64)', src.includes('GHOST_SPRITE_B64'));
check('소스에 복셀 GLB base64 내장됨 (GHOST_VOXEL_B64)', src.includes('GHOST_VOXEL_B64'));
check('소스에 복셀 함수 존재 (buildGhostVoxel·syncGhostVoxel)', src.includes('function buildGhostVoxel()') && src.includes('function syncGhostVoxel()'));
check('소스에 SpriteMaterial(unlit) 빌보드 사용', src.includes('new SpriteMaterial') && src.includes('new Sprite('));
check('소스에 NearestFilter 지정됨', src.includes('NearestFilter'));

// ================= 부팅 B: 유령 잡힘 → 패배 화면 → 패배 후 이동 불가 =================
console.log('--- 부팅 B: 유령 잡힘·패배 ---');
const B = bootGame();
collectAll(B);
check('B: 단서 3개 + 열쇠 획득 후 유령 스폰됨',
  B.H.gameState.clues === 3 && B.H.gameState.hasKey === true && B.E.ghostSpawned === true,
  `단서 ${B.H.gameState.clues}, hasKey ${B.H.gameState.hasKey}, 스폰 ${B.E.ghostSpawned}`);
check('B: 유령 스폰 위치 (2, 0)', B.E.ghostPos.x === 2 && B.E.ghostPos.z === 0, `(${B.E.ghostPos.x}, ${B.E.ghostPos.z})`);
check('B: 유령은 천장 모드로 스폰됨', B.E.ghostMode === 'ceiling', `실제 ${B.E.ghostMode}`);
check('B: 천장 유령 머리 높이 1.48m', B.E.ghostHeadY === 1.48, `실제 ${B.E.ghostHeadY}`);
check('B: 천장 상태는 복셀 보임·스프라이트 숨김·절차적 숨김', B.E.ghostVoxelVisible === true && B.E.ghostSpriteVisible === false && B.E.ghostProcVisible === false);
tickN(B, 75); // 전시 1.2초 경과 — 기어가기 시작
check('B: 전시 1.2초 뒤 스프라이트로 전환', B.E.ghostVisual === 'sprite' && B.E.ghostVoxelVisible === false && B.E.ghostSpriteVisible === true);
// 천장 상태에서는 바로 옆(0.5m)에 가도 잡히지 않고 낙하만 시작한다
teleport(B, B.E.ghostPos.x + 0.5, B.E.ghostPos.z);
tickN(B, 1);
check('B: 천장 상태에서는 0.5m 거리에서도 안 잡힘 (낙하만 시작)', B.H.gameState.lost === false && B.E.ghostMode === 'falling', `lost=${B.H.gameState.lost}, mode=${B.E.ghostMode}`);
teleport(B, 12, 0); tickN(B, 30);
check('B: 낙하 후 추격 모드', B.E.ghostMode === 'chasing', `실제 ${B.E.ghostMode}`);
check('B: 추격 전환 시 스프라이트 숨김·절차적 보임', B.E.ghostSpriteVisible === false && B.E.ghostProcVisible === true);
// 추격 상태의 유령 바로 옆(0.5m)으로 보내면 다음 tick에 잡힘 (테스트 4)
teleport(B, B.E.ghostPos.x + 0.5, B.E.ghostPos.z);
tickN(B, 1);
check('B: 추격 중 거리 < 0.9m이면 lost', B.H.gameState.lost === true && B.E.lost === true, `lost=${B.H.gameState.lost}`);
check('B: 패배 후 종료 오버레이 표시', B.elements.endOverlay.style.display === 'flex');
check('B: 패배 제목 "유령에게 잡혔다"', B.elements.endTitle.textContent === '유령에게 잡혔다', B.elements.endTitle.textContent);
check('B: 패배 문구에 단서·시간 포함', B.elements.endText.textContent.includes('단서 3/3'), B.elements.endText.textContent.slice(0, 60));
check('B: 패배 후 won은 false 유지', B.H.gameState.won === false);
// 패배 후 이동 불가 (테스트 6)
const bx = B.H.playerState.x, bz = B.H.playerState.z;
setKey(B, 'KeyW', true); tickN(B, 3); setKey(B, 'KeyW', false);
check('B: 패배 후 tick(W)은 플레이어를 안 움직임 (테스트 6)',
  B.H.playerState.x === bx && B.H.playerState.z === bz,
  `(${B.H.playerState.x.toFixed(2)}, ${B.H.playerState.z.toFixed(2)})`);
// 패배 후 상호작용 불가
interact(B);
check('B: 패배 후 tryInteract는 단서 수를 안 바꿈', B.H.gameState.clues === 3);

console.log(`\n=== 게임 v03.1 harness: ${pass} PASS, ${fail} FAIL (총 ${pass + fail}) ===`);
process.exit(fail ? 1 : 0);
