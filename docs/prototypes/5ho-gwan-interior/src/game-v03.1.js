// 5호관: 없는 복도 — 게임 v03.1 (v03.0 + 휴대폰 검수에서 나온 버그 두 개)
// v03.1: (1) 단서 안내의 개수를 쪽지마다 적어 두지 않고 실제로 모은 수로 만든다. 열쇠 안내는 세 번째 단서에서만 나온다 (2) 휴대폰에서 팝업·조사하기 표시·버튼이 겹치지 않게 자리를 나눈다. 배치는 shell-v03.1.html
// v03.0: (1) 계단을 북쪽으로 1.0m 옮겨 입구를 넓힘 (2) 538B 배너 → 접합부 서쪽 벽, 방화문 → 복도 동쪽 끝(출구 문) (3) 북쪽 네 방을 도면 비율로 다시 나누고 532호를 새 폭에 맞춤
//        (4) 실행되지 않던 복도 조명 6개의 코드 정리 — 밝기는 그대로 (5) 휴대폰 버튼을 오른쪽으로. 게임 흐름·유령·단서 자리는 그대로다.
// v02.9: 532호 앞벽을 동쪽으로 바로잡고 창·책상·교탁·바닥을 사진 85 기준으로 만들었다. 안뜰은 사진 86 기준 5층 높이로 다시 만들었다.
// 이하 v02.8 머리말: (월드 v02.1 + sand3d 에셋 8종 + 532호 내부 + 화이트보드 + 어두운 손전등 + 배터리·체력 + 복셀+도트+실루엣 하이브리드 유령 + 캠코더 프레임)
// 게임 v02.1: 월드 v02.1 기반 탈출 게임
// 월드 v02.1 — v02 기반, 카본 감사(2026-11-11) 주의 5건 패치
// v02.1 변경: (1) 게시판 실제 문구 제거 (2) 미니맵 539·보행로 겹침 해소 (3) 모바일 안내 문구 정정 (HTML) (4) 계단 입구 개구부 가드 + 0·1단 논슬립 띠 제거 (5) tick 미니맵 가드. 레이아웃·방·문 위치는 v02와 동일.
// (v02: v01 기반, 복원 도면 v3(2026-11-11) 기준으로 레이아웃 정정)
// 범위: 5층 남서쪽만 — 남쪽 복도 서쪽 구간(533~530 / 남쪽 행 538A~534 7실 + 서쪽 벽 540·539·538B) + 서쪽 끝 접합부 + 서쪽 복도(양쪽 방) + 보행로.
// v01 대비 정정: (1) 서쪽 복도 동쪽 방 565·569 추가, 동벽 통창 삭제 (2) 540·539·538B 서쪽 벽 세로 배치 (3) 536C 추가, 남쪽 행 7실로 재분배 (4) 계단·승강기 void 추가.
// 게임 흐름(단서/출석/유령)은 미결정이라 넣지 않았다. 방 내부는 미확인이라 문을 닫아 두었다.
// 단위 1=1m, Y-up. 복도 폭 4m(피난계획도+3층 도면 기준), 천장 2.7m(임시 — 3층 강당 천장 실측값 차용, 복도 천장고 미확인).

const WALL_H = 2.7, DOOR_H = 2.1, DOOR_W = 1.0;
// 북쪽 네 방 (v03.0): 2017 피난계획도에서 잰 폭 533:532:531:530 = 375:355:362:113. 533·532는 5F-8 구역도(440:427)와도 맞는다.
// 구간 전체 길이 19.5m는 그대로 두고 비율만 나눴다. 문도 도면 쪽으로 옮겼다. 533·531호는 도면에 문이 2개씩 있지만 하나씩만 둔다.
const NORTH_ROOMS = [
  { key: '533', x0: 0, x1: 6.07, door: 0.875 },       // 도면: 서쪽 끝 문
  { key: '532', x0: 6.07, x1: 11.81, door: 6.875 },   // 도면: 서쪽 끝(교실 뒤쪽) 문
  { key: '531', x0: 11.81, x1: 17.67, door: 15.875 }, // 도면·복도 사진: 동쪽 문. 530호 문과의 사이에 게시판이 있다
  { key: '530', x0: 17.67, x1: 19.5, door: 18.585 },
];
// 계단 첫 단의 앞면 z. v02.9까지 -2.5(입구 벽에서 0.5m)라 들어갈 틈이 좁았다. 구역도에는 문과 첫 단 사이에 계단 폭 절반쯤의 빈 바닥이 있다.
const STAIR_Z = -3.5;
const BOUNDS = { x0: -10.85, x1: 19.85, z0: -30.35, z1: 11.35 };
let renderer, scene, camera, frameClock;
const colliders = [];
const pickables = [];
const floorMaps = [];
const playerState = { x: -2.5, z: -28, yaw: Math.PI, pitch: 0 }; // 게임 v02.1: 서쪽 복도 북쪽 끝에서 남쪽을 보고 시작 — 동쪽 출구까지 전 구간을 걷는다
const keysDown = {};
const joyState = { active: false, dx: 0, dy: 0 };
let flashOn = true, mapOpen = false; // 게임 v02.6: 손전등이 주 광원이라 기본 켜짐
// ---- 게임 v02.7: 픽셀 필터 상태 (기본 ON — 도트 유령과 배경 질감을 맞추는 게 목적) ----
const PIXEL_FACTOR = 3; // 1/3 해상도로 렌더링한 뒤 CSS nearest 확대
let pixelFilterOn = true;
// ---- 게임 v02.6: 배터리·체력 (시안 HUD) ----
// 배터리 100%: 손전등 켜면 0.5%/s 소모(약 200초 — 단서 탐색+탈출 한 판 기준 여유 있게).
// 체력 100%: 달리기 시 12%/s 소모(약 8초 전력질주), 걷기/정지 시 8%/s 회복. 0이면 달리기 불가.
const survivalState = { battery: 100, stamina: 100, locked: false }; // locked: 체력 0으로 달리기가 막힌 뒤 20까지 회복될 때까지 달리기 잠금 (히스테리시스 — 0 근처에서 달리기/걷기가 덜컥거리지 않게)
const BATTERY_DRAIN = 0.5, STAMINA_DRAIN = 12, STAMINA_REGEN = 8;
const FLASH_INTENSITY = 80;
function updateSurvivalHUD() {
  const b = survivalState.battery, s = survivalState.stamina;
  for (let i = 0; i < 5; i++) { const el = document.getElementById('batSeg' + i); if (el) el.classList.toggle('on', b > i * 20); }
  const fill = document.getElementById('stamFill'); if (fill) fill.style.width = Math.max(0, Math.min(100, s)) + '%';
  const bt = document.getElementById('batText'); if (bt) bt.textContent = Math.ceil(b) + '%';
  const st = document.getElementById('stamText'); if (st) st.textContent = Math.ceil(s) + '%';
}
const exitDoorParts = []; // v03.0: 방화문 안내문·도어클로저
let exitDoorMeshes = []; // 게임 v02.1: 동쪽 끝 이중문(19.5, 0) 메쉬 — 열쇠로 열 때 옆으로 민다
let exitColliderIndex = -1; // 게임 v02.1: 같은 문의 콜라이더 위치 — 열 때 colliders에서 제거한다

// ---- 재질 (모델링 명세 21-3 색 기준, 실측 아님) ----
const matWall  = new MeshStandardMaterial({ color: 0xD4D2C9, roughness: 0.92 });
const matMint  = new MeshStandardMaterial({ color: 0xBFE3D0, roughness: 0.92 }); // 계단실 벽·천장 — 연한 민트색 (2026-11-09 반층참 사진 기준, 복도 미색과 다름)
const matCeil  = new MeshStandardMaterial({ color: 0xE8E6DF, roughness: 0.95 });
const matBase  = new MeshStandardMaterial({ color: 0x39403F, roughness: 0.85 });
const matBoard = new MeshStandardMaterial({ color: 0x315F48, roughness: 0.8 });
const matWood  = new MeshStandardMaterial({ color: 0x8A6B4A, roughness: 0.75 });
const matDoor  = new MeshStandardMaterial({ color: 0x6B5B45, roughness: 0.7 });
const matDoorGrey = new MeshStandardMaterial({ color: 0x8A8F8A, roughness: 0.7 });
const matFireDoor = new MeshStandardMaterial({ color: 0x6A706C, roughness: 0.6, metalness: 0.15 }); // v03.0: 방화문 — 손전등을 비춰도 회색으로 보이게 더 어둡게
const matMetal = new MeshStandardMaterial({ color: 0xB8BEC2, roughness: 0.35, metalness: 0.6 });
const matGlass = new MeshStandardMaterial({ color: 0x9FC4D8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.3 });
const matFog   = new MeshStandardMaterial({ color: 0x6B7280, roughness: 1, transparent: true, opacity: 0.5 });
const matFogSolid = new MeshStandardMaterial({ color: 0x5B6470, roughness: 1 });
const matStep  = new MeshStandardMaterial({ color: 0x9D9993, roughness: 0.9 });
const matHand  = new MeshStandardMaterial({ color: 0x865A4D, roughness: 0.7 });
const matLocker = new MeshStandardMaterial({ color: 0x7A7F7A, roughness: 0.6, metalness: 0.3 });
const matTree  = new MeshStandardMaterial({ color: 0x3E6B2F, roughness: 1 });
const matTrunk = new MeshStandardMaterial({ color: 0x6B4A2F, roughness: 1 });
const matGrass = new MeshStandardMaterial({ color: 0x6B9A52, roughness: 1 });
const matTube  = new MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFF6D8, emissiveIntensity: 1.6 });
const matRed   = new MeshStandardMaterial({ color: 0xC0392B, roughness: 0.5 });
const matDark  = new MeshStandardMaterial({ color: 0x2E3336, roughness: 0.9 });
const matWhite = new MeshStandardMaterial({ color: 0xF5F5F5, roughness: 0.6 }); // 계단실 흰 박스 (화재경보·비상등 추정, 반층참 사진 기준)
const geoBox = new BoxGeometry(1, 1, 1);

// ---- GLB 에셋 (블렌더 제작, base64 내장 — 단일 HTML 유지) ----
// 사물함 3연동·5남 530호 문·계단실 세트. GLTFLoader는 HTML에 인라인된 애드온(glb-addons.js)이다.
const GLB_B64 = {
  locker: '%%B64:locker%%',
  door: '%%B64:door%%',
  stairwell: '%%B64:stairwell%%',
  key: '%%B64:key%%',
  sign: '%%B64:sign%%',
  clock: '%%B64:clock%%',
  projector: '%%B64:projector%%',
  screen: '%%B64:screen%%',

};
function b64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}
function loadGLB(b64, onLoad) {
  try {
    new GLTFLoader().parse(b64ToArrayBuffer(b64), '', (gltf) => onLoad(gltf.scene), (err) => console.error('GLB parse error', err));
  } catch (e) { console.error('GLB load error', e); }
}
function makeGLBPickable(obj, info) {
  obj.traverse((o) => { if (o.isMesh) { o.userData.info = info; pickables.push(o); } });
}

function infoFor(title, body) { return { title: title, body: body }; }

function box(x, y, z, sx, sy, sz, mat, info) {
  const m = new Mesh(geoBox, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  if (info) { m.userData.info = info; pickables.push(m); }
  scene.add(m);
  return m;
}
function addCollider(x0, x1, z0, z1) { colliders.push({ x0: x0, x1: x1, z0: z0, z1: z1 }); }

// ---- 벽: 축에 평행한 선분. doors=[{at, w}]는 선분 위 절대 좌표 기준 빈틈 ----
function wall(x1, z1, x2, z2, o) {
  o = o || {};
  const h = o.h || WALL_H, t = o.t || 0.2, y0 = o.y0 || 0;
  const horiz = (z1 === z2);
  const a0 = horiz ? Math.min(x1, x2) : Math.min(z1, z2);
  const a1 = horiz ? Math.max(x1, x2) : Math.max(z1, z2);
  const fixed = horiz ? z1 : x1;
  const gaps = (o.doors || []).map(d => ({ s: d.at - d.w / 2, e: d.at + d.w / 2 })).sort((p, q) => p.s - q.s);
  let cur = a0;
  const pieces = [];
  for (const g of gaps) { if (g.s > cur) pieces.push([cur, Math.min(g.s, a1)]); cur = Math.max(cur, g.e); }
  if (cur < a1) pieces.push([cur, a1]);
  for (const p of pieces) {
    if (p[1] - p[0] < 0.05) continue;
    const mid = (p[0] + p[1]) / 2, L = p[1] - p[0];
    const m = new Mesh(geoBox, o.mat || matWall);
    if (horiz) { m.scale.set(L, h, t); m.position.set(mid, y0 + h / 2, fixed); }
    else { m.scale.set(t, h, L); m.position.set(fixed, y0 + h / 2, mid); }
    scene.add(m);
    addCollider(horiz ? p[0] : fixed - t / 2, horiz ? p[1] : fixed + t / 2, horiz ? fixed - t / 2 : p[0], horiz ? fixed + t / 2 : p[1]);
  }
  // 문 틈 위 인방 (문 높이 2.1m 위 ~ 천장 2.7m) — 틈을 메워 파란 배경이 보이지 않게 한다
  if (!o.noLintel) {
    for (const g of gaps) {
      const gw = g.e - g.s;
      if (gw < 0.05) continue;
      const mid = (g.s + g.e) / 2;
      const lm = new Mesh(geoBox, o.mat || matWall);
      if (horiz) { lm.scale.set(gw, WALL_H - DOOR_H, t); lm.position.set(mid, DOOR_H + (WALL_H - DOOR_H) / 2, fixed); }
      else { lm.scale.set(t, WALL_H - DOOR_H, gw); lm.position.set(fixed, DOOR_H + (WALL_H - DOOR_H) / 2, mid); }
      scene.add(lm);
    }
  }
}

// ---- 바닥: 반짝이는 회색 점박이 타일 (현장 사진 기준) — 절차 텍스처 ----
function makeTileTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#9A958C'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const r = Math.random();
    g.fillStyle = r < 0.4 ? '#8A857C' : r < 0.75 ? '#A8A396' : r < 0.9 ? '#7E796F' : '#B8B2A8';
    g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
  }
  g.strokeStyle = '#77716D'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = RepeatWrapping; tex.wrapT = RepeatWrapping;
  return tex;
}
const tileTex = makeTileTexture();
function floorPlane(x0, z0, w, d) {
  const mat = new MeshStandardMaterial({ map: tileTex.clone(), roughness: 0.85 });
  mat.map.repeat.set(w / 2.4, d / 2.4);
  mat.map.needsUpdate = true;
  const m = new Mesh(new PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x0 + w / 2, 0.01, z0 + d / 2);
  scene.add(m);
  return m;
}
function ceilSlab(x0, z0, w, d, mat) {
  const m = new Mesh(geoBox, mat || matCeil);
  m.scale.set(w, 0.1, d);
  m.position.set(x0 + w / 2, WALL_H + 0.05, z0 + d / 2);
  scene.add(m);
  return m;
}

