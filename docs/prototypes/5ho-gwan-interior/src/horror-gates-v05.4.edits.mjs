// 공포 게임 v05.4가 맵 위에 얹을 때 바뀌는 줄. 맵 쪽 줄은 stairs-open-v01.edits.mjs에 있다.
import { openPart } from './stairs-open-v01.edits.mjs';
const swap = (text, find, put, name) => { if (text.split(find).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${find.slice(0, 70)}`); return text.replace(find, () => put); };
const LINES = {
  'horror-v05.2.js': [ // 지도의 이어짐과 막힘은 맵의 연결에 기믹을 겹쳐서 읽는다
    ['const l = linkOf(id, n); return l ? l.open : null; }, seen', 'const l = linkOf(id, n); return l ? passable(l) : null; }, seen'], ["const deadEnd = () => /막힘|아래 참/.test(place()) && stairAt(state) !== 'T10';", "const deadEnd = () => /막힘|아래 참/.test(place()) && stairAt(state) !== 'T10' || atGate(state);"], ['window.__game = { TEMP, B1F, ', 'window.__game = { TEMP, B1F, OPENED, GATES, gateOf, MOUTHS, linked, '],
  ],
  'shell-horror-v05.2.html': [['v05.3 · 지하부터 5층까지', 'v05.4 · 지하부터 5층까지'], ['#infoGrade[data-g=T] {', '#infoGrade[data-g=G] { background:#8c2620; } #infoGrade[data-g=T] {']],
};
export function gatePart(name, text) { text = openPart(name, text); for (const [a, b] of LINES[name] || []) text = swap(text, a, b, name); return text; }
