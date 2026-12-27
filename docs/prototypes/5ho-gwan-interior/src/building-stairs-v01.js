// ================= 5호관 통합: 층을 잇는 계단실 =================
// 층 파일(v03)의 계단은 반 층에서 끊긴다. 통합판에서는 그 자리를 비우고, 계단실을 건물 전체 높이로 한 번만 만든다.
// 높이(층고 3.96m, 한 단 0.165m)와 참 크기는 근거가 없는 모식값이다. 계단 자리와 UP/DN 방향만 도면에서 읽었다.
const FY = (n) => (n - 1) * STORY; // n층 바닥 높이
// 층간 연결표. g = 아크 자료의 등급 [1–2, 2–3, 3–4, 4–5] (확인 '확' · 추정 '추' · 미확인 '미'). 미확인은 잇지 않는다.
const SHAFTS = {
  T01: { name: '남동 계단', g: '추추추미' }, T02: { name: '5동 중앙 계단', g: '미미미미' }, T03: { name: '북동 계단', g: '미미미미' }, T04: { name: '5북 동쪽 계단', g: '미미미미' }, T05: { name: '5북 서쪽 계단', g: '미미미미' },
  T06: { name: '북서 계단', g: '미추미미' }, T07: { name: '5서 가운데 계단', g: '미추미미' }, T08: { name: '남서 계단', g: '추추추미' }, T09: { name: '중앙 계단', g: '추추추미' }, T10: { name: '5남 X자 계단', g: '확확추미' },
};
// 원본을 다시 대조해 아크 등급과 다르게 쓴 곳. 여기 한 곳뿐이다.
const RAISED = { 'T08-4': '아크 자료는 미확인으로 두었다. 5층 계단 사진을 다시 보면 반 층 참 벽에 "5F / 4F" 층 표지가 있고, 참 너머로 아래층 홀 바닥과 문이 보인다. 4·5층 피난계획도의 계단 자리도 같다. 그래서 추정으로 올려 이었다. 두 층을 이어서 찍은 사진은 아직 없다.' };
const LINKS = Object.entries(SHAFTS).flatMap(([id, s]) => [...s.g].map((k, i) => ({ id, from: i + 1, to: i + 2, arc: { 확: '확인', 추: '추정', 미: '미확인' }[k], grade: RAISED[`${id}-${i + 1}`] ? '추정' : { 확: '확인', 추: '추정', 미: '미확인' }[k] }))).map((l) => ({ ...l, open: l.grade !== '미확인' }));
LINKS.push({ id: 'T09', from: 0, to: 1, arc: '확인', grade: '확인', open: false }, ...['B-W', 'B-E', 'B-X'].map((id) => ({ id, from: 0, to: 1, arc: '미확인', grade: '미확인', open: false })));
const linkOf = (id, n) => LINKS.find((l) => l.id === id && l.from === n);
const BASIS = {
  T01: '1~4층 피난계획도의 같은 자리에 계단이 그려져 있다.', T06: '2층과 3층 도면의 같은 모서리에 계단이 있다. 두 도면의 치수가 0.7~1.2m 달라 참에서 맞췄다.', T07: '2층과 3층 도면의 같은 자리에 계단이 있다. 두 도면의 치수가 약 1m 달라 참에서 맞췄다.',
  T08: '피난계획도와 3층 공사도면의 같은 자리에 계단이 있다.', T09: '1~4층 피난계획도의 같은 자리에 계단이 있다.', T10: '피난계획도와 3층 공사도면의 같은 자리에 계단이 있다.',
};
const NOTE = ' 층 높이와 단 높이는 모식이다.';
const blockedWhy = (id, n) => n === 0 ? '지하 1층은 따로 있는 월드입니다. 기준점이 달라 아직 잇지 않았습니다.' : n === 5 ? '5층 위는 자료가 없어 만들지 않았습니다.' : `${n}층과 ${n + 1}층 사이는 이어지는지 확인하지 못해 막아 두었습니다.`;
const N0 = { solid: false };

