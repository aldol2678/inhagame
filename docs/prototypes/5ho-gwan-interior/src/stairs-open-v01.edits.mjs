// 계단을 이을 때 맵에서 바뀌는 줄. 옛 소스는 그대로 두고 v05.4를 조립할 때만 바꿔 끼운다. 이은 계단이 꺼져 있으면(linked가 거짓) 모두 v05.3과 같은 값이 된다.
import { tempPart } from './temp-zones-v01.edits.mjs';
const swap = (text, find, put, name) => { if (text.split(find).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${find.slice(0, 70)}`); return text.replace(find, () => put); };
const LINES = {
  'building-stairs-v01.js': [
    // 맨 위까지 이어진 계단실: 마지막 참의 등과 벽
    ['landLamp(ax, (la + lb) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : top);', 'landLamp(ax, (la + lb) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : lastTop(n, last, isOpen, y1, top));'],
    ['A.box(end, end + dir * WT, c0 - WT, c1 + WT, yl - 0.35, isOpen && n < last ? yl + STORY - 0.35 : top, st.wall); if (!isOpen) A.box(sd', 'if (o.glass !== n) A.box(end, end + dir * WT, c0 - WT, c1 + WT, yl - 0.35, isOpen && n < last ? yl + STORY - 0.35 : lastTop(n, last, isOpen, y1, top), st.wall); if (!isOpen) A.box(sd'],
    ['+ end) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : top);', '+ end) / 2, cm, yl, isOpen && n < last ? y1 + HALF - 0.32 : lastTop(n, last, isOpen, y1, top));'],
    ["LOB = -6 * 0.165, top = FY(4) + HALF + 2.7", "LOB = -6 * 0.165, top = shaftTop('T10', FY(4) + HALF + 2.7)"], ["st = P.mid, top = FY(4) + HALF + 2.7", "st = P.mid, top = shaftTop('T09', FY(4) + HALF + 2.7)"], ["st = P.east, top = FY(4) + HALF + 2.7", "st = P.east, top = shaftTop('T01', FY(4) + HALF + 2.7)"],
    // 5서 가운데 계단(T07): 1층과 4·5층까지
    ["st = P.seo, top = FY(3) + HALF + 2.7, U = [[c0, cm - 0.08]], D = [[cm + 0.08, c1]], edge = (n) => n === 2 ? 9.8 : 8.83;", "st = P.seo, k7 = topLink('T07'), one = linked('T07', 1), top = k7 > 2 ? FY(k7 + 1) + CEIL : FY(3) + HALF + 2.7, U = [[c0, cm - 0.08]], D = [[cm + 0.08, c1]], edge = (n) => n < 3 ? 9.8 : 8.83, EXIT7 = '5서 2층 도면의 안뜰 쪽 비상구. 유리문 모양은 다른 출입구 사진을 따른 모식이다.';"],
    ['edge, st, first: 2, last: 3, railU', 'edge, st, first: one ? 1 : 2, last: Math.max(3, k7), ...(one ? { glass: 1, wall: (f, n) => n > 1 ? barredWindow(f, -2.73, 2.73, 1.15, 2.6) : (glassWall(f, -2.98, 2.98, 2.5, [], \'바깥으로 나가는 유리문\', EXIT7, \'B\'), box2(end, end + WT, HALF + 2.5, FY(2) + HALF - 0.35, c0 - WT, c1 + WT, st.wall), box2(end, end + WT, HALF - 0.35, HALF, c0 - WT, c1 + WT, st.wall), outside(f, 12, 3.9, -2.6, \'park\')), sign: (y) => ({ x: 14.3, z: c1, dir: \'n\', y }) } : {}), railU'],
    [': B.box(8.71, 8.83, c0, c1, FY(3) + CEIL, t, st.wall) });', ': n === 1 ? B.box(9.68, 9.8, c0, c1, CEIL, t, st.wall) : B.box(8.71, 8.83, c0, c1, FY(n) + CEIL, t, st.wall) });'],
    ["downHalf('x', 1, 9.8, RUN, end, c0, c1, D, U, [cm], FY(2), st", "if (one) { for (const [p, q] of [[c0 - WT, c0], [c1, c1 + WT]]) box2(9.8, end, -0.2, HALF - 0.2, p, q, st.wall); tilt('x', cm - 0.08, cm + 0.08, [[9.8, -0.2, 3.7], [13.4, -0.2, 1.9]], st.wall); } else downHalf('x', 1, 9.8, RUN, end, c0, c1, D, U, [cm], FY(2), st"],
    // 북서 계단(T06): 3층 위를 이으면 막는 문과 3층 천장을 비운다
    ["box(6.22, 10.2, y3 + 2.95, y3 + 3, -109.5, ZE, M.ceil, N0); box(6.7, 10.2, y3 - 0.22", "if (!linked('T06', 3)) box(6.22, 10.2, y3 + 2.95, y3 + 3, -109.5, ZE, M.ceil, N0); box(6.7, 10.2, y3 - 0.22"],
    ["  const N1z = -113.05, e = -109.9, z9 = -106.7; fly(", "  if (linked('T06', 3)) return t06Up(); const N1z = -113.05, e = -109.9, z9 = -106.7; fly("],
    ['buildT06(); tempShafts();\n}', 'buildT06(); tempShafts(); openShafts();\n}'],
  ],
  'b1-v02.js': [['안쪽은 미확인이라 임시로 지어낸 방으로 채우고 문을 열어 두었다.', '안쪽은 공사도면과 보도 사진을 보고 만든 추정 배치이고, 문을 열어 두었다.'], ["안쪽은 임시로 지어낸 방이다.'", "안쪽은 공사도면과 보도 사진을 보고 만든 추정 배치다.'"]],
  'temp-zones-v01.js': [
    // 계단 자리의 잠긴 문 대신 계단 앞을 연다
    ["tDoor(137.6, -108.6, 'e', 'dong', 0, { ...SHUT, leaf: M.fireDoor });", "if (!linked('T03', n - 1)) tDoor(137.6, -108.6, 'e', 'dong', 0, { ...SHUT, leaf: M.fireDoor });"],
    ["tDoors('buk', 'n', NZ1, from, 136, 7.2); tDoors('buk', 's', NZ0, from, 140, 7.2, [[43.7, 45.5], [90, 91.8]]); for (const x of [44.6, 90.9]) tDoor(", "tDoors('buk', 'n', NZ1, from, 136, 7.2, HOLE.n(n)); tDoors('buk', 's', NZ0, from, 140, 7.2, HOLE.s(n)); for (const [x, id] of [[44.6, 'T05'], [90.9, 'T04']]) if (!linked(id, n - 1)) tDoor("],
    ["tDoors('seo', 'w', EX, a + 1.5, b - 2, 7.2);", "tDoors('seo', 'w', EX, a + 1.5, b - 2, 7.2, HOLE.w(n));"],
    ["walk(x1, 44.04, z0, SZ, 'nam', { g: 'T' }); walk(44.04, 58.34, z0, -13.04, W, T('X자 계단 옆길')); walk(58.34, 66, z0, z1, W, t);", "const j1 = linked('T01', 4), j9 = linked('T09', 4), j10 = linked('T10', 4), xa = j10 ? 44.2 : 44.04, xb = j10 ? 58.2 : 58.34; if (j10) { open(xa, xa, -12.88, -7.8); open(xb, xb, -12.88, -7.8); ends.push({ axis: 'x', s: xa, q: 1, c0: -12.88, c1: -7.8, y: 0, st: 'nam' }); mapArea(xa, xb, -12.88, -7.8, 'B', 'X자 계단 ' + stairLabel('T10', 5)); } if (j9) { open(95.4, 109.8, -13, -13); mapArea(95.4, 109.8, -20.6, -13, 'B', '중앙 계단 ' + stairLabel('T09', 5)); } if (j1) { open(145.3, 145.3, -13, -7.4); mapArea(145.3, 150.6, -13, -7.4, 'B', '동쪽 계단 ' + stairLabel('T01', 5)); }\n  walk(x1, xa, z0, j10 ? -7.8 : SZ, 'nam', { g: 'T' }); walk(xa, xb, z0, -13.04, W, T('X자 계단 옆길')); walk(xb, 66, z0, z1, W, t);"],
    ["walk(88.9, 115.4, -12.84, z1, W, T('중앙 계단 위'));", "walk(88.9, 115.4, j9 ? -13 : -12.84, z1, W, T(j9 ? '중앙 계단 앞' : '중앙 계단 위'));"], ["walk(138.6, 145.14, DONG_FROM[5]", "walk(138.6, j1 ? 145.3 : 145.14, DONG_FROM[5]"],
    // 소강당 안(sogang-hall-v01.js)의 자리 이름
    ["['소강당 (임시)', -6.7, 16.1, -13.3, -3.2, 0, 4], ['소강당 125호 문 안쪽 (임시)', -6.7, -3.65, -3.3, 0, 0, 4]", "['소강당 (추정)', -10.9, 10.9, -14.8, -3.2, 0, 4], ['소강당 125호 문 안쪽 (임시)', -10.9, -3.65, -3.3, 0, 0, 4]"],
    ["tDoor(145.14, -10.2, 'w', 'east', 0, { ...SHUT, leaf: M.fireDoor }); tDoor(102.6, -12.84,", "if (!j1) tDoor(145.14, -10.2, 'w', 'east', 0, { ...SHUT, leaf: M.fireDoor }); if (!j9) tDoor(102.6, -12.84,"],
  ],
};
export function openPart(name, text) { text = tempPart(name, text); for (const [a, b] of LINES[name] || []) text = swap(text, a, b, name); return text; }