// ---- 라벨 (캔버스 텍스처 평면) ----
function makeLabelTexture(text, sub, fog) {
  const c = document.createElement('canvas'); c.width = 512; c.height = sub ? 160 : 110;
  const g = c.getContext('2d');
  g.fillStyle = fog ? 'rgba(70,76,86,0.92)' : 'rgba(20,26,24,0.88)';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fog ? '#9AA3B0' : '#D8E8DF'; g.lineWidth = 4; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 52px sans-serif';
  g.fillText(text, 256, sub ? 52 : 55, 480);
  if (sub) { g.font = '30px sans-serif'; g.fillStyle = '#D5DDE8'; g.fillText(sub, 256, 118, 490); }
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
function addLabel(x, y, z, text, sub, fog, face, info) {
  const tex = makeLabelTexture(text, sub, fog);
  const h = sub ? 1.0 : 0.68, w = sub ? 3.2 : 2.1;
  const rotY = (face === 'N') ? Math.PI : (face === 'W' ? -Math.PI / 2 : (face === 'E' ? Math.PI / 2 : 0));
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, transparent: true }));
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  if (info) { m.userData.info = info; pickables.push(m); }
  scene.add(m);
  // 뒷면: 반대쪽에서 봐도 거울상이 되지 않게 같은 텍스처의 평면을 180° 돌려 0.02 뒤에 붙인다
  const back = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, transparent: true }));
  back.position.set(x - Math.sin(rotY) * 0.02, y, z - Math.cos(rotY) * 0.02);
  back.rotation.y = rotY + Math.PI;
  if (info) { back.userData.info = info; pickables.push(back); }
  scene.add(back);
  return m;
}

// ---- 문패: 파란색 호실 표지판 (현장 사진 기준) ----
function makePlateTexture(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#2E5FA3'; g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#FFFFFF'; g.lineWidth = 4; g.strokeRect(4, 4, 248, 88);
  g.fillStyle = '#FFFFFF'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 44px sans-serif';
  g.fillText(text, 128, 50, 240);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
// face: 'S'(남쪽 복도 벽, 북쪽을 향함=+z? — 평면 기본 법선 +z, 복도 쪽을 향하게 회전)
//   북쪽 벽(z=-2)의 문은 복도(남쪽, +z)를 향한다 → rotation.y = 0 (기본 +z)
//   남쪽 벽(z=+2)의 문은 복도(북쪽, -z)를 향한다 → rotation.y = PI
//   서쪽 복도 서쪽 벽(x=-4.5)의 문은 복도(동쪽, +x)를 향한다 → rotation.y = PI/2
function addDoor(x, z, face, plateText, info) {
  const rotY = face === 'N' ? Math.PI : (face === 'E' ? Math.PI / 2 : (face === 'W' ? -Math.PI / 2 : 0));
  const door = new Mesh(geoBox, matDoor);
  if (face === 'N' || face === 'S') { door.scale.set(DOOR_W, DOOR_H, 0.08); door.position.set(x, DOOR_H / 2, z); }
  else { door.scale.set(0.08, DOOR_H, DOOR_W); door.position.set(x, DOOR_H / 2, z); }
  door.userData.info = info; pickables.push(door);
  scene.add(door);
  if (face === 'N' || face === 'S') addCollider(x - DOOR_W / 2, x + DOOR_W / 2, z - 0.1, z + 0.1);
  else addCollider(x - 0.1, x + 0.1, z - DOOR_W / 2, z + DOOR_W / 2);
  // 문패 (문 위 2.35m, 벽면(두께 0.2m)에서 복도 쪽으로 0.04m 띄움)
  // face는 문이 향하는 방향: 'S'=북쪽 벽 문(복도는 남쪽) → 판은 벽 남쪽 면에, 'N'=남쪽 벽 문 → 판은 벽 북쪽 면에
  const px = face === 'E' ? x + 0.14 : (face === 'W' ? x - 0.14 : x);
  const pz = face === 'S' ? z + 0.14 : (face === 'N' ? z - 0.14 : z);
  const plate = new Mesh(new PlaneGeometry(0.85, 0.32), new MeshBasicMaterial({ map: makePlateTexture(plateText), transparent: true }));
  plate.position.set(px, 2.35, pz);
  plate.rotation.y = rotY;
  plate.userData.info = info; pickables.push(plate);
  scene.add(plate);
  return door;
}

// ---- 미확인 구역 블록 (회색, 전체 높이) ----
function addFogBlock(x0, z0, w, d, label, sub) {
  const m = new Mesh(geoBox, matFog);
  m.scale.set(w, WALL_H, d);
  m.position.set(x0 + w / 2, WALL_H / 2, z0 + d / 2);
  const fogInfo = infoFor(label, sub || '미확인 구역 — 도면·공개자료로 채우지 못한 부분이다. 추정 방을 그리지 않았다.');
  m.userData.info = fogInfo; pickables.push(m);
  scene.add(m);
  addCollider(x0, x0 + w, z0, z0 + d);
  floorMaps.push({ x: x0, z: z0, w: w, d: d, fog: true, label: label });
  return m;
}

// ================= 방 정보 (피난계획도 2017 + 현장 사진 + 추가 조사) =================
const ROOM_INFO = {
  '533': ['533호 (5남 5층)', '남쪽 복도 북쪽 열(서쪽 구간). 피난계획도(시설안전팀 2017.03.06) 기준. 용도 미확인.'],
  '532': ['532호 (5남 5층)', '남쪽 복도 북쪽 열(서쪽 구간). 강의실. 피난계획도 + 구역도 + 2026-11-09 실내 사진(85) 기준. 폭은 도면 비율로 나눈 모식이다. 안에 들어갈 수 있다.'],
  '531': ['531호 (5남 5층)', '남쪽 복도 북쪽 열(서쪽 구간). Shareit "5남관 중형 강의실 A(531)"로 등재돼 있다. 피난계획도 기준.'],
  '530': ['530호 (5남 5층)', '남쪽 복도 북쪽 열 동쪽 끝의 좁은 방 — 서쪽 구간과 중앙 구간 경계(방화문 옆). 폭은 피난계획도 비율. 2026-11-09 복도 사진에서 문 확인.'],
  '540': ['540호 (5남 5층)', '서쪽 벽 세로 배치(북→남 540→539→538B) 중 북쪽. 피난계획도 사진 기준 — 남쪽 행이 아니라 서쪽 벽을 따라 세로로 있다. 용도 미확인.'],
  '539': ['539호 (5남 5층)', '서쪽 벽 세로 배치(540 아래). 피난계획도 사진 기준. 2026-11-09 접합부 사진에서 문 확인. 보행로와 경계가 모식이라 현장 확인 필요.'],
  '538B': ['538B호 — 어학상담실 (5남 5층)', '인하대 평생교육원 어학상담실. 피난계획도 + 2026-11-09 접합부 배너 사진 확인. 방은 접합부 서벽 안쪽 2.5 m 띠로, 문은 (-8, 0)에 두었다. 방 깊이와 문 위치는 현장 미확인(모식)이다.'],
  '538A': ['538A호 (5남 5층)', '남쪽 행(가로 7실) 서쪽 끝. 구역도 비율 기준 모식 너비 3.25 m. 피난계획도 기준. 용도 미확인.'],
  '537': ['537호 (5남 5층)', '남쪽 행(가로 7실). 구역도 비율 기준 모식 너비 2.86 m. 피난계획도 기준. 용도 미확인.'],
  '536C': ['536C호 (5남 5층)', '남쪽 행(가로 7실). 5F-8 경계구역도 사진(2026-11-11)에만 있고 2017 피난계획도에는 없음 — 2017년 이후 칸막이가 생긴 것으로 보인다. 용도 미확인.'],
  '536B': ['536B호 (5남 5층)', '남쪽 행(가로 7실). 구역도 비율 기준 모식 너비 2.34 m. 피난계획도 기준. 용도 미확인.'],
  '536A': ['536A호 (5남 5층)', '남쪽 행(가로 7실). 구역도 비율 기준 모식 너비 2.60 m. 피난계획도 기준. 용도 미확인.'],
  '535': ['535호 (5남 5층)', '남쪽 행(가로 7실). 구역도 비율 기준 모식 너비 2.86 m. 피난계획도 기준. 용도 미확인.'],
  '534': ['534호 (5남 5층)', '남쪽 행(가로 7실) 동쪽 끝. 구역도 비율 기준 모식 너비 3.25 m. 공식 안내에 "5남 534호" 표기 확인. 피난계획도 기준.'],
  '565': ['565호 (5서 5층)', '서쪽 복도 동쪽(안뜰 쪽) 큰 방, 북쪽 끝. 공식 확인: 5W-565호 — 5남이 아니라 5서 소속이다. (강의실 코드 5W=5서.) 피난계획도 사진 기준 동쪽 방이다.'],
  '563': ['563호 (5층 서쪽 복도)', '서쪽 복도 서쪽(바깥) 방, 북쪽 끝. 피난계획도상 위치만 확인됨. 소속 동(5S/5E/5W)은 미확인 — 문패의 동 표기 확인 필요.'],
  '566': ['566호 (5층 서쪽 복도)', '서쪽 복도 서쪽(바깥) 방. 피난계획도상 위치만 확인됨. 소속 동(5S/5E/5W)은 미확인 — 문패의 동 표기 확인 필요.'],
  '567': ['567호 (5층 서쪽 복도)', '서쪽 복도 서쪽(바깥) 방. 피난계획도상 위치만 확인됨. 소속 동(5S/5E/5W)은 미확인 — 문패의 동 표기 확인 필요.'],
  '569': ['569호 (5층 서쪽 복도)', '서쪽 복도 동쪽(안뜰 쪽) 큰 방, 중간. 피난계획도 사진 기준. 소속 동(5S/5E/5W)은 미확인 — 문패의 동 표기 확인 필요.'],
  '570': ['570호 (5층 서쪽 복도)', '서쪽 복도 서쪽(바깥) 방 — 북쪽 4실 중 남쪽 끝(바로 아래 계단·승강기 void). 피난계획도 사진 기준. 소속 동 미확인. 주의: 남쪽 복도 북쪽 열에도 570호가 있다(번호 중복 — 서로 다른 방으로 보이나 실체는 미확인).'],
};
function roomInfo(key) { const r = ROOM_INFO[key]; return infoFor(r[0], r[1]); }

// ---- 게시판·배너·피난계획도 텍스처 (현장 사진 기준, 사진 자체는 쓰지 않음) ----
function makeBoardTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#315F48'; g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#E8E6DF';
  g.fillRect(24, 24, 220, 130); g.fillRect(268, 24, 220, 90); g.fillRect(24, 178, 140, 118); g.fillRect(188, 178, 300, 118);
  g.fillStyle = '#2E3336'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.font = 'bold 26px sans-serif'; g.fillText('가을 문화제', 40, 40); g.fillText('사진 공모전', 40, 72); // v02.1: 실제 행사명·연도 문구를 가상 문구로 교체 — 체크리스트 "실제 공지 문구 사용 금지" 기준
  g.font = '22px sans-serif'; g.fillText('포스터', 284, 40);
  g.fillStyle = '#FFFFFF'; g.font = 'bold 28px sans-serif'; g.fillText('게시판', 200, 8);
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; return tex;
}
function makeBannerTexture() {
  const c = document.createElement('canvas'); c.width = 160; c.height = 448;
  const g = c.getContext('2d');
  g.fillStyle = '#F2F2E8'; g.fillRect(0, 0, 160, 448);
  g.strokeStyle = '#2E5FA3'; g.lineWidth = 6; g.strokeRect(6, 6, 148, 436);
  g.fillStyle = '#2E3336'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 26px sans-serif';
  const lines = ['여기는', '인하대', '평생교육원', '어학', '상담실', '입니다.', '', '5남 538B호'];
  lines.forEach((t, i) => g.fillText(t, 80, 40 + i * 46, 140));
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; return tex;
}
function makeEscapePlanTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  g.fillStyle = '#F2F2E8'; g.fillRect(0, 0, 512, 384);
  g.fillStyle = '#1A1A1A'; g.textAlign = 'center';
  g.font = 'bold 34px sans-serif'; g.fillText('피난계획도', 256, 34);
  g.font = '22px sans-serif'; g.fillText('5남관 5층', 256, 68);
  // ㅁ자 개요 + 남쪽 복도(초록 탈출 경로) + 현위치
  g.strokeStyle = '#1A1A1A'; g.lineWidth = 5;
  g.strokeRect(96, 110, 320, 200);
  g.strokeRect(196, 180, 120, 60); // 중앙정원
  g.strokeStyle = '#2E7D32'; g.lineWidth = 8;
  g.beginPath(); g.moveTo(110, 296); g.lineTo(402, 296); g.stroke(); // 남쪽 복도 탈출 경로
  g.fillStyle = '#2E5FA3';
  g.beginPath(); g.arc(116, 296, 10, 0, Math.PI * 2); g.fill(); // 현위치(서쪽 끝)
  g.fillStyle = '#1A1A1A'; g.font = '20px sans-serif'; g.textAlign = 'left';
  g.fillText('● 현위치', 140, 288);
  g.fillText('집합지점: 중앙정원', 96, 350);
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; return tex;
}
function makeSignTexture(lines, opt) {
  opt = opt || {};
  const c = document.createElement('canvas'); c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = opt.bg || '#F2F2E8'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = opt.border || '#1A1A1A'; g.lineWidth = 4; g.strokeRect(4, 4, 504, 152);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    g.fillStyle = ln.color || '#1A1A1A';
    g.font = (ln.bold ? 'bold ' : '') + (ln.size || 40) + 'px sans-serif';
    g.fillText(ln.text, 256, 40 + i * 60, 480);
  });
  const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; return tex;
}
function flatPanel(x, y, z, w, h, tex, face, info) {
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, transparent: true }));
  m.position.set(x, y, z);
  m.rotation.y = (face === 'N') ? Math.PI : (face === 'W' ? -Math.PI / 2 : (face === 'E' ? Math.PI / 2 : 0));
  if (info) { m.userData.info = info; pickables.push(m); }
  scene.add(m);
  return m;
}

