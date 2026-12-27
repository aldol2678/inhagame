// v04.1: v04.0 하네스에 계단실 문·쪽지 글 검사를 더했다. 더한 검사는 [v04.1]로 표시한다.
// v04.0: v03.1 하네스를 바탕으로, 5층을 실제 크기로 바꾸며 자리와 뜻이 달라진 검사를 [v04.0]으로 바꾸거나 더했다.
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
const GAME = path.join(DIST, '5ho-gwan-game-v04.1.game.js');
const HTML = path.join(DIST, '5ho-gwan-game-v04.1.html');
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
    document: { addEventListener() {}, getElementById, createElement: (tag) => makeElement(tag) },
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
    SpotLight: StubLight, Raycaster: StubRaycaster,
    GLTFLoader: StubGLTFLoader, Uint8Array, Promise, Date,
    SRGBColorSpace: 1, ACESFilmicToneMapping: 2, RepeatWrapping: 3,
  };
  vm.createContext(sandbox);
  const initCall = /\ninitWorld\(\);\s*$/;
  if (!initCall.test(src)) { console.error('FATAL: trailing initWorld(); not found — abort'); process.exit(2); }
  vm.runInContext(src.replace(initCall, '\n'), sandbox);
  vm.runInContext('frameDelta = () => 0.016;', sandbox); // v04.1: Clock 대신 쓰는 함수를 고정 간격으로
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
  teleport(b, -9.0, -8.4); interact(b);
  teleport(b, -6.2, -3.7); interact(b);
  teleport(b, -5.0, -6.4); interact(b);
  teleport(b, 18, 0); interact(b);
}

// ================= 부팅 A: v02.3 67개 전수 회귀 + 유령 스폰·추격·추격 중 승리 =================
console.log('--- 부팅 A: v02.7 회귀 170 (유령 스폰 검사만 v02.8로 갱신) ---');
const A = bootGame();
const { E, H } = A;
const elements = A.elements;

// ---- 1. 시작점 ----
check('[v04.0] 시작점 5서 복도 북쪽 끝 (-3.38, -38.4), 남쪽 보기 (yaw PI)',
  H.playerState.x === -3.38 && H.playerState.z === -38.4 && H.playerState.yaw === Math.PI,
  `(${H.playerState.x}, ${H.playerState.z}, yaw ${H.playerState.yaw})`);

// ---- 2. 출구 문 기록 ----
check('출구 이중문 메쉬 2개 기록됨', E.exitDoorMeshes.length === 2, `실제 ${E.exitDoorMeshes.length}개`);
check('출구 콜라이더 인덱스 기록됨', E.exitColliderIndex >= 0, `인덱스 ${E.exitColliderIndex}`);
const exitCol = () => H.colliders.some((c) => Math.abs(c.x0 - 35.9) < 1e-6 && Math.abs(c.x1 - 36.1) < 1e-6 && c.z0 === -1 && c.z1 === 1);
check('[v04.0] 출구 콜라이더 존재 (35.9..36.1, -1..1)', exitCol());

// ---- 2b. sand3d 에셋 교체·배치 (게임 v02.3) ----
check('사물함 GLB가 sand3d 버전 (b64 353296)', E.glbSizes.locker === 353296, `실제 ${E.glbSizes.locker}`);
check('530문 GLB가 sand3d 버전 (b64 83760)', E.glbSizes.door === 83760, `실제 ${E.glbSizes.door}`);
check('[v04.0] 옛 계단실 GLB(폭 2.8m)는 싣지 않음', E.glbSizes.stairwell === undefined && !src.includes('GLB_B64.stairwell'));
check('열쇠 GLB 내장됨 (b64 126480)', E.glbSizes.key === 126480, `실제 ${E.glbSizes.key}`);
check('안내판 GLB 내장됨 (b64 4256)', E.glbSizes.sign === 4256, `실제 ${E.glbSizes.sign}`);
check('시계 GLB 내장됨 (b64 164492)', E.glbSizes.clock === 164492, `실제 ${E.glbSizes.clock}`);
const prop = (n) => E.placedProps.find((p) => p.name === n);
check('[v04.0] 안내판 배치 (5.4, 1.6, -1.62)', prop('sign') && prop('sign').x === 5.4 && prop('sign').y === 1.6 && prop('sign').z === -1.62, JSON.stringify(prop('sign')));
check('[v04.0] 벽 시계 배치 (27, 2.2, -1.63)', prop('clock') && prop('clock').x === 27 && prop('clock').y === 2.2 && prop('clock').z === -1.63, JSON.stringify(prop('clock')));
check('열쇠 GLB 오브젝트 로드됨', E.keyMesh !== null);
check('열쇠는 생성 전 숨김', E.keyMesh && E.keyMesh.visible === false);