// 참 벽에 붙는 층 표지와 연결 등급
function linkSign(f, id, n) {
  const l = linkOf(id, n), amber = l.grade === '추정';
  plaque(f, -0.36, 1.95, 0.02, 0.64, 0.16, `▲ ${n + 1}F   ▼ ${n}F`); plaque(f, 0.36, 1.95, 0.02, 0.64, 0.16, `${l.grade} 연결`, amber ? '#8f5a10' : '#256b48');
  info(f, -0.72, 0.72, 1.7, 2.2, 0.15, `${SHAFTS[id].name}: ${n}층과 ${n + 1}층`, `연결 등급: ${l.grade}. ` + (RAISED[`${id}-${n}`] || (id === 'T10' && n < 3 ? '5남 계단 안내 표지에 1~3층과 반 층 참이 이어진 모습으로 그려져 있다.' : BASIS[id] + ' 이어서 걸어 본 기록이나 사진은 없다.')) + NOTE, amber ? 'B' : 'A');
}
// 한 줄 계단: s0(아래) → s1(위)
function fly(ax, c0, c1, s0, y0, s1, y1) {
  const A = AX(ax); stairs(ax, c0, c1, s1, s0, y1, y0, 12, M.step, M.nose, 0.2);
  A.slope(s0, y0 - 0.02, s1, y1 - 0.17, c0, c1, 0.12, M.step); A.slope(s0, y0 - 0.14, s1, y1 - 0.29, c0, c1, 0.02, M.soffit);
}
const slab = (A, s0, s1, c0, c1, y, st) => { A.floor(s0, s1, c0, c1, y, st.floor); A.box(s0, s1, c0, c1, y - 0.32, y - 0.2, M.soffit, N0); };
const tilt = (ax, c0, c1, p, m, o) => wedge(ax, c0, c1, p[0][0] > p[p.length - 1][0] ? p.slice().reverse() : p, m, o); // 위아래 선이 기운 벽
const landLamp = (ax, s, c, y, y2) => ax === 'x' ? lampAt(s, c, y2, true, y + 2.3) : lampAt(c, s, y2, false, y + 2.3);
const strip = (A, s, q, c0, c1, y) => A.box(s - q * 0.42, s - q * 0.12, c0, c1, y, y + 0.007, M.yellow, N0);