// ================= 월드 구축 =================
function buildWorld() {
  // ---- 바닥·천장 ----
  floorPlane(-8, -2, 27.5, 4);       // 남쪽 복도 + 접합부
  // 서쪽 복도 (계단복도 — 계단이 이 복도 안에 있음). 내려가는 단 구간(x -1.7..-0.5, z STAIR_Z부터 2.5m)은 바닥 없음: 복도에서 내려가는 단이 보인다 (반층참 사진 기준).
  floorPlane(-4.5, STAIR_Z, 4, -2 - STAIR_Z);    // 서쪽 복도 남쪽 띠 (계단 입구 앞)
  floorPlane(-4.5, STAIR_Z - 2.5, 2.8, 2.5);  // 서쪽 복도 서쪽 띠 (올라가는 단 아래 + 서쪽 통로, x -4.5..-1.7)
  floorPlane(-4.5, -30, 4, 30 + STAIR_Z - 2.5);      // 서쪽 복도 북쪽
  // 보행로 바닥 (x -8..-4.5, z -5..-2) — 2026-11-10 알돌 확인: 계단실로 쓰던 방은 사실 보행로다. 계단은 서쪽 복도(계단복도)로 옮겼다.
  floorPlane(-8, -5, 3.5, 3);       // 보행로 (통바닥 — 계단 없음)
  ceilSlab(-8, -2, 27.5, 4);
  ceilSlab(-4.5, -30, 4, 28);
  ceilSlab(-8, -5, 3.5, 3); // 보행로 천장 (표준색 — 민트 천장은 계단 GLB가 계단복도로 가져간다)

  // ---- 외벽 ----
  wall(5.5, -11, 19.5, -11, { doors: [{ at: (ROOM532.win.x0 + ROOM532.win.x1) / 2, w: ROOM532.win.x1 - ROOM532.win.x0 }], noLintel: true }); // v02.9: 532호 창 자리 — 창틀·콜라이더는 buildRoom532
                  // 북쪽 방 외벽 (x 0..5.5 구간은 569호 남벽이 겸한다 — 중복 벽의 z-fighting 방지)
  wall(0, 11, 19.5, 11);                      // 남쪽 방 외벽
  wall(19.5, -11, 19.5, 11, { doors: [{ at: 0, w: 2.0 }], noLintel: true }); // 동쪽 끝벽 (중앙 연결부 문)
  wall(-10.5, 2, -10.5, -30);                 // 서쪽 복도 서쪽 외벽 (538B 남쪽 끝 z=+2까지 — v3 기준)
  wall(-10.5, -30, 5.5, -30, { doors: [{ at: -2.5, w: 2.0 }], noLintel: true }); // 서쪽 복도 북쪽 끝벽 (동쪽 방 565까지 연장 — v3 기준)
  wall(-8, -2, -8, 2, { doors: [{ at: 0, w: 1.0 }] }); // 접합부 서쪽 벽 — v02: 538B 문 틈 (538B는 이 벽 안쪽 2.5 m 띠)

  // ---- 복도 벽 (문 틈 포함) ----
  const northDoors = NORTH_ROOMS.map(r => ({ at: r.door, w: 1.0 }));
  const southDoors = [1.625, 4.68, 7.28, 9.62, 12.09, 14.82, 17.875].map(at => ({ at: at, w: 1.0 })); // v02: 남쪽 행 7실(538A·537·536C·536B·536A·535·534) — 구역도 비율 기준 모식 너비의 중심
  wall(0, -2, 19.5, -2, { doors: northDoors });   // 북쪽 벽 (533~530 문)
  wall(0, 2, 19.5, 2, { doors: southDoors });     // 남쪽 벽 (538A~534 문 — v02: 7실)
  wall(-10.5, 2, 0, 2);                           // 접합부 남쪽 벽 + 538B 남벽 (서쪽으로 연장 — v3 기준)
  // 접합부 북쪽 벽 (z=-2) — 2026-11-10 알돌 확인: [서] 보행로 입구 (2.3m) — 사물함 (2.7m 실벽) — 계단복도 입구 (2.5m) [동]. 사진 103 + 5층 피난계획도 대조.
  wall(-8, -2, 0, -2, { doors: [{ at: -6.85, w: 2.3 }, { at: -1.75, w: 2.5 }] });
  wall(-4.5, -2, -4.5, -30, { doors: [-28, -24, -20, -16, -8, -5].map(at => ({ at: at, w: 1.0 })) }); // 서쪽 복도(계단복도) 서쪽 벽 — v02: 서쪽 방 문 6개(563·566·567·570·540·539). 539 문은 소화전 패널(z -3.5)과 안 겹치게 z=-5에 둠. 2026-11-10 알돌 확인: 계단은 이 복도 안에 있다.
  // v02 수정 (보행로 입구 접근): x=-4.5 벽은 z=-2까지만 세운다. z -2..2 구간은 접합부 서쪽 확장부(공개 통로)라 벽이 없어야 보행로 입구(x -8..-5.7)에 닿는다.
  // 538B실은 접합부 서벽(x=-8) 안쪽 2.5 m 띠(x -10.5..-8)로 두고 문은 (-8, 0)에 둔다 — v3 도면이 538B를 6 m 깊이·문 (-4.5, 0)으로 그린 것과 어긋나나,
  // 그대로 두면 보행로 입구가 538B실 안에 갇혀 공개 통로에서 닿지 않는다. 538B 깊이·문 위치는 현장 미확인(모식)으로 검증 메모에 기록한다.
  // 서쪽 복도 동쪽 벽 — v02: 실벽 + 동쪽 방(565·569) 문 2개. v01의 "동벽 연속 창(통창)"은 삭제 — 피난계획도 사진 기준 동쪽도 방이다.
  wall(-0.5, -2, -0.5, -30, { doors: [{ at: -24, w: 1.0 }, { at: -14.5, w: 1.0 }] });
  // 동쪽 방(565·569) 칸막이 + 569 남벽 (569 남벽 x -0.5..5.5는 533호 북벽과 겹치는 구간이 있어 북쪽 방 외벽은 x 5.5부터 그린다 — 위 참조)
  wall(-0.5, -18, 5.5, -18); // 565 | 569 칸막이 (경계 z=-18은 계획도 비율 기준 모식)
  wall(-0.5, -11, 5.5, -11); // 569 남벽 (533호 북벽 겸함)
  // 동쪽 방(565·569) 동벽 (x=5.5) — 안뜰을 보는 창. 방은 닫혀 있어 복도에서는 안 보이지만, 모형상 창을 둔다 (안뜰은 buildCourtyard).
  wall(5.5, -30, 5.5, -11, { y0: 0, h: 1.0 });      // 창턱
  wall(5.5, -30, 5.5, -11, { y0: 2.4, h: 0.3 });    // 창 상단
  for (let z = -28; z >= -13; z -= 3) box(5.5, 1.7, z, 0.12, 1.4, 0.12, matWall, null); // 창살
  box(5.5, 1.7, -20.5, 0.06, 1.4, 19, matGlass, null); // 유리 (565·569 창, 1장)
  wall(0, -11, 0, -2); // 533호 서쪽 벽 — 없으면 복도 서쪽 끝에 0.5m 틈새 포켓이 생긴다
  // 틈새 포켓 남쪽 입구(x -0.5..0, z=-2)는 접합부 북쪽 벽(wall(-8,-2,0,-2))의 실벽 구간이 봉합한다 — 별도 wall()을 세우면 중복된다.

  // ---- 방 칸막이 ----
  for (const r of NORTH_ROOMS.slice(1)) wall(r.x0, -11, r.x0, -2); // 북쪽 줄 — v03.0: 도면 비율
  for (const px of [3.25, 6.11, 8.45, 10.79, 13.39, 16.25]) wall(px, 2, px, 11); // 남쪽 줄 — v02: 7실, 구역도 비율 기준 모식 (538A 3.25 / 537 2.86 / 536C 2.34 / 536B 2.34 / 536A 2.60 / 535 2.86 / 534 3.25)
  for (const pz of [-26, -22, -18, -14, -10, -6]) wall(-10.5, pz, -4.5, pz); // 서쪽 복도 — v02: 563|566|567|570|void|540|539 칸막이 6개 (4.0 m 모식)
  wall(-10.5, -2, -8, -2); // 539|538B 칸막이 (z=-2) — 보행로 입구(x -8..-5.7)를 막지 않게 보행로 서쪽(x=-8)까지만 세운다. x -8..-4.5 구간은 접합부 서쪽 확장부(공개)라 칸막이가 없다.

  // ---- 보행로 (x -8..-4.5, z -5..-2) — 2026-11-10 알돌 확인: 계단실로 쓰던 방은 사실 보행로(계단 없이 서쪽으로 이어지는 길)다. ----
  // 서쪽 벽에 남녀 화장실 문 2개 (알돌 2026-11-09: 왼쪽 길에 남녀 화장실이 있다). 화장실 실내는 미확인이라 문은 닫힘.
  wall(-8, -5, -8, -2, { doors: [{ at: -3.2, w: 1.0 }, { at: -4.2, w: 1.0 }] });
  wall(-8, -5, -4.5, -5); // 보행로 북쪽 끝벽 (북쪽은 미확인 구역 — 길은 서쪽으로 이어진다고 하나 이 월드 범위 밖이다)
  // 보행로 동쪽 벽은 서쪽 복도 서쪽 벽(x=-4.5, z -30..-2)의 남쪽 끝이라 따로 세우지 않는다.
  addDoor(-8, -3.2, 'E', '남자 화장실', infoFor('남자 화장실', '보행로 서쪽 벽의 남자 화장실. 2026-11-09 알돌: 왼쪽 길에 남녀 화장실이 있다. 실내는 미확인이라 문은 닫힘.'));
  addDoor(-8, -4.2, 'E', '여자 화장실', infoFor('여자 화장실', '보행로 서쪽 벽의 여자 화장실. 2026-11-09 알돌: 왼쪽 길에 남녀 화장실이 있다. 실내는 미확인이라 문은 닫힘.'));
  // ---- 계단 (서쪽 복도 = 계단복도, 남쪽 끝) — 2026-11-10 알돌 확인: 계단은 서쪽 복도 안에 있다. 보행로에 있던 계단을 여기로 옮겼다. ----
  // 계단 GLB를 복도 동쪽 벽(x=-0.5)에 붙인다 (동쪽 끝 x=-0.5, 폭 2.8m → 중심 x=-1.9). 서쪽 통로 1.2m (x -4.5..-3.3)로 복도를 지나간다.
  // 10단 (사진 104 기준): 단너비 0.25m, 단높이 0.17m. GLB 중심 z=STAIR_Z-1, scale.z=-1 → 단 i 월드 Z 중심 = STAIR_Z - 0.125 - i*0.25.
  // flight 중심 x −0.8/+0.8 (폭 1.2m). GLB 중심 x=-1.9 → 상행(서쪽 flight) 월드 X −3.3..−2.1, 하행(동쪽 flight) −1.7..−0.5.
  // v03.0: 계단을 북쪽으로 옮겨 입구에 자리가 생겼으므로 0·1단에도 콜라이더를 둔다 — 발이 단에 파묻히던 문제와, 구멍 앞에 따로 세웠던 보이지 않는 벽이 함께 없어진다.
  for (let i = 0; i < 10; i++) {
    addCollider(-3.3, -2.1, STAIR_Z - 0.25 - i * 0.25, STAIR_Z - i * 0.25); // 올라가는 단 (서쪽 flight, 폭 1.2m)
    addCollider(-1.7, -0.5, STAIR_Z - 0.25 - i * 0.25, STAIR_Z - i * 0.25); // 내려가는 단 (동쪽 flight, 폭 1.2m)
  }
  // 계단실 세트 — 블렌더 GLB (계단·옆판·손스침대·난간살·책상·경사 천장 포함).
  // GLB 좌표(Blender +Y=남쪽)를 월드 좌표에 맞추기 위해 Z를 뒤집는다 (scale.z=-1; Three.js가 음의 행렬식의 앞면을 뒤집어 정상 렌더링).
  loadGLB(GLB_B64.stairwell, (obj) => {
    obj.position.set(-1.9, 0, STAIR_Z - 1); obj.scale.z = -1;
    makeGLBPickable(obj, infoFor('계단 (서쪽 복도 남쪽 끝)', '위·아래층으로 이어지는 계단. 현장 사진 기준: 반층당 10단, 소화전(추정), 경사 천장. 이 월드에서는 5층만 구현돼 계단을 오르내릴 수 없다. 2026-11-10 알돌 확인: 계단은 서쪽 복도(계단복도) 안에 있다.'));
    scene.add(obj);
  });
  // ---- 계단복도 디테일 추가 (2026-11-09 반층참 사진 기준, v01 패치 3) ----
  // ① 단코 논슬립 띠 — 각 단 앞쪽(남쪽) 모서리 위 얇은 금속 띠 (사진: 회색 콘크리트 단 + 단코 얇은 금속 띠). 10단, 폭 1.2m. 중심 x 상행(서쪽) −2.7 / 하행(동쪽) −1.1 (계단복도 위치).
  for (let i = 2; i < 10; i++) { // v02.1: 0·1단 띠 제거 — 0·1단은 콜라이더가 없어 플레이어가 밟고 지나가는데 금속 띠만 남아 있으면 발밑 클리핑이 보인다 (시각 메쉬와 콜라이더 정합). GLB 계단 본체의 0·1단은 별도 메시라 못 지워 잔여 클리핑은 검증 메모 참조.
    box(-2.7, 0.17 * (i + 1) + 0.006, STAIR_Z - i * 0.25 - 0.04, 1.2, 0.012, 0.06, matMetal, null); // 올라가는 단 (서쪽 flight)
    box(-1.1, -0.17 * i + 0.006, STAIR_Z - i * 0.25 - 0.04, 1.2, 0.012, 0.06, matMetal, null); // 내려가는 단 (동쪽 flight)
  }
  // ③ 계단복도 벽 흰 박스 — 서쪽 벽 높은 곳, 화재경보·비상등 추정 (사진 좌상단 작은 흰 박스). 계단복도 서쪽 벽면(x=-4.4)에서 0.03m 띄움.
  box(-4.37, 2.2, -4.5, 0.08, 0.2, 0.15, matWhite, infoFor('계단복도 흰 박스', '계단복도 서쪽 벽 높은 곳의 작은 흰 박스. 반층참 사진 기준 — 화재경보·비상등으로 추정되며, 용도는 미확인이다.'));
  // 검은 간판 제거 (2026-11-09 알돌 현장 확인: 실제 접합부·복도에는 검은 간판이 없다).
  // 계단실은 열린 개구부 + 민트색 내부로, 서쪽 복도는 565~570호 문패로 알아본다.

  // ---- 계단·승강기 void (570과 540 사이 서쪽, x -10.5..-4.5, z -14..-10) — 피난계획도 X 표시 ----
  // v01의 보행로 북쪽·서쪽 미확인 구역 블록 3개는 삭제 — v3에서 그 자리는 539실 + 보행로로 그려진다.
  // void는 문 없는 샤프트 코어(실체 미확인)라 회색 솔리드 블록으로 막아 두었다. 복도에서는 벽 뒤라 안 보인다.
  const voidBlock = new Mesh(geoBox, matFogSolid);
  voidBlock.scale.set(6, WALL_H, 4); voidBlock.position.set(-7.5, WALL_H / 2, -12);
  voidBlock.userData.info = infoFor('계단·승강기 void (미확인)', '피난계획도(2017)의 X 표시 구역 — 570호와 540호 사이 서쪽. 계단·승강기 코어로 추정되나 실체는 미확인이다. 이 월드에서는 들어갈 수 없는 샤프트로 막아 두었다.');
  pickables.push(voidBlock); scene.add(voidBlock);
  addCollider(-10.5, -4.5, -14, -10);
  floorMaps.push({ x: -10.5, z: -14, w: 6, d: 4, fog: true, label: 'void' });

  // ---- 문 (닫힘) + 문패 ----
  const northRooms = NORTH_ROOMS.map(r => [r.key, r.door]);
  for (const [key, x] of northRooms) {
    if (key === '530') {
      // 530호 문 — 블렌더 GLB (파란 문패 "5남 530" 3D 글씨 포함). 박스 문 대신 GLB.
      // 문패가 문 위 2.35m, 인방(문 틈 위 벽, z -2.1..-1.9) 앞에 와야 보여서 문 전체를 복도 쪽으로 0.1m 내민다 (z=-1.9).
      // 안 그러면 문패가 인방 안에 숨어 흰 벽만 보인다 (브라우저 검증에서 확인됨).
      addCollider(x - DOOR_W / 2, x + DOOR_W / 2, -2 - 0.1, -2 + 0.1); // 문 통과 차단 (addDoor와 동일, 벽과 같은 면)
      loadGLB(GLB_B64.door, (obj) => {
        obj.position.set(x, 0, -1.9); obj.rotation.y = Math.PI; // 앞면(-Z)이 남쪽(+Z, 복도 쪽)을 향하게
        makeGLBPickable(obj, roomInfo(key));
        scene.add(obj);
      });
    } else {
      const _d532 = addDoor(x, -2, 'S', '5남 ' + key, roomInfo(key));
      if (key === '532') door532Mesh = _d532; // 게임 v02.3: 532호 문 열기용 핸들
    }
  }
  const southRooms = [['538A', 1.625], ['537', 4.68], ['536C', 7.28], ['536B', 9.62], ['536A', 12.09], ['535', 14.82], ['534', 17.875]]; // v02: 남쪽 행 7실 문 (모식 너비 중심)
  for (const [key, x] of southRooms) addDoor(x, 2, 'N', '5남 ' + key, roomInfo(key));
  const armRooms = [['563', -28, '563'], ['566', -24, '566'], ['567', -20, '567'], ['570', -16, '570'], ['540', -8, '540'], ['539', -5, '539']]; // v02: 서쪽(바깥) 방 문 6개 — 565·569는 동쪽 벽으로 이동, 538B는 접합부 서벽(x=-8) 문으로 이동
  for (const [key, z, plate] of armRooms) addDoor(-4.5, z, 'E', plate, roomInfo(key));
  addDoor(-8, 0, 'E', '538B', roomInfo('538B')); // 538B 문 — 접합부 서벽. v02 수정: 보행로 입구 접근을 위해 538B를 x=-8 안쪽 2.5 m 띠로 두어 문을 여기로 옮겼다 (v3 도면의 (-4.5, 0) 문 위치와 어긋남 — 모식, 검증 메모 참조).
  const eastRooms = [['565', -24, '5서 565'], ['569', -14.5, '569']]; // v02: 동쪽(안뜰 쪽) 방 문 2개
  for (const [key, z, plate] of eastRooms) addDoor(-0.5, z, 'W', plate, roomInfo(key));

  // ---- 복도 끝 이중문 (닫힘) ----
  // v03.0: 방화문 부속. 복도 사진은 530호 바로 동쪽의 열린 방화문을 지나 서쪽을 보고 찍은 것이라, 게임의 동쪽 출구 문이 그 방화문 자리다.
  // 안내문은 남쪽 문짝에 붙어 있다. 문이 열리면 문짝이 벽 속으로 밀려 들어가므로, 붙은 것들은 exitDoorParts에 모아 함께 감춘다.
  function dressFireDoor(x, info) {
    const face = x - 0.05, add = (m, side) => { exitDoorParts.push({ mesh: m, side }); return m; };
    for (const side of [-1, 1]) {
      add(box(face - 0.03, 2.06, side * 0.72, 0.07, 0.08, 0.26, matMetal, info), side);  // 도어클로저 몸통
      add(box(face - 0.05, 2.12, side * 0.5, 0.025, 0.02, 0.34, matMetal, info), side);  // 도어클로저 팔
      add(box(face - 0.03, 1.02, side * 0.1, 0.06, 0.05, 0.1, matMetal, info), side);    // 손잡이
      box(x - 0.12, 1.1, side * 1.03, 0.05, 2.2, 0.07, matDoorGrey, null);               // 문틀 (벽에 고정)
    }
    box(x - 0.12, 2.23, 0, 0.05, 0.07, 2.13, matDoorGrey, null);
    const sign = (y, w, h, lines, opt) => add(flatPanel(face - 0.005, y, 0.5, w, h, makeSignTexture(lines, opt), 'W', info), 1);
    sign(1.78, 0.5, 0.156, [{ text: '소방시설 연동형', size: 34 }, { text: '자동폐쇄 방화문', size: 52, bold: true, color: '#8C1D18' }], { bg: '#F2C200' });
    sign(1.28, 0.5, 0.156, [{ text: '강의실 안내', size: 42, bold: true }, { text: '(남) 532호 / 533호', size: 42, bold: true, color: '#C0392B' }]);
    placedProps.push({ name: 'fireDoor', x, z: 0 });
  }
  function doubleDoor(x, z, horiz, title, body) {
    const info = infoFor(title, body);
    if (horiz) {
      const d1 = new Mesh(geoBox, matDoor); d1.scale.set(1.0, 2.2, 0.08); d1.position.set(x - 0.5, 1.1, z);
      const d2 = new Mesh(geoBox, matDoor); d2.scale.set(1.0, 2.2, 0.08); d2.position.set(x + 0.5, 1.1, z);
      d1.userData.info = info; d2.userData.info = info; pickables.push(d1, d2);
      scene.add(d1, d2);
      addCollider(x - 1, x + 1, z - 0.1, z + 0.1);
      const li = new Mesh(geoBox, matWall); li.scale.set(2.0, 0.5, 0.2); li.position.set(x, 2.45, z); scene.add(li); // 인방 (2.2~2.7m)
    } else {
      const leaf = x === 19.5 ? matFireDoor : matDoor; // v03.0: 동쪽 끝 문은 회색 방화문
      const d1 = new Mesh(geoBox, leaf); d1.scale.set(0.08, 2.2, 1.0); d1.position.set(x, 1.1, z - 0.5);
      const d2 = new Mesh(geoBox, leaf); d2.scale.set(0.08, 2.2, 1.0); d2.position.set(x, 1.1, z + 0.5);
      d1.userData.info = info; d2.userData.info = info; pickables.push(d1, d2);
      scene.add(d1, d2);
      addCollider(x - 0.1, x + 0.1, z - 1, z + 1);
      if (x === 19.5) { exitDoorMeshes.push(d1, d2); exitColliderIndex = colliders.length - 1; dressFireDoor(x, info); } // 게임 v02.1: 출구 문 기록
      const li = new Mesh(geoBox, matWall); li.scale.set(0.2, 0.5, 2.0); li.position.set(x, 2.45, z); scene.add(li); // 인방 (2.2~2.7m)
    }
  }
  doubleDoor(19.5, 0, false, '중앙 구간 연결부 — 방화문 (닫힘)', '530호 옆에서 복도를 가로지르는 자동폐쇄 방화문. 5층 남쪽 복도 사진과 피난계획도 기준. 5층 중앙 구간(570·566A·566B·562C·562B·562A·561·557·554·551 / 521·517·515·500·509·505·504·503·501 방면)으로 이어지는 문. 이 월드 범위 밖이라 닫혀 있다 — 다음 버전에서 구현. (570·501·503·504·505호는 서쪽 구간·서쪽 복도에도 같은 번호가 있다 — 피난계획도상 중복 표기.)');
  doubleDoor(-2.5, -30, true, '북쪽 날개 방면 (닫힘)', '5서·5북 복도 방면으로 이어지는 문. 이 월드 범위 밖이라 닫혀 있다.');

  // ---- 접합부: 사물함·피난계획도·전기 패널·CCTV ----
  // 사물함 3동 — 블렌더 GLB (작은칸 격자: 3연동 x 3열 x 4단 = 36개 작은 문, 접합부 사진 크롭 판독 기준).
  // 이전 키 큰 문 3장 모델은 사진 오독이라 교체했다 (2026-11-09 알돌 현장 확인).
  // 검은 '사물함' 간판은 실제에 없어 제거했다.
  // 2026-11-10 알돌 확인: 사물함은 보행로와 계단복도 사이, 접합부 북쪽 벽에 붙어 있다. 사진 103 + 5층 피난계획도 대조.
  // 북쪽 벽(z=-2) 앞, x -5.7..-3.0 (폭 2.7m, 중심 x=-4.35), 앞면이 남쪽(+Z, 접합부 쪽)을 향하게 (rotation.y=PI).
  // 사물함 깊이 0.5m → z -2..-1.5, 중심 z=-1.75.
  loadGLB(GLB_B64.locker, (obj) => {
    obj.position.set(-4.35, 0, -1.75); obj.rotation.y = Math.PI; // 앞면(-Z)이 남쪽(+Z, 접합부 쪽)을 향하게
    makeGLBPickable(obj, infoFor('사물함 3동', '보행로와 계단복도 사이, 접합부 북쪽 벽의 회색 사물함 3동. 2026-11-09 접합부 사진 기준 — 블렌더 모델 (3연동, 각 3열 x 4단 = 작은 문 36개·환기구·자물쇠·명판 포함).'));
    scene.add(obj);
  });
  addCollider(-5.7, -3.0, -2, -1.5); // GLB 실측(폭 2.70m, 깊이 0.5m)에 맞춤 — 북쪽 벽(z=-2)에 붙음
  // 금속 문 — 계단복도 안쪽 서쪽 벽의 스테인리스 금속 문 (사진 103 크롭 기준: 열린 입구로 들여다보면 왼쪽 벽의 금속 문).
  // 2026-11-10 알돌 확인: 승강기가 아니다. 알돌 추정으로는 소화전(소화전함)이다. 용도는 추정이라 '소화전 (추정)'으로 표기한다.
  // 계단복도 서쪽 벽면(x=-4.4)에서 0.03m 띄움 — 벽 안에 파묻히지 않게.
  const elDoor = new Mesh(geoBox, matMetal);
  elDoor.scale.set(1.0, 2.1, 0.06); elDoor.position.set(-4.37, 1.05, -3.5); elDoor.rotation.y = Math.PI / 2; // 서쪽 벽에 붙여 동쪽(계단복도 안쪽)을 향하게
  elDoor.userData.info = infoFor('소화전 (추정)', '계단복도 안쪽 서쪽 벽의 스테인리스 금속 문. 소화전함으로 추정 (2026-11-10 알돌). 승강기가 아니다. 접합부 사진(103) 기준.');
  pickables.push(elDoor); scene.add(elDoor);
  // 계단복도 입구 금속 프레임 — 실제는 문짝 없는 열린 개구부 + 금속 프레임 (사진 103 기준).
  // 개구부(x -3.0..-0.5, z=-2) 좌우 기둥을 얇은 금속으로 표시한다 (인방은 wall()이 만든다).
  box(-2.98, 1.05, -1.93, 0.06, 2.1, 0.14, matMetal, null); // 입구 서쪽 기둥
  box(-0.52, 1.05, -1.93, 0.06, 2.1, 0.14, matMetal, null); // 입구 동쪽 기둥
  // 피난계획도 게시판 (접합부 남쪽 벽)
  flatPanel(-4, 1.6, 1.86, 1.3, 0.98, makeEscapePlanTexture(), 'N', infoFor('5층 피난계획도', '시설안전팀 2017.03.06, 5남관 5층. 현위치는 서쪽 끝 접합부(533·570·539 근처). 집합지점은 중앙정원.'));
  // 전기 패널 + CCTV
  box(-6.5, 1.5, 1.9, 0.4, 0.6, 0.08, matDark, infoFor('전기 패널', '접합부 벽의 전기 패널. 2026-11-09 접합부 사진 기준.'));
  const cctv = new Mesh(new BoxGeometry(0.18, 0.12, 0.18), matDark);
  cctv.position.set(-4, 2.55, 0.5); scene.add(cctv);

  // ---- 복도 디테일 (현장 사진 기준) ----
  // 게시판 (530호 옆 북쪽 벽, 초록색)
  const board = new Mesh(new PlaneGeometry(1.4, 0.95), new MeshBasicMaterial({ map: makeBoardTexture() }));
  board.position.set(17.23, 1.6, -1.86); scene.add(board); // v03.0: 531호 문과 530호 문 사이 (복도 사진과 같은 순서)
  board.userData.info = infoFor('복도 게시판', '530호 옆 초록색 게시판. "가을 문화제" 등 가상 포스터 — 실제 공지 문구는 쓰지 않는다. 게시판 자체는 2026-11-09 복도 사진 기준.');
  pickables.push(board);
  // 538B 배너 — v03.0: 접합부 서쪽 벽 앞에 세운 거치 배너 (접합부 사진: 문 왼쪽 바닥에 서 있다). 전에는 537호 문과 겹쳤다.
  const banner = new Mesh(new PlaneGeometry(0.6, 1.68), new MeshBasicMaterial({ map: makeBannerTexture(), transparent: true, color: 0x9A9A9A }));
  banner.position.set(-7.7, 0.93, 1.25); banner.rotation.y = Math.PI / 2;
  banner.userData.info = infoFor('538B호 — 어학상담실 배너', '바닥에 세워 둔 배너. 2026-11-09 접합부 사진에서 서쪽 벽 문의 왼쪽에 서 있다. 사진 속 문의 번호는 흐려서 확정하지 못했다.');
  pickables.push(banner); scene.add(banner);
  box(-7.73, 0.9, 1.25, 0.02, 1.74, 0.03, matDark, null); box(-7.72, 0.02, 1.25, 0.34, 0.03, 0.5, matDark, null); // 지지대·받침
  addCollider(-7.9, -7.6, 0.95, 1.55);
  placedProps.push({ name: 'banner538B', x: -7.7, z: 1.25 });
  // 방화문과 안내문은 복도 동쪽 끝 문으로 옮겼다 (dressFireDoor). 전에는 538A호 문과 겹친 벽 패널이었다.

  // ---- 걸레받이 (검은색, 복도 벽 하단 — 벽면에서 0.03m 띄움) ----
  box(9.75, 0.075, -1.87, 19.5, 0.15, 0.04, matBase, null);
  box(9.75, 0.075, 1.87, 19.5, 0.15, 0.04, matBase, null);
  box(-4, 0.075, -1.87, 8, 0.15, 0.04, matBase, null);
  box(-4, 0.075, 1.87, 8, 0.15, 0.04, matBase, null);
  box(-4.37, 0.075, -16, 0.04, 0.15, 28, matBase, null);
  box(-0.63, 0.075, -16, 0.04, 0.15, 28, matBase, null);

  // ---- 형광등 + 조명 ----
  function tube(x, z) {
    const t = new Mesh(geoBox, matTube);
    t.scale.set(1.2, 0.05, 0.15); t.position.set(x, WALL_H - 0.05, z);
    scene.add(t);
  }
  for (let x = 1.5; x <= 19; x += 3) tube(x, 0);
  tube(-4, 0);
  for (let z = -5; z >= -29; z -= 3) tube(-2.5, z);
  tube(-6.25, -3.5); // 보행로 형광등
  // v03.0: 복도 점광원 6개(pl1~pl6)를 지웠다. v02.6부터 장면에 넣는 코드가 주석 뒤에 붙어 한 번도 켜진 적이 없었다.
  // 알돌 결정(2026-12-23): 어두운 복도를 유지한다. 주 광원은 손전등이고, 복도 끝에 빨간 비상등(exitRedLight)만 있다.

  // ---- 미니맵 기록 ----
  floorMaps.push({ x: -8, z: -2, w: 27.5, d: 4, fog: false, label: '남쪽 복도' });
  floorMaps.push({ x: -4.5, z: -30, w: 4, d: 28, fog: false, label: '서쪽 복도 (계단)' });
  floorMaps.push({ x: -8, z: -5, w: 3.5, d: 3, fog: false, label: '보행로' });
  const nRooms = NORTH_ROOMS.map(r => [r.key, r.x0, -11, r.x1 - r.x0, 9]);
  for (const r of nRooms) floorMaps.push({ x: r[1], z: r[2], w: r[3], d: r[4], fog: false, label: r[0] });
  const sRooms = [['538A', 0, 3.25], ['537', 3.25, 2.86], ['536C', 6.11, 2.34], ['536B', 8.45, 2.34], ['536A', 10.79, 2.6], ['535', 13.39, 2.86], ['534', 16.25, 3.25]];
  for (const r of sRooms) floorMaps.push({ x: r[1], z: 2, w: r[2], d: 9, fog: false, label: r[0] });
  const aRooms = [['563', -30, 4, 6], ['566', -26, 4, 6], ['567', -22, 4, 6], ['570', -18, 4, 6], ['540', -10, 4, 6], ['539', -6, 4, 6], ['538B', -2, 4, 2.5]]; // v02: 538B는 접합부 서벽 안쪽 2.5 m 띠 (보행로 입구 접근 확보 — 모식)
  for (const r of aRooms) {
    if (r[0] === '539') {
      // v02.1: 539호 미니맵 rect를 보행로(x -8..-4.5, z -5..-2)와 겹치지 않게 두 조각으로 나눈다 — 서쪽 띠(라벨, 세로로) + 북쪽 띠(라벨 없음). 월드 벽·문은 그대로, 미니맵 표기만 수정.
      // 가로 '539'(약 3.0m)는 서쪽 띠(2.5m)에 안 들어가 보행로 쪽으로 삐져나오므로 세로 라벨(lv)로 그린다 — 띠(캔버스 13.9×22.2px)에 세로 글자(약 9×17px)가 온전히 들어간다.
      floorMaps.push({ x: -10.5, z: -6, w: 2.5, d: 4, fog: false, label: '539', lv: true });
      floorMaps.push({ x: -8, z: -6, w: 3.5, d: 1, fog: false, label: '' });
    } else {
      floorMaps.push({ x: -10.5, z: r[1], w: r[3], d: r[2], fog: false, label: r[0] });
    }
  }
  const eRooms = [['565', -30, 12], ['569', -18, 7]]; // v02: 동쪽 방 (565 z -30..-18, 569 z -18..-11)
  for (const r of eRooms) floorMaps.push({ x: -0.5, z: r[1], w: 6, d: r[2], fog: false, label: r[0] });
}

