// 통합 공포 게임에서만 달라지는 줄. 통합판 v01의 소스는 그대로 두고, 조립할 때 아래 자리를 바꿔 끼운다.
import { EDITS, floorPart, gamePart } from './building-v01.edits.mjs';
const swap = (text, find, put, name) => { if (text.split(find).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${find.slice(0, 60)}`); return text.replace(find, () => put); };
export function horrorPart(name, text) {
  if (name === 'building-v01.js') { // 통합판 본체: 시작 호출부터 끝(층 단추, 숫자 키 이동)까지 떼고 horror-v05.0.js가 대신한다
    text = swap(text, '%%MODULES%%\n', '', name); const end = '\nstartFloor();\n'; if (text.split(end).length !== 2) throw new Error(`${name}: 시작 호출을 찾지 못했습니다`); text = text.slice(0, text.indexOf(end));
    text = swap(text, 'flushSigns(); scene = world; poolLights(); buildGrid();', 'flushSigns(); scene = world; buildGrid();', name); // 늘 밤이라 천장 등의 점광원 6개를 만들지 않는다
    return swap(text, " for (let f = 1; f <= 5; f++) $('f' + f).classList.toggle('active', f === n);", '', name); // 층 단추가 없다
  }
  if (EDITS[name]) text = floorPart(name, text); else if (/^(floor5f|room532)-/.test(name)) text = gamePart(name, text);
  if (name === 'floor-1f-v03.js') text = swap(text, "glassWall({ ...f, z: 2.4 }, -3.7, 3.7, CEIL, [], '바깥 문', '문밖 풍경은 그린 것이다. 캠퍼스와는 잇지 않았다.', 'B');", 'exitWall({ ...f, z: 2.4 });', name); // 바깥 유리벽 가운데에 출구 문을 낸다
  return text;
}
