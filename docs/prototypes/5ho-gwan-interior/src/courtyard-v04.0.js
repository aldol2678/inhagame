// ================= 안뜰 (532호 창밖, 게임 v04.0) =================
// v04.0: 5층을 실제 크기로 늘리면서 5서관 벽과 창의 자리가 옮겨져, 벽·나무·차를 함께 옮겼다. 그림은 v02.9와 같다.
// 근거 A: 답사 사진 86. 왼쪽 5서관 안뜰 쪽 벽, 정면 5북관, 노란 은행·붉은 단풍·녹색 나무, 콘크리트 주차면, 흰 차, 파란 물탱크 2개, 멀리 흰 고층.
// 모식: 층고(3.6m)·안뜰 크기·나무 자리는 실측이 아니다. 5북·5서 창의 방 배치는 미확인이라 창문 줄만 그린다.
// 밤 장면이라 색을 낮춰 자체 색(MeshBasic)으로 그린다 — 조명을 늘리지 않는다.
const COURT = { groundY: -14.4, roofY: 3.6, northZ: -46, westX: 6.87, dx: 6 }; // dx: 나무와 먼 건물을 새 창 자리에 맞춰 동쪽으로 옮긴 거리

function facadeTexture(seed, litRate, glassColor) {
  const rnd = seeded(seed), floors = 5, bays = 8, W = 1024, H = 640, bw = W / bays, fh = H / floors;
  return canvasTex(W, H, (g) => {
    g.fillStyle = '#4A4F55'; g.fillRect(0, 0, W, H);
    speckle(g, W, H, rnd, 500, ['#444950', '#50565C'], 6, 40);
    for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
      const x = b * bw + 12, y = f * fh + 26, w = bw - 24, h = fh * 0.46;
      const on = rnd() < litRate;
      g.fillStyle = '#23272B'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = on && rnd() < 0.8 ? '#C9B47E' : (rnd() < 0.5 ? glassColor : '#152226');
        g.fillRect(x + k * w / 4 + 1.5, y + h * 0.28, w / 4 - 3, h * 0.72);
        g.fillStyle = on ? '#9A8A62' : '#1B2A2E'; g.fillRect(x + k * w / 4 + 1.5, y, w / 4 - 3, h * 0.24);
      }
      g.strokeStyle = '#3E4348'; g.lineWidth = 1.5; // 창 아래 흰 패널 이음매
      g.strokeRect(x - 3, y + h + 8, (w + 6) / 2, fh - h - 38); g.strokeRect(x - 3 + (w + 6) / 2, y + h + 8, (w + 6) / 2, fh - h - 38);
      if (rnd() < 0.3) { g.fillStyle = '#6B6F72'; g.fillRect(x + w * 0.7, y + h + 4, 20, 17); g.fillStyle = '#33383C'; g.fillRect(x + w * 0.7 + 3, y + h + 7, 12, 11); } // 실외기
    }
    g.fillStyle = '#5E6469'; g.fillRect(0, 0, W, 10);
  });
}

