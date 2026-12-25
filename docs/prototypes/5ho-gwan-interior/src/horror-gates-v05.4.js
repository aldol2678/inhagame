// ================= 공포 게임 v05.4: 계단을 막는 기믹 =================
// 맵(stairs-open-v01.js)에서는 계단이 모두 이어져 있고, 게임에서만 여기 적은 것으로 막는다. 기본 맵은 이 파일 없이 쓰면 된다.
// 줄마다 on을 false로 하면 그 계단이 열린다. 주소로는 ?gates=off(모두 열기), ?gates=off:T09-4,T03(몇 곳만 열기).
// kind: 'shutter' 내려온 방화 셔터 · 'lock' 사슬로 잠긴 문 · 'dark' 불이 나간 계단(출입 금지 테이프). 셋 다 임시로 고른 것이고 여는 방법은 아직 없다.
// 지금은 남서 계단(T08)만 1층에서 5층까지 열려 있다. 기획서의 기본 흐름대로 5층으로 가는 길을 하나로 두기 위해서다.
const GATES = [ // [계단, 아래층, 무엇으로, 켜기]
  { id: 'T09', from: 4, kind: 'shutter', on: true }, { id: 'T10', from: 4, kind: 'shutter', on: true }, { id: 'T01', from: 4, kind: 'lock', on: true },
  { id: 'T02', from: 1, kind: 'dark', on: true }, { id: 'T02', from: 2, kind: 'dark', on: true }, { id: 'T02', from: 3, kind: 'dark', on: true }, { id: 'T02', from: 4, kind: 'dark', on: true },
  { id: 'T03', from: 1, kind: 'lock', on: true }, { id: 'T03', from: 2, kind: 'lock', on: true }, { id: 'T03', from: 3, kind: 'lock', on: true }, { id: 'T03', from: 4, kind: 'lock', on: true },
  { id: 'T04', from: 1, kind: 'shutter', on: true }, { id: 'T04', from: 2, kind: 'shutter', on: true }, { id: 'T04', from: 3, kind: 'shutter', on: true }, { id: 'T04', from: 4, kind: 'shutter', on: true },
  { id: 'T05', from: 1, kind: 'dark', on: true }, { id: 'T05', from: 2, kind: 'dark', on: true }, { id: 'T05', from: 3, kind: 'dark', on: true }, { id: 'T05', from: 4, kind: 'dark', on: true },
  { id: 'T06', from: 3, kind: 'dark', on: true }, { id: 'T06', from: 4, kind: 'dark', on: true },
  { id: 'T07', from: 1, kind: 'lock', on: true }, { id: 'T07', from: 3, kind: 'shutter', on: true }, { id: 'T07', from: 4, kind: 'shutter', on: true },
];
const GATE_SAY = {
  shutter: { title: '내려온 방화 셔터', why: '방화 셔터가 바닥까지 내려와 있다. 다른 계단을 찾아야 한다.', body: '바닥까지 내려와 꿈쩍도 하지 않는다. 벽의 스위치에는 불이 들어오지 않는다.' },
  lock: { title: '사슬로 잠긴 문', why: '손잡이에 사슬이 감겨 있다. 다른 계단을 찾아야 한다.', body: '양쪽 손잡이에 사슬이 감겨 있고 자물쇠가 걸려 있다. 맞는 열쇠가 없다.' },
  dark: { title: '불이 나간 계단', why: '불이 모두 나가 한 치 앞도 보이지 않는다. 다른 계단을 찾아야 한다.', body: '등이 모두 나가 손전등 빛도 닿지 않는다. 누군가 출입 금지 테이프를 쳐 두었다.' },
};
GRADE.G = '게임 장치 (실제 시설 아님)';
{ const m = /[?&]gates=off(?::([\w,-]+))?(&|$)/.exec(location.search), only = m && m[1] ? m[1].split(',') : null; if (m) for (const g of GATES) if (!only || only.includes(g.id) || only.includes(`${g.id}-${g.from}`)) g.on = false; }
const gateOf = (id, n) => GATES.find((g) => g.on && g.id === id && g.from === n && linked(id, n)) || null, passable = (l) => l.open && !gateOf(l.id, l.from);
// 기믹 바로 앞에 서 있는지 (여기서 잡히면 막힌 계단 탓이라고 알려 준다)
const atGate = (s) => GATES.some((g) => g.on && linked(g.id, g.from) && [[g.from, 'up'], [g.from + 1, 'dn']].some(([n, way]) => Math.abs(s.y - FY(n)) < 0.3 && MOUTHS[g.id](n)[way].some(([ax, at, q, c0, c1]) => { const l = ((ax === 'x' ? s.x : s.z) - at) * -q, c = ax === 'x' ? s.z : s.x; return l > 0 && l < 1.6 && c > c0 - 0.3 && c < c1 + 0.3; })));
const gateMat = {};
function gateMats() {
  if (gateMat.slat) return gateMat; const tape = (g, w, h) => { g.fillStyle = '#e8b923'; g.fillRect(0, 0, w, h); g.fillStyle = '#15130f'; for (let x = -h; x < w + h; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 32, 0); g.lineTo(x + 32, h); g.fill(); } };
  gateMat.slat = tiled([1.2, 0.36], [128, 128], (g, w, h, r) => { for (let i = 0; i < 4; i++) { const y = i * 32, q = g.createLinearGradient(0, y, 0, y + 32); q.addColorStop(0, '#4d5254'); q.addColorStop(0.25, '#a3a9a8'); q.addColorStop(0.8, '#7b8181'); q.addColorStop(1, '#2c2f30'); g.fillStyle = q; g.fillRect(0, y, w, 32); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() > 0.6 ? '110,62,30' : '20,22,22'},.12)`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 8 + r() * 30); } }, 0.5, 83);
  gateMat.tape = tiled([0.6, 0.11], [256, 64], tape, 0.6); gateMat.bar = flat(0x3b3f41, 0.5, 0.4); gateMat.leaf = flat(0x67787e, 0.5, 0.15); gateMat.edge = flat(0x4b575c, 0.5, 0.2); gateMat.chain = flat(0x9a9c98, 0.35, 0.5); gateMat.lock = flat(0xa8842f, 0.4, 0.5); gateMat.void = new MeshBasicMaterial({ color: 0x020203 }); return gateMat;
}
// 한 입구를 막는다. 입구 선에서 층 쪽으로 조금 나온 자리라 계단 벽과 난간은 건드리지 않는다
function buildGate(kind, [ax, s, q, c0, c1], way) {
  const G = gateMats(), w = (c1 - c0) / 2, c = (c0 + c1) / 2, dir = ax === 'x' ? (q > 0 ? 'w' : 'e') : (q > 0 ? 'n' : 's'), at = s - q * 0.2, f = ax === 'x' ? { x: at, z: c, dir } : { x: c, z: at, dir }, say = GATE_SAY[kind], a = -w - 0.081, b = w + 0.081, N = N0;
  if (kind === 'shutter') { on(f, a, b, 0, 2.3, 0, 0.05, G.slat); on(f, a, b, 0, 0.09, 0, 0.075, G.bar, N); on(f, a, b, 2.3, CEIL, -0.02, 0.16, G.bar); for (const l of [a, b - 0.08]) on(f, l, l + 0.08, 0, 2.3, 0, 0.09, G.bar, N); }
  else if (kind === 'lock') {
    on(f, a, b, 2.12, CEIL, 0, 0.06, G.edge); for (const l of [a, b - 0.09]) on(f, l, l + 0.09, 0, 2.12, 0, 0.07, G.edge, N); on(f, a, b, 0, 2.12, 0, 0.045, G.leaf); on(f, -0.008, 0.008, 0, 2.12, 0.045, 0.05, M.dark, N);
    for (const k of [-1, 1]) { on(f, k * 0.11 - 0.018, k * 0.11 + 0.018, 0.82, 1.28, 0.075, 0.1, G.chain, N); for (const y of [0.84, 1.24]) on(f, k * 0.11 - 0.018, k * 0.11 + 0.018, y, y + 0.03, 0.045, 0.1, G.chain, N); } for (let i = 0; i < 3; i++) for (let k = -4; k <= 4; k++) on(f, k * 0.034 - 0.02, k * 0.034 + 0.02, 0.93 + i * 0.09 + (k % 2 ? 0.012 : 0) - Math.abs(k) * 0.004, 0.95 + i * 0.09 + (k % 2 ? 0.012 : 0) - Math.abs(k) * 0.004, 0.1, 0.125, G.chain, N); on(f, -0.045, 0.045, 0.78, 0.88, 0.1, 0.14, G.lock, N); on(f, -0.03, 0.03, 0.88, 0.94, 0.112, 0.128, G.chain, N);
  } else { on(f, a, b, 0, CEIL, -0.02, 0, G.void); for (const [y, t] of [[0.62, 0.1], [1.22, -0.08]]) { const p = [[a, y - t], [b, y + t]], d = f.x + (ax === 'x' ? -q * 0.06 : 0), e = f.z + (ax === 'z' ? -q * 0.06 : 0), v = ax === 'x' ? 'z' : 'x', m = ax === 'x' ? d : e; wedge(v, m - 0.004, m + 0.004, [[c + a, p[0][1] - 0.05, p[0][1] + 0.05], [c + b, p[1][1] - 0.05, p[1][1] + 0.05]], G.tape, N); } }
  if (kind !== 'dark') plaque(f, 0, kind === 'lock' ? 1.72 : 1.55, 0.056, 0.52, 0.13, '출입 금지', '#8c2620'); else plaque(f, 0, 0.92, 0.07, 0.52, 0.13, '출입 금지', '#8c2620');
  AX(ax).limit(at - q * 0.1, at + q * 0.02, c0 - 0.07, c1 + 0.07, 0, CEIL, say.why); info(f, a, b, 0, 2.4, 0.14, say.title, `${say.body} ${way === 'up' ? '위층' : '아래층'}으로 가려면 다른 계단을 써야 한다.`, 'G');
}
finishFloor = ((f0) => () => { if (FLOOR >= 1 && FLOOR <= 5) for (const g of GATES) if (g.on && linked(g.id, g.from)) { const M2 = MOUTHS[g.id](FLOOR); if (FLOOR === g.from) for (const m of M2.up) buildGate(g.kind, m, 'up'); if (FLOOR === g.from + 1) for (const m of M2.dn) buildGate(g.kind, m, 'dn'); } f0(); })(finishFloor);
// 막힌 계단실은 안이 보이지 않으므로 위아래 층을 그리지 않는다
for (let i = NEAR.length - 1; i >= 0; i--) { const all = LINKS.filter((l) => l.id === NEAR[i][0] && l.open); if (all.length && !all.some(passable)) NEAR.splice(i, 1); }
// 쪽지의 말을 지금 열려 있는 계단에 맞춘다
{ const up5 = LINKS.filter((l) => l.from === 4 && passable(l)), main = LINKS.filter((l) => l.from > 0 && l.to < 6), more = main.filter(passable).length > main.length / 2, set = (id, t) => { CLUES.find((c) => c.id === id).text = t; };
  set('n2', up5.length === 1 && up5[0].id === 'T08' ? '막힌 계단이 더 많다. 5층으로 가는 계단은 남서쪽 하나뿐이다.' : `5층까지 이어진 계단은 ${up5.length}곳이다. 가까운 쪽을 미리 보아 두어라.`); if (more) set('n1', '계단은 여러 곳이다. 가 본 계단은 지도에 남는다.'); }
