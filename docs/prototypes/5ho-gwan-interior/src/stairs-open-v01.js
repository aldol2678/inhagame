// ================= 이어진 계단 v01 — 맵 자료 =================
// 기본 맵과 공포 게임이 함께 쓴다. 여기서는 계단을 실제로 걸어서 오르내리게 잇기만 하고, 막지 않는다. 게임이 막는 것(기믹)은 horror-gates-v05.4.js에 있다.
// 등급: '추정'은 위아래 층 도면의 같은 자리에 계단 기호가 있는 것까지만 확인한 줄(4차 조사). '임시'는 근거 없이 같은 자리에 쌓은 줄이다. 어느 쪽이든 내려서는 자리의 모양은 확인하지 못했다.
// 잇지 않은 줄: 북서 계단(T06) 1–2층은 안내도에 "1층–2층 연결통로 없음"이라고 적혀 있다. 지하의 B-W·B-E·B-X는 자리를 맞추지 못했다. 5층 위는 자료가 없다.
// 끄는 법: OPENED.on을 false로 하거나 ?stairs=off. 몇 곳만 끄려면 shafts에서 그 줄을 false로 하거나 ?stairs=off:T03,T06. 다 끄면 계단이 v05.3과 같다.
const OPENED = { on: !/[?&]stairs=off(&|$)/.test(location.search), shafts: { T01: true, T03: true, T04: true, T05: true, T06: true, T07: true, T09: true, T10: true } };
for (const id of (/[?&]stairs=off:([\w,]+)/.exec(location.search) || ['', ''])[1].split(',')) if (id in OPENED.shafts) OPENED.shafts[id] = false;
// [계단, 아래층, 등급, 있어야 하는 임시 구역, 근거]
const PLAN45 = '4층과 5층 피난계획도의 같은 자리에 계단 기호가 있다. 5층에서 내려서는 모양과 평소에 열려 있는지는 확인하지 못했다.', STACK = '아래층 계단과 같은 자리에 그대로 쌓았다.';
const JOIN = [
  ['T01', 4, '추정', ['5M'], PLAN45], ['T09', 4, '추정', ['5M'], PLAN45], ['T10', 4, '추정', ['5M'], PLAN45],
  ['T03', 1, '추정', ['2D'], '5동 1층 피난계획도에 위로 가는 계단이 있다. 2층에서 내려서는 모양은 확인하지 못했다.'], ['T03', 2, '임시', ['3D'], STACK], ['T03', 3, '임시', ['4D'], STACK], ['T03', 4, '임시', ['5D'], STACK],
  ...['T04', 'T05'].flatMap((id) => [[id, 1, '추정', ['2B'], '5북 1층 피난계획도에 위로 가는 계단이 있다. 2층에서 내려서는 모양은 확인하지 못했다.'], ...[2, 3, 4].map((n) => [id, n, '임시', [n + 1 + 'B'], STACK])]),
  ['T06', 3, '추정', ['4S', '4B'], '5서 3층 평면도(2005.06)에 위로 가는 계단이 그려져 있다. 4층에서 내려서는 모양은 확인하지 못했다.'], ['T06', 4, '임시', ['5S', '5B'], STACK],
  ['T07', 1, '임시', ['1S'], '5서 1층은 도면이 없다. 2층에서 내려가는 계단을 그대로 이어 내렸다.'], ['T07', 3, '추정', ['4S'], '5서 3층 평면도(2005.06)에 위로 가는 계단이 그려져 있다. 4층에서 내려서는 모양은 확인하지 못했다.'], ['T07', 4, '임시', ['5S'], STACK],
];
for (const [id, n, grade, need, why] of JOIN) {
  const l = linkOf(id, n), below = n === 1 || linkOf(id, n - 1).open; // 아래에서부터 끊기지 않게 잇는다 (T06·T07의 1–2층은 따로)
  if (!OPENED.on || !OPENED.shafts[id] || !need.every(tempOn) || !below) continue; l.open = true; l.grade = grade; l.why = why;
}
if (OPENED.on) for (const l of LINKS) if (l.id === 'T02' && l.from === 1 && l.open) { l.grade = '추정'; l.why = '5동 1층 피난계획도에 위로 가는 계단이 있다. 2층에서 내려서는 모양은 확인하지 못했다.'; }
const linked = (id, n) => { const l = linkOf(id, n); return !!(l && l.open); }, topLink = (id) => { let k = 0; for (const l of LINKS) if (l.id === id && l.open && l.to <= 5) k = Math.max(k, l.from); return k; }; // 위로 이어진 마지막 층
const shaftTop = (id, old) => linked(id, 4) ? FY(5) + CEIL : old; // 5층까지 이어지면 계단실 벽을 5층 천장까지 올린다
linkSign = ((f0) => (f, id, n) => {
  const l = linkOf(id, n); if (!l.why) return f0(f, id, n); const guess = l.grade === '추정';
  plaque(f, -0.36, 1.95, 0.02, 0.64, 0.16, `▲ ${n + 1}F   ▼ ${n}F`); plaque(f, 0.36, 1.95, 0.02, 0.64, 0.16, `${l.grade} 연결`, guess ? '#8f5a10' : TBACK);
  info(f, -0.72, 0.72, 1.7, 2.2, 0.15, `${SHAFTS[id].name}: ${n}층과 ${n + 1}층`, `연결 등급: ${l.grade}. ${l.why} ` + (guess ? '계단의 모양과 높이는 모식이다.' : '두 층이 이 계단으로 이어지는지 확인하지 못했다. ' + TSAY), guess ? 'B' : 'T');
})(linkSign);

