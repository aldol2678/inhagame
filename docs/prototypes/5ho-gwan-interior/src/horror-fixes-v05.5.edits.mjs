// 공포 게임 v05.5에서만 바뀌는 줄. 하는 일은 horror-fixes-v05.5.js에 있다. v05.4까지의 소스와 조립 결과는 그대로 둔다.
import { gatePart } from './horror-gates-v05.4.edits.mjs';
const swap = (text, find, put, name) => { if (text.split(find).length !== 2) throw new Error(`${name}: 바꿀 자리가 정확히 한 번 나오지 않습니다 — ${find.slice(0, 70)}`); return text.replace(find, () => put); };
const LINES = {
  'horror-v05.2.js': [
    ['requestAnimationFrame(tick); const now =', "requestAnimationFrame(tick); if (holdFrame()) return; if (showGameMessage.until < gameNow()) { showGameMessage.until = Infinity; $('gameMessage').style.display = 'none'; } const now ="],
    ["clearTimeout(showGameMessage.t); showGameMessage.t = setTimeout(() => { e.style.display = 'none'; }, ms || 3600);", 'showGameMessage.until = gameNow() + (ms || 3600);'], // 멈춘 동안에는 글도 사라지지 않게
    ['q = step(state, (-a * f + c * s) * k, (-c * f - a * s) * k); motion.v', 'q = walkStep(state, (-a * f + c * s) * k, (-c * f - a * s) * k); motion.v'],
    ['if (q.why && now - bumped > 2600) { bumped = now; toast(q.why); }', 'if (q.why && now - bumped > (q.why === bumpedBy ? 2600 : 600)) { bumped = now; bumpedBy = q.why; toast(q.why); }'], ['let bumped = 0;', "let bumped = 0, bumpedBy = '';"], // 다른 까닭이 방금 떴어도 새 까닭은 바로 알린다
    ["(e) => { e.preventDefault(); fail('화면이 끊겼습니다', '기기가 3D 그래픽을 잠시 거두어 갔습니다. 잠깐 기다리면 돌아올 수 있습니다.", "(e) => { e.preventDefault(); freezeGame(); fail('화면이 끊겼습니다', '기기가 3D 그래픽을 잠시 거두어 갔습니다. 게임은 멈춰 있고, 화면이 돌아오면 그대로 이어집니다."],
    ["'webglcontextrestored', () => { $('bootFail').style.display = 'none'; }", "'webglcontextrestored', () => { glBack = true; }"],
    ["g.restore();\n  g.fillStyle = 'rgba(10,14,12,.85)'; g.fillRect(8, 8, 128, 36);", "g.restore(); drawHint(g, X, Z, W, H, n);\n  g.fillStyle = 'rgba(10,14,12,.85)'; g.fillRect(8, 8, 128, 36);"],
    ['window.__game = { TEMP, B1F, ', 'window.__game = { gameNow, get frozen() { return frozenAt !== null; }, walkStep, gateBoxes, hint5, drawHint, TEMP, B1F, '],
  ],
  'shell-horror-v05.2.html': [['v05.4 · 지하부터 5층까지', 'v05.5 · 지하부터 5층까지']],
};
const CLOCKS = 20; // horror-v05.2.js가 시각을 읽는 자리의 수. 달라지면 멈춘다
export function fixPart(name, text) {
  text = gatePart(name, text); for (const [a, b] of LINES[name] || []) text = swap(text, a, b, name);
  if (name === 'horror-v05.2.js') { const n = text.split('performance.now()').length - 1; if (n !== CLOCKS) throw new Error(`${name}: 시각을 읽는 자리가 ${CLOCKS}곳이 아니라 ${n}곳입니다`); text = text.replaceAll('performance.now()', 'gameNow()'); } // 모든 시각을 게임의 시계로 읽는다
  return text;
}
