// ================= 532호 내부 (게임 v04.0 — 실제 크기) =================
// 근거: 답사 사진 85(실내)·86(창밖), 5F-8 구역도(폭 10.8m, 문·기둥 자리), 3층 공사도면(깊이). 창=북쪽 안뜰, 문=남쪽 복도, 스크린이 걸린 앞벽은 동쪽 벽이다.
// v04.0: 폭 5.74 → 10.8m(벽 중심). 폭:깊이가 구역도와 맞아서 사진대로 4열×6줄(48석)과 뒤쪽 아치창이 들어간다.
// 모식: 가구 치수, 창 폭과 높이, 아치창 크기는 사진에서 어림한 값이다(실측 아님). 사진 오른쪽 앞의 문틀 같은 갈색 테두리는 도면에 문이 하나라 넣지 않았다(미확인).
const ROOM532 = {
  x0: 10.9, x1: 21.5, z0: -10.9, z1: -1.85, // 벽 안쪽 면
  door: { x0: 11.45, x1: 12.45 },
  pillar: { x: 14.4, w: 0.65, d: 0.45 }, // 구역도: 문 쪽 벽의 기둥(X5). 사진 85 오른쪽의 큰 기둥
  win: { x0: 14.8, x1: 20.6, y0: 0.3, y1: 2.5 },
  arch: { x: 12.55, r: 1.4, y: 0.35 },   // 사진 85 왼쪽 뒤의 반원창
  board: { x: 21.46, y: 1.8, z: -6.95, w: 4.9, h: 1.25, color: 0xF7F7F5, face: 'W' },
  screen: { x: 21.36, y: 1.66, z: -5.9, w: 2.6, h: 1.68 },
  projector: { x: 18.6, y: 2.33, z: -5.9 },
  desk: { w: 1.1, d: 0.45, h: 0.73 },
  deskZ: [-9.55, -7.65, -5.75, -3.85],         // 4열 (창가 → 문 쪽), 사이 통로 0.8m
  deskX: [18.9, 18.0, 17.1, 16.2, 15.3, 14.4], // 6줄 (앞 → 뒤)
};