// ---- 계단 입구: 각 층에서 계단이 시작하는 선. 문이나 셔터를 세울 때 쓴다 [길이 방향, 입구, 들어가는 쪽(±1), 폭 시작, 폭 끝] ----
const T3 = { c: [-108.5, -105.82, -105.7, -103.02], s: 134.9, end: 129.3 }, T4 = { c: [86.28, 89.28, 89.4, 92.4], s: -119, end: -124.4 }, T5 = { c: [43.1, 46.1, 46.22, 49.22], s: -119.6, end: -125 };
const MOUTHS = {
  T01: () => ({ up: [['x', 145.3, 1, -10.12, -7.4]], dn: [['x', 145.3, 1, -13, -10.28]] }), T02: () => ({ up: [['x', 133.6, -1, -66.22, -62.8]], dn: [['x', 133.6, -1, -69.8, -66.38]] }), T03: () => ({ up: [['x', T3.s, -1, T3.c[0], T3.c[1]]], dn: [['x', T3.s, -1, T3.c[2], T3.c[3]]] }),
  T04: () => ({ up: [['z', T4.s, -1, T4.c[2], T4.c[3]]], dn: [['z', T4.s, -1, T4.c[0], T4.c[1]]] }), T05: () => ({ up: [['z', T5.s, -1, T5.c[0], T5.c[1]]], dn: [['z', T5.s, -1, T5.c[2], T5.c[3]]] }),
  T06: (n) => ({ up: [n < 3 ? ['z', -113.9, 1, 10.92, 14.1] : ['z', -113.05, 1, 10.2, 12.9]], dn: [n < 3 ? ['x', 6.7, 1, -109.38, -106.1] : ['x', 6.34, 1, -109.38, -106.6]] }), T07: (n) => { const s = n < 3 ? 9.8 : 8.83; return { up: [['x', s, 1, -75.96, -73.06]], dn: [['x', s, 1, -72.9, -70]] }; },
  T08: () => ({ up: [['z', -26.8, 1, 1.1, 3.53], ['z', -18.4, -1, 3.67, 6.1]], dn: [['z', -26.8, 1, 3.67, 6.1], ['z', -18.4, -1, 1.1, 3.53]] }), T09: () => ({ up: [['z', -13, -1, 99.8, 105.4]], dn: [['z', -13, -1, 95.4, 98.9], ['z', -13, -1, 106.3, 109.8]] }),
  T10: () => ({ up: [['x', 44.2, 1, -12.88, -10.41], ['x', 58.2, -1, -10.27, -7.8]], dn: [['x', 44.2, 1, -10.27, -7.8], ['x', 58.2, -1, -12.88, -10.41]] }),
};