// ---- 2c. 532호 내부 개방 (게임 v02.3) ----
check('프로젝터 GLB 내장됨 (b64 33964)', E.glbSizes.projector === 33964, `실제 ${E.glbSizes.projector}`);
check('스크린 GLB 내장됨 (b64 5724)', E.glbSizes.screen === 5724, `실제 ${E.glbSizes.screen}`);
check('[v04.0] 532호 문 메쉬가 벽면으로 밀림 (x 13.0, z -1.6)',
  E.door532Mesh && Math.abs(E.door532Mesh.position.x - 13.0) < 1e-9 && Math.abs(E.door532Mesh.position.z + 1.6) < 1e-9,
  E.door532Mesh ? `(${E.door532Mesh.position.x}, ${E.door532Mesh.position.z})` : '문 메쉬 없음');
check('532호 문 콜라이더 제거됨', !H.colliders.some((c) => c.x0 < 11.95 && c.x1 > 11.95 && c.z0 < -1.75 && c.z1 > -1.75));
check('532호 문 개방 기록됨', E.placedProps.some((p) => p.name === 'door532open'));
check('532호 바닥·천장·조명 기록됨',
  ['room532floor', 'room532ceiling', 'room532light'].every((n) => E.placedProps.some((p) => p.name === n)));
check('[v04.0] 스크린은 동쪽 앞벽 (21.36, z -5.9)', prop('screen532') && prop('screen532').x === 21.36 && prop('screen532').z === -5.9, JSON.stringify(prop('screen532')));
// ---- 2d. 532호 화이트보드 (게임 v02.5, 합병 결정 C1) ----
const wb = E.whiteboard;
check('[v04.0] 화이트보드 규격 (동쪽 벽, 4.9×1.25)', wb && wb.face === 'W' && wb.x === 21.46 && wb.z === -6.95 && wb.w === 4.9 && wb.h === 1.25, JSON.stringify(wb));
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
check('[v04.0] 화이트보드 배치 기록됨 (21.46, -6.95)', prop('whiteboard532') && prop('whiteboard532').x === 21.46 && prop('whiteboard532').z === -6.95, JSON.stringify(prop('whiteboard532')));
check('[v02.9] 스크린은 보드의 오른쪽(남쪽) 절반 앞 — 사진 85', E.room532.screen.x < wb.x && E.room532.screen.z > wb.z && E.room532.screen.z + 1.3 < wb.z + wb.w / 2 + 0.01);
check('[v02.9] 화이트보드가 앞벽 폭 안에 있음', wb.z - wb.w / 2 > E.room532.z0 && wb.z + wb.w / 2 < E.room532.z1);
check('녹색 칠판 메쉬 없음 (placedProps에 chalkboard/greenboard 없음)',
  !E.placedProps.some((pp) => /chalk|greenboard/i.test(pp.name)), JSON.stringify(E.placedProps.filter((pp) => /board/i.test(pp.name)).map((pp) => pp.name)));
check('matBoard 녹색 재질 사용처 없음 (정의 1행만, 코드에서 미사용)',
  s2matBoardUnused(), 'matBoard 등장 행 중 비주석 행 ' + src.split('\n').filter((l) => l.includes('matBoard') && !l.trim().startsWith('//')).length + '행');
check('[v02.9] 프로젝터는 스크린과 같은 z에서 서쪽', prop('projector532') && prop('projector532').z === E.room532.screen.z && prop('projector532').x < E.room532.screen.x, JSON.stringify(prop('projector532')));
check('[v04.0] 책상 24개·의자 48개 (4열×6줄, 사진 85)', E.placedProps.filter((p) => p.name === 'desk532').length === 24 && E.placedProps.filter((p) => p.name === 'chair532').length === 48);
check('[v02.9] 책상 열 콜라이더 4개', E.room532.deskZ.every((z) => H.colliders.some((c) => Math.abs(c.z0 - (z - 0.55)) < 1e-9 && Math.abs(c.z1 - (z + 0.55)) < 1e-9)));

// ---- 3. 시작 전에는 상호작용·이동 불가 ----
teleport(A, -9.0, -8.4); interact(A);
check('시작 전 tryInteract는 단서를 안 줌', H.gameState.clues === 0);
setKey(A, 'KeyW', true); tickN(A, 1); setKey(A, 'KeyW', false);
check('시작 전 tick(W)은 플레이어를 안 움직임',
  H.playerState.x === -9 && H.playerState.z === -8.4,
  `(${H.playerState.x.toFixed(2)}, ${H.playerState.z.toFixed(2)})`);

