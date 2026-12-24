// ================= 5층 남서쪽 — 실제 크기 (게임 v04.0, v04.1에서 계단실 문을 여닫게 함) =================
// 축척: 기둥 간격 7.2m (5남 3층 공사도면에 적힌 치수). 5층 5F-8 구역도의 기둥 자리가 같은 간격으로 맞아떨어진다.
// 원점: x 0 = 533호 서쪽 벽(기둥 X3), z 0 = 남쪽 복도 한가운데. 1~4층 월드 좌표로는 (x + 7.2, z - 10.8)이다.
// [5층] 5층 구역도·피난계획도에서 잰 값   [3층] 같은 자리의 3층 도면 값 (5층 도면이 작거나 사진이 비스듬해 더 정확한 쪽)
const F5 = {
  xe: 36,                                  // [5층] 방화문. 533호 서쪽 벽에서 기둥 다섯 칸
  half: 1.65,                              // [3층] 남쪽 복도 유효 폭 3.3m의 절반
  zN: -1.75, zS: 1.75, zOut: 11,           // 복도 벽 중심, [3층] 남북 외벽 중심
  xW: -9.8, xOut: -14.5,                   // [5층] 538B·539호 문이 있는 벽, 서쪽 외벽
  hallN: -5.13,                            // [3층] 접합부 북쪽 = 계단실 앞벽 중심
  passW: -10.8, passE: -7.26,              // [3층] 화장실 앞 길의 서쪽 벽 중심, 동쪽(계단실 옆 샤프트) 면
  fire: -11, rearS: -16, rearN: -19.4,     // [3층] 5서관 방화문, 계단 북쪽 끝, 계단 뒤 홀 북쪽 벽
  seoW: -5.11, seoE: -1.65, seoEnd: -39.4, // [3층] 5서 복도 벽 중심(유효 폭 3.26m), [5층] 피난계획도가 끝나는 곳
  stair: { x0: -6.1, x1: -1.1, mid: -3.57, z0: -7.61, run: 0.3, rise: 0.198, n: 10, z1: -15.99 }, // [3층] 한 줄 10단, 반 층 1.98m
  stairDoor: { at: -3.66, w: 2.32 },       // [3층]
};
// 북쪽 네 방 [5층]: 533·532·531은 기둥 한 칸 반(10.8m), 530은 반 칸(3.6m). 문은 도면의 문 표시 자리다.
const NORTH_ROOMS = [
  { key: '533', x0: 0, x1: 10.8, door: 1.2, doors: [1.2, 9.75] },
  { key: '532', x0: 10.8, x1: 21.6, door: 11.95, doors: [11.95] },
  { key: '531', x0: 21.6, x1: 32.4, door: 31.1, doors: [22.7, 31.1] },
  { key: '530', x0: 32.4, x1: 36, door: 34.4, doors: [34.4] }, // 문 자리는 복도 사진(게시판 오른쪽)
];
// 남쪽 일곱 방 [5층]. 534호 문은 피난계획도의 소화기 그림에 가려 자리를 모른다(모식).
const SOUTH_ROOMS = [
  { key: '538A', x0: -14.4, x1: -7.2, door: -8.6 }, { key: '537', x0: -7.2, x1: 0, door: -5.55 }, { key: '536C', x0: 0, x1: 3.6, door: 1.68 },
  { key: '536B', x0: 3.6, x1: 7.2, door: 5.0 }, { key: '536A', x0: 7.2, x1: 14.4, door: 13.1 }, { key: '535', x0: 14.4, x1: 25.2, door: 15.9 }, { key: '534', x0: 25.2, x1: 36, door: 26.9 },
];
// 서쪽 [5층]. 540·570 자리는 화장실이다 (구역도에 남자 화장실이 그려져 있고, 알돌이 남녀 화장실을 확인했다).
const WEST_ROOMS = [
  { key: '538B', x: F5.xW, z0: -1.85, z1: 1.75, door: -0.65 }, { key: '539', x: F5.xW, z0: -6.45, z1: -1.85, door: -3.9 },
  { key: '540', x: F5.passW, z0: -11, z1: -6.45, door: -10.25, plate: '남자 화장실' }, { key: '570', x: F5.passW, z0: -19.4, z1: -15.9, door: -17.3, plate: '여자 화장실' },
];
const SEO_ROOMS = [
  { key: '567', side: 'W', z0: -23, z1: -19.4, doors: [-21.8] }, { key: '566', side: 'W', z0: -30.2, z1: -23, doors: [-28.9] }, { key: '563', side: 'W', z0: -37.4, z1: -30.2, doors: [-31.9, -36.1] },
  { key: '569', side: 'E', z0: -30.2, z1: -16.2, doors: [-21.8, -28.9] }, { key: '565', side: 'E', z0: F5.seoEnd, z1: -30.2, doors: [-31.9, -36.3] },
];
const BOUNDS = { x0: -14.85, x1: F5.xe + 0.35, z0: F5.seoEnd - 0.35, z1: F5.zOut + 0.35 };