// ---- X자 계단실 (T08·T10): 양 끝에서 들어와 가운데 참에서 만난다 ----
// 3층 공사도면: 한쪽 끝을 180도 돌리면 다른 쪽 끝이 된다. a 끝은 c가 작은 쪽이 UP, b 끝은 c가 작은 쪽이 DN이다.
// 피난계획도의 UP/DN 글자는 두 끝이 거울처럼 놓여 도면과 어긋난다. 5층 계단 사진이 공사도면 쪽과 맞아 공사도면을 따랐다.
function xWell(id, o) {
  const { ax, a, b, c0, c1, run, st, first, last } = o, A = AX(ax), cm = (c0 + c1) / 2, lo = [c0, cm - 0.07], hi = [cm + 0.07, c1], la = a + run, lb = b - run, kind = o.rail || 'bars';
  for (let n = first; n <= last; n++) {
    const y0 = FY(n), yl = y0 + HALF, y1 = y0 + STORY, isOpen = linkOf(id, n) ? linkOf(id, n).open : false, top = isOpen ? y1 - 0.2 : yl + 2.7;
    slab(A, la, lb, c0, c1, yl, st);
    for (const [t, i, U, D, e] of [[a, la, lo, hi, 'a'], [b, lb, hi, lo, 'b']]) {
      const q = Math.sign(i - t), gu = U === lo ? cm - 0.06 : cm + 0.06, gd = U === lo ? cm + 0.06 : cm - 0.06, skip = o.skip && o.skip.includes(`${n}${e}U`);
      if (!skip) { fly(ax, ...U, t, y0, i, yl); guard(ax, gu, t + q * 0.1, y0, i, yl, kind); strip(A, t, q, ...U, y0); }
      fly(ax, ...D, i, yl, t, y1); guard(ax, gd, i, yl, t + q * 0.1, y1, kind); if (isOpen) strip(A, t, q, ...D, y1);
      A.box(t, t - q * WT, c0, c1, y0 + CEIL, top, st.wall);
      if (!isOpen) A.limit(i, i - q * 0.35, ...D, yl, yl + 2.6, blockedWhy(id, n));
    }
    if (!isOpen) { A.box(a - WT, b + WT, c0, c1, top, top + 0.05, M.ceil, N0); }
    landLamp(ax, (la + lb) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : top);
    if (o.win && !(o.noWin || []).includes(n)) { const w = Math.min(3, (lb - la) / 2 - 0.25), m = (la + lb) / 2, f = ax === 'x' ? { x: m, z: o.win === 'lo' ? c0 : c1, dir: o.win === 'lo' ? 's' : 'n', y: yl } : { x: o.win === 'lo' ? c0 : c1, z: m, dir: o.win === 'lo' ? 'e' : 'w', y: yl }; barredWindow(f, -w, w, 0.95, 2.6); }
    if (isOpen) linkSign(ax === 'x' ? { x: (la + lb) / 2, z: c0, dir: 's', y: yl } : { x: c0, z: (la + lb) / 2, dir: 'e', y: yl }, id, n);
  }
}
// ---- 되돌아 올라가는 계단실 (T01·T07·T09): 한쪽에서 들어와 참에서 돌아선다 ----
function sWell(id, o) {
  const { ax, dir, c0, c1, U, D, run, end, edge, st, first, last } = o, A = AX(ax);
  for (let n = first; n <= last; n++) {
    const y0 = FY(n), yl = y0 + HALF, y1 = y0 + STORY, isOpen = linkOf(id, n).open, su = edge(n), sd = edge(n + 1), iu = su + dir * run, id_ = sd + dir * run, top = isOpen ? y1 - 0.2 : yl + 2.7;
    for (const u of U) { fly(ax, ...u, su, y0, iu, yl); strip(A, su, dir, ...u, y0); }
    for (const d of D) { fly(ax, ...d, id_, yl, sd, y1); if (isOpen) strip(A, sd, dir, ...d, y1); else A.limit(id_, id_ - dir * 0.35, ...d, yl, yl + 2.6, blockedWhy(id, n)); }
    slab(A, Math.abs(end - iu) < Math.abs(end - id_) ? iu : id_, end, c0, c1, yl, st); if (iu !== id_) for (const l of iu * dir < id_ * dir ? U : D) slab(A, iu * dir < id_ * dir ? iu : id_, iu * dir < id_ * dir ? id_ : iu, ...l, yl, st);
    for (const g of o.railU) guard(ax, g, su + dir * 0.1, y0, iu, yl, o.rail); for (const g of o.railD) guard(ax, g, id_, yl, sd + dir * 0.1, y1, o.rail);
    if (o.head) o.head(A, n, top); else A.box(su, su - dir * WT, c0, c1, y0 + CEIL, top, st.wall);
    A.box(end, end + dir * WT, c0 - WT, c1 + WT, yl - 0.35, isOpen && n < last ? yl + STORY - 0.35 : top, st.wall); if (!isOpen) A.box(sd - dir * WT, end + dir * WT, c0, c1, top, top + 0.05, M.ceil, N0);
    const cm = (c0 + c1) / 2, f = ax === 'x' ? { x: end, z: cm, dir: dir > 0 ? 'w' : 'e', y: yl } : { x: cm, z: end, dir: dir > 0 ? 'n' : 's', y: yl }; landLamp(ax, (Math.max(iu * dir, id_ * dir) * dir + end) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : top);
    if (o.wall) o.wall(f, n, isOpen); else barredWindow(f, -(c1 - c0) / 2 + 0.25, (c1 - c0) / 2 - 0.25, 1.15, 2.6); if (isOpen) linkSign(o.sign ? o.sign(yl) : f, id, n);
  }
}
// 맨 아래층에서 반 층 더 내려가는 자리. 올라가는 계단 밑은 벽으로 닫는다.
function downHalf(ax, dir, s0, run, end, c0, c1, D, U, cuts, y, st, o) {
  const A = AX(ax), i = s0 + dir * run, low = y - HALF; for (const d of D) { fly(ax, ...d, i, low, s0, y); strip(A, s0, dir, ...d, y); } slab(A, i, end, c0, c1, low, st);
  for (const c of cuts) tilt(ax, c - 0.085, c + 0.085, [[s0, low - 0.2, y], [i, low - 0.2, y + HALF - 0.1]], st.wall); for (const u of U) A.box(i - dir * 0.08, i, u[0] - 0.05, u[1] + 0.02, low, y + HALF - 0.2, st.wall);
  for (const [g, q] of o.rails) guard(ax, g, s0 + dir * 0.1, y, i, low, o.rail); A.box(s0, s0 - dir * WT, c0, c1, low - 0.2, y - 0.2, st.wall);
  const cm = (c0 + c1) / 2, f = ax === 'x' ? { x: end, z: cm, dir: dir > 0 ? 'w' : 'e', y: low } : { x: cm, z: end, dir: dir > 0 ? 'n' : 's', y: low }, w = (c1 - c0) / 2;
  landLamp(ax, (i + end) / 2, cm, low, y + HALF - 0.32);
  if (o.exit) { glassWall(f, -w, w, 2.5, [], '바깥으로 나가는 유리문', o.exit, o.g || 'A'); A.box(end, end + dir * WT, c0 - WT, c1 + WT, low + 2.5, y + HALF, st.wall); outside(f, 2 * w + 6, 3.9, -2.6, 'park'); }
  else A.box(end, end + dir * WT, c0 - WT, c1 + WT, low - 0.2, y + HALF, st.wall);
}