function buildRoom532() {
  const R = ROOM532, Q = R.door, W = R.x1 - R.x0, D = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  const rnd = seeded(532);
  const std = (color, roughness, extra) => new MeshStandardMaterial(Object.assign({ color, roughness }, extra || {}));

  // ---- 바닥: 회색 2색 체커 타일 ----
  const T = 0.45;
  const floorTex = canvasTex(512, 512, (g) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const lightTile = (i + j) % 2 === 0;
      g.save(); g.beginPath(); g.rect(i * 256, j * 256, 256, 256); g.clip();
      g.fillStyle = lightTile ? '#8B8F8C' : '#5F6463'; g.fillRect(i * 256, j * 256, 256, 256);
      g.translate(i * 256, j * 256);
      speckle(g, 256, 256, rnd, 900, lightTile ? ['#9A9E9A', '#7D827F', '#A4A7A2'] : ['#6D7271', '#525757', '#767A78'], 14, 1.6);
      g.restore();
    }
    g.strokeStyle = 'rgba(30,33,33,0.55)'; g.lineWidth = 2;
    g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); g.strokeRect(256, 0, 256, 256); g.strokeRect(0, 256, 256, 256);
  }, [W / (T * 2), D / (T * 2)]);
  const floor = new Mesh(new PlaneGeometry(W, D), std(0xFFFFFF, 0.42, { map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(cx, 0.012, cz);
  floor.userData.info = infoFor('532호 바닥', '회색 두 색이 엇갈리는 타일 바닥. 답사 사진 85 기준, 타일 크기는 모식.');
  pickables.push(floor); scene.add(floor);

  // ---- 천장: 흡음 타일 + 매립등 + 에어컨 ----
  ceilSlab(R.x0 - 0.1, -11, W + 0.2, 9.25);
  box((Q.x0 + Q.x1) / 2, 0.004, -1.75, Q.x1 - Q.x0, 0.012, 0.24, matStep, null); // 문지방
  const ceilTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#D9D8D2'; g.fillRect(0, 0, 512, 512);
    speckle(g, 512, 512, rnd, 2600, ['#C2C1BA', '#B4B3AC', '#CFCEC7'], 6, 2.4);
    g.strokeStyle = '#B9B8B1'; g.lineWidth = 2;
    for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, i * 256); g.lineTo(512, i * 256); g.stroke(); }
    g.beginPath(); g.moveTo(1, 0); g.lineTo(1, 256); g.moveTo(256, 256); g.lineTo(256, 512); g.stroke(); // 엇갈린 이음매
  }, [W / 1.2, D / 0.6]);
  const ceil = new Mesh(new PlaneGeometry(W, D), std(0xFFFFFF, 0.95, { map: ceilTex }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, WALL_H - 0.006, cz); scene.add(ceil);
  // 매립등 12개. 밤이라 일부만 켜져 있다(연출) — 광원은 1개만 써서 부하를 늘리지 않는다.
  const lampSpots = [];
  for (const x of [R.x0 + 1.9, cx + 0.2, R.x1 - 1.7]) for (const z of [-9.6, -7.4, -4.9, -2.95]) lampSpots.push({ x, z });
  const isOn = (s) => (s.x > cx + 1 && s.z === -4.9) || (s.x < cx && s.z === -7.4);
  const lampItem = (s) => ({ p: [s.x, WALL_H - 0.012, s.z], s: [0.3, 0.016, 1.25] });
  const lampInfo = infoFor('천장 매립등', '긴 직사각형 매립 형광등. 답사 사진 85 기준, 개수와 자리는 모식. 켜진 등은 밤 분위기에 맞춘 연출.');
  inst(geoBox, std(0xBFC2BE, 0.5), lampSpots.filter((s) => !isOn(s)).map(lampItem), lampInfo);
  inst(geoBox, new MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFF2DD, emissiveIntensity: 0.9 }), lampSpots.filter(isOn).map(lampItem), lampInfo);
  const roomLight = new PointLight(0xFFF2DD, 10, 14, 1.5); // v04.0: 방이 1.8배 넓어져 세기와 닿는 거리를 함께 늘렸다
  roomLight.position.set(cx, 2.3, -6.1); scene.add(roomLight);
  const acTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#D6D3C8'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#8F8C82'; g.fillRect(58, 58, 140, 140);
    g.fillStyle = '#C2BFB3'; for (let y = 62; y < 196; y += 9) g.fillRect(60, y, 136, 5);
    g.fillStyle = '#6E6B63'; g.fillRect(58, 22, 140, 14); g.fillRect(58, 220, 140, 14); g.fillRect(22, 58, 14, 140); g.fillRect(220, 58, 14, 140);
  });
  inst(geoBox, std(0xFFFFFF, 0.6, { map: acTex }), [-8.5, -3.95].map((z) => ({ p: [cx, WALL_H - 0.02, z], s: [0.9, 0.035, 0.9] })),
    infoFor('천장형 에어컨', '천장 카세트 에어컨 2대. 답사 사진 85 기준.'));

  // ---- 벽: 크림색 마감 + 검은 걸레받이 (기존 벽 안쪽에 얇게 덧댄다) ----
  const cream = std(0xD9CFB4, 0.93), t = 0.012, w = R.win;
  const skin = (x0, x1, y0, y1, z0, z1) => box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, cream, null);
  skin(R.x0, R.x0 + t, 0, WALL_H, R.z0, R.z1);                     // 서쪽(뒤)
  skin(R.x1 - t, R.x1, 0, WALL_H, R.z0, R.z1);                     // 동쪽(앞)
  skin(R.x0, Q.x0, 0, WALL_H, R.z1 - t, R.z1);                   // 남쪽(문 왼편)
  skin(Q.x1, R.x1, 0, WALL_H, R.z1 - t, R.z1);                   // 남쪽(문 오른편)
  skin(Q.x0, Q.x1, DOOR_H, WALL_H, R.z1 - t, R.z1);            // 문 위
  const wallL = 14.5; // 여기부터 서쪽은 아치창 벽 (아래에서 한 장으로 만든다)
  skin(wallL, w.x0, 0, WALL_H, R.z0, R.z0 + t);                    // 북쪽(창 양옆·위·아래)
  skin(w.x1, R.x1, 0, WALL_H, R.z0, R.z0 + t);
  skin(w.x0, w.x1, 0, w.y0, R.z0, R.z0 + t);
  skin(w.x0, w.x1, w.y1, WALL_H, R.z0, R.z0 + t);
  inst(geoBox, std(0x1F2224, 0.7), [
    { p: [R.x0 + 0.02, 0.06, cz], s: [0.03, 0.12, D] }, { p: [R.x1 - 0.02, 0.06, cz], s: [0.03, 0.12, D] },
    { p: [cx, 0.06, R.z0 + 0.02], s: [W, 0.12, 0.03] },
    { p: [(R.x0 + Q.x0) / 2, 0.06, R.z1 - 0.02], s: [Q.x0 - R.x0, 0.12, 0.03] },
    { p: [(Q.x1 + R.x1) / 2, 0.06, R.z1 - 0.02], s: [R.x1 - Q.x1, 0.12, 0.03] },
  ]);
  const C = R.pillar;
  box(C.x, WALL_H / 2, R.z1 - C.d / 2, C.w, WALL_H, C.d, cream, infoFor('벽 기둥', '문 쪽 벽에서 튀어나온 기둥. 답사 사진 85와 구역도 기준, 크기는 모식.'));
  addCollider(C.x - C.w / 2, C.x + C.w / 2, R.z1 - C.d, R.z1);

  // ---- 창: 북쪽 벽. 벽 구멍은 buildWorld가 뚫고, 여기서 위아래 벽·창틀·유리·난간·블라인드를 채운다 ----
  const ww = w.x1 - w.x0, wx = (w.x0 + w.x1) / 2, frame = std(0x4B443D, 0.45, { metalness: 0.5 });
  box(wx, w.y0 / 2, -11, ww, w.y0, 0.2, matWall, null);
  box(wx, (w.y1 + WALL_H) / 2, -11, ww, WALL_H - w.y1, 0.2, matWall, null);
  for (const [a, b] of [[wallL, w.x0], [w.x1, 21.5]]) box((a + b) / 2, WALL_H / 2, -11, b - a, WALL_H, 0.2, matWall, null);
  addCollider(R.x0, R.x1, -11.1, -10.9); // 아치창과 큰 창을 함께 막는다
  // 뒤쪽 아치창: 반원 구멍을 낸 벽 한 장 + 틀 + 난간
  const A = R.arch, arc = (r) => [...Array(33).keys()].map((i) => { const a = Math.PI * i / 32; return [A.x + r * Math.cos(a), A.y + r * Math.sin(a)]; });
  const panel = new Shape(); panel.moveTo(R.x0, 0); panel.lineTo(wallL, 0); panel.lineTo(wallL, WALL_H); panel.lineTo(R.x0, WALL_H); panel.lineTo(R.x0, 0);
  const hole = new Path(); arc(A.r).forEach(([x, y], i) => i ? hole.lineTo(x, y) : hole.moveTo(x, y)); hole.lineTo(A.x + A.r, A.y); panel.holes.push(hole);
  const archWall = new Mesh(new ExtrudeGeometry(panel, { depth: 0.2 + t, bevelEnabled: false }), cream); archWall.position.set(0, 0, -11.1); scene.add(archWall);
  const archFrame = std(0x4B443D, 0.45, { metalness: 0.5 }), archInfo = infoFor('532호 아치창', '교실 뒤쪽의 반원 창. 답사 사진 85 왼쪽 끝에 일부만 보여 크기는 모식이다.');
  const rim = new Mesh(tubeThrough(arc(A.r).map(([x, y]) => [x, y, -10.94]), 0.04, 48, 6), archFrame); rim.userData.info = archInfo; pickables.push(rim); scene.add(rim);
  const rib = (x) => Math.sqrt(Math.max(0, A.r * A.r - (x - A.x) * (x - A.x)));
  inst(geoBox, archFrame, [{ p: [A.x, A.y + 0.02, -10.96], s: [A.r * 2, 0.06, 0.12] }, { p: [A.x, A.y + 0.62, -10.98], s: [2 * Math.sqrt(A.r * A.r - 0.62 * 0.62), 0.05, 0.06] }]
    .concat([-0.6, 0, 0.6].map((o) => ({ p: [A.x + o, A.y + rib(A.x + o) / 2, -10.98], s: [0.05, rib(A.x + o), 0.06] }))), archInfo);
  const archBars = []; for (let x = A.x - A.r + 0.14; x < A.x + A.r - 0.1; x += 0.125) { const h = Math.min(0.58, rib(x)); archBars.push({ p: [x, A.y + h / 2, -10.9], s: [0.016, h, 0.016] }); }
  inst(geoBox, std(0x15171A, 0.5, { metalness: 0.4 }), archBars);
  const bays = 4, bw = ww / bays, frames = [];
  for (let i = 0; i <= bays; i++) frames.push({ p: [w.x0 + i * bw, (w.y0 + w.y1) / 2, -11], s: [i % bays ? 0.07 : 0.1, w.y1 - w.y0, 0.12] });
  for (const y of [w.y0 + 0.03, 0.92, w.y1 - 0.03]) frames.push({ p: [wx, y, -11], s: [ww, y === 0.92 ? 0.1 : 0.06, 0.12] });
  for (let i = 0; i < bays; i++) frames.push({ p: [w.x0 + (i + 0.5) * bw, 1.7, -11.02], s: [0.045, 1.5, 0.05] }); // 미닫이 겹침 틀
  inst(geoBox, frame, frames, infoFor('532호 창', '안뜰 쪽 미닫이 창. 아래는 고정창, 안쪽에 검은 난간이 있다. 답사 사진 85·86 기준.'));
  const glass = new Mesh(new PlaneGeometry(ww, w.y1 - w.y0), new MeshStandardMaterial({ color: 0x8FB0B8, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false }));
  glass.position.set(wx, (w.y0 + w.y1) / 2, -11.0); scene.add(glass);
  const bars = [{ p: [wx, 0.98, -10.92], s: [ww, 0.035, 0.03] }, { p: [wx, 0.4, -10.92], s: [ww, 0.025, 0.025] }];
  for (let x = w.x0 + 0.08; x < w.x1; x += 0.125) bars.push({ p: [x, 0.69, -10.92], s: [0.016, 0.58, 0.016] });
  inst(geoBox, std(0x15171A, 0.5, { metalness: 0.4 }), bars);
  // 롤 블라인드 4장. 사진은 세 번째만 올라가 있다. 가운데 두 장은 창밖이 보이도록 더 올렸다(연출).
  const blindTex = canvasTex(64, 256, (g) => { g.fillStyle = '#8E9176'; g.fillRect(0, 0, 64, 256); speckle(g, 64, 256, rnd, 700, ['#959880', '#868A6F'], 9, 1); });
  const blindBottoms = [0.34, 1.86, 2.02, 0.34];
  inst(geoBox, std(0xFFFFFF, 0.95, { map: blindTex }), blindBottoms.map((y, i) => ({ p: [w.x0 + (i + 0.5) * bw, (y + 2.62) / 2, -10.86], s: [bw - 0.025, 2.62 - y, 0.012] })),
    infoFor('롤 블라인드', '올리브빛 롤 블라인드. 답사 사진 85 기준, 올린 높이는 창밖이 보이도록 정한 연출.'));
  inst(geoBox, std(0x77796A, 0.6), blindBottoms.map((y, i) => ({ p: [w.x0 + (i + 0.5) * bw, y, -10.86], s: [bw - 0.025, 0.025, 0.028] })));

  // ---- 앞벽(동쪽): 흰 보드 + 내려온 스크린 + 스피커 + 낮은 단 ----
  const B = R.board, metal = std(0x9AA0A6, 0.4, { metalness: 0.6 });
  box(B.x + 0.02, B.y, B.z, 0.02, B.h + 0.08, B.w + 0.08, metal, null);
  const whiteboardMesh = new Mesh(new PlaneGeometry(B.w, B.h), std(B.color, 0.35));
  whiteboardMesh.position.set(B.x + 0.005, B.y, B.z); whiteboardMesh.rotation.y = -Math.PI / 2;
  whiteboardMesh.userData.info = infoFor('화이트보드', 'C1 결정(2026-11-23): 실측 사진 85번의 532호 앞벽은 녹색 칠판이나, 알돌 선택으로 흰 보드로 했다. 길이와 자리는 사진 비율에 맞췄다.');
  pickables.push(whiteboardMesh); scene.add(whiteboardMesh);
  box(B.x - 0.03, B.y - B.h / 2 - 0.03, B.z, 0.08, 0.03, B.w, metal, null);
  const S = R.screen;
  loadGLB(GLB_B64.screen, (obj) => { // GLB 화면 1.8×1.1m → 사진 비율 2.6×1.68m
    obj.position.set(S.x, S.y, S.z); obj.rotation.y = -Math.PI / 2; obj.scale.set(S.w / 1.8, S.h / 1.1, 1);
    makeGLBPickable(obj, infoFor('스크린', '보드 오른쪽 절반을 가리며 내려온 프로젝션 스크린. 답사 사진 85 기준.'));
    scene.add(obj);
  });
  box(S.x + 0.02, S.y + S.h / 2 + 0.07, S.z, 0.1, 0.1, S.w + 0.16, std(0xE4E2DA, 0.5), null); // 스크린 통
  const P = R.projector;
  loadGLB(GLB_B64.projector, (obj) => {
    obj.position.set(P.x, P.y, P.z); obj.rotation.y = Math.PI / 2; // 렌즈(+z)가 동쪽 스크린을 향하게
    makeGLBPickable(obj, infoFor('프로젝터', '532호 천장에 매달린 프로젝터. 동쪽 벽 스크린을 향해 있다.'));
    scene.add(obj);
  });
  inst(geoBox, std(0x141517, 0.6), [-10.72, -2.3].map((z) => ({ p: [R.x1 - 0.15, 2.42, z], s: [0.2, 0.26, 0.24], r: [0, 0, -0.18] })), infoFor('스피커', '앞쪽 두 모서리의 검은 스피커. 답사 사진 85 기준.'));
  box(R.x1 - 0.23, 0.06, -6.3, 0.44, 0.12, 4.0, std(0x7E5538, 0.55), infoFor('낮은 나무 단', '앞벽 아래의 낮은 나무 단. 답사 사진 85에 일부만 보여 길이는 모식.'));

  // ---- 전자교탁(흰색) + 나무 교탁 ----
  const lx = R.x1 - 0.5;
  box(lx, 0.45, -9.95, 0.56, 0.9, 1.15, std(0xC9CDD0, 0.45), infoFor('전자교탁', '흰색 전자교탁. 답사 사진 85 기준 — 로고는 넣지 않았다.'));
  box(lx, 0.915, -9.95, 0.62, 0.03, 1.22, std(0x6C7378, 0.4), null);
  box(lx + 0.05, 1.03, -9.75, 0.03, 0.22, 0.38, std(0x0E0F11, 0.3), null);
  const gooseneck = new Mesh(tubeThrough([[0, 0, 0], [0, 0.25, 0], [0.06, 0.42, 0.04], [0.16, 0.5, 0.1]], 0.006, 14, 5), std(0x1A1B1D, 0.5));
  gooseneck.position.set(lx, 0.93, -10.3); scene.add(gooseneck);
  addCollider(lx - 0.31, lx + 0.31, -10.56, -9.34);
  const oak = std(0x94643C, 0.5);
  box(lx, 0.53, -8.85, 0.46, 1.06, 0.7, oak, infoFor('나무 교탁', '전자교탁 옆의 나무 교탁. 답사 사진 85 기준 — 로고는 넣지 않았다.'));
  const slope = box(lx, 1.09, -8.85, 0.54, 0.035, 0.78, oak, null); slope.rotation.z = 0.1;
  addCollider(lx - 0.27, lx + 0.27, -9.24, -8.46);

  // ---- 2인 책상 + 의자: 4열 × 6줄 ----
  const K = R.desk, desks = [], chairs = [];
  for (const z of R.deskZ) for (const x of R.deskX) {
    desks.push({ x, z }); placedProps.push({ name: 'desk532', x, z });
    for (const o of [-0.27, 0.27]) {
      const jitter = (rnd() - 0.5);
      chairs.push({ x: x - 0.42 + jitter * 0.05, z: z + o, ry: jitter * 0.16 });
      placedProps.push({ name: 'chair532', x: x - 0.42, z: z + o });
    }
  }
  const deskInfo = infoFor('2인 책상', '밝은 나무 상판, 회색 다리, 앞쪽 바퀴 2개, 앞가림판이 있는 2인 책상. 답사 사진 85 기준으로 4열×6줄(48석)을 놓았다. 줄 간격은 모식이다.');
  const woodTex = canvasTex(256, 128, (g) => { g.fillStyle = '#D8BF93'; g.fillRect(0, 0, 256, 128); speckle(g, 256, 128, rnd, 420, ['#DEC79E', '#D0B688', '#CDB282'], 60, 1.1); });
  woodTex.wrapS = RepeatWrapping; woodTex.wrapT = RepeatWrapping;
  const topGeo = roundedPlate(K.w, K.d, 0.035, 0.026);
  inst(topGeo, std(0xFFFFFF, 0.5, { map: woodTex }), placeParts(desks, [{ p: [0, K.h - 0.026, 0], r: [-Math.PI / 2, Math.PI / 2, 0] }]), deskInfo);
  inst(geoBox, std(0xBE9F6E, 0.6), placeParts(desks, [{ p: [0.13, 0.52, 0], s: [0.018, 0.32, K.w - 0.16] }]), deskInfo);
  const steel = std(0x8D949B, 0.4, { metalness: 0.45 });
  const lz = K.w / 2 - 0.05;
  inst(new CylinderGeometry(0.019, 0.019, 0.7, 10), steel, placeParts(desks, [
    { p: [-0.18, 0.35, -lz] }, { p: [-0.18, 0.35, lz] },
    { p: [0.18, 0.38, -lz], s: [1, 0.92, 1] }, { p: [0.18, 0.38, lz], s: [1, 0.92, 1] }]), deskInfo);
  inst(geoBox, steel, placeParts(desks, [{ p: [0, 0.68, -lz], s: [0.38, 0.04, 0.025] }, { p: [0, 0.68, lz], s: [0.38, 0.04, 0.025] }]));
  inst(new CylinderGeometry(0.032, 0.032, 0.03, 12), std(0x17181A, 0.6), placeParts(desks, [{ p: [0.18, 0.033, -lz], r: [Math.PI / 2, 0, 0] }, { p: [0.18, 0.033, lz], r: [Math.PI / 2, 0, 0] }]));

  const chairInfo = infoFor('의자', '검은 플라스틱 등받이와 크롬 썰매다리 의자. 답사 사진 85 기준.');
  const plastic = std(0x24272C, 0.55), chrome = std(0xC9CED3, 0.22, { metalness: 0.85 });
  inst(roundedPlate(0.42, 0.34, 0.07, 0.018, [[0, 0.03, 0.2, 0.026], [0, -0.03, 0.2, 0.026], [0, -0.09, 0.2, 0.026]]), plastic, placeParts(chairs, [{ p: [-0.2, 0.68, 0], r: [-0.14, Math.PI / 2, 0] }]), chairInfo);
  inst(roundedPlate(0.42, 0.4, 0.08, 0.022), plastic, placeParts(chairs, [{ p: [0, 0.44, 0], r: [-Math.PI / 2, Math.PI / 2, 0] }]), chairInfo);
  const sled = tubeThrough([[-0.23, 0.74, 0], [-0.19, 0.46, 0], [-0.22, 0.012, 0], [0.2, 0.012, 0], [0.16, 0.44, 0], [-0.02, 0.43, 0]], 0.0085, 40, 6);
  inst(sled, chrome, placeParts(chairs, [{ p: [0, 0, -0.2] }, { p: [0, 0, 0.2] }]), chairInfo);
  inst(geoBox, chrome, placeParts(chairs, [{ p: [-0.225, 0.71, 0], s: [0.012, 0.014, 0.4] }]));
  // 열마다 콜라이더 1개 — 줄 사이는 의자로 막혀 있어 지나갈 수 없고, 열 사이 0.8m 통로로 다닌다.
  const cx0 = Math.min(...R.deskX) - 0.68, cx1 = Math.max(...R.deskX) + K.d / 2;
  for (const z of R.deskZ) addCollider(cx0, cx1, z - K.w / 2, z + K.w / 2);

  placedProps.push(
    { name: 'room532floor', x: R.x0, z: -11 }, { name: 'room532ceiling', x: R.x0, z: -11 }, { name: 'room532light', x: cx, z: -6.1 },
    { name: 'window532', x: wx, z: -11 }, { name: 'whiteboard532', x: B.x, y: B.y, z: B.z }, { name: 'screen532', x: S.x, y: S.y, z: S.z },
    { name: 'projector532', x: P.x, y: P.y, z: P.z }, { name: 'lectern532', x: lx, z: -9.95 }, { name: 'podium532', x: lx, z: -8.85 });
  return { whiteboardMesh, whiteboard: B };
}