%%MODULES%%

// ================= 플레이어·조작·미니맵 =================
// 축 분리 충돌 이동: X 먼저, 막히면 X만 되돌리고 Z는 시도한다.
// (기존 최소 밀어내기 방식은 두 콜라이더 사이 좁은 틈(계단복도 서쪽 1.2m 통로 등)에서 끼임을 만들었다)
function collideMove(px, pz, dx, dz) {
  const r = 0.35;
  const clampX = x => Math.max(BOUNDS.x0 + r, Math.min(BOUNDS.x1 - r, x));
  const clampZ = z => Math.max(BOUNDS.z0 + r, Math.min(BOUNDS.z1 - r, z));
  const overlaps = (x, z, c) => x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1;
  let nx = clampX(px + dx), nz = clampZ(pz + dz);
  // 이미 겹쳐 있던 콜라이더는 무시하고(빠져나올 수 있게), 새로 겹치는 경우만 막는다
  for (const c of colliders) { if (overlaps(nx, pz, c) && !overlaps(px, pz, c)) { nx = px; break; } }
  for (const c of colliders) { if (overlaps(nx, nz, c) && !overlaps(nx, pz, c)) { nz = pz; break; } }
  return { x: nx, z: nz };
}

function drawMinimap() {
  const cv = document.getElementById('minimap');
  if (!cv) return;
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(12,16,14,0.85)'; g.fillRect(0, 0, W, H);
  if (!floorMaps.length) return;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const r of floorMaps) { x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x + r.w); z0 = Math.min(z0, r.z); z1 = Math.max(z1, r.z + r.d); }
  const TOP = 24; // 상단 제목 막대 높이 — 570호 라벨이 제목에 잘리지 않게 지도를 아래로 내린다
  const sc = Math.min((W - 16) / (x1 - x0), (H - TOP - 8) / (z1 - z0));
  const ox = (W - (x1 - x0) * sc) / 2, oz = TOP + (H - TOP - 8 - (z1 - z0) * sc) / 2;
  const X = x => ox + (x - x0) * sc, Z = z => oz + (z - z0) * sc;
  for (const r of floorMaps) {
    g.fillStyle = r.fog ? 'rgba(120,128,140,0.5)' : 'rgba(216,232,223,0.75)';
    g.fillRect(X(r.x), Z(r.z), Math.max(1, r.w * sc), Math.max(1, r.d * sc));
    if (!r.label) continue;
    const rw = r.w * sc, rd = r.d * sc;
    const cx = X(r.x) + rw / 2, cy = Z(r.z) + rd / 2;
    g.fillStyle = r.fog ? '#D5DDE8' : '#1A2420';
    g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (r.label.length * 5.5 <= rw - 2 && rd >= 10) {
      g.fillText(r.label, cx, cy);
    } else if (r.lv || (rd >= 30 && rw >= 8)) { // v02.1: lv가 있으면 세로 라벨로 그린다 (539호 서쪽 띠 — 가로로는 띠를 넘어 보행로에 닿는다)
      // 좁고 긴 방(남쪽 줄·서쪽 복도)은 세로 글씨
      g.save(); g.translate(cx, cy); g.rotate(-Math.PI / 2);
      g.fillText(r.label, 0, 0);
      g.restore();
    }
  }
  const px = X(playerState.x), pz = Z(playerState.z);
  g.save(); g.translate(px, pz); g.rotate(-playerState.yaw);
  g.fillStyle = '#FFD34D';
  g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(-7, 8); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = 'rgba(12,16,14,0.85)';
  g.fillRect(4, 4, 112, 16);
  g.fillStyle = '#D8E8DF'; g.font = '11px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('5층 남서쪽 · 북쪽 ↑', 8, 12);
}

