// 임시 구역이 확인된 구역과 맞닿는 줄. 옛 소스는 그대로 두고, v05.3을 조립할 때만 바꿔 끼운다.
// 벽과 계단의 자리는 하나도 옮기지 않는다: 막아 두었던 곳을 '임시 구역이 꺼져 있을 때만' 막도록 조건을 붙일 뿐이다.
import { horrorPart } from './horror-v05.0.edits.mjs';
const swap = (text, find, put, name) => { if (text.split(find).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${find.slice(0, 70)}`); return text.replace(find, () => put); };
const cut = (text, from, to, put, name) => { swap(text, from, '', name); swap(text, to, '', name); return text.slice(0, text.indexOf(from)) + put + text.slice(text.indexOf(to)); };
const unless = (id, s) => [s, `if (!tempOn(${id})) ${s}`];
const LINES = {
  'floor-parts-v03.js': [unless("n + 'D'", 'limit(137.6, 141, 0, 2.4, d.end - 0.4'), ['if (n !== 2 && !d.ownSeo) limit(', "if (n !== 2 && !d.ownSeo && !tempOn(n + 'S')) limit("]],
  'floor-1f-v03.js': [unless("'1S'", 'limit(WX, 6.7, 0, 2.4, -106.5'), unless("'1S'", 'info({ x: 4.2, z: -106.1')],
  'floor-2f-v03.js': [unless("'2B'", 'limit(33.1, 33.8, 0, 2.4')],
  'floor-3f-v03.js': [unless("'3B'", "doorway(13.9, -114.95, 'w'")],
  'floor-5f-b01.js': [unless("'5M'", "doorway(x1, Z5(0), 'w'"), unless("'5S'", "doorway(X5(-3.38), Z5(F5.seoEnd) + 0.1, 's'")],
  'building-stairs-v01.js': [
    ["downHalf('z', -1, z0, RUN, end, X[0]", "(tempOn('B1') ? tempT09 : downHalf)('z', -1, z0, RUN, end, X[0]"],
    ["for (const [p, q] of [[X[0], X[1]], [X[4], X[5]]]) limit(", "if (!tempOn('B1')) for (const [p, q] of [[X[0], X[1]], [X[4], X[5]]]) limit("],
    unless("'B1'", 'box2(X[1], X[4], -0.2, -0.005, z0 - RUN'), ['  buildT06();\n}', '  buildT06(); tempShafts();\n}'],
  ],
  'building-v01.js': [['box(a, b, -2, -0.35, -14.9, -7.2', "box(a, b, -2, -0.35, -14.9, tempOn('B1') ? VS : -7.2"], /* 1층 바닥 밑의 가림판: 지하 복도를 가로막는 끝을 자른다 */ ['if (n < 4) return;', "if (n < 4 || tempOn('5M')) return;"], ['a.length = 0; flushSigns();', 'a.length = 0; tempB1(world); flushSigns();'], ['const key = [...set].sort().join();', 'tempSee(n, set); const key = [...set].sort().join();']],
  'horror-v05.2.js': [
    [': DOWN_BLOCKED_1F.includes(id) ? false : null', ': tempDown1F(id)'], ["{ A: '#cfe3d6', B: '#b9c3d8', C: '#6d727c' }", "{ A: '#cfe3d6', B: '#b9c3d8', C: '#6d727c', T: '#d9b98a' }"], ['`${n}층 · 북 ↑`', "`${n === B1F ? 'B1' : n + '층'} · 북 ↑`"],
    ['window.__game = {', 'window.__game = { TEMP, B1F, '],
  ],
  'shell-horror-v05.2.html': [['v05.2 · 1층부터 5층까지', 'v05.3 · 지하부터 5층까지'], ['#infoGrade[data-g=B] {', '#infoGrade[data-g=T] { background:#6a4a8c; } #infoGrade[data-g=B] {']],
};
// B1 월드 v02에서 가져올 때: 이미 중앙 계단이 만드는 부분(옆 계단, 1층 로비, 대계단, 계단참)을 빼고, 소강당 두 문을 연다
function b1Part(text, name) {
  const S = (a, b) => { text = swap(text, a, b, name); }; S('%%MODULES%%', 'function b1Parts() {\nconst light = () => {}; // 점광원은 늘리지 않는다'); S('const WORLD = {', 'const B1W = {'); S('\nboot();', '\nreturn { buildB1, B1, places: B1W.places };\n}');
  text = cut(text, '    // 1층으로 오르는 옆 계단', '    // 계단 아래 사물함', '', name); text = cut(text, '  // ===== 1층 로비 쪽', '  // ===== 등 =====', '', name);
  S(' box(W, E, 4.14, LAND - 0.02, 0, 2.55, M.wall);', ''); S('  box(-IN, IN, 2.62, F1 - 0.2, 6, 11.7, M.wall); box(CE, -IN, 2.62, F1 - 0.2, 8.45, 11.7, M.wall);\n', ''); S(' box(7.2, 7.2 + T, HALL, 8.4, 0, 6.75, M.wall);', ''); S('  box(W - T, W, HALL, 8.4, -0.08, 6.75, M.wall);\n', '');
  S(' for (const x of [-3, 3]) lamp(x, 8.4, 5.95, true, 1.5); lamp(0, 1.2, 8.4, true, 1.5);'.trimStart(), '');
  S('box(-IN, 11, HALL, 4.3, -3.1 - T, -3.1, M.white);', 'box(-IN - T, 7.68, HALL - 0.2, 4.3, -3.1 - T, -3.1, M.white); box(9.52, 11, HALL - 0.2, 4.3, -3.1 - T, -3.1, M.white); box(7.68, 9.52, HALL + 2.12, 4.3, -3.1 - T, -3.1, M.white);');
  S('box(-IN - T, -IN, HALL, 4.3, -3.1, 0, blueWall);', 'box(-IN - T, -IN, HALL, 4.3, -3.1, -2.47, blueWall); box(-IN - T, -IN, HALL, 4.3, -0.63, 0, blueWall); box(-IN - T, -IN, UP125 + 2.12, 4.3, -2.47, -0.63, blueWall);');
  S('baseboard(Nf, 3.3, 11);', 'baseboard(Nf, 3.3, 7.6); baseboard(Nf, 9.6, 11);'); text = cut(text, '  hallDoor(D, 0, false);', '  panel(D, 0, 2.29', '', name); S('hallDoor(Nf, 8.6, true); ', '');
  S('안쪽과 무대 위치도 미확인이라 그리지 않았다.', '안쪽은 미확인이라 임시로 지어낸 방으로 채우고 문을 열어 두었다.'); S('안쪽은 미확인이다.\', \'A\');\n  // 끝 벽', '안쪽은 임시로 지어낸 방이다.\', \'A\');\n  // 끝 벽');
  text = cut(text, "A(-3.6, 3.6, -9, -3.1, 'C', '');", "A(-IN, 11, -3.1, 0, 'A'", '', name); return text.trimEnd();
}
export function tempPart(name, text) {
  if (name === 'b1-v02.js') return b1Part(text, name); if (/^(building|floor|room532|floor5f)/.test(name)) text = horrorPart(name, text);
  for (const [a, b] of LINES[name] || []) text = swap(text, a, b, name); return text;
}