// ---- 5층까지 이어진 계단실의 꼭대기: 올라가는 줄이 없는 쪽에 난간을 두고 천장을 덮는다 ----
const lastTop = (n, last, isOpen, y1, top) => isOpen && n === last ? y1 + CEIL : top; // 맨 위 참 위로는 다음 층이 없으므로 등과 벽을 그 층 천장에 맞춘다
const capRail = (ax, s, q, c0, c1, y, kind) => guard(ax === 'x' ? 'z' : 'x', s + q * 0.07, c0, y, c1, y, kind);
function capShafts() {
  const top = FY(5), up = top + CEIL, roof = (x0, x1, z0, z1) => box(x0, x1, up, up + 0.05, z0, z1, M.ceil, N0);
  if (linked('T01', 4)) { roof(145.3, 150.72, -13.12, -7.28); capRail('x', 145.3, 1, -10.12, -7.4, top); }
  if (linked('T10', 4)) { roof(44.08, 58.32, -13, -7.7); capRail('x', 44.2, 1, -12.88, -10.41, top); capRail('x', 58.2, -1, -10.27, -7.8, top); }
  if (linked('T09', 4)) { roof(95.28, 109.92, -20.72, -12.9); capRail('z', -13, -1, 99.8, 105.4, top); for (const [p, q] of [[98.9, 99.8], [105.4, 106.3]]) { box(p, q, top - 0.3, top + 0.9, -13.12, -13, P.mid.wall); block(p, q, top + 0.9, top + 2.4, -13.12, -13); } }
  const k = topLink('T07'); if (k > 2) { roof(8.71, 15.22, -76.52, -69.88); if (k < 4) box(8.71, 15.22, FY(k + 1) + CEIL, FY(k + 1) + CEIL + 0.05, -76.52, -69.88, M.ceil, N0); capRail('x', 8.83, 1, -75.96, -73.06, FY(k + 1)); }
}
// ---- 새 계단실 (T03·T04·T05): 1층에 있던 한 줄 계단은 자리, 폭, 참 깊이를 그대로 두고, 참을 옆으로 넓혀 되돌아 오르는 줄을 쌓았다. 두 줄 사이는 1층 계단의 옆벽을 올린 것이다 ----
function newShaft(id, ax, dir, q, upLane, dnLane, st, win) {
  const k = topLink(id); if (!k) return; const A = AX(ax), c0 = q.c[0], c1 = q.c[3], top = FY(k + 1) + CEIL;
  sWell(id, { ax, dir, c0, c1, U: [upLane], D: [dnLane], run: RUN, end: q.end, edge: () => q.s, st, first: 1, last: k, railU: [], railD: [], ...(win ? {} : { wall: () => {} }) });
  for (const [a, b] of [[c0 - WT, c0], [q.c[1], q.c[2]], [c1, c1 + WT]]) A.box(q.s, a === q.c[1] ? q.s + dir * RUN : q.end, a, b, -0.2, top, st.wall); A.box(q.s + dir * RUN, q.end, c0, c1, -0.2, HALF - 0.32, st.wall, N0); A.box(q.s, q.end, c0 - WT, c1 + WT, top, top + 0.05, M.ceil, N0);
}
// ---- 북서 계단 (T06) 3층 위: 3층 평면도의 올라가는 줄과 2–3층의 내려서는 줄을 같은 자리에 되풀이했다 ----
function t06Up() {
  const k = topLink('T06'), w = P.seo.wall, st = P.seo, N1z = -113.05, e = -109.9, S = -106.6, X0 = 6.34, XL = 9.42, x0 = 10.2, x1 = 12.9, zl = -109.38, y3 = FY(3), T = FY(k + 1) + CEIL, Az = AX('z'), Ax = AX('x');
  for (let n = 3; n <= k; n++) {
    const y = FY(n), yl = y + HALF, y1 = y + STORY; fly('z', x0, x1, N1z, y, e, yl); strip(Az, N1z, 1, x0, x1, y); slab(Az, e, S, x0, x1, yl, st); slab(Ax, XL, x0, zl, S, yl, st); fly('x', zl, S, XL, yl, X0, y1); strip(Ax, X0, 1, zl, S, y1);
    box(X0 - WT, X0, y + CEIL, y1 - 0.2, zl - WT, S + WT, w); box(x0, x1, y + CEIL, y1 - 0.2, N1z - WT, N1z, w); linkSign({ x: 11.55, z: S, dir: 'n', y: yl }, 'T06', n); lampAt(11.55, -108.2, n === k ? T : y1 + HALF - 0.32, true, yl + 2.3);
  }
  box(x0 - WT, x0, y3 - 0.2, T, N1z, zl, w); tilt('z', x1, x1 + WT, [[N1z, y3 - 0.2, T], [e, y3 + HALF - 0.35, T]], w); box(x1, x1 + WT, y3 + HALF - 0.35, T, e, S + WT, w); box(XL, x1 + WT, y3 + HALF - 0.35, T, S, S + WT, w); box(X0 - WT, XL, y3 + 2.95, T, S, S + WT, w); box(X0 - WT, x0, y3 + 1.55, T, zl - WT, zl, w);
  box(X0 - WT, x1 + WT, T, T + 0.05, N1z - WT, S + WT, M.ceil, N0); box(x0, x1, T - CEIL - 0.2, T, N1z - WT, N1z, w); box(x1, 14.22, y3 + 1.6, y3 + 1.65, N1z - WT, -105.98, M.soffit, N0); box(x0 - WT, x1 + WT, y3 + 1.6, y3 + 1.65, S + 0.1, -105.98, M.soffit, N0); box(x0 - WT, x0, y3 + 1.6, y3 + 3, S, -105.98, w);
}
function openShafts() {
  newShaft('T03', 'x', -1, T3, [T3.c[0], T3.c[1]], [T3.c[2], T3.c[3]], P.dong); newShaft('T04', 'z', -1, T4, [T4.c[2], T4.c[3]], [T4.c[0], T4.c[1]], P.buk, true); newShaft('T05', 'z', -1, T5, [T5.c[0], T5.c[1]], [T5.c[2], T5.c[3]], P.buk, true); capShafts();
}
// 1층의 반 층짜리 계단 대신 위의 계단실을 쓴다
flight = ((f0) => (axis, c0, c1, s0, dir, up, y, o) => {
  const id = FLOOR === 1 && up ? { [T3.s]: 'T03', [T4.s]: 'T04', [T5.s]: 'T05' }[s0] : null; if (!id || !linked(id, 1)) return f0(axis, c0, c1, s0, dir, up, y, o);
  AX(axis).open(s0, c0, c1); const e = s0 + dir * RUN; axis === 'x' ? mapArea(Math.min(s0, e), Math.max(s0, e), c0, c1, 'B', '계단 ▲') : mapArea(c0, c1, Math.min(s0, e), Math.max(s0, e), 'B', '계단 ▲');
})(flight);