function buildWorld() {
  const S = F5.stair, skirts = [];
  // 걸레받이: 벽면을 따라가되 문 자리는 비운다. axis 'x'면 z = at 벽, 'z'면 x = at 벽. side는 벽면에서 복도 쪽 방향
  const skirt = (axis, at, side, a, b, doors) => {
    let cur = a; const put = (s, e) => { if (e - s > 0.03) { const m = (s + e) / 2, f = at + side * 0.02; skirts.push(axis === 'x' ? { p: [m, 0.075, f], s: [e - s, 0.15, 0.04] } : { p: [f, 0.075, m], s: [0.04, 0.15, e - s] }); } };
    for (const [d, w] of (doors || []).map((q) => Array.isArray(q) ? q : [q, DOOR_W]).sort((p, q) => p[0] - q[0])) { put(cur, d - w / 2); cur = d + w / 2; }
    put(cur, b);
  };
  const gaps = (list) => list.map((at) => ({ at, w: DOOR_W }));

  // ---- 바닥·천장 (칸마다 벽 중심선까지) ----
  const slab = (x0, x1, z0, z1) => { floorPlane(x0, z0, x1 - x0, z1 - z0); ceilSlab(x0, z0, x1 - x0, z1 - z0); };
  slab(F5.xW, F5.xe, F5.zN, F5.zS);                  // 남쪽 복도 + 접합부 앞쪽
  slab(F5.xW, 0, F5.hallN + 0.1, F5.zN);             // 접합부
  slab(F5.xW, F5.passE, -6.45, F5.hallN + 0.1);      // 화장실 앞 길 입구
  slab(F5.passW, F5.passE, F5.rearS, -6.45);         // 화장실 앞 길
  slab(F5.passW, S.x1 + 0.1, F5.rearN, F5.rearS);    // 계단 뒤 홀
  slab(F5.seoW, F5.seoE, F5.seoEnd, F5.rearN);       // 5서 복도
  slab(S.x0, S.x1, S.z0, F5.hallN + 0.1);            // 계단실 안쪽 바닥

  // ---- 남쪽 복도 벽 ----
  const nd = NORTH_ROOMS.flatMap((r) => r.doors), sd = SOUTH_ROOMS.map((r) => r.door);
  wall(0, F5.zN, F5.xe, F5.zN, { doors: gaps(nd) }); skirt('x', -F5.half, 1, 0, F5.xe, nd);
  wall(F5.xOut, F5.zS, F5.xe, F5.zS, { doors: gaps(sd) }); skirt('x', F5.half, -1, F5.xW + 0.1, F5.xe, sd);
  wall(F5.xe, -F5.zOut, F5.xe, F5.zOut, { doors: [{ at: 0, w: 2.0 }], noLintel: true });                 // 동쪽 끝벽 (방화문)
  wall(0, -F5.zOut, F5.xe, -F5.zOut, { doors: [{ at: 16.2, w: 10.6 }], noLintel: true });                // 북쪽 외벽. 532호 창 쪽은 buildRoom532가 채운다
  for (const r of NORTH_ROOMS.slice(1)) wall(r.x0, -F5.zOut, r.x0, F5.zN);                               // 북쪽 방 칸막이
  // 다른 방은 문이 닫혀 있어 안쪽 칸막이가 보이지 않는다. 그리지 않고 지도에만 표시한다.

  // ---- 접합부 ----
  wall(0, -F5.zOut, 0, F5.zN); skirt('z', -0.1, -1, F5.hallN + 0.1, -F5.half);                           // 533호 서쪽 벽
  wall(F5.passE, F5.hallN, 0, F5.hallN, { doors: [F5.stairDoor] }); skirt('x', F5.hallN + 0.1, 1, F5.passE, -0.1, [[F5.stairDoor.at, F5.stairDoor.w]]); // 계단실 앞벽
  const wd = WEST_ROOMS.filter((r) => r.x === F5.xW).map((r) => r.door);
  wall(F5.xW, -6.45, F5.xW, F5.zS, { doors: gaps(wd) }); skirt('z', F5.xW + 0.1, 1, -6.35, F5.half, wd); // 538B·539호 쪽 벽
  wall(F5.passW, -6.45, F5.xW, -6.45);                                                                   // 539호 북쪽 벽

  // ---- 화장실 앞 길 → 5서관 방화문 → 계단 뒤 홀 ----
  const pd = WEST_ROOMS.filter((r) => r.x === F5.passW).map((r) => r.door);
  wall(F5.passW, F5.rearN, F5.passW, -6.45, { doors: gaps(pd) }); skirt('z', F5.passW + 0.1, 1, F5.rearN + 0.1, -6.55, pd);
  wall(F5.passW, F5.fire, F5.passE, F5.fire, { doors: [{ at: -9.55, w: 2.3 }] });
  const leafInfo = infoFor('5서관 쪽 방화문 (열림)', '접합부에서 5서관으로 넘어가는 쌍여닫이문. 5F-8 구역도에 "5서관" 화살표와 함께 그려져 있다. 문 모양은 사진이 없어 모식이다.');
  box(-10.66, 1.05, F5.fire - 0.68, 0.05, 2.1, 1.12, matFireDoor, leafInfo);                             // 열어 둔 문짝: 하나는 벽에 붙고
  box(-8.4, 1.05, F5.fire - 0.68, 0.05, 2.1, 1.12, matFireDoor, leafInfo); addCollider(-8.43, -8.37, F5.fire - 1.24, F5.fire - 0.1); // 하나는 길 안쪽에 선다
  const glassDark = new MeshStandardMaterial({ color: 0x10181C, roughness: 0.12, metalness: 0.2 });
  const openInfo = infoFor('뚫린 공간 쪽 창', '피난계획도에 X로 표시된 자리. 같은 자리가 3층 도면에는 OPEN(위아래로 뚫린 곳)으로 적혀 있어 승강기가 아니라 뚫린 공간으로 본다. 5층은 현장 확인 전이고, 창 모양은 모식이다.');
  for (const [z, w] of [[-13.0, 1.3], [-15.0, 1.3]]) {
    box(F5.passW + 0.11, 1.65, z, 0.04, 1.4, w, glassDark, openInfo);
    inst(geoBox, matMetal, [0.95, 2.35].map((y) => ({ p: [F5.passW + 0.13, y, z], s: [0.06, 0.06, w + 0.06] })).concat([-w / 2, 0, w / 2].map((o) => ({ p: [F5.passW + 0.13, 1.65, z + o], s: [0.06, 1.4, 0.05] }))));
  }
  wall(F5.passW, F5.rearN, S.x1 + 0.05, F5.rearN, { doors: [{ at: -3.38, w: 2.0 }] }); skirt('x', F5.rearN + 0.1, 1, F5.passW + 0.1, S.x1, [[-3.38, 2.0]]);
  const seoInfo = infoFor('5서 복도 입구의 문 (열림)', '피난계획도에 쌍여닫이문으로 표시돼 있다. 문 모양은 모식이다.');
  for (const x of [-4.9, -1.86]) box(x, 1.05, F5.rearN + 0.14, 0.98, 2.1, 0.05, matFireDoor, seoInfo);

  // ---- 5서 복도 ----
  for (const [side, x, dir] of [['W', F5.seoW, 1], ['E', F5.seoE, -1]]) {
    const list = SEO_ROOMS.filter((r) => r.side === side), ds = list.flatMap((r) => r.doors);
    wall(x, F5.seoEnd, x, F5.rearN, { doors: gaps(ds) }); skirt('z', x + dir * 0.1, dir, F5.seoEnd + 0.1, F5.rearN - 0.1, ds);
    for (const r of list) for (const z of r.doors) addDoor(x, z, side === 'W' ? 'E' : 'W', r.key === '565' ? '5서 565' : r.key, roomInfo(r.key));
  }
  wall(F5.seoW, F5.seoEnd, F5.seoE, F5.seoEnd, { doors: [{ at: -3.38, w: 2.0 }], noLintel: true });

  buildStairwell();
  inst(geoBox, matBase, skirts);

  // ---- 문 (닫힘) + 문패 ----
  for (const r of NORTH_ROOMS) for (const x of r.doors) {
    if (r.key === '530') { // 530호 문은 파란 문패가 붙은 GLB. 문패가 인방에 묻히지 않게 복도 쪽으로 0.1m 내민다
      addCollider(x - DOOR_W / 2, x + DOOR_W / 2, F5.zN - 0.1, F5.zN + 0.1);
      loadGLB(GLB_B64.door, (obj) => { obj.position.set(x, 0, F5.zN + 0.1); obj.rotation.y = Math.PI; makeGLBPickable(obj, roomInfo('530')); scene.add(obj); });
    } else { const d = addDoor(x, F5.zN, 'S', '5남 ' + r.key, roomInfo(r.key)); if (r.key === '532') door532Mesh = d; }
  }
  for (const r of SOUTH_ROOMS) addDoor(r.door, F5.zS, 'N', '5남 ' + r.key, roomInfo(r.key));
  for (const r of WEST_ROOMS) addDoor(r.x, r.door, 'E', r.plate || '5남 ' + r.key, roomInfo(r.key));

  // ---- 복도 끝 이중문 (닫힘) ----
  // 동쪽 끝 문은 방화문이다. 문이 열리면 문짝이 벽 속으로 들어가므로 붙은 것들은 exitDoorParts에 모아 함께 감춘다.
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
    const info = infoFor(title, body), leaf = horiz ? matDoor : matFireDoor;
    const m = [-0.5, 0.5].map((o) => horiz ? box(x + o, 1.1, z, 1.0, 2.2, 0.08, leaf, info) : box(x, 1.1, z + o, 0.08, 2.2, 1.0, leaf, info));
    if (horiz) { addCollider(x - 1, x + 1, z - 0.1, z + 0.1); box(x, 2.45, z, 2.0, 0.5, 0.2, matWall, null); }
    else { addCollider(x - 0.1, x + 0.1, z - 1, z + 1); box(x, 2.45, z, 0.2, 0.5, 2.0, matWall, null); exitDoorMeshes.push(...m); exitColliderIndex = colliders.length - 1; dressFireDoor(x, info); }
  }
  doubleDoor(F5.xe, 0, false, '중앙 구간 연결부 — 방화문 (닫힘)', '530호 옆에서 복도를 가로지르는 자동폐쇄 방화문. 5층 남쪽 복도 사진과 피난계획도 기준. 이 너머는 X자 계단과 5층 중앙 구간이고, 아직 만들지 않아 닫혀 있다.');
  doubleDoor(-3.38, F5.seoEnd, true, '5서 복도 북쪽 (막힘)', '피난계획도 사진은 여기까지만 있다. 실제 복도는 더 이어지고, 이 문은 게임에서 끝을 막으려고 둔 모식이다.');

  // ---- 접합부 물건 (접합부 사진 기준) ----
  // 사물함 3동: 계단실 앞벽, 문 왼쪽. GLB 폭 2.70m, 깊이 0.5m
  loadGLB(GLB_B64.locker, (obj) => {
    obj.position.set(-6.2, 0, -4.78); obj.rotation.y = Math.PI;
    makeGLBPickable(obj, infoFor('사물함 3동', '계단실 문 왼쪽 벽 앞의 회색 사물함 3동. 접합부 사진 기준 — 3연동, 각 3열 × 4단으로 작은 문이 36개다.'));
    scene.add(obj);
  });
  addCollider(-7.55, -4.85, -5.03, -4.53);
  flatPanel(-1.3, 1.6, F5.hallN + 0.115, 1.0, 0.75, makeEscapePlanTexture(), 'S', infoFor('5층 피난계획도', '시설안전팀 2017.03.06, 5남관 5층. 접합부 사진에서 계단실 문 오른쪽 벽에 붙어 있다. 집합지점은 중앙정원.'));
  const panelInfo = infoFor('벽 위 배선함', '배너와 539호 문 위쪽의 회색 상자와 열린 배선함. 접합부 사진 기준.');
  box(F5.xW + 0.17, 2.33, -2.05, 0.14, 0.26, 0.4, matWhite, panelInfo); box(F5.xW + 0.19, 2.36, -2.85, 0.18, 0.4, 0.5, matDark, panelInfo);
  box(-8.9, 2.62, 0.9, 0.18, 0.12, 0.18, matDark, null); // CCTV
  // 538B 배너: 538B호와 539호 문 사이. 사진에서 배너 오른쪽 문의 문패가 539로 읽혀 자리가 정해졌다
  const banner = new Mesh(new PlaneGeometry(0.6, 1.68), new MeshBasicMaterial({ map: makeBannerTexture(), transparent: true, color: 0x9A9A9A }));
  banner.position.set(-9.4, 0.93, -2.3); banner.rotation.y = Math.PI / 2;
  banner.userData.info = infoFor('538B호 — 어학상담실 배너', '바닥에 세워 둔 배너. 접합부 사진에서 539호 문 왼쪽, 538B호 문과의 사이에 서 있다.');
  pickables.push(banner); scene.add(banner);
  box(-9.43, 0.9, -2.3, 0.02, 1.74, 0.03, matDark, null); box(-9.42, 0.02, -2.3, 0.34, 0.03, 0.5, matDark, null); // 지지대·받침
  addCollider(-9.6, -9.3, -2.6, -2.0);
  placedProps.push({ name: 'banner538B', x: -9.4, z: -2.3 });
  // 복도 게시판: 531호 동쪽 문과 530호 문 사이 (복도 사진)
  const board = new Mesh(new PlaneGeometry(1.4, 0.95), new MeshBasicMaterial({ map: makeBoardTexture() }));
  board.position.set(32.75, 1.6, -F5.half + 0.03); scene.add(board);
  board.userData.info = infoFor('복도 게시판', '530호 옆 초록색 게시판. "가을 문화제" 등 가상 포스터 — 실제 공지 문구는 쓰지 않는다. 게시판 자체는 2026-11-09 복도 사진 기준.');
  pickables.push(board);

  // ---- 형광등 (등기구만 밝게 보이고 빛은 내지 않는다. 어두운 복도를 유지한다) ----
  const tubes = [];
  for (let x = 1.8; x < F5.xe; x += 3.6) tubes.push([x, 0]);
  tubes.push([-4.8, -0.2], [-4.8, -3.0], [-8.6, -8.4], [-8.9, -13.6], [-6.4, -17.7], [-2.6, -17.7]);
  for (let z = -21.2; z > F5.seoEnd; z -= 3.6) tubes.push([-3.38, z]);
  inst(geoBox, matTube, tubes.map(([x, z]) => ({ p: [x, WALL_H - 0.05, z], s: [1.2, 0.05, 0.15] })));

  // ---- 지도 ----
  const map = (x0, x1, z0, z1, label, o) => floorMaps.push(Object.assign({ x: x0, z: z0, w: x1 - x0, d: z1 - z0, fog: false, label: label || '' }, o));
  map(0, F5.xe, F5.zN, F5.zS, '남쪽 복도'); map(F5.xW, 0, F5.hallN, F5.zS, '접합부');
  map(F5.xW, F5.passE, -6.45, F5.hallN); map(F5.passW, F5.passE, F5.rearS, -6.45, '보행로'); map(F5.passW, S.x1, F5.rearN, F5.rearS); map(F5.seoW, F5.seoE, F5.seoEnd, F5.rearN, '5서 복도');
  map(S.x0, S.x1, F5.rearS, F5.hallN, '계단', { stair: true });
  for (const r of NORTH_ROOMS) map(r.x0, r.x1, -F5.zOut, F5.zN, r.key);
  for (const r of SOUTH_ROOMS) map(r.x0, r.x1, F5.zS, F5.zOut, r.key);
  for (const r of WEST_ROOMS) map(F5.xOut, r.x, r.z0, r.z1, r.plate ? r.plate[0] : r.key, { small: r.key === '538B' });
  map(F5.xOut, F5.passW, -15.9, F5.fire, '', { fog: true }); map(S.x1, 6.75, -16.2, F5.fire, '', { fog: true }); // 뚫린 공간
  for (const r of SEO_ROOMS) r.side === 'W' ? map(F5.xOut, F5.seoW, r.z0, r.z1, r.key) : map(F5.seoE, 6.75, r.z0, r.z1, r.key);
}