function buildStairs() {
  const nam = P.nam, mint = P.mint, box2 = (...a) => box(...a); let A;
  // ===== T08 남서 (x 1.1~6.1, z -26.8~-18.4): 1층은 남쪽에서만 들어가고, 2~5층은 양쪽에서 들어간다 =====
  {
    const a = HS, b = -18.4, c0 = 1.1, c1 = 6.1, run = 3.3, cm = 3.6, la = a + run, lb = b - run, top = FY(5) + HALF + 2.7, st = mint; A = AX('z');
    xWell('T08', { ax: 'z', a, b, c0, c1, run, st, first: 1, last: 5, skip: ['1aU'] });
    for (const [p, q] of [[c0 - WT + 0.02, c0], [c1, c1 + WT - 0.02]]) { box2(p, q, HALF - 0.4, top, a, b, st.wall); box2(p, q, -HALF - 0.2, HALF - 0.4, -23.32, -17.9, st.wall); box2(p, q, HALF - 0.4, STORY - 0.2, b, -17.9, st.wall); }
    A.floor(b, -17.9, cm + 0.07, c1, 0, nam.floor); A.floor(b, -17.9, c0, cm + 0.07, 0, nam.floor); box2(c0, c1, CEIL, CEIL + 0.05, b, -17.9, M.ceil, N0); box2(c0, c1, CEIL, STORY - 0.2, -17.9, -17.78, st.wall);
    downHalf('z', -1, b, run, -23.2, c0, c1, [[c0, cm - 0.07]], [[cm + 0.07, c1]], [cm], 0, st, { rails: [[cm - 0.15]], exit: '사진에서 본 계단 아래의 유리문. 도면에도 북쪽 비상구로 표시돼 있다. 문밖 풍경은 그린 것이다.' });
    // 1층 북쪽에는 홀이 없다: 북쪽 끝의 내려가는 줄은 2층까지만 있고 1층으로는 막는다
    box2(c0, cm, HALF - 0.4, STORY + HALF - 0.3, la - 0.12, la, st.wall); tilt('z', cm - 0.07, cm - 0.02, [[a, HALF - 0.4, STORY - 0.05], [la, HALF - 0.4, STORY + HALF - 0.2]], st.wall); box2(c0, c1, HALF - 0.4, STORY - 0.2, a - WT, a, st.wall);
  }
  // ===== T10 5남 X자 (x 44.2~58.2, z -12.88~-7.8). 1층은 정문 쪽 홀(0.99m 낮음)이 참 밑으로 지나간다 =====
  {
    const a = 44.2, b = 58.2, c0 = -12.88, c1 = -7.8, run = RUN, cm = (c0 + c1) / 2, LOB = -6 * 0.165, top = FY(4) + HALF + 2.7, st = nam;
    xWell('T10', { ax: 'x', a, b, c0, c1, run, st, first: 1, last: 4, win: 'hi', noWin: [1] });
    box2(a - WT, b + WT, LOB - 0.2, top, c0 - WT, c0, st.wall); box2(a - WT, b + WT, HALF - 0.32, top, c1, c1 + 0.1, st.wall); box2(b - run, b + WT, LOB - 0.2, HALF - 0.3, c1, c1 + 0.1, st.wall); box2(a - WT, 45.05, 1.6, 1.66, cm, c1, M.soffit, N0); box2(a - WT, 45.05, 1.6, HALF, c1, c1 + 0.1, st.wall);
    { const f = { x: 51.2, z: c1, dir: 'n', y: HALF }; on(f, -0.65, 0.65, 1.1, 1.95, 0, 0.012, M.paper, N0); xSign(f, 0, 1.52); info(f, -0.65, 0.65, 1.1, 1.95, 0.12, 'X자 안내판', '사진에서 읽은 내용: 왼쪽 위 2층 201~224·251~272호, 왼쪽 아래 1층 101~124·151~172호, 오른쪽 위 2층 231~247호, 오른쪽 아래 1층 131~147호. 201~224호는 동쪽이라 안내판은 남쪽 벽에 있어야 맞는다. 정확한 자리는 모식이다.', 'A'); }
  }
  // ===== T09 중앙 (x 95.4~109.8, z -20.6~-13): 가운데로 올라가 양옆으로 갈라진다 =====
  {
    const X = [95.4, 98.9, 99.8, 105.4, 106.3, 109.8], z0 = -13, end = -20.6, st = P.mid, top = FY(4) + HALF + 2.7; A = AX('z');
    sWell('T09', { ax: 'z', dir: -1, c0: X[0], c1: X[5], U: [[X[2], X[3]]], D: [[X[0], X[1]], [X[4], X[5]]], run: RUN, end, edge: () => z0, st, first: 1, last: 4, railU: [X[2] + 0.03, X[3] - 0.03], railD: [X[1] - 0.03, X[4] + 0.03], wall: (f, n) => n === 1 ? boardF(f, 1.2, 4.4, 1.0, 1.75) : [[-6.6, -1], [1, 6.6]].forEach(([p, q]) => barredWindow(f, p, q, 0.9, 2.6)) });
    downHalf('z', -1, z0, RUN, end, X[0], X[5], [[X[0], X[1]], [X[4], X[5]]], [[X[1], X[4]]], [X[1] + 0.1, X[4] - 0.1], 0, st, { rails: [[X[1] - 0.06], [X[4] + 0.06]] });
    for (const [p, q] of [[X[0], X[1]], [X[4], X[5]]]) limit(p, q, -1, 2.4, z0 - 0.35, z0 - 0.02, '소강당과 지하 1층은 B1 월드에 따로 있습니다. 기준점이 달라 아직 잇지 않았습니다.');
    box2(X[1], X[4], -0.2, -0.005, z0 - RUN, z0 - 0.12, st.wall, N0); // 가운데 줄 밑바닥
    box2(X[0] - WT, X[0], -HALF - 0.2, top, end, z0, st.wall); box2(X[5], X[5] + WT, -HALF - 0.2, top, end, z0, st.wall);
    for (let n = 1; n <= 4; n++) for (const [p, q] of [[X[1], X[2]], [X[3], X[4]]]) { const y = FY(n); box2(p, q, y - (n > 1 ? 0.3 : 0.01), y + 0.9, z0 - 0.12, z0, st.wall); block(p, q, y + 0.9, y + 2.4, z0 - 0.12, z0); if (n === 1) box2(p, q, -0.2, 0.01, z0 - RUN, z0, st.wall); box2(p, q, y + HALF - 0.3, y + HALF + 0.9, z0 - RUN, z0 - RUN + 0.12, st.wall); block(p, q, y + HALF + 0.9, y + HALF + 2.3, z0 - RUN, z0 - RUN + 0.12); }
  }
  // ===== T01 남동 (x 145.3~150.6, z -13~-7.4) =====
  {
    const c0 = -13, c1 = -7.4, x0 = 145.3, end = 150.6, cm = -10.2, st = P.east, top = FY(4) + HALF + 2.7, U = [[cm + 0.08, c1]], D = [[c0, cm - 0.08]];
    sWell('T01', { ax: 'x', dir: 1, c0, c1, U, D, run: RUN, end, edge: () => x0, st, first: 1, last: 4, railU: [cm + 0.06], railD: [cm - 0.06] });
    downHalf('x', 1, x0, RUN, end, c0, c1, D, U, [cm], 0, st, { rails: [[cm - 0.15]] }); limit(end - 1.7, end - 1.35, -HALF, 0.4, c0, c1, blockedWhy('T01', 0));
    box2(x0, end, -HALF - 0.2, top, c0 - WT, c0, st.wall); box2(x0, end, -HALF - 0.2, top, c1, c1 + WT, st.wall);
  }
  // ===== T07 5서 가운데 (2층 도면 x 9.8, 3층 도면 x 8.83에서 시작) =====
  {
    const c0 = -75.96, c1 = -70, cm = -72.98, end = 15.1, st = P.seo, top = FY(3) + HALF + 2.7, U = [[c0, cm - 0.08]], D = [[cm + 0.08, c1]], edge = (n) => n === 2 ? 9.8 : 8.83;
    sWell('T07', { ax: 'x', dir: 1, c0, c1, U, D, run: RUN, end, edge, st, first: 2, last: 3, railU: [cm - 0.06], railD: [cm + 0.06], head: (B, n, t) => n === 2 ? (B.box(9.68, 9.8, -76.4, cm + 0.08, FY(2) + CEIL, FY(3) + 0.2, st.wall), B.box(9.68, 9.8, cm + 0.08, c1, FY(2) + CEIL, FY(3) - 0.6, st.wall), B.box(8.83, 9.8, cm - 0.08, cm + 0.08, FY(3) - 0.75, FY(3) - 0.02, st.wall)) : B.box(8.71, 8.83, c0, c1, FY(3) + CEIL, t, st.wall) });
    downHalf('x', 1, 9.8, RUN, end, c0, c1, D, U, [cm], FY(2), st, { rails: [[cm + 0.15]], exit: '5서 2층 도면의 안뜰 쪽 비상구. 유리문 모양은 다른 출입구 사진을 따른 모식이다.', g: 'B' });
    for (const [p, q] of [[-76.52, c0], [c1, c1 + WT]]) { box2(9.8, end, FY(2) - HALF - 0.2, FY(3) - 0.3, p, q, st.wall); box2(8.83, end, FY(3) - 0.3, top, p, q, st.wall); box2(8.83, 9.8, FY(3) - 1.2, FY(3) - 0.3, p, q, st.wall); }
  }
  box(43.2, 43.3, 2.4, 2.65, -7.5, -4.1, P.nam.wall, N0); // 서쪽 복도와 정문 쪽 홀의 천장 높이 차이
  buildT06();
}
// ===== T06 북서 모서리: 꺾이는 계단. 2층 도면·사진 75와 3층 평면도(2005)를 참에서 맞췄다 =====
function buildT06() {
  const w = P.seo.wall, st = P.seo, Z0 = -113.9, Z1 = -109.7, ZE = -106.1, X0 = 10.92, X1 = 14.1, y2 = FY(2), y3 = FY(3), Az = AX('z'), Ax = AX('x'), top3 = y3 + HALF + 2.7;
  // 바깥 벽
  box(X1, X1 + WT, -0.2, y3 + 1.7, Z0, ZE, w); box(6.7, X1 + WT, -HALF - 0.2, y3 - 0.2, ZE, ZE + WT, w); box(9.42, X1 + WT, y3 - 2.2, y3 + 2.95, ZE, ZE + WT, w); box(6.34, 9.54, y3 - 2.3, y3 + 2.95, -106.6, -106.48, w); box(9.42, 9.54, y3 - 2.3, y3 + 2.95, -106.6, ZE, w); box(6.34, X0, -HALF - 0.2, y3 + 1.55, -109.5, -109.38, w); box(6.34, 10.2, y3 + 1.55, y3 + 2.95, -109.5, -109.38, w);
  // 올라가는 줄 (1·2층): 홀 쪽은 낮은 벽
  for (const n of [1, 2]) {
    const y = FY(n); fly('z', X0, X1, Z0, y, Z1, y + HALF); strip(Az, Z0, 1, X0, X1, y); tilt('z', X0 - 0.12, X0, [[Z0, y - 0.2, y + 0.02], [Z1, y - 0.2, y + HALF]], w); guard('z', X0 - 0.06, Z0, y, Z1, y + HALF, 'wall'); box(X0 - 0.12, X0, y - 0.2, y + STORY - 0.2, Z1, -109.38, w);
    box(X0 - 0.12, X0, y + CEIL, y + STORY - 0.2, Z0, Z1, w); box(X0 - 0.12, X1, y + CEIL, y + STORY - 0.2, Z0 - WT, Z0, w);
  }
  // 1층 참: 2층에서 내려오는 줄과의 사이를 닫힌 문으로 막는다 (1층 안내도에 "1층–2층 연결통로 없음")
  slab(Ax, 10.7, X1, Z1, ZE, HALF, st); box(10.7, 10.82, HALF - 0.3, y2 + HALF - 0.3, -109.38, ZE, w);
  const shut = { st: 'seo', double: true, w: 1.8, transom: false, leaf: M.fireDoor || (M.fireDoor = flat(0x67787e, 0.5, 0.15)), title: '1층과 2층 사이 (막힘)', g: 'C', body: '두 층 도면의 같은 모서리에 계단이 있지만, 사진 35의 안내도에 "1층–2층 연결통로 없음"이라고 적혀 있다. 이어지는지 미확인이라 막아 두었다. 이 문은 막으려고 둔 모식이다.' };
  doorway(10.82, -107.8, 'e', { ...shut, y: HALF }); doorway(10.7, -107.8, 'w', { ...shut, y: HALF });
  fly('x', -109.38, ZE, 10.7, HALF, 6.7, y2); strip(Ax, 6.7, 1, -109.38, ZE, y2); lampAt(12.4, -107.9, y2 + HALF - 0.32, true, HALF + 2.3); lampSpots.push([8.6, y2 + 1.4, -107.8]);
  // 1층에서 아래로 내려가는 줄 (참에서 막힘)
  fly('x', -109.38, ZE, 10.65, -HALF, 6.7, 0); strip(Ax, 6.7, 1, -109.38, ZE, 0); Ax.floor(10.6, 10.75, -109.38, ZE, -HALF, st.floor); box(10.7, 10.82, -HALF - 0.2, HALF - 0.3, -109.5, ZE, w); box(6.58, 6.7, -HALF - 0.2, -0.2, -109.5, ZE, w); lampAt(9.6, -107.8, 1.5, false, 0.6);
  box(6.58, 6.7, CEIL, y2 - 0.25, -109.5, ZE, w); box(6.58, 6.7, y2 + CEIL, y3 - 0.55, -109.5, ZE, w);
  // 2층 참 → 3층
  slab(Ax, 9.42, X1, -109.38, ZE, y2 + HALF, st); slab(Ax, X0, X1, Z1, -109.38, y2 + HALF, st); fly('x', -109.38, -106.6, 9.42, y2 + HALF, 6.34, y3); strip(Ax, 6.34, 1, -109.38, -106.6, y3);
  linkSign({ x: 12.4, z: ZE, dir: 'n', y: y2 + HALF }, 'T06', 2); lampAt(12.0, -108.3, y3 + HALF - 0.35, true, y2 + HALF + 2.3);
  box(6.22, 6.34, y3 + CEIL, y3 + 2.95, -109.5, -106.48, w); box(6.22, 10.2, y3 + 2.95, y3 + 3, -109.5, ZE, M.ceil, N0); box(6.7, 10.2, y3 - 0.22, y3 - 0.2, -106.6, ZE, M.soffit, N0);
  // 3층에서 올라가는 줄: 4층과의 연결은 미확인이라 참에서 막는다
  const N1z = -113.05, e = -109.9, z9 = -106.7; fly('z', 10.2, 12.9, N1z, y3, e, y3 + HALF); strip(Az, N1z, 1, 10.2, 12.9, y3); slab(Az, e, z9, 10.2, 12.9, y3 + HALF, st);
  for (const [p, q] of [[10.08, 10.2], [12.9, 13.02]]) { tilt('z', p, q, [[N1z, y3 - 0.2, top3], [e, p < 11 ? y3 - 0.2 : y3 + HALF - 0.35, top3]], w); box(p, q, y3 + HALF - 0.35, top3, e, z9 + WT, w); } box(10.08, 13.02, y3 + HALF - 0.35, top3, z9, z9 + WT, w); box(10.08, 10.2, y3 - 0.2, y3 + HALF - 0.35, e, -109.38, w); box(10.08, 10.2, y3 + 1.6, y3 + 3, z9, ZE + WT, w); box(10.2, 12.9, y3 + CEIL, top3, N1z - WT, N1z, w); box(10.08, 13.02, top3, top3 + 0.05, N1z, z9, M.ceil, N0);
  box(12.9, X1 + WT, y3 + 1.6, y3 + 1.65, N1z - WT, ZE + WT, M.soffit, N0); box(10.08, 13.02, y3 + 1.6, y3 + 1.65, z9 + 0.1, ZE + WT, M.soffit, N0);
  { const f = { x: 11.55, z: z9, dir: 'n', y: y3 + HALF }; doorway(f.x, f.z, 'n', { ...shut, y: f.y, title: '3층과 4층 사이 (막힘)', body: '4층 이쪽의 도면이 없어 이어지는지 미확인이다. 이 문은 막으려고 둔 모식이다.' }); lampAt(11.55, -108.3, top3, true, y3 + HALF + 2.3); }
}