function buildCourtyard() {
  const C = COURT, H = C.roofY - C.groundY, midY = (C.roofY + C.groundY) / 2;
  const basic = (o) => new MeshBasicMaterial(o);
  const flat = (x0, x1, z0, z1, y, mat) => { const m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m); return m; };
  const rnd = seeded(86);

  const lawnTex = canvasTex(256, 256, (g) => { g.fillStyle = '#12170F'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, rnd, 1500, ['#1A2115', '#221E10', '#0E120C'], 5, 3); }, [12, 8]);
  flat(C.westX, 70, C.northZ, -11, C.groundY, basic({ map: lawnTex }));
  const paveTex = canvasTex(256, 256, (g) => { g.fillStyle = '#2B2D2E'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, rnd, 900, ['#303334', '#262829'], 7, 3); g.strokeStyle = '#1D1F20'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256); }, [9, 2]);
  flat(C.westX, 58, -21, -11, C.groundY + 0.02, basic({ map: paveTex }));
  flat(C.westX, 13, C.northZ, -21, C.groundY + 0.02, basic({ map: paveTex }));

  // 정면 5북관
  const nMat = basic({ map: facadeTexture(551, 0.07, '#22383A') });
  const n = new Mesh(new PlaneGeometry(56, H), nMat); n.position.set(C.westX + 28, midY, C.northZ);
  n.userData.info = infoFor('5북관 (안뜰 쪽 벽)', '532호 창에서 보이는 정면 건물. 답사 사진 86 기준으로 흰 벽과 초록빛 창 줄만 그렸다. 방 배치는 미확인.');
  pickables.push(n); scene.add(n);
  // 왼쪽 5서관
  const wLen = -11.1 - C.northZ, wMat = basic({ map: facadeTexture(565, 0.05, '#1E3034') });
  const wst = new Mesh(new PlaneGeometry(wLen, H), wMat); wst.rotation.y = Math.PI / 2; wst.position.set(C.westX, midY, -11.1 - wLen / 2);
  wst.userData.info = infoFor('5서관 (안뜰 쪽 벽)', '532호 창 왼쪽으로 이어지는 벽. 답사 사진 86 기준 — 세로 기둥과 층마다 이어진 창.');
  pickables.push(wst); scene.add(wst);
  const ribs = []; for (let i = 0; i <= 8; i++) ribs.push({ p: [C.westX + 0.18, midY, -11.1 - i * wLen / 8], s: [0.36, H, 0.42] });
  for (let i = 0; i <= 8; i++) ribs.push({ p: [C.westX + i * 7, midY, C.northZ + 0.12], s: [0.4, H, 0.24] });
  inst(geoBox, basic({ color: 0x545A60 }), ribs);
  // 멀리 흰 고층
  const tTex = canvasTex(64, 256, (g) => { g.fillStyle = '#2C3036'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#171A1E'; for (const x of [8, 27, 46]) g.fillRect(x, 10, 10, 240); g.fillStyle = '#B79F68'; for (let i = 0; i < 9; i++) g.fillRect([8, 27, 46][(rnd() * 3) | 0], 14 + ((rnd() * 28) | 0) * 8, 10, 4); });
  inst(geoBox, basic({ map: tTex }), [{ p: [38 + C.dx, 8, -84], s: [11, 46, 11] }, { p: [17 + C.dx, 4, -100], s: [7, 34, 7] }]);

  // 나무: 은행(노랑)·단풍(빨강)·녹색. 잎 덩어리는 색마다 드로우콜 1번.
  const trunks = [], leaves = { ginkgo: [], maple: [], green: [] };
  const tree = (kind, x0, z, h, r) => {
    const x = x0 + C.dx;
    trunks.push({ p: [x, C.groundY + h * 0.25, z], s: [0.16 + h * 0.012, h * 0.5, 0.16 + h * 0.012] });
    const blobs = 30;
    for (let i = 0; i < blobs; i++) {
      const k = i / (blobs - 1), a = i * 2.4 + rnd(), spread = r * (0.95 * Math.sin(Math.PI * (0.12 + 0.88 * (1 - k))) + 0.04) * (0.35 + 0.65 * Math.sqrt(rnd())), s = r * (0.42 - 0.12 * k) * (0.75 + rnd() * 0.5);
      leaves[kind].push({ p: [x + Math.cos(a) * spread, C.groundY + h * (0.4 + 0.52 * k), z + Math.sin(a) * spread], r: [rnd() * 3, rnd() * 3, 0], s: [s, s * 0.85, s] });
    }
  };
  tree('ginkgo', 15.2, -31, 12.5, 3.0); tree('green', 21, -29, 14.5, 4.6); tree('ginkgo', 31, -34, 11, 3.0); tree('ginkgo', 36, -30, 10.5, 2.8);
  tree('maple', 14.2, -24.5, 6.6, 2.9); tree('maple', 27, -33, 8, 2.4); tree('maple', 24, -23.5, 5.6, 3.1); tree('green', 32, -25, 6, 2.7); tree('maple', 9, -42, 7, 2.2); tree('ginkgo', 12, -36, 8, 2.1);
  inst(new CylinderGeometry(0.7, 1, 1, 7), basic({ color: 0x17120E }), trunks);
  const leafGeo = new IcosahedronGeometry(1, 2); // 꼭짓점을 들쭉날쭉하게 밀어 잎 뭉치처럼 보이게 한다 (같은 자리 꼭짓점은 같은 값)
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i), q = Math.sin(Math.round(x * 97) * 12.9 + Math.round(y * 97) * 78.2 + Math.round(z * 97) * 37.7) * 43758.5;
    const k = 0.72 + 0.42 * (q - Math.floor(q)); lp.setXYZ(i, x * k, y * k, z * k);
  }
  leafGeo.computeVertexNormals();
  const leafMat = (color, glow) => new MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 1, roughness: 1, flatShading: true });
  const leafInfo = infoFor('안뜰 나무', '은행·단풍 등 가을 나무. 답사 사진 86 기준, 자리와 크기는 모식.');
  inst(leafGeo, leafMat(0x9A7420, 0x2A1D06), leaves.ginkgo, leafInfo);
  inst(leafGeo, leafMat(0x75202A, 0x210709), leaves.maple, leafInfo);
  inst(leafGeo, leafMat(0x59652A, 0x181C09), leaves.green, leafInfo);

  // 주차된 흰 차 + 파란 물탱크 2개
  const gy = C.groundY;
  inst(geoBox, basic({ color: 0x74797E }), [{ p: [10.2, gy + 0.55, -15.6], s: [1.75, 0.55, 4.3] }, { p: [10.2, gy + 1.02, -15.8], s: [1.5, 0.5, 2.2] }], infoFor('주차된 차', '안뜰 주차면의 흰 차. 답사 사진 86 기준 — 번호판·상표 없음.'));
  inst(geoBox, basic({ color: 0x101417 }), [{ p: [10.2, gy + 1.04, -15.8], s: [1.52, 0.36, 2.24] }]);
  inst(new CylinderGeometry(0.75, 0.8, 1.7, 14), basic({ color: 0x142C5C }), [{ p: [8.3, gy + 0.85, -25] }, { p: [8.3, gy + 0.85, -27] }], infoFor('파란 물탱크', '5서관 벽 옆의 파란 물탱크 2개. 답사 사진 86 기준.'));
  inst(new CylinderGeometry(0.3, 0.42, 0.25, 12), basic({ color: 0x0E1F42 }), [{ p: [8.3, gy + 1.82, -25] }, { p: [8.3, gy + 1.82, -27] }]);
  placedProps.push({ name: 'courtyard', x: 25, z: -28 });
}