// ---- 계단실 문 (v04.1) ----
// v04.0까지는 열린 채 굳은 판이라 눌러도 움직이지 않았다. 가까이에서 누르거나 E로 여닫는다. 시작할 때는 사진처럼 열려 있다.
// 문은 계단실 안쪽으로 열린다. angle 0 = 벽에 붙게 젖힘, PI = 닫힘. 유령은 닫힌 문도 밀고 지나간다(updateGhost) — 문 때문에 추격 규칙이 바뀌지 않게 한다.
const DOOR_LEAF = 1.14, DOOR_REACH = 3, DOOR_TIME = 0.5;
const stairDoor = { closed: false, angle: 0, parts: [], collider: null, hinges: [], x: 0, z: 0, info: null };
function buildStairDoor(d0, d1, z) {
  const D = stairDoor;
  D.hinges = [d0, d1]; D.x = (d0 + d1) / 2; D.z = z;
  D.info = infoFor('', ''); D.collider = { x0: d0, x1: d1, z0: z - 0.03, z1: F5.hallN + 0.1 };
  for (const side of [-1, 1]) {
    const add = (r, y, off, sx, sy, sz, mat) => { const m = box(0, y, 0, sx, sy, sz, mat, D.info); m.userData.stairDoor = true; D.parts.push({ m, side, r, off }); };
    add(0.02 + DOOR_LEAF / 2, 1.03, 0, DOOR_LEAF, 2.06, 0.05, matFireDoor);
    for (const off of [-0.045, 0.045]) add(DOOR_LEAF - 0.1, 1.02, off, 0.05, 0.22, 0.04, matBase); // 손잡이 (모식)
    add(0.02 + DOOR_LEAF - 0.008, 1.03, 0, 0.016, 2.062, 0.054, matBase); // 닫혔을 때 두 짝의 경계가 보이게
  }
  poseStairDoor(); labelStairDoor();
}
function poseStairDoor() {
  const D = stairDoor, c = Math.cos(D.angle), s = Math.sin(D.angle);
  for (const p of D.parts) { // 경첩에서 r만큼 나간 자리. off는 문짝 면에 수직인 거리
    p.m.position.x = D.hinges[p.side < 0 ? 0 : 1] + p.side * (c * p.r + s * p.off);
    p.m.position.z = D.z - s * p.r + c * p.off;
    p.m.rotation.y = p.side * D.angle;
  }
}
function labelStairDoor() {
  stairDoor.info.title = `계단실 문 (${stairDoor.closed ? '닫힘' : '열림'})`;
  stairDoor.info.body = '계단실의 쌍여닫이문. 접합부 사진에서 열려 있고, 5F-8 구역도에도 쌍여닫이로 그려져 있다. 문짝과 손잡이 모양은 모식이다. 가까이에서 누르거나 조사(E)하면 여닫을 수 있다.';
}
function setStairDoor(closed) {
  const D = stairDoor, k = colliders.indexOf(D.collider);
  D.closed = closed; labelStairDoor();
  if (closed && k < 0) colliders.push(D.collider);
  if (!closed && k >= 0) colliders.splice(k, 1);
}
function updateStairDoor(dt) {
  const D = stairDoor, to = D.closed ? Math.PI : 0;
  if (D.angle === to) return;
  const step = Math.PI / DOOR_TIME * dt;
  D.angle = Math.abs(to - D.angle) <= step ? to : D.angle + Math.sign(to - D.angle) * step;
  poseStairDoor();
}
const stairDoorMoving = () => stairDoor.angle !== (stairDoor.closed ? Math.PI : 0);
// 문짝이 쓸고 지나가는 자리나 문턱에 서 있으면 움직이지 않는다 — 문이 몸을 지나가거나, 닫힌 문 속에 갇히지 않게
function inStairDoorWay(x, z) {
  const D = stairDoor, c = D.collider, r = 0.36;
  if (x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1) return true;
  return z < D.z && D.hinges.some((h) => Math.hypot(x - h, z - D.z) < DOOR_LEAF + 0.22);
}
function useStairDoor() {
  if (stairDoorMoving()) return;
  if (inStairDoorWay(playerState.x, playerState.z)) { showGameMessage('문이 움직일 자리에 서 있다. 한 걸음 물러서야 한다.'); beepGame(160, 0.15); return; }
  setStairDoor(!stairDoor.closed);
  showGameMessage(stairDoor.closed ? '계단실 문을 닫았다.' : '계단실 문을 열었다.', 1800); beepGame(stairDoor.closed ? 150 : 210, 0.18);
}
const stairDoorDist = () => Math.hypot(stairDoor.x - playerState.x, stairDoor.z - playerState.z);
// E로 쓸 때는 문을 바라보고 있어야 한다 — 쪽지를 주우려다 문을 건드리지 않게
function facingStairDoor() {
  const d = stairDoorDist();
  return d < 2.4 && d > 0.01 && (-Math.sin(playerState.yaw) * (stairDoor.x - playerState.x) - Math.cos(playerState.yaw) * (stairDoor.z - playerState.z)) / d > 0.75;
}

