// 5남관 1층 아트리움 — 미리보기 월드 v01
// 근거: 사진 52~55(2026-11-09)와 사진 43의 기둥 안내판. 5남관 1층 도면은 없다.
//   · 안내판이 161–172호와 151–157호를 서로 반대 방향으로 가리키므로, 163~167호 쪽(52~54)과 156호 쪽(55)을 따로 만든다.
//   · 두 구역의 거리·방위·연결 통로와 아트리움 층수는 미확인이다. 문 간격 3.6m, 폭, 높이는 모식이다.
// 좌표: 1층 바닥 y=0. 163~167호 쪽은 x 0~20, 156호 쪽은 x 46~54 (둘 사이 거리는 실제가 아니다).
%%MODULES%%

const ATR = { low: -11 * 0.165, C: 2.55, F2: 3.05, gap: 1.65, west: { x0: 0, x1: 19.8 }, east: { x: 50, z0: 0, z1: -26 } };

function buildAtrium() {
  const { low, C, F2 } = ATR, T = 0.12, posts = [], balls = [];
  const tile = tiled([0.6, 0.6], [256, 256], (g, w, h, r) => { g.fillStyle = '#77756c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) { const v = 206 + r() * 22; g.fillStyle = `rgb(${v},${v},${v - 7})`; g.fillRect(i * 42.67 + 1.5, k * 42.67 + 1.5, 39.6, 39.6); } }, 0.45, 51);
  const wood = tiled([1.2, 0.3], [512, 128], (g, w, h, r) => { g.fillStyle = '#a8662e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = r() > 0.5 ? 'rgba(70,30,8,.12)' : 'rgba(240,180,110,.10)'; g.fillRect(r() * w, r() * h, 60 + r() * 220, 1 + r() * 2); } }, 0.42, 53);
  const netMap = canvasTex(128, 128, (g) => { g.strokeStyle = 'rgba(214,214,206,.95)'; g.lineWidth = 3; for (const q of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q + 64, 128); g.moveTo(q + 64, 0); g.lineTo(q, 128); g.stroke(); } }, [1, 1]);
  const net = (x0, x1, z0, z1, y) => { // 마름모 안전망
    const t = netMap.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 0.22, (z1 - z0) / 0.3);
    const m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), new MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.08, depthWrite: false, side: DoubleSide, roughness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(m);
  };
  // 낮은 벽 + 구슬 기둥 난간 (사진 52~55). 바닥 y에서 벽 0.5, 가운데 봉 0.72, 윗봉 1.06
  const railing = (axis, c, a, b, y, wall) => {
    const P = (s, h) => axis === 'x' ? [s, y + h, c] : [c, y + h, s], w = 0.09;
    if (wall !== false) axis === 'x' ? box(a, b, y - 0.35, y + 0.5, c - w, c + w, M.wallWarm) : box(c - w, c + w, y - 0.35, y + 0.5, a, b, M.wallWarm);
    axis === 'x' ? block(a, b, y + 0.5, y + 1.1, c - w, c + w) : block(c - w, c + w, y + 0.5, y + 1.1, a, b);
    rail([P(a, 1.06), P(b, 1.06)], 0.03); rail([P(a, 0.72), P(b, 0.72)], 0.026);
    const n = Math.max(1, Math.round((b - a) / 1.8)); for (let i = 0; i <= n; i++) { const s = a + 0.08 + (b - a - 0.16) * i / n; posts.push({ p: P(s, 0.78) }); balls.push({ p: P(s, 1.06) }); }
  };
  const haze = glow(0xdfe6e6);
  // 위층: 보이는 만큼만 (2층 난간 + 그 위 한 층). 꼭대기는 밝은 면으로 덮어 층수를 정하지 않는다.
  const upper = (axis, c, side, a, b) => { // side: 복도가 있는 쪽(±1)
    for (const y of [F2, F2 + 3.2]) {
      const lo = Math.min(c, c + side * 0.18), hi = Math.max(c, c + side * 0.18), far = [Math.min(c + side * 0.18, c + side * 2.5), Math.max(c + side * 0.18, c + side * 2.5)];
      axis === 'x' ? (box(a, b, y - 0.5, y + 0.55, lo, hi, M.wallWarm), box(a, b, y - 0.2, y, far[0], far[1], M.floor)) : (box(lo, hi, y - 0.5, y + 0.55, a, b, M.wallWarm), box(far[0], far[1], y - 0.2, y, a, b, M.floor));
      const P = (s, h) => axis === 'x' ? [s, y + h, c + side * 0.09] : [c + side * 0.09, y + h, s];
      rail([P(a, 1.06), P(b, 1.06)], 0.03); rail([P(a, 0.8), P(b, 0.8)], 0.026); const n = Math.round((b - a) / 1.8); for (let i = 0; i <= n; i++) { const s = a + 0.08 + (b - a - 0.16) * i / n; posts.push({ p: P(s, 0.78) }); balls.push({ p: P(s, 1.06) }); }
      const w = c + side * 2.5, q = [Math.min(w, w + side * T), Math.max(w, w + side * T)];
      axis === 'x' ? box(a, b, y, y + 2.7, q[0], q[1], M.wall) : box(q[0], q[1], y, y + 2.7, a, b, M.wall);
      const f = axis === 'x' ? { x: 0, z: w, dir: side < 0 ? 's' : 'n', y } : { x: w, z: 0, dir: side < 0 ? 'e' : 'w', y };
      for (let s = a + 1.8; s < b - 1; s += 3.6) { const l = f.dir === 's' || f.dir === 'w' ? s : -s; on(f, l - 0.5, l + 0.5, 0, 2.5, 0, 0.05, M.frameGray, { solid: false }); on(f, l - 0.44, l + 0.44, 0, 2.05, 0.05, 0.06, M.doorBrown, { solid: false }); on(f, l - 0.44, l + 0.44, 2.1, 2.45, 0.05, 0.06, M.glassDark, { solid: false }); if (y === F2) on(f, l + 0.9, l + 2.5, 0.95, 1.95, 0, 0.04, flat(0x2d7a4c, 0.9), { solid: false }); }
      axis === 'x' ? box(a, b, y + 2.7, y + 2.72, far[0], far[1], M.ceil, { solid: false }) : box(far[0], far[1], y + 2.7, y + 2.72, a, b, M.ceil, { solid: false });
      for (let s = a + 1.8; s < b; s += 3.6) axis === 'x' ? lamp(s, c + side * 1.2, y + 2.7, true) : lamp(c + side * 1.2, s, y + 2.7, false);
    }
  };

  // ===== 163~167호 쪽 (사진 52~54) =====
  {
    const X0 = 0, X1 = ATR.west.x1, g = ATR.gap, zN = -g - 2.4, zS = g + 2.4;
    floor(X0, X1, zN, -g - 0.09, 0, M.floor); floor(X0, X1, g + 0.09, zS, 0, M.floorDark); floor(X0 - 2.4, X0, zN, zS, 0, M.floor);
    box(X0 - 2.4, X1, C, C + 0.04, zN, -g, M.ceil); box(X0 - 2.4, X1, C, C + 0.04, g, zS, M.ceil); box(X0 - 2.4, X0, C, C + 0.04, -g, g, M.ceil);
    railing('x', -g, X0, X1, 0); railing('x', g, X0, X1, 0); railing('z', X0, -g + 0.1, g - 0.1, 0);
    box(X0 - 2.4 - T, X1, 0, C, zN - T, zN, M.wall); box(X0 - 2.4 - T, X1, 0, C, zS, zS + T, M.wall); box(X0 - 2.4 - T, X0 - 2.4, 0, C, zN, zS, M.wall);
    box(X1, X1 + T, low, 9.4, zN, zS, M.wall); box(X0 - 0.09, X0 + 0.09, C - 0.35, 9.4, -g, g, M.wallWarm);
    for (const s of [-1, 1]) limit(X1 - 0.5, X1, 0, 2.2, Math.min(s * g, s * zS), Math.max(s * g, s * zS), '이 너머는 사진이 없어 만들지 않았습니다.');
    const N = { x: 0, z: zN, dir: 's' }; baseboard(N, X0 - 2.4, X1); baseboard({ x: 0, z: zS, dir: 'n' }, -X1, X0 + 2.4);
    const tan = flat(0x9a8178, 0.6);
    [[1.8, '5남 167', tan, '표지 번호를 읽었다.'], [5.4, '5남 166', M.doorBrown, '표지에 "수학과 실습실"이 보인다.'], [9.0, '5남 165', M.doorGray, '표지에 "수학과 실습실"이 보인다.'], [12.6, '5남 164', M.doorBrown, '표지 번호를 읽었다.'], [16.2, '5남 163', M.doorBrown, '표지 번호를 읽었다. 용도는 읽지 못했다.']]
      .forEach(([l, t, mat, d]) => { door(N, l, { text: null, title: t, mat, transom: 0.4, info: `${d} 문 순서는 사진 52~54에서 왼쪽부터 167→163이다. 내부는 미확인이다.` }); panel(N, l, 2.115, 0.075, 0.3, 0.075, plate(t, 256, 64, 38)); on(N, l + 0.62, l + 0.8, 2.12, 2.34, 0, 0.08, M.steelDull, { solid: false }); });
    for (const l of [5.4, 9.0]) on(N, l - 0.15, l + 0.15, 1.5, 1.6, 0.045, 0.05, flat(0x1d2f6b, 0.6), { solid: false });
    hydrant(N, 3.3); bell(N, 3.3, 2.1); on(N, 14.75, 15.2, 1.5, 1.75, 0, 0.02, M.steelDull, { solid: false });
    // 아래: 안전망 → 흰 배관 → 바닥
    net(X0, 7.2, -g + 0.09, g - 0.09, -0.12); box(X0, X1, low - 0.2, low, -g, g, tile); box(X0, X1, low, -0.3, -g - 0.09, -g + 0.05, M.wallWarm); box(X0, X1, low, -0.3, g - 0.05, g + 0.09, M.wallWarm); box(X0 - 0.09, X0 + 0.05, low, 0, -g, g, M.wallWarm);
    scene.add(new Mesh(tubeThrough([[0.4, -0.9, g - 0.3], [0.4, -0.5, -g + 0.35], [0.7, -0.42, -g + 0.2], [7, -0.42, -g + 0.2]], 0.075, 60, 10), flat(0xe4e4e0, 0.7)));
    box(2.4, 6.2, low, low + 0.5, 0.1, 1.0, M.granite); 
    box(7.2, X1, -0.14, -0.1, -g + 0.06, g - 0.06, flat(0xe6e8e4, 0.55)); for (let x = 7.2; x < X1; x += 1.2) box(x - 0.008, x + 0.008, -0.1, -0.097, -g + 0.06, g - 0.06, M.dark, { solid: false });
    infos.push({ x0: 7.2, x1: X1, y0: -0.2, y1: -0.05, z0: -g, z1: g, title: '흰 평판 덮개', body: '사진 53·54에 보인다. 아래층 천장인지 개구부 덮개인지 알 수 없어 보이는 면만 만들었다.', grade: 'C' });
    infos.push({ x0: X0, x1: 7.2, y0: -0.2, y1: -0.05, z0: -g, z1: g, title: '안전망과 아래층', body: '사진 52에서 망 아래로 바닥이 보인다. 이 바닥이 몇 층인지, 어디로 내려가는지는 미확인이다.', grade: 'C' });
    box(7.0, 7.5, 0, C, g - 0.14, g + 0.3, M.white); // 사진 53의 흰 기둥
    upper('x', -g, -1, X0, X1); box(X0, X1, C - 0.35, 9.4, g, g + 0.18, M.wallWarm); box(X0 - 0.1, X1, 9.4, 9.42, -g - 2.5, g, haze, { solid: false });
    for (let x = 1.8; x < X1; x += 3.6) lamp(x, -g - 1.1, C, true); for (let x = 3.6; x < X1; x += 5) lamp(x, g + 1.2, C, true); lamp(-1.2, 0, C, false);
    light(4, 2.1, -g - 0.9, 6, 9); light(13, 2.1, -g - 0.9, 6, 9); light(9, 7.5, 0, 14, 16, 0xfff6e4);
    const Z = [-10, 30], A = (x0, x1, z0, z1, gr, label) => areas.push({ x0, x1, z0, z1, g: gr, label, zone: Z });
    A(-2.4, X1, zN - 3, zN, 'C', ''); for (const [x, t] of [[1.8, '167'], [5.4, '166'], [9, '165'], [12.6, '164'], [16.2, '163']]) A(x - 1.8, x + 1.8, zN - 3, zN, 'C', t);
    A(X0, X1, zN, -g, 'A', '1층 복도'); A(X0, X1, g, zS, 'A', '1층 복도'); A(X0 - 2.4, X0, zN, zS, 'B', ''); A(X0, 7.2, -g, g, 'A', '안전망'); A(7.2, X1, -g, g, 'C', '흰 평판');
  }

  // ===== 156호 쪽 (사진 55) =====
  {
    const X = ATR.east.x, Z1 = ATR.east.z1, g = ATR.gap, xl = X - g - 2.4, xr = X + g + 2.4;
    floor(xl, xr, 0, 4, 0, M.floor); floor(xl, X - g - 0.09, Z1, 0, 0, M.floor); floor(X + g + 0.09, xr, Z1, 0, 0, M.floor);
    stairs('z', X - g + 0.09, X + g - 0.09, 0, -3.3, 0, low, 11, wood); box(X - g + 0.09, X + g - 0.09, 0, 0.006, 0.02, 0.3, M.steelDull, { solid: false }); box(X - g + 0.12, X + g - 0.12, -0.005, 0.005, -0.12, 0.0, flat(0x5a262c, 0.8), { solid: false }); const strip = flat(0x54564f, 0.85);
    // 디딤판 앞뒤의 검은 논슬립 띠 (사진: 나무와 검은 띠가 번갈아 보인다)
    for (let i = 1; i < 11; i++) box(X - g + 0.12, X + g - 0.12, -i * 0.165, -i * 0.165 + 0.005, -i * 0.3 + 0.03, -i * 0.3 + 0.13, strip, { solid: false });
    floor(X - g + 0.09, X + g - 0.09, Z1, -3.3, low, tile);
    for (const s of [-1, 1]) {
      const c = X + s * g, lo = Math.min(c - 0.09, c + 0.09), hi = Math.max(c - 0.09, c + 0.09);
      box(lo, hi, low - 0.2, -0.3, Z1, 0, M.wallWarm); railing('z', c, Z1, -0.05, 0); baseboard({ x: c - s * 0.09, z: 0, dir: s < 0 ? 'e' : 'w', y: low }, s < 0 ? 3.4 : -26, s < 0 ? 26 : -3.4);
      wedge('z', Math.min(c - s * 0.09, c - s * 0.11), Math.max(c - s * 0.09, c - s * 0.11), [[-3.3, low, low + 0.16], [0, -0.02, 0.16]], M.base, { solid: false });
      const hx = c - s * 0.2; rail([[hx, 0.86, 0.35], [hx, 0.86, 0.05], [hx, low + 0.86, -3.3], [hx, low + 0.86, -3.7]], 0.024); for (const z of [-0.2, -1.7, -3.2]) box(hx - 0.012, hx + 0.012, low * (-z / 3.3) + 0.02, low * (-z / 3.3) + 0.86, z - 0.012, z + 0.012, M.steelDull, { solid: false });
    }
    box(xl - T, xl, 0, C, Z1, 4, M.wall); box(xr, xr + T, 0, C, Z1, 4, M.wall); box(xl, xr, 0, C, 4, 4 + T, M.wall); box(xl, xr, low, 9.4, Z1 - T, Z1, M.wallWarm);
    box(xl, xr, C, C + 0.04, 0, 4, M.ceil); box(xl, X - g, C, C + 0.04, Z1, 0, M.ceil); box(X + g, xr, C, C + 0.04, Z1, 0, M.ceil); box(X - g, X + g, C - 0.2, 9.4, 0, 0.18, M.wallWarm);
    limit(xl, xr, 0, 2.2, 3.4, 4, '사진을 찍은 자리입니다. 뒤쪽은 미확인이라 만들지 않았습니다.');
    const L = { x: xl, z: 0, dir: 'e' }; baseboard(L, -4, 26); baseboard({ x: xr, z: 0, dir: 'w' }, -26, 4);
    for (let i = 0; i < 7; i++) {
      const l = 1.3 + i * 3.6, first = i === 0;
      door(L, l, { title: first ? '5남 156' : '번호를 못 읽은 문', mat: i % 2 ? M.doorBrown : M.doorGray, transom: 0.4, info: first ? '사진 55에서 표지를 읽었다. 내부는 미확인이다. 옆의 안내판은 글자를 비웠다.' : '사진 55에 문이 줄지어 보이지만 번호를 읽지 못해 표지를 비워 두었다. 문 개수와 간격은 모식이다.', grade: first ? 'A' : 'B' });
      panel(L, l, 2.115, 0.075, 0.3, 0.075, plate(first ? '5남 156' : '', 256, 64, 38)); on(L, l + 0.62, l + 0.78, 2.12, 2.34, 0, 0.08, M.steelDull, { solid: false });
    }
    on(L, 2.3, 2.95, 1.45, 1.85, 0, 0.02, flat(0xd9622a, 0.6), { solid: false });
    box(xr - 0.5, xr, 0, 1.7, -4.6, -3.4, flat(0x6b3a1e, 0.5)); // 갈색 나무장
    box(X + g - 0.12, X + g + 0.42, 0, 9.4, -0.5, 0.02, M.white); // 오른쪽 앞 기둥
    // 아래층: 자판기 2대(상표 없음)와 사물함 두 줄
    const vend = (s, color) => { const f = { x: X + s * (g - 0.09), z: -4.5, dir: s < 0 ? 'e' : 'w', y: low }; on(f, -0.5, 0.5, 0, 1.83, 0, 0.62, color); on(f, -0.42, 0.24, 0.75, 1.7, 0.62, 0.63, glow(0xbfd0d8), { solid: false }); for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) on(f, -0.38 + k * 0.1, -0.31 + k * 0.1, 0.82 + r * 0.29, 1.0 + r * 0.29, 0.63, 0.64, flat([0x2f6ea8, 0xc9c9c2, 0xb8423a, 0x3f8f5c][(r + k) % 4], 0.5), { solid: false }); on(f, 0.29, 0.44, 1.05, 1.5, 0.62, 0.64, M.dark, { solid: false }); on(f, -0.4, 0.22, 0.25, 0.48, 0.62, 0.63, M.black, { solid: false }); info(f, -0.5, 0.5, 0, 1.83, 0.7, '자판기', '사진 55에 좌우 한 대씩 보인다. 상표는 넣지 않았다.', 'A'); };
    vend(-1, flat(0xdcdedd, 0.5)); vend(1, flat(0x1f3f92, 0.5));
    const Lw = { x: X - g + 0.09, z: 0, dir: 'e', y: low }, Rw = { x: X + g - 0.09, z: 0, dir: 'w', y: low };
    for (let i = 0; i < 5; i++) { lockers(Lw, 5.3 + i * 3.7, 12, { rows: 4, h: 1.5, key: 'deep', css: '#3c7d4e', body: 0xd9dbd6, d: 0.45 }); lockers(Rw, -(5.3 + i * 3.7) - 3.6, 12, { rows: 4, h: i % 2 ? 1.5 : 1.62, key: i % 2 ? 'deep' : 'pale', css: i % 2 ? '#3c7d4e' : '#a9b3ae', body: 0xc9ccc8, d: 0.45 }); }
    net(X - g + 0.1, X + g - 0.1, Z1, 0, F2 + 0.12);
    upper('z', X - g, -1, Z1, 0); // 왼쪽 위층 난간
    box(X + g, X + g + 0.18, C - 0.35, 9.4, Z1, 0, M.wallWarm); // 오른쪽 위는 창이 난 벽
    const Rf = { x: X + g, z: 0, dir: 'w' }; for (let i = 0; i < 6; i++) for (const y of [4.1, 7.0]) { on(Rf, -3.4 - i * 4, -1.6 - i * 4, y, y + 1.4, 0, 0.04, M.alu, { solid: false }); on(Rf, -3.34 - i * 4, -1.66 - i * 4, y + 0.06, y + 1.34, 0.04, 0.045, M.glassDark, { solid: false }); }
    box(xl - 0.2, X + g, 9.4, 9.42, Z1, 0, haze, { solid: false });
    for (let i = 0; i < 7; i++) lamp(X - g - 1.1, -1.9 - i * 3.6, C, false); for (let i = 0; i < 5; i++) lamp(X + g + 1.2, -2.6 - i * 5, C, false); lamp(X, 2, C, true);
    light(X - g - 0.9, 2.1, -5, 6, 10); light(X - g - 0.9, 2.1, -16, 6, 10); light(X, 7.6, -7, 14, 17, 0xfff6e4); light(X, 7.6, -19, 14, 17, 0xfff6e4); light(X, 1.9, 1.8, 4, 7);
    const Z = [40, 60], A = (x0, x1, z0, z1, gr, label) => areas.push({ x0, x1, z0, z1, g: gr, label, zone: Z });
    A(xl - 3, xl, -3.1, 0.5, 'C', '156'); A(xl - 3, xl, Z1, -3.1, 'C', '방'); A(xl, X - g, Z1, 0, 'A', ''); A(X + g, xr, Z1, 0, 'A', ''); A(xl, xr, 0, 4, 'A', '1층'); A(X - g, X + g, -3.3, 0, 'A', '계단'); A(X - g, X + g, Z1, -3.3, 'A', '');
  }
  inst(new CylinderGeometry(0.024, 0.024, 0.56, 10), M.steel, posts); inst(new SphereGeometry(0.052, 14, 10), M.steel, balls);
}
const WORLD = {
  name: '5남관 1층', ambient: 1.25, sky: 0xcfd8da, build: buildAtrium,
  places: [['5남 156호 쪽 — 나무 계단', 48, 52, -3.4, 0, -1.9, -0.05], ['5남 156호 쪽 — 아래층 사물함', 48, 52, -26, -3.3, -2, -1], ['5남 156호 쪽 — 1층', 44, 56, -27, 5, -0.1, 1], ['5남 163~167호 쪽 — 1층', -5, 21, -6, 6, -0.1, 1]],
  views: [
    ['156호 쪽 계단 위 (사진 55)', 50.1, 0, 1.9, 0.02, -0.1],
    ['156호 쪽 아래층', 50, 11 * -0.165, -4.2, 0, 0.12],
    ['156호 쪽 1층 복도', 47.1, 0, 2.6, -0.12, 0.02],
    ['163~167호 쪽, 167·166호 앞 (사진 52)', 3.4, 0, 2.3, 0.06, -0.28],
    ['163~167호 쪽, 흰 평판 (사진 53)', 5.4, 0, 2.3, -0.5, -0.2],
    ['163~167호 쪽, 건너편 복도 (사진 54)', 10.8, 0, 2.6, 0, 0.06],
  ],
};
boot();
