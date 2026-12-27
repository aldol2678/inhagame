// 5남관 B1 중앙계단 → B1 복도 → 소강당 125호 문 앞 — 미리보기 월드 v02
// v01(b1.js)에서 바뀐 것: 025호 문패와 그 옆 소강당 표지. 근거는 같은 문을 가까이서 찍은 안내 사진이다.
// 근거: 사진 43~49·51(2026-11-09)과 B1 피난계획도(50번, 2021.12.27).
//   · 도면의 치수 6000·7200·3000으로 축척을 잡아 기둥선(동서 7.2m)과 복도 폭을 읽었다.
//   · 사진 43의 양쪽 난간 너머로 내려가는 계단 = 도면의 두 "UP" = 사진 47의 왼쪽 두 계단으로 맞춰 층 높이를 풀었다.
//   · 높이(단 높이 0.165m × 사진에서 센 단 수)와 물건 크기는 모식이다.
// 좌표: x=0은 125호와 025호 사이 벽, z=0은 파랑·흰 패널 벽. B1 바닥 y=0.
%%MODULES%%

const R = 0.165, HALL = 5 * R, UP125 = HALL + 5 * R, F1 = HALL + 14 * R, LAND = F1 + 12 * R;
const B1 = { HALL, UP125, F1, LAND, W: -7.2, E: 7.2, IN: 3.6, corridorEnd: -28.8, door125: { x: -3.6, z: -1.55 } };

