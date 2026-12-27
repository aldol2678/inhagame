// 통합판에서만 달라지는 줄. 층 소스(v03)는 그대로 두고, 조립할 때 아래 자리를 바꿔 끼운다.
// 찾는 글이 정확히 한 번 나오지 않으면 조립을 멈춘다. from/to는 그 사이(to 앞까지)를 통째로 바꾼다.
export const EDITS = {
  'floor-parts-v03.js': [
    // 북서 홀: 내려가는 줄 위의 천장판. 통합판에서는 그 자리로 위층에 올라가는 줄이 지나간다
    { find: 'box(6.7, 10.8, CEIL, CEIL + 0.3, -109.5, -106.1, M.soffit, N); ', put: '' },
  ],
  'floor-1f-v03.js': [
    // X자 계단 서쪽 끝을 계단실과 맞춘다
    { find: "walk(43.2, 44.4, -12.6, -7.6, 'nam');", put: "walk(43.2, 44.2, -12.6, -7.6, 'nam');" },
    // 정문 쪽 홀이 X자 계단의 참 밑으로 지나가게 한다 (1층 피난계획도의 초록 구역)
    { find: "walk(45, 51.1, -10.2, 0, 'nam', { y: LOB, c: 3.4, t: '정문 쪽 홀' }); walk(51.1, 54.6, -10.2, -7.6, 'nam', { y: LOB, c: 3.4 });", put: "walk(45, 51.1, -7.68, 0, 'nam', { y: LOB, c: 3.4, t: '정문 쪽 홀' }); walk(45, 54.6, -10.34, -7.68, 'nam', { y: LOB, c: 2.65 }); walk(47.9, 54.6, -12.88, -10.34, 'nam', { y: LOB, c: 2.65 }); walk(54.6, 56.4, -12.88, -10.42, 'nam', { y: LOB, c: 2.65 });" },
    // X자 계단은 building-stairs-v01.js가 만든다. 안내판도 남쪽 벽으로 옮긴다
    { from: '  { // 가운데 복도에서 정문 홀로 내려가는 계단', to: "    info({ x: 51.1, z: -4.6, dir: 'w', y: LOB }", put: '  { x1F(LOB); lampAt(46.4, -5, LOB + 3.4, false); lampAt(49.4, -3, LOB + 3.4, false);\n' },
    // 중앙 홀은 3층까지 뚫려 있다 (2·3층 도면의 OPEN)
    { find: "walk(95.4, 109.8, -7.2, -1.8, 'mid', { t: '중앙 홀' });", put: "walk(95.4, 109.8, -7.2, -1.8, 'mid', { t: '중앙 홀', c: false });" },
    { find: "lampRow('x', 95.4, 109.8, -4.4, 4.8);", put: 'lampSpots.push([99, 3, -4.4], [106, 3, -4.4]);' },
    // 시점: 안내판이 남쪽 벽으로 옮겨져 돌아본다
    { find: "['1.5층 참의 X자 안내판', 51.6, 1.98, -10.8, 0, 0]", put: "['1.5층 참의 X자 안내판', 50.4, HALF, -11.4, Math.PI - 0.35, -0.05]" },
    // 계단 자리의 지도 칸 이름
    { find: "mapArea(1.1, 6.1, -23.3, -17.9, 'A', '계단 · 북쪽 출구');", put: "mapArea(1.1, 6.1, -23.3, -17.9, 'A', '북쪽 출구 ' + stairLabel('T08', 1).split(' ')[0]);" },
  ],
  'floor-2f-v03.js': [{ find: "mapArea(9.8, 15.1, -76.4, -70, 'B', '계단 · 안뜰 출구');", put: "mapArea(9.8, 15.1, -76.4, -70, 'B', '안뜰 출구 ' + stairLabel('T07', 2).split(' ')[0]);" }],
  'floor-3f-v03.js': [{ find: "mapArea(SX, 14.4, SZ0, SZ1, 'B', '계단');", put: "mapArea(SX, 14.4, SZ0, SZ1, 'B', stairLabel('T07', 3));" }],
  'floor-4f-v03.js': [],
};
const once = (text, s, name) => { if (text.split(s).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${s.slice(0, 60)}`); return text.indexOf(s); };
// 층 파일을 통합판 조각으로 바꾼다: 모듈 자리와 시작 호출을 떼고 WORLD를 FLOORn으로 바꾼다
export function floorPart(name, text) {
  const n = (name.match(/floor-(\d)f/) || [])[1], frame = n ? [{ find: '%%MODULES%%', put: '' }, { find: 'const WORLD = {', put: `const FLOOR${n} = {` }, { find: '\nstartFloor();', put: '' }] : [];
  for (const e of [...frame, ...EDITS[name]]) { const a = once(text, e.find || e.from, name); const b = e.find ? a + e.find.length : (once(text, e.to, name), text.indexOf(e.to)); text = text.slice(0, a) + e.put + text.slice(b); }
  return text.trimEnd();
}
// 게임 v04.0에서 5층 치수표만, 532호는 함수로 감싸 이름이 부딪히지 않게 가져온다
export function gamePart(name, text) {
  if (name.startsWith('floor5f')) return text.slice(0, once(text, 'const BOUNDS = {', name)).trimEnd();
  return `let ROOM532_AT;\nfunction make532({ box, inst, addCollider, infoFor, ceilSlab, loadGLB, makeGLBPickable, PointLight, matWall, matStep, geoBox, WALL_H, DOOR_H, GLB_B64, placedProps }) {\n${text}\nROOM532_AT = ROOM532; return buildRoom532();\n}`;
}
