// v05.7: v05.6(이온의 캠코더 화면)의 줄은 그대로 읽고, 셸에 표시 하나와 배치 규칙만 더한다. 게임 코드는 v05.6과 같다.
import { readFileSync } from 'node:fs';
import { camcorderPart } from './horror-camcorder-v05.6.edits.mjs';
const css = readFileSync(new URL('./horror-hud-v05.7.css', import.meta.url), 'utf8');
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('v05.7에서 바꿀 줄을 찾지 못했습니다: ' + a); return s.replace(a, () => b); };
export function hudPart(name, text) {
  const s = camcorderPart(name, text); if (name !== 'shell-horror-v05.2.html') return s;
  return swap(swap(s, '</style>', css + '</style>'), '<body class="camcorder">', '<body class="camcorder fit">');
}
