// ================= 소강당 안 v01 — 추정 배치 (맵 자료) =================
// 4차 조사에서 공식 공사도면(5남 냉난방, 1층 평면도 삽입도)과 학보사 보도 사진(2025-09-28)을 보고 v05.3의 지어낸 방을 바꿨다. 사진과 도면은 참고만 했고 넣지 않았다.
//   자료에서 읽은 것: 무대는 서쪽, 계단식 객석 약 14열과 가운데 통로, 붉은 커튼과 붉은 객석, 창 없음, 남동쪽 쌍문(025호).
//   추정: 지하의 025호와 1층의 125호가 한 방의 아래위 출입구라는 것. 모식: 바닥 높이, 무대 높이, 좌석 수, 125호 문에서 무대로 가는 길.
// 좌표는 B1 월드의 것. 방의 크기(21.6 × 11.5m)는 도면의 기둥 간격 3.6m로 쟀다.
const HALL_SAY = '공사도면과 보도 사진에서 서쪽 무대, 계단식 객석 약 14열, 붉은 커튼과 객석, 창이 없는 것을 읽었다. 025호(지하)와 125호(1층)가 이 한 방의 아래위 출입구라는 것은 추정이다. 높이와 좌석 수, 무대 옆은 모식이다.';
tempHall = (UP, LOW) => {
  const W = -10.8, E = 10.8, z0 = -14.7, z1 = -3.22, top = 4.6, FRONT = 0.165, ST = 0.99, SE = -4.3, ROWS = 14, PITCH = 0.76, X1 = -2.5, wall = M.wallWarm, red = flat(0x7d1f24, 0.9), red2 = flat(0x661a20, 0.9), curtain = flat(0x6a1519, 0.95), leaf = flat(0x33261f, 0.55), panel = flat(0xb99a72, 0.7), dark = flat(0x1c1b1c, 0.7), y = (r) => FRONT + (LOW - FRONT) * r / (ROWS - 1);
  // 125호 문 안쪽: 네 단 내려가 무대 옆으로 들어간다
  floor(-6, -3.6, z1, -0.08, UP, M.floor); stairs('x', z1, -0.08, -6, -7.2, UP, ST, 4, M.step, M.nose); floor(W, -7.2, z1, -0.08, ST, M.floor); box(W - WT, W, ST - 0.2, top, z1, 0, wall); box(W, -3.72, ST - 0.2, 4.3, -0.08, 0.04, wall); box(W, -3.6, 4.2, 4.24, z1, 0, M.ceil, N0);
  // 바닥: 무대, 앞바닥, 객석 열네 단, 뒤 통로
  floor(W, SE, z0, z1, ST, M.wood, ST - FRONT + 0.2); floor(SE, X1 - PITCH / 2, z0, z1, FRONT, M.floor); for (let r = 0; r < ROWS - 1; r++) floor(X1 + PITCH * (r - 0.5), X1 + PITCH * (r + 0.5), z0, z1, y(r), M.floor); floor(X1 + PITCH * (ROWS - 1.5), E, z0, z1, LOW, M.floor); floor(7.68, 9.52, -3.22, -3.1, LOW, M.floor);
  for (const [a, b] of [[z0 + 0.1, z0 + 1.1], [z1 - 1.1, z1 - 0.1]]) stairs('x', a, b, SE, SE + 1.2, ST, FRONT, 5, M.step, M.nose);
  for (const k of [-1, 1]) box(Math.min(k * 2.5, k * 3.7), Math.max(k * 2.5, k * 3.7), -0.25, -0.002, 2.3, 2.8, M.floor, N0); // 소강당 밖: 5단 계단 옆 벽 밑의 실금을 메운다 (v05.3에도 있던 것)
  // 벽과 천장: 창은 없다. 무대로 들어가는 문(x −10~−8.8)과 025호 쌍문 자리만 비운다
  box(W, E, top, top + 0.05, z0, -3.1, M.ceil); box(W - WT, E + WT, FRONT - 0.4, top, z0 - WT, z0, wall); box(W - WT, W, FRONT - 0.4, top, z0, z1, wall); box(E, E + WT, FRONT - 0.4, top, z0, -3.1, wall); box(E - 0.02, 11, LOW - 0.2, top, z1, -3.1, wall); box(W, -10, ST - 0.2, top, z1, -3.1, wall); box(-10, -8.8, ST + 2.12, top, z1, -3.1, wall); box(-8.8, -3.6, ST - 0.2, top, z1, -3.1, wall); box(-3.6, E, 4.2, top, z1, -3.1, wall); box(SE - 0.1, 7.6, FRONT - 0.4, LOW, z1 - 0.01, -3.1, wall);
  for (const x of [-10.06, -8.8]) box(x, x + 0.06, ST, ST + 2.12, -3.3, -3.04, leaf); box(-10, -9.95, ST + 0.01, ST + 2.08, -4.3, -3.24, leaf);
  // 무대: 뒷벽의 밝은 목재 패널, 양옆과 앞쪽 위의 붉은 커튼, 조명기 (사진의 현수막과 글자는 넣지 않았다)
  box(W + 0.02, W + 0.08, ST, top, z0 + 0.02, z1 - 0.02, panel); for (const [a, b] of [[z0, z0 + 1.3], [z1 - 0.9, z1]]) box(SE - 0.35, SE - 0.2, ST, top, a, b, curtain); box(SE - 0.35, SE - 0.2, 3.75, top, z0 + 1.3, z1 - 0.9, curtain, N0); for (let i = 1; i < 9; i++) box(W + 0.08, W + 0.09, ST, top, z0 + i * 1.28 - 0.012, z0 + i * 1.28 + 0.012, dark, N0); for (let i = 0; i < 32; i++) { const z = z0 + 1.35 + i * 0.29; box(SE - 0.2, SE - 0.16, 3.75, top, z, z + 0.13, red2, N0); }
  box(SE - 0.02, SE + 0.02, FRONT, ST - 0.02, z0 + 1.2, z1 - 1.2, dark, N0); box(-1.9, -1.84, 4.18, 4.24, z0 + 0.5, z1 - 0.5, dark, N0); for (let i = 0; i < 7; i++) { const z = z0 + 1.6 + i * 1.4; box(-2.05, -1.7, 3.9, 4.16, z, z + 0.24, dark, N0); }
  // 객석: 무대(서쪽)를 보고 앉는 붉은 의자. 줄마다 가운데 통로 양쪽으로 여덟 자리씩
  for (let r = 0; r < ROWS; r++) { const x = X1 + PITCH * r, h = y(r); for (const [a, b] of [[-13.55, -9.55], [-8.35, -4.35]]) { block(x - 0.24, x + 0.3, h, h + 0.92, a, b); for (let i = 0; i < 8; i++) { const p = a + i * 0.5; box(x - 0.24, x + 0.2, h + 0.3, h + 0.44, p + 0.04, p + 0.46, red, N0); box(x + 0.2, x + 0.3, h + 0.34, h + 0.92, p + 0.04, p + 0.46, r % 2 ? red : red2, N0); } box(x - 0.1, x + 0.24, h, h + 0.3, a + 0.02, b - 0.02, dark, N0); } }
  // 열어 둔 두 문짝과 등
  box(6.76, 7.68, LOW + 0.01, LOW + 2.1, -3.28, -3.22, leaf); box(9.52, 10.44, LOW + 0.01, LOW + 2.1, -3.28, -3.22, leaf); for (const z of [-2.5, -0.65]) box(-4.64, -3.72, UP + 0.01, UP + 2.1, z, z + 0.05, leaf);
  for (const x of [-7.6, -0.4, 3, 6.4, 9.4]) for (const z of [-6.2, -11.6]) lamp(x, z, top, true); lamp(-5, -1.6, 4.2, true); lamp(-9, -1.6, 4.2, true);
  info({ x: SE, z: -8.96, dir: 'e', y: FRONT }, -4.5, 4.5, 0, 2.8, 0.1, '소강당 무대 (추정)', HALL_SAY, 'B'); info({ x: 3, z: z0, dir: 's', y: FRONT }, -7, 7.5, 0, 3, 0.1, '소강당 안 (추정)', HALL_SAY, 'B'); info({ x: W, z: -1.6, dir: 'e', y: ST }, -1.4, 1.4, 0.2, 2.4, 0.1, '125호 문 안쪽 (임시)', TSAY + ' 도면에는 이 자리에 작은 방과 문이 있지만, 무대로 이어지는지는 모른다.', 'T');
  areas.push({ x0: SE, x1: E, z0, z1, g: 'B', label: '소강당 (추정)' }, { x0: W, x1: SE, z0, z1, g: 'B', label: '무대' }, { x0: W, x1: -3.6, z0: z1, z1: 0, g: 'T', label: '' });
};