// ---- 4. 단서까지 보행 경로 개통 (시작점 → 각 단서 → 열쇠 → 출구) ----
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const go = (tag, name, from, pts) => { const r = walk(A, from[0], from[1], pts), to = pts[pts.length - 1]; check(`[v04.0] ${tag}: ${name}`, dist(r, to) < 0.15, `도착 (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`); };
go('보행', '시작점 → 계단 뒤 홀 → 화장실 앞 길 단서 c1', [-3.38, -38.4], [[-3.38, -17.8], [-9.4, -17.8], [-9.4, -10], [-9.0, -8.4]]);
go('보행', 'c1 → 사물함 앞 단서 c2', [-9.0, -8.4], [[-8.6, -5.6], [-8.4, -3.7], [-6.2, -3.7]]);
go('보행', 'c2 → 계단실 안 단서 c3', [-6.2, -3.7], [[-3.66, -3.7], [-3.66, -6.4], [-5.0, -6.4]]);
go('보행', 'c3 → 남쪽 복도 열쇠 자리', [-5.0, -6.4], [[-3.66, -6.4], [-3.66, 0], [18, 0]]);
const ways = [
  ['복도 → 532호 문 안쪽', [11.95, 0], [[11.95, -2.8]]],
  ['문 → 기둥 옆 → 앞쪽 통로 → 보드 앞', [11.95, -2.8], [[20.3, -2.8], [20.3, -6.95]]],
  ['앞쪽 통로 → 창가 (안뜰 보기)', [20.3, -6.95], [[20.3, -10.5], [17, -10.5]]],
  ['창가를 따라 뒤쪽 아치창 앞', [17, -10.5], [[12.55, -10.5]]],
  ['열 사이 통로 1 (창가 쪽)', [20.3, -8.6], [[12.8, -8.6]]],
  ['열 사이 통로 2 (가운데)', [20.3, -6.7], [[12.8, -6.7]]],
  ['열 사이 통로 3 (문 쪽)', [20.3, -4.8], [[12.8, -4.8]]],
  ['532호 → 복도로 나오기', [12.8, -4.8], [[11.95, -2.8], [11.95, 0]]],
  ['접합부 → 538B호 문 앞', [-5, -1], [[-9.2, -0.65]]],
  ['접합부 → 539호 문 앞', [-5, -3.6], [[-9.2, -3.9]]],
  ['화장실 앞 길 → 남자 화장실 문 앞', [-9, -8.4], [[-10.3, -10.25]]],
  ['계단 뒤 홀 → 여자 화장실 문 앞', [-9, -17.8], [[-10.3, -17.3]]],
];
for (const [name, from, pts] of ways) go('보행', name, from, pts);
for (const [name, from, to] of [['창밖으로 못 나감', [17, -10.45], [17, -13]], ['아치창으로 못 나감', [12.55, -10.45], [12.55, -13]], ['책상 열을 못 뚫음', [20.3, -5.75], [13, -5.75]], ['앞벽을 못 뚫음', [20.3, -6.95], [23, -6.95]], ['뒷벽을 못 뚫음', [12.5, -4.8], [9.5, -4.8]], ['교탁을 못 뚫음', [20.2, -8.85], [21.5, -8.85]],
  ['내려가는 계단에 못 들어감', [-4.8, -6.4], [-4.8, -10]], ['올라가는 계단에 못 들어감', [-2.3, -6.4], [-2.3, -10]], ['뒤쪽 홀에서도 계단에 못 들어감', [-3.4, -17.8], [-3.4, -14]], ['배너를 못 뚫음', [-7, -2.3], [-9.6, -2.3]], ['사물함을 못 뚫음', [-6.2, -3.7], [-6.2, -5]], ['열어 둔 5서관 문짝을 못 뚫음', [-9.4, -11.7], [-7.8, -11.7]]]) {
  const r = walk(A, from[0], from[1], [to]); check('[v04.0] 차단: ' + name, dist(r, to) > 0.5, `정지 (${r.x.toFixed(2)}, ${r.z.toFixed(2)})`); }