function showInfo(info) {
  const p = document.getElementById('infoPanel');
  document.getElementById('infoTitle').textContent = info.title;
  document.getElementById('infoBody').textContent = info.body;
  p.classList.add('show');
  if (isMobileDevice()) document.getElementById('gameMessage').style.display = 'none'; // v03.1: 휴대폰에서는 팝업을 한 번에 하나만 — 나중 것이 남는다
}
let lastHideAt = 0;
function hideInfo() { document.getElementById('infoPanel').classList.remove('show'); lastHideAt = performance.now(); }

function pickAt(clientX, clientY) {
  if (performance.now() - lastHideAt < 350) return; // X 닫기 직후의 더블클릭이 캔버스를 눌러 패널을 다시 여는 것 방지
  const r = renderer.domElement.getBoundingClientRect();
  const nx = ((clientX - r.left) / r.width) * 2 - 1;
  const ny = -((clientY - r.top) / r.height) * 2 + 1;
  const ray = new Raycaster();
  ray.setFromCamera({ x: nx, y: ny }, camera);
  const hits = ray.intersectObjects(pickables, false);
  if (hits.length && hits[0].object.userData.info) showInfo(hits[0].object.userData.info);
  else hideInfo();
}

function isMobileDevice() { return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0); }

function initWorld() {
  renderer = new WebGLRenderer({ antialias: true });
  applyPixelFilter(); // 게임 v02.7: 픽셀 필터 기본 ON (낮은 해상도 렌더 → nearest 확대)
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.getElementById('app').appendChild(renderer.domElement);

  scene = new Scene();
  scene.background = new Color(0x07080C); // 게임 v02.6: 밤의 어두운 복도 (시안 분위기)
  scene.fog = new Fog(0x07080C, 30, 120);
  camera = new PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.rotation.order = 'YXZ';
  frameClock = new Clock();

  scene.add(new HemisphereLight(0xFFFFFF, 0x8A8F7A, 0.14)); // 게임 v02.6: 0.55→0.14 — 손전등이 주 광원
  // 건물 아래 빈틈 방지용 바닥 — 내려가는 단(최저 -0.9m)보다 아래에 둬서 계단복도 개구부로 단이 보이게 한다
  // v02.9: 창에서 5층 아래 안뜰이 내려다보여야 해서, 안뜰(x > 5.5, z < -11) 위에는 밑판을 두지 않는다.
  const matBasePlate = new MeshStandardMaterial({ color: 0x3A3F3A, roughness: 1 });
  for (const [bx, bz, bw, bd] of [[5, 7, 60, 36], [-9.75, -28, 30.5, 34]]) {
    const base = new Mesh(new PlaneGeometry(bw, bd), matBasePlate);
    base.rotation.x = -Math.PI / 2; base.position.set(bx, -1.2, bz); scene.add(base);
  }

  buildWorld();
  buildCourtyard();
  buildEscapeGame(); // 게임 v02.1: 단서·열쇠 메쉬 + HUD 배선

  const flash = new SpotLight(0xFFE8B0, FLASH_INTENSITY, 30, 0.55, 0.45, 1.2); // 게임 v02.6: 기본 켜짐(80), 거리 30 — 주 광원
  flash.position.set(0, 0, 0);
  camera.add(flash);
  scene.add(camera);
  window.__flash = flash;

  bindControls();
  window.addEventListener('resize', onResize);
  drawMinimap();
  tick();
}

// ---- 게임 v02.7: 픽셀 필터 ----
// 화면을 낮은 해상도(1/PIXEL_FACTOR)로 렌더링한 뒤 CSS nearest 확대로 도트 질감을 낸다.
// DOM HUD(배터리·체력·REC)는 영향 안 받음. P키 또는 픽셀 필터 버튼으로 토글.
function applyPixelFilter() {
  const cv = renderer.domElement;
  if (pixelFilterOn) {
    renderer.setPixelRatio(1);
    renderer.setSize(Math.max(2, Math.floor(window.innerWidth / PIXEL_FACTOR)), Math.max(2, Math.floor(window.innerHeight / PIXEL_FACTOR)), false);
    cv.style.width = window.innerWidth + 'px'; cv.style.height = window.innerHeight + 'px';
    cv.style.imageRendering = 'pixelated';
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileDevice() ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    cv.style.imageRendering = '';
  }
}
function togglePixelFilter() {
  pixelFilterOn = !pixelFilterOn;
  applyPixelFilter();
  const b = document.getElementById('btnPixel'); if (b) b.classList.toggle('active', pixelFilterOn);
  showGameMessage(pixelFilterOn ? '픽셀 필터 켜짐 — 도트 질감으로 보인다.' : '픽셀 필터 꺼짐 — 선명한 화면으로 보인다.');
}
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  applyPixelFilter(); // 게임 v02.7: 리사이즈도 픽셀 필터 경유
}

function bindControls() {
  const cv = renderer.domElement;
  window.addEventListener('keydown', e => {
    keysDown[e.code] = true;
    if (e.code === 'KeyF') toggleFlash();
    if (e.code === 'KeyE') tryInteract(); // 게임 v02.1: E 조사
    if (e.code === 'KeyM') toggleMap();
    if (e.code === 'KeyP') togglePixelFilter(); // 게임 v02.7: 픽셀 필터 토글
    if (e.code === 'KeyQ') runAutoQA();
    if (e.code === 'Escape') hideInfo();
  });
  window.addEventListener('keyup', e => { keysDown[e.code] = false; });
  let dragging = false, lastX = 0, lastY = 0, moved = 0, downAt = 0;
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') return;
    dragging = true; moved = 0; downAt = performance.now(); lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointermove', e => {
    if (!dragging || e.pointerType === 'touch') return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    playerState.yaw -= dx * 0.0032;
    playerState.pitch = Math.max(-1.45, Math.min(1.45, playerState.pitch - dy * 0.0032));
  });
  window.addEventListener('pointerup', e => {
    if (dragging && e.pointerType !== 'touch' && e.target === cv && moved < 6 && performance.now() - downAt < 400) pickAt(e.clientX, e.clientY);
    dragging = false;
  });
  let touchLook = null, touchLast = null, touchMoved = 0, touchStart = 0;
  cv.addEventListener('touchstart', e => {
    for (const t of e.changedTouches) {
      // 탭 pick은 캔버스 전역에서 동작해야 한다 (2026-11-10 BrowserStack 실기기 QA: 사물함이 화면 중앙·왼쪽에 있을 때 오른쪽 절반 조건 때문에 탭 5회 전부 pick이 안 됨).
      // 조이스틱·버튼은 별도 DOM 요소라 캔버스로 터치가 안 들어오므로, 여기서 절반 제한을 둘 필요가 없다.
      if (!touchLook) {
        touchLook = t.identifier; touchLast = { x: t.clientX, y: t.clientY }; touchMoved = 0; touchStart = performance.now();
      }
    }
  }, { passive: true });
  cv.addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchLook && touchLast) {
        const dx = t.clientX - touchLast.x, dy = t.clientY - touchLast.y;
        touchLast = { x: t.clientX, y: t.clientY }; touchMoved += Math.abs(dx) + Math.abs(dy);
        playerState.yaw -= dx * 0.0042;
        playerState.pitch = Math.max(-1.45, Math.min(1.45, playerState.pitch - dy * 0.0042));
      }
    }
  }, { passive: true });
  cv.addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchLook) {
        if (touchMoved < 8 && performance.now() - touchStart < 400) pickAt(t.clientX, t.clientY);
        touchLook = null; touchLast = null;
      }
    }
  }, { passive: true });
  const joy = document.getElementById('joy'), knob = document.getElementById('joyKnob');
  let joyId = null;
  const joyMove = t => {
    const r = joy.getBoundingClientRect();
    let dx = (t.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (t.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    joyState.dx = dx; joyState.dy = dy;
    knob.style.transform = 'translate(' + (dx * 40) + 'px,' + (dy * 40) + 'px)'; // 조이스틱 140px·노브 60px → 최대 이동 40px
  };
  joy.addEventListener('touchstart', e => { e.preventDefault(); joyId = e.changedTouches[0].identifier; joyState.active = true; joyMove(e.changedTouches[0]); }, { passive: false });
  joy.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === joyId) joyMove(t); }, { passive: false });
  const joyEnd = e => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; joyState.active = false; joyState.dx = 0; joyState.dy = 0; knob.style.transform = 'translate(0,0)'; } };
  joy.addEventListener('touchend', joyEnd); joy.addEventListener('touchcancel', joyEnd);
  document.getElementById('btnFlash').addEventListener('click', toggleFlash);
  document.getElementById('btnPixel').addEventListener('click', togglePixelFilter); // 게임 v02.7
  document.getElementById('btnQA').addEventListener('click', runAutoQA);
  document.getElementById('qaClose').addEventListener('click', hideQAGallery);
  document.getElementById('btnRun').addEventListener('click', function () {
    this.classList.toggle('active');
    this.dataset.on = this.classList.contains('active') ? '1' : '0';
  });
  document.getElementById('btnMap').addEventListener('click', toggleMap);
  document.getElementById('infoClose').addEventListener('click', e => { e.stopPropagation(); hideInfo(); });
  document.getElementById('startBtn').addEventListener('click', () => {
    document.getElementById('startOverlay').style.display = 'none';
    startEscapeGame(); // 게임 v02.1: 입장 = 게임 시작 (타이머 시작, 이동 허용)
  });
  if (isMobileDevice()) { document.getElementById('touchUI').style.display = 'block'; document.getElementById('sideBtns').classList.add('touch'); } // v03.0: 터치 배치 (버튼 오른쪽)
}