// ---- 각 층에서 계단 앞까지 가는 자리 ----
const lab = (id, n) => SHAFTS[id].name + ' ' + stairLabel(id, n), HOLE = { n: (n) => linked('T06', n) && n > 3 ? [[10.2, 12.9]] : [], s: (n) => [linked('T05', n - 1) ? [43, 49.34] : [43.7, 45.5], linked('T04', n - 1) ? [86.1, 92.5] : [90, 91.8]], w: (n) => [...(n > 3 && linked('T06', n - 1) ? [[-109.5, -106.5]] : []), ...(t07At(n) ? [[-76, -70]] : [])] };
const t07At = (n) => n === 1 ? linked('T07', 1) : n > 3 && linked('T07', n - 1);
function stairFronts(n) {
  const fr = (x0, x1, z0, z1, st) => walk(x0, x1, z0, z1, st, T('계단 앞')), cell = (x0, x1, z0, z1, id) => mapArea(Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), 'T', lab(id, n) + ' (임시)');
  if (n > 1 && linked('T03', n - 1)) { fr(T3.s, 137.6, T3.c[0], T3.c[3], 'dong'); open(T3.s, T3.s, T3.c[2], T3.c[3]); if (linked('T03', n)) open(T3.s, T3.s, T3.c[0], T3.c[1]); cell(T3.end, T3.s, T3.c[0], T3.c[3], 'T03'); lampF(136.3, -105.8, false); }
  for (const [id, q, x0, x1, u, d] of [['T04', T4, 86.16, 92.5, 2, 0], ['T05', T5, 43, 49.34, 0, 2]]) if (n > 1 && linked(id, n - 1)) { fr(x0, x1, q.s, NZ0, 'buk'); open(q.c[d], q.c[d + 1], q.s, q.s); if (linked(id, n)) open(q.c[u], q.c[u + 1], q.s, q.s); cell(q.c[0], q.c[3], q.end, q.s, id); lampF((x0 + x1) / 2, (q.s + NZ0) / 2, true); }
  if (n > 3 && linked('T06', n - 1)) { walk(EX, 6.34, -109.38, -106.6, 'seo', { g: 'T' }); open(6.34, 6.34, -109.38, -106.6); cell(6.34, 12.9, -109.38, -106.6, 'T06'); if (linked('T06', n)) { walk(10.2, 12.9, NZ1, -113.05, 'buk', { g: 'T' }); open(10.2, 12.9, -113.05, -113.05); } }
  if (t07At(n)) { const s = MOUTHS.T07(n).up[0][1]; fr(EX, s, -75.96, -70, 'seo'); open(s, s, -75.96, -70); if (n === 1) box(s, s + WT, -0.2, CEIL, -72.98, -70, P.seo.wall); cell(s, 14.4, -75.96, -70, 'T07'); lampF((EX + s) / 2, -73, false); }
}
finishFloor = ((f0) => () => { if (FLOOR >= 1 && FLOOR <= 5) stairFronts(FLOOR); f0(); })(finishFloor);