// ---- v04.0 실제 크기 ----
// 기댓값은 도면에서 따로 적은 값이다. 기둥 간격 7.2m, 구역도·피난계획도의 칸 수, 3층 공사도면의 치수
const P = E.plan, BAY = 7.2;
const free = (x, z, dx, dz) => { let d = 0; while (d < 60) { const r = H.collideMove(x + dx * d, z + dz * d, dx * 0.01, dz * 0.01); if (Math.abs(r.x - x - dx * (d + 0.01)) > 1e-6 || Math.abs(r.z - z - dz * (d + 0.01)) > 1e-6) break; d += 0.01; } return d + 0.35; }; // 벽까지 거리 (몸 반지름 0.35 더함)
const width = (x, z, ax) => ax === 'z' ? free(x, z, 0, 1) + free(x, z, 0, -1) : free(x, z, 1, 0) + free(x, z, -1, 0);
check('[v04.0] 533호 서쪽 벽 ~ 방화문 = 기둥 다섯 칸 36.0m (전에는 19.5m)', near(P.xe, 5 * BAY) && prop('fireDoor').x === 36);
{ const w = width(8, 0, 'z'); check('[v04.0] 남쪽 복도 유효 폭 3.3m (실제로 걸어서 잼)', near(w, 3.3, 0.03), w.toFixed(2)); }
{ const w = width(-3.38, -26, 'x'); check('[v04.0] 5서 복도 유효 폭 3.26m', near(w, 3.26, 0.03), w.toFixed(2)); }
{ const w = width(-9.4, -8.4, 'x'); check('[v04.0] 화장실 앞 길 폭 3.44m', near(w, 3.44, 0.03), w.toFixed(2)); }
{ const w = free(-3.66, -3, 0, -1) + 3 - 5.13 + 0; check('[v04.0] 계단실: 문에서 첫 단까지 2.5m', near(w, 7.61 - 5.13, 0.03), w.toFixed(2)); }
check('[v04.0] 계단은 접합부 앞벽 뒤의 방 안에 있고 문은 폭 2.32m', E.placedProps.some((p) => p.name === 'stairwell') && P.stairDoor.w === 2.32 && P.stair.z0 < P.hallN - 2 && P.stair.x0 < P.stairDoor.at - 1.16 && P.stair.x1 > P.stairDoor.at + 1.16);
const nr = E.northRooms, sr = E.southRooms, BAYS = { 533: 1.5, 532: 1.5, 531: 1.5, 530: 0.5, '538A': 1, 537: 1, '536C': 0.5, '536B': 0.5, '536A': 1, 535: 1.5, 534: 1.5 };
check('[v04.0] 남북 열한 방의 폭이 기둥 칸 수와 같음', nr.length === 4 && sr.length === 7 && nr.concat(sr).every((r) => near(r.x1 - r.x0, BAYS[r.key] * BAY)), nr.concat(sr).map((r) => `${r.key} ${(r.x1 - r.x0).toFixed(1)}`).join(', '));
{ const PLAN = { 533: 375, 532: 355, 531: 362, 530: 113 }; check('[v04.0] 북쪽 네 방의 폭 비율이 피난계획도와 1.2% 이내', nr.every((r) => near((r.x1 - r.x0) / 36, PLAN[r.key] / 1205, 0.012)), nr.map((r) => ((r.x1 - r.x0) / 36 - PLAN[r.key] / 1205).toFixed(4)).join(', ')); }
const row = (l) => l.every((r, i) => (i === 0 || near(r.x0, l[i - 1].x1)) && (r.doors || [r.door]).every((d) => d - 0.5 > r.x0 + 0.1 && d + 0.5 < r.x1 - 0.1));
check('[v04.0] 방들이 빈틈없이 이어지고 문이 모두 자기 방 안에 있음', row(nr) && row(sr) && nr[0].x0 === 0 && nr[3].x1 === 36 && sr[6].x1 === 36 && E.westRooms.every((r) => r.door - 0.5 > r.z0 && r.door + 0.5 < r.z1) && E.seoRooms.every((r) => r.doors.every((d) => d - 0.5 > r.z0 && d + 0.5 < r.z1)));
check('[v04.0] 피난계획도대로 533·531·563·569·565호는 문이 2개', [...nr, ...E.seoRooms].filter((r) => r.doors.length === 2).map((r) => r.key).join() === '533,531,563,569,565');
check('[v04.0] 북쪽 칸막이 콜라이더가 방 경계와 같음', nr.slice(1).every((r) => H.colliders.some((c) => near((c.x0 + c.x1) / 2, r.x0) && near(c.x1 - c.x0, 0.2) && c.z0 <= -10.9 && c.z1 >= -1.86)));
{ const R = E.room532, ratio = (R.x1 - R.x0) / (R.z1 - R.z0); check('[v04.0] 532호 안쪽 면이 칸막이에 맞고 폭:깊이가 구역도(1.15)와 3% 이내', near(R.x0, nr[1].x0 + 0.1) && near(R.x1, nr[1].x1 - 0.1) && near((R.door.x0 + R.door.x1) / 2, nr[1].door) && near(ratio / 1.15, 1, 0.03), `${(R.x1 - R.x0).toFixed(2)}×${(R.z1 - R.z0).toFixed(2)}m, ${ratio.toFixed(2)}`); }
const nd = nr.flatMap((r) => r.doors.map((d) => [d - 0.5, d + 0.5])).concat([[12.45, 13.55]]); // 마지막은 옆으로 밀린 532호 문짝
check('[v04.0] 북쪽 벽 게시판·안내판·시계가 문과 안 겹침', [[32.05, 33.45], [4.75, 6.05], [26.8, 27.2]].every(([a, b]) => nd.every(([c, d]) => b <= c || a >= d)));
check('[v04.0] 게시판은 531호 동쪽 문과 530호 문 사이', src.includes('board.position.set(32.75, 1.6, -F5.half + 0.03)') && nr[2].doors[1] < 32.05 && nr[3].door > 33.45);
check('[v04.0] 배너는 538B호 문과 539호 문 사이 (접합부 사진)', (() => { const b = prop('banner538B'), w = E.westRooms; return b && b.z - 0.3 > w[1].door + 0.5 && b.z + 0.3 < w[0].door - 0.5; })());
check('[v04.0] 단서·열쇠·시작점·QA 지점이 벽이나 물건 속에 있지 않음', [...E.clues, E.keyPos, E.ghostSpawn, { x: -3.38, z: -38.4 }, ...E.qaPoints].every((p) => !H.colliders.some((c) => p.x + 0.3 > c.x0 && p.x - 0.3 < c.x1 && p.z + 0.3 > c.z0 && p.z - 0.3 < c.z1)));
check('[v04.0] 유령은 전처럼 열쇠에서 7m, 열쇠는 남쪽 복도 한가운데', near(E.keyPos.x - E.ghostSpawn.x, 7) && near(E.keyPos.x, P.xe / 2) && E.keyPos.z === 0);
check('[v04.0] 단서 셋은 서로 2.4m(조사 거리) 넘게 떨어짐', E.clues.every((a, i) => E.clues.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.z - b.z) > 2.4)));
check('[v04.0] 옛 크기의 방 설명이 남아 있지 않음', !/모식 너비|폭 5\.7|19\.5, 0/.test(src.replace(/\/\/.*$/gm, '')));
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
teleport(A, -3.38, -38.4); runCtx(A, 'playerState.yaw = Math.PI;');
setKey(A, 'ShiftLeft', true); setKey(A, 'KeyW', true); tickN(A, 600); // 달리기 입력 9.6초 — 체력 0까지 소모
setKey(A, 'ShiftLeft', false); setKey(A, 'KeyW', false);
check('체력 0에서 달리기 잠금 (히스테리시스)', E.staminaLocked === true && E.stamina < 20, `locked=${E.staminaLocked}, stamina=${E.stamina}`);
teleport(A, 18, 0); runCtx(A, 'playerState.yaw = Math.PI / 2;'); // 서쪽 보기 — 달리기면 1.04m, 걷기면 0.56m 이동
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
teleport(A, 35.4, 0); interact(A);
check('열쇠 없이 출구 문을 조사하면 잠김 메시지', elements.gameMessage.textContent.includes('잠겨'), elements.gameMessage.textContent);
check('잠긴 문 앞에서는 출구가 안 열림', E.exitOpen === false);
check('잠긴 문 앞에서는 콜라이더가 그대로', exitCol());
teleport(A, -9.0, -8.4); interact(A);
check('c1 획득 → 단서 1/3', H.gameState.clues === 1 && H.clueTaken.c1 === true, elements.gameClues.textContent);
teleport(A, -6.2, -3.7); interact(A);
check('c2 획득 → 단서 2/3', H.gameState.clues === 2 && H.clueTaken.c2 === true);
teleport(A, -5.0, -6.4); interact(A);
check('c3 획득 → 단서 3/3', H.gameState.clues === 3 && H.clueTaken.c3 === true);
check('단서 3개 후 열쇠 생성됨', E.keySpawned === true);
check('[v03.1] 세 번째 안내에 쪽지·3/3·열쇠 위치가 함께 있음', ['계단 쪽지', '단서 3/3 획득', '남쪽 복도 한가운데에 열쇠'].every((s) => elements.gameMessage.textContent.includes(s)), elements.gameMessage.textContent);
check('열쇠 생성 후 GLB 열쇠 표시됨', E.keyMesh && E.keyMesh.visible === true);
tickN(A, 1);
check('열쇠가 tick에서 회전함', E.keyMesh && E.keyMesh.rotation.y > 0, `rotation.y=${E.keyMesh && E.keyMesh.rotation.y}`);
check('HUD 목표가 열쇠 찾기로 바뀜', elements.gameObjective.textContent.includes('열쇠를 주우세요'), elements.gameObjective.textContent);
teleport(A, -9.0, -8.4); interact(A);
check('[v03.1] 쪽지 문구에 개수를 적어 두지 않음', !/획득!' }/.test(src) && !/단서 [123]\/3 획득/.test(src));
check('이미 먹은 단서 재조사 시 단서 수 안 늘어남', H.gameState.clues === 3);
// ---- 5b. 유령: 열쇠 전 스폰 안 됨 (테스트 1) ----
check('열쇠 획득 전에는 유령 스폰 안 됨', E.ghostSpawned === false);
check('스프라이트 존재·스폰 전 숨김', E.ghostSprite !== null && E.ghostSpriteVisible === false);
check('유령 속도 4.8 m/s', E.ghostSpeed === 4.8, `실제 ${E.ghostSpeed}`);
check('유령 메쉬 생성됨 (스폰 전 숨김)', E.ghostMesh !== null && E.ghostMesh.visible === false);
check('복셀 오브젝트 존재·스폰 전 숨김 (부팅 시 GLB 로드됨)', E.ghostVoxel !== null && E.ghostVoxelLoaded === true && E.ghostVoxelVisible === false);
// 열쇠 획득 → 출구 개방 + 유령 스폰
teleport(A, 18, 0); interact(A);
check('열쇠 획득 → hasKey=true', H.gameState.hasKey === true);
check('열쇠 획득 후 GLB 열쇠 숨김', E.keyMesh && E.keyMesh.visible === false);
check('열쇠 획득 → 출구 열림', E.exitOpen === true);
check('출구 개방 후 콜라이더 제거됨', !exitCol());
check('출구 문짝이 옆으로 밀림 (z -1.45 / +1.45)',
  E.exitDoorMeshes[0].position.z === -1.45 && E.exitDoorMeshes[1].position.z === 1.45,
  `(${E.exitDoorMeshes[0].position.z}, ${E.exitDoorMeshes[1].position.z})`);
check('HUD 열쇠 표시 바뀜', elements.gameKey.textContent === '열쇠 있음', elements.gameKey.textContent);
// ---- 5c. 유령: 스폰 위치·추격 (테스트 2·3) ----
check('열쇠 획득 후 유령 스폰됨', E.ghostSpawned === true);
check('[v04.0] 유령 스폰 위치 (11, 0) — 열쇠에서 7m', E.ghostPos.x === 11 && E.ghostPos.z === 0, `(${E.ghostPos.x}, ${E.ghostPos.z})`);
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
check('복셀 앵커: 원점이 천장 2.7m (x 11, z 0)', E.ghostVoxelPos && E.ghostVoxelPos.y === 2.7 && E.ghostVoxelPos.x === 11 && E.ghostVoxelPos.z === 0, JSON.stringify(E.ghostVoxelPos));
check('복셀 얼굴이 플레이어를 향함 (rotY = yaw + PI)', Math.abs(E.ghostVoxelRotY - (Math.PI / 2 + Math.PI)) < 1e-9, `rotY=${E.ghostVoxelRotY}`);
check('스폰 직후 ghostMesh는 복셀을 돌려줌', E.ghostMesh === E.ghostVoxel && E.ghostMesh.visible === true);
check('복셀 전시 중에는 안 움직임 (12틱 뒤에도 x 11 그대로)', (() => { tickN(A, 12); return E.ghostPos.x === 11; })(), `x=${E.ghostPos.x}`);
check('복셀 전시 중 프레임 0 유지 (애니메이션 안 돎)', E.ghostFrame === 0, `frame=${E.ghostFrame}`);
check('복셀 전시 시간 0.192초 누적 (spawnT)', Math.abs(E.ghostSpawnT - 0.192) < 1e-9, `spawnT=${E.ghostSpawnT}`);
tickN(A, 63); // 누적 75틱 = 1.2초 — 전시 종료
check('전시 1.2초 뒤 비주얼이 스프라이트로 전환', E.ghostVisual === 'sprite', `visual=${E.ghostVisual}`);
check('전환 시 복셀 숨김·스프라이트 보임·절차적 숨김', E.ghostVoxelVisible === false && E.ghostSpriteVisible === true && E.ghostProcVisible === false,
  `voxel=${E.ghostVoxelVisible}, sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}`);
check('전환 시 위치 일치 (복셀과 스프라이트 같은 x·z, 전시 중 안 움직임)', E.ghostPos.x === 11 && E.ghostPos.z === 0, `(${E.ghostPos.x}, ${E.ghostPos.z})`);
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
teleport(A, 14, 0); tickN(A, 1); // 유령(약 11.1, 0)에서 2.9m 거리
check('4m 이내 접근 시 유령 낙하 시작', E.ghostMode === 'falling', `실제 ${E.ghostMode}`);
check('낙하 중에도 스프라이트 보임·절차적 메쉬 숨김·복셀 숨김', E.ghostSpriteVisible === true && E.ghostProcVisible === false && E.ghostVoxelVisible === false,
  `sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}, voxel=${E.ghostVoxelVisible}`);
tickN(A, 5); // 낙하 0.08초 경과 — fallT 0.096, 보간 t 0.21, 중심 약 1.61m (전환 틱 당시는 fallT=0이라 y가 아직 1.8m)
check('낙하 중 스프라이트 중심이 1.8m 아래로 내려감', E.ghostSprite.position.y < 1.8 && E.ghostSprite.position.y > 0.9, `y=${E.ghostSprite.position.y}`);
teleport(A, 21, 0); tickN(A, 30); // 낙하 0.45초(28틱) 경과 — 유령이 멀리서 추격해도 안 잡힘
check('낙하 후 추격 모드로 전환', E.ghostMode === 'chasing', `실제 ${E.ghostMode}`);
check('추격 상태 머리 높이 1.58m', E.ghostHeadY === 1.58, `실제 ${E.ghostHeadY}`);
check('추격 전환 시 스프라이트 숨김·절차적 실루엣 보임 (하이브리드)', E.ghostSpriteVisible === false && E.ghostProcVisible === true,
  `sprite=${E.ghostSpriteVisible}, proc=${E.ghostProcVisible}`);
// 출구까지 보행 (문 열린 뒤)
const r5 = walk(A, 18, 0, [[35.7, 0]]);
check('[v04.0] 보행: 열쇠 자리 → 출구 문턱 (x 35.7) 개통', dist(r5, [35.7, 0]) < 0.15, `도착 (${r5.x.toFixed(2)}, ${r5.z.toFixed(2)})`);
// 승리 판정 (tick) — 유령이 쫓는 와중에도 출구에 닿으면 승리 (테스트 5)
teleport(A, 35.6, 0); tickN(A, 1); check('[v04.0] 문턱 앞(x 35.6)에서는 아직 승리가 아님', H.gameState.won === false);
teleport(A, 35.8, 0);
tickN(A, 1);
check('[v04.0] 출구 문턱(x>35.7)에서 승리', H.gameState.won === true);
check('유령이 쫓는 와중에 승리함 (스폰됨 + 승리)', E.ghostSpawned === true && H.gameState.won === true);
check('승리 후 종료 오버레이 표시', elements.endOverlay.style.display === 'flex');
check('종료 문구에 단서·시간 포함', elements.endText.textContent.includes('단서 3/3'), elements.endText.textContent.slice(0, 60));
check('승리 문구에 유령 언급', elements.endText.textContent.includes('유령'), elements.endText.textContent.slice(0, 80));
setKey(A, 'KeyW', true); tickN(A, 1); setKey(A, 'KeyW', false);
check('승리 후 tick(W)은 플레이어를 안 움직임',
  H.playerState.x === 35.8 && H.playerState.z === 0,
  `(${H.playerState.x.toFixed(2)}, ${H.playerState.z.toFixed(2)})`);

// ---- 6. v02.1 회귀 (월드 불변) ----
check('[v04.0] 지도 칸 29개 (길 7·방 20·뚫린 공간 2)', H.floorMaps.length === 29, `실제 ${H.floorMaps.length}개`);
check("소스에 'INSPIRE' 없음", !/INSPIRE/i.test(src));
check('[v04.0] 5서 복도 북쪽 끝 이중문 콜라이더', H.colliders.some((c) => near((c.x0 + c.x1) / 2, -3.38) && near(c.x1 - c.x0, 2) && near((c.z0 + c.z1) / 2, -39.4)));

// ---- 7. HTML 셸 ----
const htmlSrc = fs.readFileSync(HTML, 'utf-8');
check('[v04.1] HTML 타이틀에 게임 v04.1', htmlSrc.includes('<title>5호관: 없는 복도 — 게임 v04.1 (실제 크기 5층 남서쪽 + sand3d 에셋 + 532호 + 어두운 손전등 + 복셀+도트 하이브리드 유령 + 픽셀 필터)</title>'));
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
check('출구 빨간 비상등 기록됨 (exitRedLight, 35, 2.3, 0)', E.exitRedLight && E.exitRedLight.x === 35 && E.exitRedLight.intensity === 3 && E.exitRedLight.color === 0xFF2A1A, JSON.stringify(E.exitRedLight));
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
check('[v04.0] B: 유령 스폰 위치 (11, 0)', B.E.ghostPos.x === 11 && B.E.ghostPos.z === 0, `(${B.E.ghostPos.x}, ${B.E.ghostPos.z})`);
check('B: 유령은 천장 모드로 스폰됨', B.E.ghostMode === 'ceiling', `실제 ${B.E.ghostMode}`);
check('B: 천장 유령 머리 높이 1.48m', B.E.ghostHeadY === 1.48, `실제 ${B.E.ghostHeadY}`);
check('B: 천장 상태는 복셀 보임·스프라이트 숨김·절차적 숨김', B.E.ghostVoxelVisible === true && B.E.ghostSpriteVisible === false && B.E.ghostProcVisible === false);
tickN(B, 75); // 전시 1.2초 경과 — 기어가기 시작
check('B: 전시 1.2초 뒤 스프라이트로 전환', B.E.ghostVisual === 'sprite' && B.E.ghostVoxelVisible === false && B.E.ghostSpriteVisible === true);
// 천장 상태에서는 바로 옆(0.5m)에 가도 잡히지 않고 낙하만 시작한다
teleport(B, B.E.ghostPos.x + 0.5, B.E.ghostPos.z);
tickN(B, 1);
check('B: 천장 상태에서는 0.5m 거리에서도 안 잡힘 (낙하만 시작)', B.H.gameState.lost === false && B.E.ghostMode === 'falling', `lost=${B.H.gameState.lost}, mode=${B.E.ghostMode}`);
teleport(B, 21, 0); tickN(B, 30);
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

// ================= v04.1: 계단실 문, 쪽지 글 =================
{ const G = bootGame(), D = G.E.stairDoor, blocked = () => { const r = walk(G, -3.66, -4.2, [[-3.66, -6.4]]); return r.z > -5.1; };
  const face = (x, z, yaw) => { teleport(G, x, z); runCtx(G, `playerState.yaw = ${yaw};`); };
  const msg = () => G.elements.gameMessage.textContent;
  check('[v04.1] 계단실 문은 사진처럼 열린 채 시작', !D.closed && D.angle === 0 && !blocked());
  runCtx(G, 'startEscapeGame();'); face(-3.66, -3.4, 0); const x0 = D.parts.map((p) => p.m.position.x); interact(G); tickN(G, 1);
  check('[v04.1] E로 닫으면 문짝이 움직이기 시작함', D.closed && D.angle > 0 && D.parts.some((p, i) => p.m.position.x !== x0[i]));
  interact(G); check('[v04.1] 움직이는 동안에는 다시 눌러도 바뀌지 않음', D.closed); tickN(G, 40);
  const big = D.parts.filter((p) => p.off === 0 && p.r < 1).map((p) => [p.m.position.x - 0.57, p.m.position.x + 0.57]).sort((a, b) => a[0] - b[0]);
  check('[v04.1] 닫힌 두 문짝이 문 폭 2.32m를 채움', D.angle === Math.PI && Math.abs(big[0][0] + 4.82) < 0.03 && Math.abs(big[1][1] + 2.5) < 0.03 && Math.abs(big[0][1] - big[1][0]) < 0.005, JSON.stringify(big));
  check('[v04.1] 닫힌 문은 지나갈 수 없음', blocked()); check('[v04.1] 설명이 (닫힘)으로 바뀜', D.info.title === '계단실 문 (닫힘)');
  face(-3.66, -3.4, Math.PI); interact(G); check('[v04.1] 등지고 있으면 E로 움직이지 않음', D.closed);
  face(-3.66, -6.8, Math.PI); interact(G); check('[v04.1] 옆에 쪽지가 남아 있으면 E는 쪽지를 먼저 줍고 문은 그대로', G.H.clueTaken.c3 && D.closed); interact(G); check('[v04.1] 쪽지를 주운 직후 연타로 문이 움직이지 않음', D.closed && msg().includes('쪽지'));
  runCtx(G, 'lastClueAt = -1e9;'); face(-3.66, -5.9, Math.PI); interact(G); check('[v04.1] 문짝이 쓸고 가는 자리에서는 움직이지 않고 안내가 뜸', D.closed && msg().includes('물러서야'));
  face(-3.66, -7.0, Math.PI); interact(G); tickN(G, 40); check('[v04.1] 안쪽에서 한 걸음 물러서면 열림 (갇히지 않음)', !D.closed && D.angle === 0 && !blocked());
  face(-3.66, -5.13, 0); runCtx(G, 'useStairDoor();'); check('[v04.1] 문턱에 서 있으면 닫히지 않음', !D.closed);
  runCtx(G, 'setStairDoor(true); setStairDoor(true); setStairDoor(false); setStairDoor(false);'); check('[v04.1] 여닫기를 되풀이해도 막는 상자가 남지 않음', !G.H.colliders.includes(D.collider));
}
{ const G = bootGame(), D = G.E.stairDoor; collectAll(G); // 유령을 추격 상태로 접합부에 두고 플레이어는 닫힌 문 안에
  runCtx(G, "ghostState.mode = 'chasing'; ghostState.x = -3.66; ghostState.z = -1; setStairDoor(true);"); teleport(G, -3.66, -7.1); let opened = -1;
  for (let i = 0; i < 400 && !G.E.lost; i++) { tickN(G, 1); if (opened < 0 && !D.closed) opened = i; }
  check('[v04.1] 닫힌 문이 유령을 막지 못함 (밀어 열고 들어와 잡음)', opened >= 0 && G.E.lost, `${opened}번째 프레임에 열림`);
  const F = bootGame(); collectAll(F); runCtx(F, "ghostState.mode = 'chasing'; ghostState.x = -3.66; ghostState.z = -4.6; setStairDoor(true);"); teleport(F, 1.5, -1); tickN(F, 5);
  check('[v04.1] 플레이어가 문 같은 쪽에 있으면 유령이 문을 열지 않음', F.E.stairDoor.closed);
}
{ const C = { c1: [-9.0, -8.4], c2: [-6.2, -3.7], c3: [-5.0, -6.4] }, bad = [];
  for (const o of ['c1 c2 c3', 'c1 c3 c2', 'c2 c1 c3', 'c2 c3 c1', 'c3 c1 c2', 'c3 c2 c1']) { const G = bootGame(); runCtx(G, 'startEscapeGame();'); const seq = o.split(' ');
    for (const c of seq) { teleport(G, ...C[c]); interact(G); const m = G.elements.gameMessage.textContent, before = seq.indexOf('c3') > seq.indexOf('c1'); if (/[첫두세] ?번째/.test(m)) bad.push(o + ' 순서를 말함'); if (c === 'c1' && m.includes('계단실에도') !== before) bad.push(o + ' ' + m); } }
  check('[v04.1] 여섯 순서 모두 쪽지가 순서를 말하지 않고, 이미 주운 계단 쪽지를 가리키지 않음', bad.length === 0, bad.join(' / '));
}
{ const G = bootGame(); collectAll(G); runCtx(G, 'winGame();'); const t = G.elements.endText.textContent; check('[v04.1] 탈출 화면에 옛 버전 이름이 없음', t.includes('탈출했습니다') && !/v0\d/.test(t), t); }
check('[v04.1] Three.js Clock을 쓰지 않음', !/new Clock\(/.test(src));

console.log(`\n=== 게임 v04.1 harness: ${pass} PASS, ${fail} FAIL (총 ${pass + fail}) ===`);
process.exit(fail ? 1 : 0);