function toggleFlash() {
  if (!flashOn && survivalState.battery <= 0) { // 게임 v02.6: 배터리 0이면 손전등을 켤 수 없다
    showGameMessage('배터리가 없어 손전등을 켤 수 없다.'); beepGame(120, 0.2); return;
  }
  flashOn = !flashOn;
  window.__flash.intensity = flashOn ? FLASH_INTENSITY : 0;
  document.getElementById('btnFlash').classList.toggle('active', flashOn);
}
function toggleMap() {
  mapOpen = !mapOpen;
  document.getElementById('mapWrap').classList.toggle('show', mapOpen);
  document.getElementById('btnMap').classList.toggle('active', mapOpen);
  document.getElementById('infoPanel').classList.toggle('withMap', mapOpen);
  if (mapOpen) drawMinimap();
}

// ---- 자동 QA: 주요 지점 자동 촬영 (2026-11-10 알돌 요청) ----
// 각 지점에 카메라를 순간이동 → 렌더 → 캔버스 캡처. 주요 지점 10곳 (v02에서 09·10 추가).
// yaw: 0=북(-z), PI/2=서(-x), PI=남(+z). pitch: +면 위를 봄.
const QA_POINTS = [
  { name: '01 시작점 — 530호 앞 복도 (서쪽 보기)', x: 19, z: 0, yaw: Math.PI / 2, pitch: 0 },
  { name: '02 남쪽 복도 중앙 — 접합부 방향', x: 8, z: 0, yaw: Math.PI / 2, pitch: 0 },
  { name: '03 접합부 — 사물함 정면 (북쪽 벽)', x: -4.35, z: 0.5, yaw: 0, pitch: 0 },
  { name: '04 접합부 — 계단복도 입구 (안쪽 계단·소화전)', x: -1.75, z: 1, yaw: 0, pitch: 0 },
  { name: '05 계단복도 내부 — 계단 (서쪽 통로에서 동쪽 보기)', x: -3.9, z: -4.5, yaw: -Math.PI / 2, pitch: 0 },
  { name: '06 서쪽 복도 — 북쪽 보기 (서쪽 563·566·567·570 / 동쪽 565·569)', x: -2.5, z: -8, yaw: 0, pitch: 0 },
  { name: '07 530호 문 근접 — 파란 명판', x: 18.585, z: -0.6, yaw: 0, pitch: 0.25 },
  { name: '08 538B 배너 — 접합부 서쪽 벽', x: -5.8, z: 0.7, yaw: Math.PI / 2, pitch: 0 },
  { name: '09 서쪽 복도 동쪽 방 — 565호 문 (동쪽 보기)', x: -2.5, z: -24, yaw: -Math.PI / 2, pitch: 0 },
  { name: '10 접합부 — 538B 문 (서쪽 보기)', x: -2, z: 0, yaw: Math.PI / 2, pitch: 0 },
  { name: '11 532호 안 — 앞벽 (동쪽 보기)', x: 6.6, z: -2.75, yaw: -1.05, pitch: 0 },
  { name: '12 532호 창가 — 안뜰 (북쪽 보기)', x: 9.2, z: -10.5, yaw: -0.35, pitch: -0.15 },
  { name: '13 방화문 — 복도 동쪽 끝 (동쪽 보기)', x: 16.8, z: 0.3, yaw: -Math.PI / 2, pitch: 0 },
];
let qaRunning = false;

function qaStatus(text) {
  const el = document.getElementById('qaStatus');
  if (el) { el.textContent = text; el.style.display = text ? 'block' : 'none'; }
}

async function runAutoQA() {
  if (qaRunning) return;
  qaRunning = true;
  hideInfo();
  const saved = { x: playerState.x, z: playerState.z, yaw: playerState.yaw, pitch: playerState.pitch };
  const shots = [];
  for (let i = 0; i < QA_POINTS.length; i++) {
    const pt = QA_POINTS[i];
    qaStatus(`자동 QA 촬영 중… ${i + 1}/${QA_POINTS.length} — ${pt.name}`);
    playerState.x = pt.x; playerState.z = pt.z; playerState.yaw = pt.yaw; playerState.pitch = pt.pitch || 0;
    await new Promise(r => setTimeout(r, 600)); // 시점이 바뀐 뒤 몇 프레임 렌더되게 대기
    renderer.render(scene, camera); // 동기 렌더 후 바로 캡처 (preserveDrawingBuffer 없이도 동작)
    shots.push({ name: pt.name, url: renderer.domElement.toDataURL('image/png') });
  }
  // 원래 위치로 복귀
  playerState.x = saved.x; playerState.z = saved.z; playerState.yaw = saved.yaw; playerState.pitch = saved.pitch;
  qaRunning = false;
  qaStatus('');
  showQAGallery(shots);
}

function showQAGallery(shots) {
  const panel = document.getElementById('qaPanel');
  const grid = document.getElementById('qaGrid');
  grid.innerHTML = '';
  shots.forEach((s, i) => {
    const fig = document.createElement('figure');
    fig.className = 'qaShot';
    const img = document.createElement('img');
    img.src = s.url; img.alt = s.name;
    const cap = document.createElement('figcaption');
    cap.textContent = s.name;
    const dl = document.createElement('a');
    dl.href = s.url; dl.download = `qa-${String(i + 1).padStart(2, '0')}.png`;
    dl.textContent = '⬇ PNG 저장';
    fig.append(img, cap, dl);
    grid.appendChild(fig);
  });
  document.getElementById('qaCount').textContent = `자동 QA — 주요 지점 ${shots.length}곳 · ${new Date().toLocaleString('ko-KR')}`;
  panel.classList.add('show');
}

function hideQAGallery() { document.getElementById('qaPanel').classList.remove('show'); }

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(frameClock.getDelta(), 0.05);
  const runRequested = keysDown['ShiftLeft'] || keysDown['ShiftRight'] || document.getElementById('btnRun').dataset.on === '1' || (joyState.active && Math.hypot(joyState.dx, joyState.dy) > 0.85); // 모바일: 조이스틱을 끝까지 밀면 달리기
  let fwd = 0, strafe = 0;
  if (!qaRunning && gameState.started && !gameState.won && !gameState.lost) { // 게임 v02.1: 시작 전·승리 후 이동 불가. 자동 QA 촬영 중에도 이동 입력 무시. 게임 v02.4: 패배 후 이동 불가
    if (keysDown['KeyW'] || keysDown['ArrowUp']) fwd += 1;
    if (keysDown['KeyS'] || keysDown['ArrowDown']) fwd -= 1;
    if (keysDown['KeyA'] || keysDown['ArrowLeft']) strafe -= 1;
    if (keysDown['KeyD'] || keysDown['ArrowRight']) strafe += 1;
    if (joyState.active) { fwd -= joyState.dy; strafe += joyState.dx; }
  }
  const moving = fwd !== 0 || strafe !== 0;
  const run = runRequested && survivalState.stamina > 0 && !survivalState.locked; // 게임 v02.6: 체력 0이면 달리기 불가 (잠금은 체력 20까지 회복되면 해제)
  const speed = (run ? 6.5 : 3.5) * dt;
  const sin = Math.sin(playerState.yaw), cos = Math.cos(playerState.yaw);
  const mx = (-sin * fwd + cos * strafe) * speed;
  const mz = (-cos * fwd - sin * strafe) * speed;
  if (mx !== 0 || mz !== 0) {
    const res = collideMove(playerState.x, playerState.z, mx, mz);
    playerState.x = res.x; playerState.z = res.z;
  }
  camera.position.set(playerState.x, 1.65, playerState.z);
  camera.rotation.y = playerState.yaw;
  camera.rotation.x = playerState.pitch;
  window.__flash.target.position.set(
    playerState.x - Math.sin(playerState.yaw) * 5,
    1.2,
    playerState.z - Math.cos(playerState.yaw) * 5);
  window.__flash.target.updateMatrixWorld();
  if (gameState.started && !gameState.won && !gameState.lost) { // 게임 v02.1: 시간·조사 안내·승리 판정. 게임 v02.4: 패배 후 판정 중단
    gameState.elapsed = (performance.now() - gameState.startTime) / 1000;
    updateGameTime();
    // ---- 게임 v02.6: 배터리·체력 소모/회복 (시작 후·승패 전만) ----
    if (flashOn) {
      survivalState.battery = Math.max(0, survivalState.battery - BATTERY_DRAIN * dt);
      if (survivalState.battery <= 0) { // 배터리 0: 손전등 강제 꺼짐
        flashOn = false; window.__flash.intensity = 0;
        document.getElementById('btnFlash').classList.toggle('active', false);
        showGameMessage('배터리가 다 됐다! 손전등이 꺼졌다.', 3600);
      }
    }
    if (run && moving) { survivalState.stamina = Math.max(0, survivalState.stamina - STAMINA_DRAIN * dt); if (survivalState.stamina <= 0) survivalState.locked = true; }
    else { survivalState.stamina = Math.min(100, survivalState.stamina + STAMINA_REGEN * dt); if (survivalState.stamina >= 20) survivalState.locked = false; }
    updateSurvivalHUD();
    if (keyMesh && keySpawned && !keyTaken) keyMesh.rotation.y += dt * 1.0; // 게임 v02.2: 열쇠 회전
    document.getElementById('gamePrompt').style.display = nearestInteractable() ? 'block' : 'none';
    if (ghostState.spawned && !qaRunning) updateGhost(dt); // 게임 v02.4: 유령 추격 (잡히면 lost — 승리 판정 전에 처리)
    if (!gameState.lost && exitOpen && gameState.hasKey && playerState.x > 19.2) winGame();
  }
  if (mapOpen) drawMinimap(); // v02.1: 미니맵이 닫혀 있을 때는 그리지 않는다 — 매 프레임 24개 도형·텍스트 렌더링 낭비 제거 (카본 감사 지적)
  renderer.render(scene, camera);
}