// ---- 보이는 구역, 층 판정, 지도 ----
for (const [id, lo, box4, zones] of [['T01'], ['T10'], ['T07', linked('T07', 1) ? 1 : 2], ['T06', 1], ['T03', 1, [124, 146, -117.5, -97], 'DB'], ['T04', 1, [79, 100, -127, -112], 'B'], ['T05', 1, [35, 58, -127, -112], 'B']]) {
  const k = topLink(id) + 1; if (k < 2) continue; const q = NEAR.find((v) => v[0] === id); if (q) { q[6] = [lo || q[6][0], Math.max(q[6][1], k)]; } else NEAR.push([id, ...box4, zones, [1, k]]);
}
if (linked('T03', 1)) WELL.push(['T03', T3.end, T3.s, T3.c[0], T3.c[3]]); if (linked('T04', 1)) WELL.push(['T04', T4.c[0], T4.c[3], T4.end, T4.s]); if (linked('T05', 1)) WELL.push(['T05', T5.c[0], T5.c[3], T5.end, T5.s]);
for (const s of MAP_STAIRS) { const id = s[0], k = topLink(id) + 1; for (let n = 2; n <= k; n++) if (!s[3].includes(n)) s[3].push(n); if (id === 'T07' && linked('T07', 1)) s[3].push(1); }
if (linked('T03', 1)) MAP_STAIRS.find((s) => s[0] === 'T03')[2] = -105.8;