// ---- 층 파일이 만들던 계단을 비운다: 트인 자리와 지도 칸만 남긴다 ----
const stairLabel = (id, n) => { const g = (k) => { const l = linkOf(id, k); return l && l.open ? l.grade : '막힘'; }; return `▲${g(n)} ▼${g(n - 1)}`; };
let FLOOR = 1; // 지금 짓는 층
const stairwell0 = stairwell, flight0 = flight;
centerStair = (n) => { open(95.4, 109.8, -13, -13); mapArea(95.4, 109.8, -20.6, -13, 'B', '중앙 계단 ' + stairLabel('T09', n)); };
cross = (o) => { const A = AX(o.axis); for (const [t, q] of [[o.a, 1], [o.b, -1]]) { A.open(t, o.c0, o.c1); ends.push({ axis: o.axis, s: t, q, c0: o.c0, c1: o.c1, y: 0, st: o.st }); } const id = o.axis === 'x' ? 'T10' : 'T08', b = [Math.min(o.a, o.b), Math.max(o.a, o.b)]; o.axis === 'x' ? mapArea(b[0], b[1], o.c0, o.c1, 'B', stairLabel(id, FLOOR)) : mapArea(o.c0, o.c1, b[0], b[1], 'B', stairLabel(id, FLOOR)); };
stairwell = (x, z, d, w, o) => { if (![145.3, 1.1, 9.8, 8.83].includes(x)) stairwell0(x, z, d, w, o); };
flight = (axis, c0, c1, s0, dir, up, y, o) => { if (axis === 'x' ? s0 > 11 : c1 > 15) return flight0(axis, c0, c1, s0, dir, up, y, o); AX(axis).open(s0, c0, c1); const lab = up ? stairLabel('T06', FLOOR).split(' ')[0] : stairLabel('T06', FLOOR).split(' ')[1]; axis === 'x' ? mapArea(s0, 9.4, c0, c1, 'B', lab) : mapArea(c0, c1, s0, s0 + (o.run || RUN), 'B', lab); };