function buildB1() {
  const { W, E, IN, corridorEnd: CE } = B1, T = 0.12;
  const navy = flat(0x22304a, 0.75), blueWall = flat(0x1d4a72, 0.8), blue = flat(0x1f6fc4, 0.55), off = flat(0xe9e8e2, 0.6);
  const brown = tiled([1.2, 0.62], [256, 256], (g, w, h, r) => { g.fillStyle = '#3f2f29'; g.fillRect(0, 0, w, h); for (let i = 0; i < 220; i++) { g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(150,110,90,.07)'; g.fillRect(r() * w, r() * h, 30 + r() * 120, 1); } g.fillStyle = '#17100d'; g.fillRect(0, 0, w, 5); }, 0.6, 41);

  // ===== B1 바닥 (y=0) =====
  floor(-IN, IN, 2.6, 11.7, 0, M.floor); floor(-6.2, -IN, 8.45, 11.7, 0, M.floor); floor(CE, -6.2, 8.45, 11.7, 0, M.floorDark);
  box(-IN, IN, 2.6, 2.62, 6, 11.7, M.ceil); box(CE, -IN, 2.6, 2.62, 8.45, 11.7, M.ceil);
  box(-IN, IN, 2.62, F1 - 0.2, 6, 11.7, M.wall); box(CE, -IN, 2.62, F1 - 0.2, 8.45, 11.7, M.wall);
  box(-3.75, -3.45, 2.28, 2.6, 8.45, 11.7, M.wall); box(-IN, IN, 2.3, 2.6, 8.3, 8.6, M.wall); // 보 (사진 48)
  for (const x of [-11, -18.2, -25.4]) box(x - 0.15, x + 0.15, 2.36, 2.6, 8.45, 11.7, M.wall);
  // 남쪽 벽 · 동쪽 벽 · 복도 북쪽 벽
  box(CE, IN, 0, 2.6, 11.7, 11.7 + T, M.wall); box(CE, -IN, 0, 2.6, 8.45 - T, 8.45, M.wall); box(CE - T, CE, 0, 2.6, 8.45, 11.7, M.dark);
  for (const x of [-7.2, -14.4, -21.6]) { box(x - 0.17, x + 0.17, 0, 2.6, 11.52, 11.7, M.wall); box(x - 0.17, x + 0.17, 0, 2.6, 8.45, 8.6, M.wall); }
  const S = { x: 0, z: 11.7, dir: 'n' }, N = { x: 0, z: 8.45, dir: 's' };
  baseboard(S, -IN, -CE); baseboard(N, CE, -IN);
  // 모형시험수조 창 (사진 49): 흰 가림판 3칸과 열린 1칸. 글자와 로고는 넣지 않는다.
  on(S, -3.5, 0.95, 1.12, 2.12, 0, 0.05, M.alu, { solid: false });
  for (const [a, b, m] of [[-3.42, -2.42, off], [-2.36, -1.36, off], [-1.3, -0.5, M.black], [-0.44, 0.87, off]]) on(S, a, b, 1.2, 2.04, 0.05, 0.06, m, { solid: false });
  on(S, -1.25, -0.55, 1.42, 1.5, 0.06, 0.065, glow(0xc9912a), { solid: false });
  info(S, -3.5, 0.95, 1.1, 2.1, 0.2, '모형시험수조 쪽 창', '도면의 넓은 방(006 쪽)과 맞닿은 벽이다. 실제 창의 글자와 로고는 넣지 않았고, 창 너머는 미확인이다.', 'A');
  door(S, 2.0, { title: '번호를 못 읽은 회색 문', info: '사진 48의 첫 번째 왼쪽 문. 표지가 비스듬해 번호를 읽지 못했다.' });
  door(S, 5.7, { text: '5남-013', mat: M.doorBrown, info: '도면의 013. 사진 48의 두 번째 문 자리다. 문에 붙은 포스터는 옮기지 않았다.' });
  door(S, 8.5, { text: '5남-015', mat: flat(0xa8261f, 0.6), info: '도면의 015. 사진 48의 빨간 문 자리다. 문 장식은 옮기지 않았다.' });
  for (const [l, t] of [[15.0, '5남-017'], [20.4, '5남-018'], [22.8, '5남-019']]) door(S, l, { text: t, grade: 'B', info: '번호와 방 자리는 B1 피난계획도에서 읽었다. 문 모양은 모식이다.' });
  for (const [l, t] of [[-9.3, '5남-014A'], [-11.6, '5남-014B'], [-15.6, '5남-074']]) door(N, l, { text: t, grade: 'B', info: '번호와 방 자리는 B1 피난계획도에서 읽었다. 문 모양은 모식이다.' });
  on(S, 9.8, 12.6, 1.05, 2.0, 0, 0.05, M.alu, { solid: false }); for (let i = 0; i < 4; i++) on(S, 9.86 + i * 0.69, 10.48 + i * 0.69, 1.12, 1.93, 0.05, 0.055, M.glassDark, { solid: false });
  extinguisher(S, 13.3); on(S, 6.6, 7.0, 1.95, 2.3, 0, 0.05, M.alu, { solid: false });

  // 028·029호: 계단 아래 좌우 대칭 방 (도면) — 문은 사진 48·49·51
  box(-IN - T, -IN, 0, 2.6, 6, 8.45, M.wall); box(IN, IN + T, 0, 2.6, 6, 11.7, M.wall);
  const Wf = { x: -IN, z: 7.2, dir: 'e' }, Ef = { x: IN, z: 7.2, dir: 'w' };
  door(Wf, 0.1, { text: '5남-028', info: '사진 48에서 표지를 읽었다. 내부는 미확인이다.' });
  door(Ef, -0.1, { text: '5남-029', mat: M.doorBrown, info: '사진 49·51에서 표지를 읽었다. 내부는 미확인이다.' });
  on(Wf, -1.0, -0.55, 1.72, 2.1, 0, 0.06, M.alu, { solid: false }); for (let i = 0; i < 4; i++) on(Wf, -0.97, -0.58, 1.76 + i * 0.085, 1.8 + i * 0.085, 0.06, 0.085, M.steelDull, { solid: false });
  baseboard(Wf, -1.25, -0.48); baseboard(Wf, 0.66, 1.2); baseboard(Ef, -1.2, -0.66); baseboard(Ef, 0.48, 2.1);
  hydrant(Ef, 1.1); extinguisher(Ef, 1.72); extinguisher(Ef, 1.92);
  door(Ef, 3.05, { w: 1.7, double: true, mat: flat(0x6fa0c4, 0.55), title: '파란 쌍여닫이문', info: '사진 49의 가운데 문. 문 너머는 미확인이다.' });
  baseboard(Ef, 3.98, 4.5);
  const red = flat(0xb5482f, 0.6); on(Ef, 0.62, 1.75, 2.16, 2.24, 0.02, 0.1, red, { solid: false }); on(Ef, 1.62, 1.7, 1.62, 2.16, 0.02, 0.1, red, { solid: false });

  // ===== 중간층 홀 (y=HALL): B1에서 5단 위 =====
  floor(W, E, 0, 2.55, HALL, M.floor, HALL); // 아래는 흙막이처럼 채운다
  stairs('z', -2.45, 2.45, 2.55, 4.05, HALL, 0, 5, M.step, M.nose);
  box(-2.4, 2.4, HALL, HALL + 0.008, 2.2, 2.5, M.yellow, { solid: false }); box(-2.4, 2.4, 0, 0.008, 4.1, 4.4, M.yellow, { solid: false });
  for (const s of [-1, 1]) {
    const lo = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    wedge('z', ...lo(2.45, 2.62), [[2.42, 0, HALL + 0.9], [2.62, 0, HALL + 0.9], [4.1, 0, 0.9], [4.2, 0, 0.9]], M.wall);
    box(...lo(2.62, IN), 0, HALL + 0.9, 2.42, 2.55, M.wall); // 홀 가장자리 난간벽
    wedge('z', ...lo(2.42, 2.65), [[2.42, HALL + 0.9, HALL + 0.93], [2.62, HALL + 0.9, HALL + 0.93], [4.1, 0.9, 0.93], [4.22, 0.9, 0.93]], M.granite, { solid: false });
    rail([[s * 2.37, HALL + 0.78, 2.45], [s * 2.37, HALL + 0.78, 2.62], [s * 2.37, 0.78, 4.12], [s * 2.37, 0.78, 4.35]]);
    // 1층으로 오르는 옆 계단
    const [a, b] = lo(IN + 0.1, 7.2 - 0.02);
    stairs('z', a, b, 6.75, 2.55, F1, HALL, 14, M.step, M.nose, 0.55);
    const dy = (F1 - HALL) / 4.2, line = (z) => HALL + (z - 2.55) * dy;
    wedge('z', a, b, [[2.56, HALL - 0.55, HALL - 0.02], [6.75, F1 - 0.55, F1 - 0.2]], M.wall, { solid: false });
    wedge('z', ...lo(IN - 0.06, IN + 0.1), [[2.55, 0, line(2.55) + 0.92], [6, 0, line(6) + 0.92]], M.wall); // 안쪽 벽 겸 난간
    wedge('z', ...lo(IN - 0.1, IN + 0.14), [[2.55, line(2.55) + 0.92, line(2.55) + 0.95], [6, line(6) + 0.92, line(6) + 0.95]], M.granite, { solid: false });
    rail([[s * (IN + 0.17), line(2.5) + 0.8, 2.4], [s * (IN + 0.17), line(2.7) + 0.8, 2.7], [s * (IN + 0.17), line(6) + 0.8, 6]]);
    box(a, b, HALL, HALL + 0.008, 2.2, 2.5, M.yellow, { solid: false }); box(a, b, F1, F1 + 0.008, 6.85, 7.15, M.yellow, { solid: false });
    // 계단 아래 사물함: 북쪽 회색, 남쪽 초록 (사진 47·51)
    const f = { x: s * (IN - 0.06), z: 5, dir: s > 0 ? 'w' : 'e' };
    const gray = { rows: 3, h: 1.35, key: 'gray', css: '#a4aeaa', body: 0x8b9592, d: 0.4 }, green = { rows: 3, h: 1.4, key: 'mint', css: '#8fb89a', body: 0x7fa388, d: 0.4 };
    lockers(f, s > 0 ? -0.92 : 0.02, 3, s > 0 ? gray : gray); lockers(f, s > 0 ? 0.02 : -0.92, 3, green);
  }
  const Sf = { x: 0, z: 0, dir: 's', y: HALL };
  // 파랑·흰 패널 벽 (사진 47·51)
  const x0 = -4.2, x1 = 3.3, n = 13, w = (x1 - x0) / n, top = 4.1 - HALL;
  box(W, x1, HALL, 4.1, -0.08, 0, off); box(W, x0, HALL, 4.1, 0, 0.02, navy, { solid: false });
  for (let i = 0; i < n; i++) {
    const a = x0 + i * w, b = a + w, dk = i % 2 === 0;
    on(Sf, a, b, 0, 1.55, 0, 0.03, dk ? blue : off, { solid: false }); on(Sf, a, b, 1.55, top, 0, 0.02, dk ? flat(0x231f4a, 0.18, 0.1) : M.frost, { solid: false });
    on(Sf, a - 0.025, a + 0.025, 0, top, 0, 0.055, M.alu, { solid: false });
  }
  on(Sf, x1 - 0.03, x1 + 0.03, 0, top, 0, 0.055, M.alu, { solid: false });
  for (const y of [1.55, 2.35]) on(Sf, x0, x1, y - 0.02, y + 0.02, 0, 0.045, M.alu, { solid: false });
  info(Sf, x0, x1, 0, 3, 0.1, '파랑·흰 패널 벽', '사진 47·51의 벽. 위쪽 어두운 칸은 유리로 보이지만 뒤가 보이지 않아 막힌 판으로 만들었다.', 'A');
  for (const l of [-6.6, -5.45]) { on(Sf, l, l + 1.1, 0.75, 2.15, 0.02, 0.05, M.alu, { solid: false }); on(Sf, l + 0.04, l + 1.06, 0.79, 2.11, 0.05, 0.055, flat(0x2d7a4c, 0.9), { solid: false }); }
  info(Sf, -6.6, -4.3, 0.75, 2.15, 0.1, '초록 게시판', '사진 47의 게시판. 실제 공지는 넣지 않고 비워 두었다.', 'A');
  // 갈색 문틀을 지나는 입구 (사진 44·46·51)
  for (const x of [3.3, 6.9]) box(x, x + 0.6, HALL, 4.1, -0.32, 0.12, brown);
  box(3.9, 6.9, HALL + 2.35, 4.1, -0.32, 0.12, brown); box(7.5, 11, HALL, 4.1, -0.12, 0, M.wall); box(7.2, 7.2 + T, HALL, 8.4, 0, 6.75, M.wall);
  box(W - T, W, HALL, 8.4, -0.08, 6.75, M.wall);
  const arrows = dim(signTex(256, 256, (g, W2, H2) => { g.fillStyle = '#22304a'; g.fillRect(0, 0, W2, H2); g.fillStyle = '#e9edf2'; g.beginPath(); g.moveTo(28, 28); g.lineTo(228, 28); g.lineTo(28, 228); g.fill(); g.fillStyle = '#22304a'; g.font = 'bold 60px sans-serif'; g.fillText('1F', 44, 92); g.fillStyle = '#e9edf2'; g.fillText('B1F', 132, 214); }));
  panel(Sf, 4.25, 2.75, 0.13, 0.42, 0.42, arrows); panel(Sf, -4.55, 2.5, 0.06, 0.42, 0.42, arrows);
  extinguisher({ x: W, z: 0.35, dir: 'e', y: HALL }, 0);
  const Wh = { x: W, z: 0, dir: 'e', y: HALL }; baseboard(Wh, -2.55, 0); baseboard({ x: E, z: 0, dir: 'w', y: HALL }, 0, 2.55); baseboard(Sf, W, x0);
  box(W, E, 4.1, 4.14, 0, 2.55, M.ceil); box(W, E, 4.14, LAND - 0.02, 0, 2.55, M.wall);

  // ===== 125호 앞 통로 =====
  floor(3.3, 11, -3.1, 0, HALL, M.floor, HALL);
  floor(-IN, 1.8, -3.1, -0.08, UP125, terrazzo('#a29384', ['#857668', '#b7a998', '#76685b'], 'rgba(70,60,50,.5)', 0.35, 43), UP125);
  stairs('x', -3.1, -0.08, 1.8, 3.3, UP125, HALL, 5, M.step, M.steelDull);
  box(-IN, 11, HALL, 4.3, -3.1 - T, -3.1, M.white); box(11, 11 + T, HALL, 4.3, -3.1, 0, M.white); box(-IN, 11, 4.2, 4.24, -3.1, 0, M.ceil);
  box(-IN - T, -IN, HALL, 4.3, -3.1, 0, blueWall); box(-IN, x1, HALL, 4.2, -0.12, -0.08, blueWall);
  const Nf = { x: 0, z: -3.1, dir: 's', y: HALL };
  baseboard(Nf, 3.3, 11); baseboard({ ...Nf, y: UP125 }, -IN, 1.8); wedge('x', -3.1, -3.082, [[1.8, UP125 - 0.05, UP125 + 0.13], [3.3, HALL - 0.05, HALL + 0.13]], M.base, { solid: false });
  hydrant(Nf, 5.6); extinguisher(Nf, 6.3);
  bell(Nf, 5.6, 2.6); on(Nf, 7.05, 7.5, 1.12, 1.5, 0, 0.03, flat(0xb8923c, 0.4, 0.5), { solid: false }); on(Nf, 7.09, 7.46, 1.16, 1.46, 0.03, 0.035, M.paper, { solid: false });
  // 소강당 문: 진갈색 쌍문 + 금색 몰딩 + 남색 누빔판 + 긴 손잡이 (사진 44·46)
  const gold = flat(0xc79a3e, 0.35, 0.55), leaf = flat(0x33261f, 0.55), wood = flat(0x8c4a24, 0.45);
  const pad = tiled([0.12, 0.12], [64, 64], (g, w2, h2) => { g.fillStyle = '#141c3c'; g.fillRect(0, 0, w2, h2); g.strokeStyle = 'rgba(120,140,200,.16)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }, 0.75);
  const hallDoor = (f, l, notes) => {
    const W2 = 0.92, H = 2.12;
    for (const [a, b] of [[l - W2 - 0.09, l - W2], [l + W2, l + W2 + 0.09]]) on(f, a, b, 0, H + 0.08, 0, 0.09, leaf, { solid: false });
    on(f, l - W2 - 0.09, l + W2 + 0.09, H, H + 0.08, 0, 0.09, leaf, { solid: false });
    for (const s of [-1, 1]) {
      const a = Math.min(l + s * 0.006, l + s * W2), b = Math.max(l + s * 0.006, l + s * W2); on(f, a, b, 0.01, H, 0, 0.05, leaf, { solid: false });
      for (const [y0, y1] of [[0.16, 0.86], [1.0, 1.98]]) { on(f, a + 0.09, b - 0.13 + (s < 0 ? 0 : 0.04), y0, y1, 0.05, 0.066, gold, { solid: false }); on(f, a + 0.125, b - 0.165 + (s < 0 ? 0 : 0.04), y0 + 0.035, y1 - 0.035, 0.066, 0.076, pad, { solid: false }); }
      const h = l + s * 0.06; on(f, h - 0.016, h + 0.016, 0.72, 1.5, 0.09, 0.122, wood, { solid: false }); for (const y of [0.68, 1.44]) on(f, h - 0.018, h + 0.018, y, y + 0.1, 0.05, 0.125, M.steel, { solid: false });
      if (notes) on(f, l + s * 0.46 - 0.13, l + s * 0.46 + 0.13, 1.35, 1.7, 0.076, 0.08, M.paper, { solid: false });
    }
  };
  const D = { x: -IN, z: -1.55, dir: 'e', y: UP125 };
  hallDoor(D, 0, false); on(D, -0.62, -0.38, 1.42, 1.76, 0.076, 0.08, M.paper, { solid: false }); on(D, -0.55, -0.45, 1.6, 1.7, 0.08, 0.082, M.red, { solid: false });
  panel(D, 0, 2.29, 0.04, 0.5, 0.13, plate('소강당-125', 320, 84, 42));
  info(D, -0.95, 0.95, 0, 2.2, 0.2, '소강당-125', '사진 44에서 표지를 읽었다. 공사도면의 소강당 환기덕트 그림에도 125로 적혀 있다. 다만 025호 문 옆에도 소강당 표지가 있어, 두 방이 어떻게 나뉘는지는 미확인이다. 안쪽과 무대 위치도 미확인이라 그리지 않았다.', 'A');
  hallDoor(Nf, 8.6, true); on(Nf, 7.22, 7.52, 1.58, 1.76, 0, 0.012, flat(0x2f6ea8, 0.6), { solid: false }); panel(Nf, 7.37, 1.67, 0.014, 0.28, 0.16, dim(signTex(224, 128, (g) => { g.fillStyle = '#2f6ea8'; g.fillRect(0, 0, 224, 128); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('소강당', 112, 66); })));
  panel(Nf, 8.6, 2.29, 0.04, 0.42, 0.12, dim(signTex(256, 72, (g) => { g.fillStyle = '#6f7f95'; g.fillRect(0, 0, 256, 72); g.fillStyle = '#fff'; g.font = 'bold 42px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('5남-025', 128, 38); })));
  info(Nf, 7.6, 9.6, 0, 2.3, 0.2, '5남-025', '같은 문을 가까이서 찍은 안내 사진에서 문패 "5남-025"와 왼쪽의 소강당 표지를 읽었다. B1 도면에서도 이 벽 너머가 025호다. 금색 액자의 강의실 이름은 지금도 쓰는지 몰라 비워 두었다. 안쪽은 미확인이다.', 'A');
  // 끝 벽: 초록 사물함과 창살 있는 높은 창 (사진 46)
  const Ee = { x: 11, z: -1.55, dir: 'w', y: HALL };
  lockers(Ee, -1.42, 6, { rows: 4, h: 1.85, cw: 0.45, key: 'green', css: '#3fae52', body: 0x36913f, d: 0.5 });
  const sky = glow(0xe6eef2); on(Ee, -1.3, 1.3, 2.0, 3.05, 0, 0.02, sky, { solid: false }); for (let i = 0; i <= 20; i++) on(Ee, -1.3 + i * 0.13 - 0.008, -1.3 + i * 0.13 + 0.008, 2.0, 3.05, 0.02, 0.05, M.dark, { solid: false });
  on(Ee, -0.03, 0.03, 2, 3.05, 0.02, 0.07, M.alu, { solid: false }); on(Ee, -1.35, 1.35, 3.05, 3.11, 0, 0.07, M.alu, { solid: false }); on(Ee, -1.35, 1.35, 1.94, 2.0, 0, 0.07, M.alu, { solid: false });

  // ===== 1층 로비 쪽 (y=F1) — 중앙 대계단 주변만 =====
  const lobby = terrazzo('#8d8478', ['#6d655a', '#b2a897', '#4f4941', '#a3917f'], 'rgba(40,36,30,.35)', 0.3, 47);
  floor(-IN, IN, 6, 14, F1, lobby); floor(-11, -IN, 6.75, 14, F1, lobby); floor(IN, 11, 6.75, 14, F1, lobby);
  box(-11, 11, 5.95, 6.3, 6, 14, M.ceil); box(-11, W, F1, 5.95, 6.75 - T, 6.75, M.wallWarm); box(E, 11, F1, 5.95, 6.75 - T, 6.75, M.wallWarm);
  box(-11, 11, F1, 5.95, 14, 14 + T, M.wallWarm);
  const Lw = { x: 0, z: 14, dir: 'n', y: F1 }; for (let i = 0; i < 6; i++) { const a = -5.4 + i * 1.8; on(Lw, a + 0.05, a + 1.75, 0.1, 2.6, 0, 0.03, sky, { solid: false }); } for (let i = 0; i <= 6; i++) on(Lw, -5.45 + i * 1.8, -5.35 + i * 1.8, 0.05, 2.65, 0, 0.08, M.dark, { solid: false }); on(Lw, -5.4, 5.4, 1.3, 1.36, 0, 0.07, M.dark, { solid: false });
  info(Lw, -5.4, 5.4, 0.1, 2.6, 0.2, '로비 남쪽 창', '사진 43의 바닥에 비친 창살 그림자로 보아 남쪽에 큰 창이 있다. 창의 크기와 나머지 로비는 모식이다.', 'B');
  for (const s of [-1, 1]) limit(s < 0 ? -11.5 : 11, s < 0 ? -11 : 11.5, F1, 6, 6, 14.2, '이 너머 1층 로비는 이번에 만들지 않았습니다.'), box(s < 0 ? -11 - T : 11, s < 0 ? -11 : 11 + T, F1, 5.95, 6, 14, M.dark);
  // 바닥에 비친 햇빛 (창살 그림자 무늬)
  const sun = new Mesh(new PlaneGeometry(4.6, 2.3), new MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, map: canvasTex(512, 256, (g) => { g.fillStyle = '#ffe9c4'; for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) g.fillRect(8 + i * 126, 8 + k * 124, 112, 108); }) }));
  sun.rotation.x = -Math.PI / 2; sun.position.set(0, F1 + 0.012, 9.6); sun.material.userData.glow = new Color(0xffffff); lamps.push(sun.material); scene.add(sun);
  // 대계단 12단
  stairs('z', -1.95, 1.95, 2.4, 6, LAND, F1, 12, M.step, M.steelDull, 0.42);
  wedge('z', -2.1, 2.1, [[2.4, LAND - 0.78, LAND - 0.3], [6, F1 - 0.7, F1 - 0.21]], M.wall);
  box(-2.3, 2.3, F1, F1 + 0.008, 6.1, 6.4, M.yellow, { solid: false });
  const g2 = (LAND - F1) / 3.6, gl = (z) => F1 + (6 - z) * g2;
  for (const s of [-1, 1]) {
    const lo = (a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    wedge('z', ...lo(1.95, 2.1), [[2.4, gl(2.4) - 0.4, gl(2.4) + 0.9], [6, F1 - 0.4, F1 + 0.9]], M.wallWarm); wedge('z', ...lo(1.92, 2.13), [[2.4, gl(2.4) + 0.9, gl(2.4) + 0.93], [6.02, F1 + 0.9, F1 + 0.93]], M.granite, { solid: false });
    rail([[s * 1.86, gl(2.4) + 0.78, 2.35], [s * 1.86, gl(2.6) + 0.78, 2.6], [s * 1.86, F1 + 0.78, 5.95], [s * 1.86, F1 + 0.78, 6.15]]);
    box(...lo(2.1, 3.3), F1 - 0.5, F1 + 0.9, 5.88, 6.02, M.wallWarm); box(...lo(2.08, 3.32), F1 + 0.9, F1 + 0.93, 5.85, 6.05, M.granite, { solid: false }); rail([[s * 2.12, F1 + 0.78, 6.1], [s * 3.28, F1 + 0.78, 6.1]]);
    box(...lo(3.3, 3.86), F1 - 0.5, 5.95, 5.88, 6.44, M.granite); // 로비 기둥
    box(...lo(3.7, 3.86), F1, F1 + 0.9, 6.44, 6.75, M.wallWarm);
    const P = { x: s * 3.58, z: 6.44, dir: 's', y: F1 };
    panel(P, 0, 1.92, 0.02, 0.46, 0.32, dim(signTex(368, 256, (g, a, b) => { g.fillStyle = '#1b2550'; g.fillRect(0, 0, a, b); g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo(138, 0); g.lineTo(230, 0); g.lineTo(184, 140); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 36px sans-serif'; g.fillText('5남', 80, 48); g.fillText('5남', 288, 48); g.font = 'bold 27px sans-serif'; g.fillText('115–126', 80, 112); g.fillText('161–172', 80, 144); g.fillText('101–110', 288, 112); g.fillText('151–157', 288, 144); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(4, 164, a - 8, 86); g.font = 'bold 38px sans-serif'; g.fillText('↙ 5남 소강당 ↗', 184, 220); })));
    info(P, -0.28, 0.28, 1.6, 2.2, 0.1, '기둥 안내판', '사진 43에서 읽은 호실 범위다. 115–126·161–172호와 101–110·151–157호는 서로 반대 방향이고, 소강당은 양쪽 옆 계단으로 내려간다.', 'A');
    // 화면 스탠드 (사진 43) — 꺼진 화면
    const tv = { x: s * 2.7, z: 6.5, dir: 's', y: F1 }; on(tv, -0.62, 0.62, 0.98, 1.72, -0.03, 0.03, M.black, { solid: false }); on(tv, -0.04, 0.04, 0.05, 1.0, -0.03, 0.03, M.dark, { solid: false }); on(tv, -0.5, 0.5, 0, 0.06, -0.25, 0.25, M.dark); on(tv, -0.1, 0.1, 0.06, 1.7, -0.06, 0.06, M.dark);
    // 계단참에서 2층으로 가는 계단: 모양만 (올라가지 않는다)
    const [a, b] = lo(IN + 0.1, 7.2 - 0.02), u = (z) => LAND + (z - 2.7) * 0.55;
    wedge('z', a, b, [[2.7, LAND - 0.27, LAND], [6, u(6) - 0.27, u(6)]], M.wall, { solid: false }); for (let i = 0; i < 11; i++) box(a, b, u(2.7 + i * 0.3), LAND + (i + 1) * R, 2.7 + i * 0.3, 3 + i * 0.3, M.step, { solid: false });
    wedge('z', ...lo(IN - 0.06, IN + 0.1), [[2.7, LAND - 0.27, LAND + 0.9], [6, u(6) - 0.27, u(6) + 0.9]], M.wallWarm, { solid: false });
    limit(Math.min(a, b), Math.max(a, b), LAND, LAND + 2, 2.72, 3.2, '2층으로 가는 계단은 이번에 만들지 않았습니다.');
    box(...lo(2.1, IN), LAND - 0.4, LAND + 0.9, 2.5, 2.7, M.wallWarm); box(...lo(2.08, IN), LAND + 0.9, LAND + 0.93, 2.47, 2.73, M.granite, { solid: false });
  }
  // 계단참
  floor(W, E, 0, 2.7, LAND, M.floor); box(W, E, LAND, 8.4, -T, 0, M.white); box(W, E, 8.4, 8.44, -T, 6.75, M.ceil); box(W, E, 6.3, 8.4, 6.6, 6.75, M.wall);
  const Bf = { x: 0, z: 0, dir: 's', y: LAND }; on(Bf, -1.7, 1.7, 0.75, 1.85, 0, 0.04, M.alu, { solid: false }); on(Bf, -1.66, 1.66, 0.79, 1.68, 0.04, 0.045, flat(0xd3dcd9, 0.9), { solid: false }); on(Bf, -1.66, 1.66, 1.7, 1.81, 0.04, 0.05, flat(0x1f5fae, 0.6), { solid: false });
  info(Bf, -1.7, 1.7, 0.7, 1.9, 0.1, '계단참 게시판', '사진 43의 띠 게시판. 실제 게시물은 넣지 않았다.', 'A');
  on(Bf, -1.5, -0.1, 0, 0.62, 0, 0.42, M.steelDull); on(Bf, 0.1, 1.4, 0, 0.66, 0, 0.42, M.steelDull); lockers(Bf, 4.0, 3, { rows: 2, h: 1.1, cw: 0.38, key: 'gray2', css: '#a7a8a2', body: 0x8f908b, d: 0.4 }); lockers(Bf, -5.2, 3, { rows: 2, h: 1.5, cw: 0.38, key: 'white2', css: '#e3e4e0', body: 0xc9cac6, d: 0.4 });

  // ===== 등 =====
  for (const [x, z] of [[-1.8, 7.4], [1.8, 7.4], [1.2, 10], [-5.5, 10.1], [-9.5, 10.1], [-13.5, 10.1], [-17.5, 10.1], [-21.5, 10.1], [-25.5, 10.1]]) lamp(x, z, 2.6, true);
  for (const x of [-4.8, -1.2, 2.4, 5.6]) lamp(x, 1.25, 4.1, true, 0.9); for (const x of [-0.6, 4.6, 8.4]) lamp(x, -1.6, 4.2, true);
  for (const x of [-3, 3]) lamp(x, 8.4, 5.95, true, 1.5); lamp(0, 1.2, 8.4, true, 1.5);
  const exit = { x: -4.6, z: 9.0, dir: 'e', y: 0 }; panel(exit, -0.6, 2.36, 0, 0.36, 0.36, dim(signTex(128, 128, (g) => { g.fillStyle = '#12b89a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.fillRect(14, 14, 100, 100); g.fillStyle = '#12b89a'; g.beginPath(); g.arc(72, 36, 10, 0, 7); g.fill(); g.lineWidth = 11; g.lineCap = 'round'; g.strokeStyle = '#12b89a'; g.beginPath(); g.moveTo(66, 50); g.lineTo(56, 74); g.lineTo(72, 86); g.lineTo(66, 106); g.moveTo(56, 74); g.lineTo(36, 88); g.moveTo(66, 52); g.lineTo(88, 62); g.stroke(); }))).material.side = DoubleSide;
  light(0, 2.1, 8.6, 9, 11); light(-9, 2.1, 10, 8, 11); light(-19, 2.1, 10, 8, 12); light(0, 3.5, 1.5, 11, 11); light(-1.2, 3.8, -1.6, 7, 8, 0xf4f6ff); light(7, 3.5, -1.5, 9, 10, 0xf4f6ff); light(0, 4.7, 10.5, 9, 14, 0xffe6bd); light(0, 7.4, 2.5, 13, 11, 0xffe9c8);

  // ===== 지도 =====
  const A = (x0, x1, z0, z1, g, label) => areas.push({ x0, x1, z0, z1, g, label });
  A(-3.6, 3.6, -9, -3.1, 'C', ''); A(-3.6, 0, -9, -3.1, 'C', '125'); A(0, 11, -9, -3.1, 'C', '025'); A(-IN, 11, -3.1, 0, 'A', '125호 앞 통로'); A(W, E, 0, 2.55, 'A', '중간층 홀'); A(-IN, IN, 2.55, 11.7, 'A', 'B1'); A(W, -IN, 2.55, 6.75, 'A', '↑1층'); A(IN, E, 2.55, 6.75, 'A', '↑1층'); A(-6.2, -IN, 6.75, 8.45, 'C', '028'); A(IN, 6.2, 6.75, 8.45, 'C', '029'); A(CE, -IN, 8.45, 11.7, 'A', 'B1 복도'); A(-7.0, -3.6, 11.7, 14.5, 'C', '013'); A(-14.2, -7.0, 11.7, 14.5, 'C', '015'); A(-3.6, 11, 11.7, 14.5, 'C', '모형시험수조 쪽');
}
const WORLD = {
  name: '5남관', ambient: 1.3, sky: 0x20262a, build: buildB1,
  places: [['B1 복도', -30, -3.6, 8, 12, -1, 1], ['B1 — 028·029호 앞', -3.7, 3.7, 4.05, 12, -1, 0.4], ['B1 — 5단 계단', -2.6, 2.6, 2.5, 4.1, -1, 0.9], ['소강당 125호 문 앞', -3.7, 1.8, -3.2, 0, 1.2, 2.5], ['소강당 앞 통로', 1.8, 11.2, -3.2, 0, 0, 2.5], ['중간층 홀', -7.3, 7.3, 0, 2.56, 0, 1.2], ['옆 계단 (1층 ↔ 중간층)', -7.3, 7.3, 2.5, 6.75, 0.8, 3.1], ['계단참', -7.3, 7.3, 0, 2.7, 4.9, 6], ['중앙 대계단', -2.1, 2.1, 2.4, 6, 3.1, 5.2], ['1층 로비 쪽', -12, 12, 5.9, 15, 3, 4]],
  views: [
    ['1층 로비에서 본 중앙 대계단 (사진 43)', 0, F1, 12.6, 0, 0.02],
    ['중간층 홀, 서쪽 보기 (사진 47)', 6.4, HALL, 1.5, 1.22, -0.05],
    ['B1에서 본 5단 계단과 사물함 (사진 51)', -1.6, 0, 8.3, -0.62, 0.04],
    ['B1 모형시험수조 모서리 (사진 49)', -2.4, 0, 7.6, -2.35, 0.02],
    ['B1 복도, 서쪽 보기 (사진 48)', 1.6, 0, 9.4, 1.42, 0],
    ['소강당 125호 문 (사진 44)', 5.0, HALL, -0.75, 1.42, 0.08],
    ['통로 동쪽 끝 (사진 46)', 4.4, HALL, -0.9, -1.12, 0],
  ],
};
boot();