// ================= 탈출 게임 레이어 (게임 v02.1) =================
// 월드 기하·충돌은 v02.1 그대로 쓴다. 단서는 닫힌 방 안이 아니라 복도·보행로에만 둔다.
// 출구는 동쪽 끝 이중문(19.5, 0) "중앙 구간 연결부" — v01 게임의 동쪽 출구와 같은 자리다.
const gameState = { started: false, won: false, lost: false, clues: 0, hasKey: false, startTime: 0, elapsed: 0 }; // 게임 v02.4: lost — 유령에게 잡히면 패배
const clueTaken = { c1: false, c2: false, c3: false };
let keySpawned = false, keyTaken = false, exitOpen = false;
let clueMeshes = {}, keyMesh = null, keyLight = null;
let placedProps = []; // 게임 v02.2: sand3d 신규 배치 기록 (하네스 검증용)
let door532Mesh = null; // 게임 v02.3: 532호 문 메쉬 (열 때 밀어낸다)
const CLUES = [
  { id: 'c1', x: -6.25, z: -3.5, text: '보행로 쪽지: “복도는 하나가 아니다. 세 번째 단서가 계단에 있다.”' },
  { id: 'c2', x: -4.35, z: -0.6, text: '사물함 쪽지: “문이 열리지 않으면, 빛을 끄고 기다려라.”' },
  { id: 'c3', x: -3.9, z: -3.5, text: '계단 쪽지: “열쇠는 단서를 다 모은 자에게만 나타난다.”' },
];
const KEY_POS = { x: 9, z: 0 };
function buildEscapeGame() {
  const matClue = new MeshStandardMaterial({ color: 0xfff6c8, emissive: 0xffe27a, emissiveIntensity: 0.9 });
  const matKey = new MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffc400, emissiveIntensity: 1.6 });
  for (const c of CLUES) {
    const m = new Mesh(new SphereGeometry(0.22, 16, 12), matClue);
    m.position.set(c.x, 1.1, c.z); scene.add(m); clueMeshes[c.id] = m;
  }
  // 게임 v02.2: 빛나는 구슬 대신 sand3d 금색 열쇠 GLB (P0 설계 의도대로). 2배로 키워 눈에 띄게 한다.
  keyMesh = null;
  loadGLB(GLB_B64.key, (obj) => {
    obj.position.set(KEY_POS.x, 1.1, KEY_POS.z); obj.scale.set(2, 2, 2);
    obj.visible = keySpawned && !keyTaken;
    makeGLBPickable(obj, infoFor('열쇠', '단서를 다 모은 자에게만 나타나는 열쇠. 동쪽 출구 문을 연다.'));
    scene.add(obj); keyMesh = obj;
  });
  keyLight = new PointLight(0xffc400, 0, 6, 1.5); keyLight.position.set(KEY_POS.x, 1.2, KEY_POS.z); scene.add(keyLight);
  buildGhostMeshes(); // 게임 v02.4: 유령 메쉬 (스폰 전까지 숨김 — v02.7에서는 추격 상태 전용)
  buildGhostSprite(); // 게임 v02.7: 두리 도트 유령 스프라이트 빌보드 (기어가기·낙하 상태 전용)
  buildGhostVoxel(); // 게임 v02.8: 복셀 유령 GLB (스폰 직후 1.2초 정지 전시용)
  // 게임 v02.2: sand3d 복도 안내판·벽 시계 배치 (남쪽 복도 북쪽 벽 — 문 틈을 피한 벽 구간)
  loadGLB(GLB_B64.sign, (obj) => {
    obj.position.set(5, 1.6, -1.87); // 533·532호 문 사이 벽 (x 4.35..5.65, y 1.6..2.4)
    makeGLBPickable(obj, infoFor('복도 안내판', '남쪽 복도 북쪽 벽의 안내판. 글자는 게임 내 캔버스 텍스처로 붙이는 구조라 GLB 자체는 빈 판이다.'));
    scene.add(obj); placedProps.push({ name: 'sign', x: 5, y: 1.6, z: -1.87 });
  });
  loadGLB(GLB_B64.clock, (obj) => {
    obj.position.set(15, 2.2, -1.88); // 회전 없음 — GLB 시계는 이미 얼굴이 +z(복도 쪽)를 향한다. 노드 회전(Rx 90)이 메쉬를 부모 공간 XY면으로 돌려놓은 상태라, 루트에 Rx ±90을 더하면 얼굴이 위·아래로 가서 테두리만 보인다 (두 번 렌더로 확인)
    makeGLBPickable(obj, infoFor('벽 시계', '남쪽 복도 북쪽 벽의 벽 시계. 바늘 10:10 고정.'));
    scene.add(obj); placedProps.push({ name: 'clock', x: 15, y: 2.2, z: -1.88 });
  });
  // ---- 게임 v02.3: 532호 내부 개방 ----
  // 문 열기: 문짝을 복도 쪽 벽면으로 밀고 문 콜라이더를 제거한다 (출구 문과 같은 방식).
  // 북쪽 벽(z=-2)에는 이미 1.0m 문 틈(ROOM532.door)이 있다.
  if (door532Mesh) {
    door532Mesh.position.x = ROOM532.door.x1 + 0.55; door532Mesh.position.y = DOOR_H / 2; door532Mesh.position.z = -1.85;
    const di532 = colliders.findIndex((c) => c.x0 === ROOM532.door.x0 && c.x1 === ROOM532.door.x1 && c.z0 === -2.1 && c.z1 === -1.9);
    if (di532 >= 0) colliders.splice(di532, 1);
    placedProps.push({ name: 'door532open', x: ROOM532.door.x1 + 0.55, z: -1.85 });
  }
  const room532 = buildRoom532(); // v02.9: 실내 전체 (room532.js)
  // ---- 게임 v02.6: 복도 끝 빨간 비상등 (출구 쪽, 약하게 — 출구 위치를 직접 알려주지 않게) ----
  const exitRedLight = new PointLight(0xFF2A1A, 3, 9, 1.5);
  exitRedLight.position.set(18.5, 2.3, 0); scene.add(exitRedLight);
  placedProps.push({ name: 'exitRedLight', x: 18.5, y: 2.3, z: 0 });
  document.getElementById('btnInteract').addEventListener('click', tryInteract);
  document.getElementById('endRestart').addEventListener('click', () => location.reload());
  window.__escape = { gameState, clueTaken, playerState, tryInteract, startEscapeGame, placedProps, northRooms: NORTH_ROOMS, stairZ: STAIR_Z,
    glbSizes: { locker: GLB_B64.locker.length, door: GLB_B64.door.length, stairwell: GLB_B64.stairwell.length, key: GLB_B64.key.length, sign: GLB_B64.sign.length, clock: GLB_B64.clock.length, projector: GLB_B64.projector.length, screen: GLB_B64.screen.length },
    get door532Mesh() { return door532Mesh; },
    get keyMesh() { return keyMesh; },
    get keySpawned() { return keySpawned; }, get exitOpen() { return exitOpen; },
    get exitColliderIndex() { return exitColliderIndex; }, exitDoorMeshes,
    get ghostSpawned() { return ghostState.spawned; },
    get ghostPos() { return { x: ghostState.x, z: ghostState.z }; },
    ghostSpeed: GHOST_SPEED,
    get lost() { return gameState.lost; },
    get ghostMesh() { if (!ghostState.spawned) return ghostState.meshes.length ? ghostState.meshes[0].mesh : null; if (ghostState.mode === 'chasing') return ghostState.meshes[0].mesh; return ghostState.visual === 'voxel' ? ghostState.voxel : ghostState.sprite; }, // 게임 v02.8: 현재 보이는 비주얼 (복셀/스프라이트/절차적)
    get whiteboardMesh() { return room532.whiteboardMesh; },
    whiteboard: room532.whiteboard, room532: ROOM532,
    exitRedLight: { x: 18.5, y: 2.3, z: 0, intensity: 3, color: 0xFF2A1A },
    get flashOn() { return flashOn; },
    get battery() { return survivalState.battery; },
    get stamina() { return survivalState.stamina; },
    get staminaLocked() { return survivalState.locked; },
    toggleFlash,
    get ghostMode() { return ghostState.mode; },
    get ghostHeadY() { return ghostState.mode === 'ceiling' ? 1.48 : ghostState.mode === 'falling' ? 1.48 + (1.58 - 1.48) * (ghostState.fallT / GHOST_FALL_TIME) : 1.58; },
    ghostDropDist: GHOST_DROP_DIST,
    get ghostSprite() { return ghostState.sprite; },
    get ghostFrame() { return ghostState.frame; },
    get ghostSpriteLoaded() { return ghostState.spriteLoaded; },
    get ghostSpriteVisible() { return !!(ghostState.sprite && ghostState.sprite.visible); },
    get ghostProcVisible() { return ghostState.meshes.length ? ghostState.meshes[0].mesh.visible : false; },
    ghostSpriteSpec: { cellW: GHOST_SPRITE.cellW, cellH: GHOST_SPRITE.cellH, frames: GHOST_SPRITE.frames, fps: GHOST_SPRITE.fps, height: GHOST_SPRITE.height, width: GHOST_SPRITE.width, chase: 'hybrid-procedural' },
    get ghostVisual() { return ghostState.visual; },
    get ghostVoxel() { return ghostState.voxel; },
    get ghostVoxelLoaded() { return ghostState.voxelLoaded; },
    get ghostVoxelVisible() { return !!(ghostState.voxel && ghostState.voxel.visible); },
    get ghostVoxelPos() { return ghostState.voxelPos; },
    get ghostVoxelRotY() { return ghostState.voxelRotY; },
    get ghostSpawnT() { return ghostState.spawnT; },
    ghostVoxelSpec: { height: GHOST_VOXEL.height, width: GHOST_VOXEL.width, depth: GHOST_VOXEL.depth, ceilY: GHOST_VOXEL.ceilY, holdTime: GHOST_VOXEL.holdTime, bottomY: GHOST_VOXEL.bottomY, face: '-Z', yawOffset: Math.PI, b64Len: GHOST_VOXEL_B64.length },
    get pixelFilter() { return pixelFilterOn; },
    togglePixelFilter };
  if (flashOn) document.getElementById('btnFlash').classList.add('active'); // 게임 v02.6: 손전등 기본 켜짐 표시
  if (pixelFilterOn) document.getElementById('btnPixel').classList.add('active'); // 게임 v02.7: 픽셀 필터 기본 켜짐 표시
  updateGameHUD(); updateSurvivalHUD();
}
function startEscapeGame() {
  gameState.started = true; gameState.startTime = performance.now();
  showGameMessage('목표: 단서 3개를 찾으세요. 보행로·접합부·계단복도를 탐색하세요. 손전등(F)은 배터리를 씁니다.');
  updateGameHUD(); beepGame(760, 0.12);
}
function updateGameHUD() {
  document.getElementById('gameClues').textContent = '단서 ' + gameState.clues + ' / 3';
  document.getElementById('gameKey').textContent = gameState.hasKey ? '열쇠 있음' : '열쇠 없음';
  document.getElementById('gameObjective').textContent =
    !gameState.hasKey && gameState.clues < 3 ? '목표: 단서 3개를 찾으세요. 보행로·접합부·계단복도를 탐색하세요.' :
    !gameState.hasKey ? '목표: 남쪽 복도 한가운데에 나타난 열쇠를 주우세요.' :
    '목표: 동쪽 끝 "중앙 구간 연결부" 문으로 가서 탈출하세요.';
}
function updateGameTime() {
  const m = Math.floor(gameState.elapsed / 60), s = Math.floor(gameState.elapsed % 60);
  document.getElementById('gameTime').textContent = '시간 ' + m + ':' + String(s).padStart(2, '0');
}
function showGameMessage(text, ms) {
  const el = document.getElementById('gameMessage');
  el.textContent = text; el.style.display = 'block';
  if (isMobileDevice()) document.getElementById('infoPanel').classList.remove('show'); // v03.1
  clearTimeout(showGameMessage._t);
  showGameMessage._t = setTimeout(() => { el.style.display = 'none'; }, ms || 3600);
}
let audioCtxGame = null;
function beepGame(freq, dur) {
  try {
    if (!audioCtxGame) audioCtxGame = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtxGame.createOscillator(), g = audioCtxGame.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(audioCtxGame.destination);
    g.gain.setValueAtTime(0.12, audioCtxGame.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtxGame.currentTime + (dur || 0.15));
    o.start(); o.stop(audioCtxGame.currentTime + (dur || 0.15));
  } catch (e) { /* 소리 실패는 게임 진행을 막지 않는다 */ }
}
function nearestInteractable() {
  let best = null, bestD = 2.4;
  for (const c of CLUES) {
    if (clueTaken[c.id]) continue;
    const d = Math.hypot(c.x - playerState.x, c.z - playerState.z);
    if (d < bestD) { best = c; bestD = d; }
  }
  if (!keyTaken && keySpawned) {
    const d = Math.hypot(KEY_POS.x - playerState.x, KEY_POS.z - playerState.z);
    if (d < bestD) return { id: 'key', text: '열쇠를 주웠습니다! 이제 동쪽 출구로 가세요.' };
  }
  return best;
}
function tryInteract() {
  if (!gameState.started || gameState.won || gameState.lost) return; // 게임 v02.4: 패배 후 상호작용 불가
  const it = nearestInteractable();
  if (!it) {
    const dExit = Math.hypot(19.5 - playerState.x, 0 - playerState.z);
    if (dExit < 2.4 && !exitOpen) { showGameMessage('문이 잠겨 있습니다. 단서 3개와 열쇠가 필요합니다.'); beepGame(160, 0.2); }
    return;
  }
  if (it.id === 'key') {
    keyTaken = true; gameState.hasKey = true; if (keyMesh) keyMesh.visible = false; keyLight.intensity = 0;
    openExit(); showGameMessage(it.text); beepGame(990, 0.2); updateGameHUD(); spawnGhost(); return; // 게임 v02.4: 열쇠를 주운 직후 유령 스폰
  }
  clueTaken[it.id] = true; gameState.clues++;
  let note = it.text + ' — 단서 ' + gameState.clues + '/' + CLUES.length + ' 획득!'; // v03.1: 줍는 순서와 상관없이 실제 개수
  clueMeshes[it.id].visible = false; beepGame(760, 0.15); updateGameHUD();
  if (gameState.clues === CLUES.length && !keySpawned) {
    keySpawned = true; if (keyMesh) keyMesh.visible = true; keyLight.intensity = 6;
    note += ' 남쪽 복도 한가운데에 열쇠가 나타났습니다!'; // v03.1: 전에는 세 번째 쪽지를 바로 덮어써서 쪽지를 읽을 수 없었다
  }
  showGameMessage(note);
}
function openExit() {
  exitOpen = true;
  if (exitDoorMeshes[0]) exitDoorMeshes[0].position.z = -1.45; // 문짝을 벽 속으로 밀어 연다
  if (exitDoorMeshes[1]) exitDoorMeshes[1].position.z = 1.45;
  for (const p of exitDoorParts) { // 문짝이 벽 속으로 들어가므로 붙어 있던 것도 감추고 조사 대상에서 뺀다
    p.mesh.visible = false;
    const k = pickables.indexOf(p.mesh); if (k >= 0) pickables.splice(k, 1);
  }
  const _ei = colliders.findIndex((c) => c.x0 === 19.4 && c.x1 === 19.6 && c.z0 === -1 && c.z1 === 1);
  if (_ei >= 0) colliders.splice(_ei, 1); // 게임 v02.3: 값 조회로 변경 (532호 splice로 인덱스가 밀리는 문제 수정)
  for (const m of exitDoorMeshes) m.userData.info = infoFor('중앙 구간 연결부 — 방화문 (열림)', '열쇠로 연 문 — 중앙 구간으로 이어진다. 이 문을 지나면 탈출이다.');
}
// ---- 게임 v02.4: 유령 추격 (합병 결정 C7 — 알돌 2026-11-23 "유령 넣고 쫓기게 해줘") ----
// 열쇠를 주운 직후 (2, 0)에 스폰. 속도 4.8 m/s (걷기 3.5 < 유령 4.8 < 달리기 6.5).
// 매 tick 플레이어 쪽으로 이동 (collideMove 재사용 — 벽 통과 불가). 거리 < 0.9m이면 패배.
// 외형은 절차적: 어두운 실루엣(원뿔 몸 + 구 머리, 반투명) + 빛나는 눈 2개. GLB·외부 에셋 없음.
const GHOST_SPEED = 4.8, GHOST_SPAWN = { x: 2, z: 0 }, GHOST_CATCH = 0.9;
const GHOST_DROP_DIST = 4, GHOST_CEIL_SPEED = 0.6, GHOST_FALL_TIME = 0.45; // 게임 v02.6: 4m 이내 낙하, 천장 접근 0.6m/s, 낙하 0.45초
// ---- 게임 v02.7: 두리 도트 유령 스프라이트 (4프레임 시트, 80x96/프레임, 투명 PNG base64 내장) ----
// 원본은 JPEG이라 투명도가 없어 process_duri_ghost.py로 가공했다(시트 배경은 흰색, 거리 기반 알파).
// 셀 80x96, 세로 1.8m -> 가로 1.5m. 천장 상태 5.5fps 순환(프레임당 약 0.18초).
const GHOST_SPRITE_B64 = '%%B64:GHOST_SPRITE_B64%%';
const GHOST_SPRITE = { cellW: 80, cellH: 96, frames: 4, fps: 5.5, height: 1.8, width: 1.5 };
// ---- 게임 v02.8: 복셀 유령 GLB (두리 도트 프레임 0을 복셀로 변환, base64 내장) ----
// 1,107,464B · 20,340 tris · 세로 1.8m·가로 1.5m·두께 9.4cm · 원점=천장 접촉면 · 얼굴 glTF -Z.
// 스폰 후 GHOST_VOXEL.holdTime(1.2초)간 정지 전시한 뒤 기어가기 시작하면 스프라이트로 교체한다.
const GHOST_VOXEL_B64 = '%%B64:GHOST_VOXEL_B64%%';
const GHOST_VOXEL = { height: 1.8, width: 1.5, depth: 0.094, ceilY: 2.7, holdTime: 1.2, bottomY: 0.994 };
const ghostState = { spawned: false, x: GHOST_SPAWN.x, z: GHOST_SPAWN.z, yaw: 0, meshes: [], mode: 'ceiling', fallT: 0, sprite: null, spriteTex: null, frame: 0, animT: 0, spriteLoaded: false, voxel: null, voxelLoaded: false, visual: 'voxel', spawnT: 0, voxelPos: { x: GHOST_SPAWN.x, y: GHOST_VOXEL.ceilY, z: GHOST_SPAWN.z }, voxelRotY: 0 };
function buildGhostMeshes() {
  // 게임 v02.6: 천장 유령 (두리·모아 시안) — 절차적, GLB·외부 에셋 없음.
  // 천장 상태: 천장(2.7m)에 거꾸로 매달림 — 몸통은 천장 쪽이 넓고, 머리는 아래(1.48m), 긴 머리는 더 아래로 늘어짐,
  // 팔다리는 천장을 향해 벌림. 낙하 후 추격 상태: 같은 부품을 바닥 기준 높이·자세로 보간해 쓴다.
  // 각 부품은 ceil{천장 상태 y·회전} / floor{추격 상태 y·회전} 두 자세를 가진다. 낙하 중에는 둘 사이를 보간한다.
  const matGhost = new MeshStandardMaterial({ color: 0x14141C, roughness: 0.9, transparent: true, opacity: 0.85 });
  const matHair = new MeshStandardMaterial({ color: 0x0A0A0C, roughness: 1 });
  const matEye = new MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xBFEFFF, emissiveIntensity: 2.0 });
  const parts = [
    { geo: new CylinderGeometry(0.42, 0.26, 1.05, 10), mat: matGhost, fwd: 0, lat: 0, ceil: { y: 2.18, rz: 0, rx: 0 }, floor: { y: 1.05, rz: 0, rx: 0 } }, // 몸통 (천장 쪽이 넓은 거꾸로 실루엣)
    { geo: new SphereGeometry(0.30, 16, 12), mat: matGhost, fwd: 0, lat: 0, ceil: { y: 1.48, rz: 0, rx: 0 }, floor: { y: 1.58, rz: 0, rx: 0 } }, // 머리 (천장 상태 1.48m — 플레이어 눈높이 아래)
    { geo: new ConeGeometry(0.30, 1.15, 10), mat: matHair, fwd: 0.05, lat: 0, ceil: { y: 0.85, rz: 0, rx: Math.PI }, floor: { y: 1.05, rz: 0, rx: Math.PI } }, // 긴 머리 — 아래로 늘어짐 (Cone 뒤집기)
    { geo: new CylinderGeometry(0.05, 0.04, 0.85, 6), mat: matGhost, fwd: 0, lat: -0.55, ceil: { y: 2.35, rz: 1.15, rx: 0 }, floor: { y: 1.05, rz: 0.25, rx: 0 } }, // 왼팔 — 천장을 향해 벌림
    { geo: new CylinderGeometry(0.05, 0.04, 0.85, 6), mat: matGhost, fwd: 0, lat: 0.55, ceil: { y: 2.35, rz: -1.15, rx: 0 }, floor: { y: 1.05, rz: -0.25, rx: 0 } }, // 오른팔
    { geo: new CylinderGeometry(0.06, 0.05, 0.9, 6), mat: matGhost, fwd: 0, lat: -0.35, ceil: { y: 2.4, rz: 0.85, rx: 0 }, floor: { y: 0.45, rz: 0.12, rx: 0 } }, // 왼다리 — 천장에 붙음
    { geo: new CylinderGeometry(0.06, 0.05, 0.9, 6), mat: matGhost, fwd: 0, lat: 0.35, ceil: { y: 2.4, rz: -0.85, rx: 0 }, floor: { y: 0.45, rz: -0.12, rx: 0 } }, // 오른다리
    { geo: new SphereGeometry(0.06, 8, 8), mat: matEye, fwd: 0.26, lat: -0.11, ceil: { y: 1.42, rz: 0, rx: 0 }, floor: { y: 1.62, rz: 0, rx: 0 } }, // 왼쪽 눈 (빛남)
    { geo: new SphereGeometry(0.06, 8, 8), mat: matEye, fwd: 0.26, lat: 0.11, ceil: { y: 1.42, rz: 0, rx: 0 }, floor: { y: 1.62, rz: 0, rx: 0 } }, // 오른쪽 눈
  ];
  for (const p of parts) {
    const m = new Mesh(p.geo, p.mat);
    m.visible = false; scene.add(m);
    ghostState.meshes.push({ mesh: m, ceil: p.ceil, floor: p.floor, fwd: p.fwd, lat: p.lat });
  }
  syncGhostMeshes();
}
function syncGhostMeshes() {
  const sy = Math.sin(ghostState.yaw), cy = Math.cos(ghostState.yaw);
  // 낙하 중에는 천장 자세→추격 자세를 fallT 비율로 보간, 천장 상태 0·추격 상태 1
  const t = ghostState.mode === 'falling' ? Math.min(1, ghostState.fallT / GHOST_FALL_TIME) : (ghostState.mode === 'ceiling' ? 0 : 1);
  for (const p of ghostState.meshes) {
    p.mesh.position.set(
      ghostState.x + sy * p.fwd + cy * p.lat,
      p.ceil.y + (p.floor.y - p.ceil.y) * t,
      ghostState.z + cy * p.fwd - sy * p.lat);
    p.mesh.rotation.z = p.ceil.rz + (p.floor.rz - p.ceil.rz) * t;
    p.mesh.rotation.x = p.ceil.rx + (p.floor.rx - p.ceil.rx) * t;
  }
}
function buildGhostSprite() {
  // 게임 v02.7: 두리 도트 유령을 THREE.Sprite 빌보드로 만든다.
  // Sprite는 항상 카메라를 향하므로 어느 각도에서 봐도 도트가 정면으로 보인다.
  // SpriteMaterial은 조명을 받지 않는(unlit) 재질이라 어두운 복도 + 손전등 빛에서도 보인다.
  // CanvasTexture에 NearestFilter를 써서 픽셀 질감이 뭉개지지 않게 한다.
  // depthTest 켜짐(벽·천장을 뚫고 보이지 않음), depthWrite 끔(투명 정렬 아티팩트 방지).
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter; tex.minFilter = NearestFilter; tex.generateMipmaps = false;
  tex.wrapS = RepeatWrapping; tex.repeat.set(0.25, 1); tex.offset.set(0, 0);
  const mat = new SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
  const sprite = new Sprite(mat);
  sprite.scale.set(GHOST_SPRITE.width, GHOST_SPRITE.height, 1); // 세로 1.8m, 가로 1.5m
  sprite.visible = false;
  scene.add(sprite);
  ghostState.sprite = sprite; ghostState.spriteTex = tex;
  const img = new Image();
  img.onload = () => {
    try { ctx.drawImage(img, 0, 0); tex.needsUpdate = true; ghostState.spriteLoaded = true; }
    catch (e) { ghostState.spriteLoaded = false; }
  };
  img.onerror = () => { ghostState.spriteLoaded = false; };
  img.src = 'data:image/png;base64,' + GHOST_SPRITE_B64;
}
function syncGhostSprite() {
  const s = ghostState.sprite; if (!s) return;
  // 낙하 중에는 천장 자세(중심 1.8m, 윗변 2.7m) -> 추격 자세(중심 0.9m)를 보간한다.
  const t = ghostState.mode === 'falling' ? Math.min(1, ghostState.fallT / GHOST_FALL_TIME) : (ghostState.mode === 'ceiling' ? 0 : 1);
  s.position.set(ghostState.x, 1.8 - 0.9 * t, ghostState.z);
  if (ghostState.spriteTex) ghostState.spriteTex.offset.x = ghostState.frame * 0.25;
}
function buildGhostVoxel() {
  // 게임 v02.8: 복셀 유령 GLB를 로드해 천장 스폰용으로 둔다 (스폰 전까지 숨김).
  // loadGLB는 기존 sand3d GLB와 같은 헬퍼(base64 → GLTFLoader.parse).
  // GLB 원점은 천장 접촉면이라, 루트 y를 천장 2.7m에 두면 몸이 아래로 1.65m 매달린다
  // (모델 Y -1.706..-0.056 → 아랫변 0.994m). 얼굴은 glTF -Z라 yaw + PI로 돌려야 플레이어를 본다.
  loadGLB(GHOST_VOXEL_B64, (obj) => {
    obj.position.set(GHOST_SPAWN.x, GHOST_VOXEL.ceilY, GHOST_SPAWN.z);
    obj.visible = false;
    scene.add(obj);
    ghostState.voxel = obj; ghostState.voxelLoaded = true;
    syncGhostVoxel();
  });
}
function syncGhostVoxel() {
  const v = ghostState.voxel; if (!v) return;
  // 위치·회전을 state에도 기록해 하네스(스텁 환경: position.set이 no-op)가 확인할 수 있게 한다.
  ghostState.voxelPos = { x: ghostState.x, y: GHOST_VOXEL.ceilY, z: ghostState.z };
  ghostState.voxelRotY = ghostState.yaw + Math.PI; // 얼굴(-Z)을 플레이어 방향으로
  v.position.set(ghostState.x, GHOST_VOXEL.ceilY, ghostState.z);
  v.rotation.y = ghostState.voxelRotY;
}
function spawnGhost() {
  if (ghostState.spawned) return;
  ghostState.spawned = true; ghostState.x = GHOST_SPAWN.x; ghostState.z = GHOST_SPAWN.z;
  ghostState.mode = 'ceiling'; ghostState.fallT = 0; // 게임 v02.6: 천장에 거꾸로 매달린 상태로 스폰
  ghostState.yaw = Math.atan2(playerState.x - ghostState.x, playerState.z - ghostState.z);
  ghostState.frame = 0; ghostState.animT = 0;
  ghostState.visual = ghostState.voxelLoaded ? 'voxel' : 'sprite'; ghostState.spawnT = 0; // 게임 v02.8: 스폰 직후 1.2초는 복셀 정지 전시 (로드 안 됐으면 스프라이트 폴백)
  for (const p of ghostState.meshes) p.mesh.visible = false; // 추격 때만 절차적 실루엣
  if (ghostState.sprite) ghostState.sprite.visible = (ghostState.visual === 'sprite');
  if (ghostState.voxel) ghostState.voxel.visible = (ghostState.visual === 'voxel');
  syncGhostMeshes(); syncGhostSprite(); syncGhostVoxel();
  showGameMessage('유령이 나타났다! 천장에 거꾸로 매달려 있다. 가까이 가면 떨어져 쫓아옵니다!', 5000);
  beepGame(180, 0.4);
}
function updateGhost(dt) {
  const dx = playerState.x - ghostState.x, dz = playerState.z - ghostState.z;
  const d = Math.hypot(dx, dz);
  if (ghostState.mode === 'ceiling') {
    // 천장 상태: 추격하지 않고, 잡히지도 않는다. 4m 이내로 가까워지면 낙하한다.
    ghostState.yaw = Math.atan2(dx, dz); // 복셀 얼굴이 플레이어를 향하게 (yaw + PI는 syncGhostVoxel에서 적용)
    if (d < GHOST_DROP_DIST) {
      ghostState.mode = 'falling'; ghostState.fallT = 0;
      // 게임 v02.8: 복셀 전시 중 낙하해도 낙하는 스프라이트로 한다 (복셀은 정적·천장 전용).
      ghostState.visual = 'sprite';
      if (ghostState.voxel) ghostState.voxel.visible = false;
      if (ghostState.sprite) ghostState.sprite.visible = true;
      showGameMessage('유령이 천장에서 떨어졌다! 뛰어서 도망치세요!', 3000);
      beepGame(140, 0.4); syncGhostMeshes(); syncGhostSprite(); syncGhostVoxel(); return;
    }
    if (ghostState.visual === 'voxel') {
      // 게임 v02.8: 스폰 직후 1.2초는 복셀 정지 전시 — 움직이지 않고, 프레임 애니메이션도 안 돈다.
      // 복셀이 정적이라 기어가는 모습이 안 되므로, 전시가 끝나면 스프라이트로 교체한다.
      ghostState.spawnT += dt; syncGhostVoxel();
      if (ghostState.spawnT >= GHOST_VOXEL.holdTime) {
        ghostState.visual = 'sprite';
        if (ghostState.voxel) ghostState.voxel.visible = false;
        if (ghostState.sprite) ghostState.sprite.visible = true;
        ghostState.animT = 0; ghostState.frame = 0;
        syncGhostSprite();
      }
      syncGhostMeshes(); return;
    }
    const step = Math.min(GHOST_CEIL_SPEED * dt, d); // 천장을 따라 천천히 접근 (0.6m/s)
    if (d > 0.01) { const res = collideMove(ghostState.x, ghostState.z, (dx / d) * step, (dz / d) * step); ghostState.x = res.x; ghostState.z = res.z; }
    ghostState.animT += dt; ghostState.frame = Math.floor(ghostState.animT * GHOST_SPRITE.fps) % GHOST_SPRITE.frames; // 게임 v02.7: 기어가는 애니메이션 (5.5fps)
    syncGhostMeshes(); syncGhostSprite(); return;
  }
  if (ghostState.mode === 'falling') {
    ghostState.fallT += dt; ghostState.animT += dt; ghostState.frame = Math.floor(ghostState.animT * GHOST_SPRITE.fps) % GHOST_SPRITE.frames; syncGhostMeshes(); syncGhostSprite(); syncGhostVoxel(); // 낙하 중: 스프라이트 그대로 (복셀은 숨김 유지, 자세 보간만, 잡힘·이동 없음)
    if (ghostState.fallT >= GHOST_FALL_TIME) {
      ghostState.mode = 'chasing'; ghostState.fallT = 0;
      // 게임 v02.7 하이브리드: 추격부터는 절차적 실루엣으로 교체한다.
      // 시트를 180도 뒤집으면 머리카락이 머리 위로 가서(중력 역전) 가까이서 명백히 어색하다
      // (preview-frame0-flipped.png로 육안 확인). 천장·낙하는 도트, 추격은 3D 실루엣.
      if (ghostState.voxel) ghostState.voxel.visible = false; // 게임 v02.8: 추격에서는 복셀도 숨김
      if (ghostState.sprite) ghostState.sprite.visible = false;
      for (const p of ghostState.meshes) p.mesh.visible = true;
      syncGhostMeshes();
    }
    return;
  }
  // 추격 상태: v02.4·v02.5 그대로 (4.8m/s, 0.9m 잡힘)
  if (d < GHOST_CATCH) { loseGame(); return; }
  ghostState.yaw = Math.atan2(dx, dz);
  const step = Math.min(GHOST_SPEED * dt, d);
  const res = collideMove(ghostState.x, ghostState.z, (dx / d) * step, (dz / d) * step);
  ghostState.x = res.x; ghostState.z = res.z;
  syncGhostMeshes();
  if (Math.hypot(playerState.x - ghostState.x, playerState.z - ghostState.z) < GHOST_CATCH) loseGame();
}
function loseGame() {
  if (gameState.lost || gameState.won) return;
  gameState.lost = true;
  document.getElementById('endTitle').textContent = '유령에게 잡혔다';
  document.getElementById('endText').textContent = '유령에게 잡혔습니다. 단서 ' + gameState.clues + '/3, 소요 시간 ' + document.getElementById('gameTime').textContent.replace('시간 ', '') + '. 열쇠를 주운 뒤에는 뛰어서 도망쳐야 합니다.';
  document.getElementById('endOverlay').style.display = 'flex';
  beepGame(110, 0.5);
}
function winGame() {
  gameState.won = true;
  document.getElementById('endTitle').textContent = '탈출 성공';
  document.getElementById('endText').textContent = '없는 복도를 지나 5호관을 빠져나왔습니다. 단서 ' + gameState.clues + '/3, 열쇠 사용, 소요 시간 ' + document.getElementById('gameTime').textContent.replace('시간 ', '') + '. 게임 v03.0은 여기까지입니다 — 유령을 피해 탈출했습니다. 532호를 제외한 방 내부는 아직 닫혀 있습니다.';
  document.getElementById('endOverlay').style.display = 'flex';
  beepGame(880, 0.3); setTimeout(() => beepGame(1320, 0.3), 180);
}

initWorld();