// ---- 계단실 ----
// 3층 공사도면: 문 있는 방 하나에 남쪽 홀과 북쪽 홀에서 각각 올라가고 내려가는 계단이 등을 맞대고, 반 층 참을 함께 쓴다.
// 5층 구역도의 앞쪽 절반도 같다(서쪽 DN, 동쪽 UP). 북쪽 절반은 남쪽을 180도 돌린 모양이다.
// 높이(반 층 1.98m)는 층고 3.96m에서 계산한 값이고, 난간과 천장 모양은 계단 사진을 따른 모식이다.
function buildStairwell() {
  const S = F5.stair, cx = (S.x0 + S.x1) / 2, cz = (S.z0 + S.z1) / 2, half = S.n * S.rise, top = 4.8, low = -2.2, land = S.z0 - S.n * S.run;
  const info = infoFor('계단', '접합부와 5서관 쪽 홀에서 함께 쓰는 계단. 5F-8 구역도에서 서쪽이 내려가는 줄(DN), 동쪽이 올라가는 줄(UP)이다. 이 게임에는 5층만 있어 오르내릴 수 없다.');
  const orange = new MeshStandardMaterial({ color: 0xA8522A, roughness: 0.55 }), black = new MeshStandardMaterial({ color: 0x17181A, roughness: 0.6 });
  const steps = [], noses = [], posts = [], over = [];
  for (const s of [1, -1]) { // 1 = 남쪽 줄, -1 = 북쪽 줄 (180도 돌림)
    const X = (x) => cx + s * (x - cx), Z = (z) => cz + s * (z - cz), west = (S.x0 + S.mid - 0.13) / 2, east = (S.mid - 0.13 + S.x1) / 2, ww = S.mid - 0.13 - S.x0, ew = S.x1 - S.mid + 0.13;
    for (let i = 0; i < S.n; i++) {
      const z = S.z0 - (i + 0.5) * S.run, up = S.rise * (i + 1), dn = -S.rise * (i + 1);
      steps.push({ p: [X(east), (up + low) / 2, Z(z)], s: [ew, up - low, S.run] }, { p: [X(west), (dn + low) / 2, Z(z)], s: [ww, dn - low, S.run] });
      noses.push({ p: [X(east), up + 0.006, Z(z + S.run / 2 - 0.03)], s: [ew, 0.012, 0.05] }, { p: [X(west), dn + 0.006, Z(z + S.run / 2 - 0.03)], s: [ww, 0.012, 0.05] });
      posts.push({ p: [X(S.mid + 0.07), up + 0.4, Z(z)], s: [0.025, 0.8, 0.025] }, { p: [X(S.mid - 0.07), dn + 0.5, Z(z)], s: [0.025, 0.8, 0.025] });
      over.push({ p: [X(west), half + S.rise * (i + 0.5), Z(land + (i + 0.5) * S.run)], s: [ww, S.rise, S.run] }); // 내려가는 줄 위로 지나가는 윗단
    }
    const len = Math.hypot(S.n * S.run, half), ang = Math.atan2(half, S.n * S.run), mid = (S.z0 + land) / 2;
    const slope = (x, y, w, t, mat, a) => { const m = box(X(x), y, Z(mid), w, t, len, mat, info); m.rotation.x = s * a; return m; };
    slope(S.mid + 0.07, half / 2 + 0.92, 0.09, 0.07, orange, ang); slope(S.mid - 0.07, -half / 2 + 0.82, 0.09, 0.07, orange, -ang);
    slope(west, half * 1.5 - 0.17, ww, 0.12, matMint, -ang);                                                         // 비스듬한 천장 (접합부 사진)
    box(X(S.mid), 0.9, Z(S.z0 + 0.12), 0.36, 0.16, 0.3, orange, info); posts.push({ p: [X(S.mid + 0.1), 0.42, Z(S.z0 + 0.12)], s: [0.04, 0.84, 0.04] }, { p: [X(S.mid - 0.1), 0.42, Z(S.z0 + 0.12)], s: [0.04, 0.84, 0.04] });
    box(cx, (WALL_H + top) / 2, Z(S.z0) - s * 0.05 + s * 0.1, S.x1 - S.x0, top - WALL_H, 0.1, matMint, null);        // 천장 위로 뚫린 곳의 앞뒤 막이
    box(cx, -1.1, Z(S.z0) + s * 0.05, S.x1 - S.x0, 2.18, 0.1, matMint, null);                                      // 바닥 아래 막이
  }
  inst(geoBox, matStep, steps, info); inst(geoBox, matStep, over, info); inst(geoBox, matMetal, noses); inst(geoBox, black, posts);
  for (const y of [half - 0.1, -half - 0.1]) box(cx, y, cz, S.x1 - S.x0, 0.2, land - (2 * cz - land), matStep, info);   // 반 층 참
  box(cx, top + 0.05, cz, S.x1 - S.x0, 0.1, S.z0 - S.z1 + 0.4, matMint, null);
  addCollider(S.x0, S.x1, S.z1, S.z0);                                                                             // 단 위로는 못 올라간다
  // 옆벽. 서쪽 벽과 화장실 앞 길 사이는 문 달린 샤프트라 속을 채운다
  const zs = F5.hallN - 0.1, zn = F5.rearS;
  box((F5.passE + S.x0) / 2, WALL_H / 2, (zs + zn) / 2, S.x0 - F5.passE, WALL_H, zs - zn, matWall, null); addCollider(F5.passE, S.x0, zn, zs);
  wall(S.x1 + 0.05, F5.rearN, S.x1 + 0.05, zs, { t: 0.1 });
  for (const x of [S.x0 + 0.01, S.x1 - 0.01]) { box(x, (top + low) / 2, (zs + zn) / 2, 0.02, top - low, zs - zn, matMint, null); box(x, 0.075, (zs + S.z0) / 2, 0.05, 0.15, zs - S.z0, matBase, null); }
  const D = F5.stairDoor, d0 = D.at - D.w / 2, d1 = D.at + D.w / 2;
  for (const [a, b] of [[S.x0, d0], [d1, S.x1]]) box((a + b) / 2, WALL_H / 2, zs - 0.01, b - a, WALL_H, 0.02, matMint, null);
  box(D.at, (DOOR_H + WALL_H) / 2, zs - 0.01, D.w, WALL_H - DOOR_H, 0.02, matMint, null);
  ceilSlab(S.x0, S.z0, S.x1 - S.x0, zs - S.z0, matMint).position.y -= 0.004;
  // 문틀과 안쪽으로 젖혀 둔 문짝
  for (const x of [d0 + 0.03, d1 - 0.03]) box(x, 1.05, F5.hallN, 0.06, 2.1, 0.26, matMetal, null);
  box(D.at, 2.07, F5.hallN, D.w, 0.06, 0.26, matMetal, null);
  buildStairDoor(d0, d1, zs - 0.06);
  box(S.x0 + 0.05, 1.15, -6.5, 0.06, 1.8, 0.95, matMetal, infoFor('소화전 (추정)', '계단실 서쪽 벽의 금속 문. 소화전함으로 추정 (2026-11-10 알돌). 승강기가 아니다. 접합부 사진 기준.'));
  placedProps.push({ name: 'stairwell', x: cx, z: cz });
}
