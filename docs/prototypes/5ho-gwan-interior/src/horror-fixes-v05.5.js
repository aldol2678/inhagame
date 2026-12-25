// ================= 공포 게임 v05.5: v05.4 검수에서 나온 세 가지 =================
// 1. 그래픽(WebGL)이 끊긴 동안 게임을 멈춘다. 2. 기믹에 부딪히면 까닭을 늘 알린다. 3. 지도에 5층으로 가는 방향을 하나 넣는다.

// ---- 1. 끊긴 동안 멈추기 ----
// 게임의 시계: 멈춰 있던 시간은 세지 않는다. 그래서 지난 시간, 신호, 안내 글이 모두 멈춘 만큼 뒤로 밀린다
let frozenAt = null, frozenSum = 0, glBack = false, redrawn = false, quieted = false;
const gameNow = () => (frozenAt === null ? performance.now() : frozenAt) - frozenSum;
const letGo = () => dispatchEvent(new Event('blur')); // 누르던 키, 조이스틱, 시점 끌기를 모두 놓는다 (창을 벗어날 때와 같은 길)
function freezeGame() { // 멈춘 사이에 다시 끊겨도 처음 멈춘 때부터 센다
  glBack = redrawn = false; if (frozenAt !== null) return; frozenAt = performance.now(); letGo(); if (audio && audio.state === 'running') { quieted = true; audio.suspend(); }
}
function holdFrame() { // 참이면 이번 프레임에는 아무것도 하지 않는다. 돌아온 화면을 한 번 그린 다음 프레임부터 이어 간다
  const gl = renderer.getContext(); if (gl.isContextLost()) { freezeGame(); return true; } if (frozenAt === null) return false; if (!glBack) return true;
  if (!redrawn) { renderer.render(scene, camera); gl.finish(); redrawn = !gl.isContextLost(); return true; }
  frozenSum += performance.now() - frozenAt; frozenAt = null; letGo(); lastT = gameNow(); $('bootFail').style.display = 'none'; if (quieted) { quieted = false; audio.resume(); } return false;
}
for (const t of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'click']) addEventListener(t, (e) => { // 멈춘 동안의 입력은 버린다. '다시 시도'만 받는다
  if (frozenAt === null || e.target.closest && e.target.closest('#bootFail')) return; e.stopImmediatePropagation(); if (t === 'click') e.preventDefault();
}, { capture: true, passive: false });

// ---- 2. 막힌 까닭 ----
// 한 걸음이 크면 까닭이 적힌 막이보다 그 뒤의 셔터나 문이 먼저 걸려 글이 비었다. 그래서 가려던 자리가 기믹에 닿는지를 따로 본다
const gateBoxes = GATES.filter((g) => g.on && linked(g.id, g.from)).flatMap((g) => [[g.from, 'up'], [g.from + 1, 'dn']].flatMap(([n, way]) => MOUTHS[g.id](n)[way].map(([ax, s, q, c0, c1]) => ({ ax, s, q, y: FY(n), a: Math.min(s - q * 0.3, s + q * 0.1), b: Math.max(s - q * 0.3, s + q * 0.1), c0: c0 - 0.07, c1: c1 + 0.07, why: GATE_SAY[g.kind].why }))));
const gateWhy = (x, z, y) => { const out = (v, lo, hi) => Math.max(lo - v, 0, v - hi), g = gateBoxes.find((g) => Math.abs(y - g.y) < 0.3 && Math.hypot(out(g.ax === 'x' ? x : z, g.a, g.b), out(g.ax === 'x' ? z : x, g.c0, g.c1)) < RADIUS + 0.005); return g ? g.why : ''; };
// 걸음 하나: step과 같은 자리로 가고, 가려던 만큼 못 갔는데 까닭이 비었으면 기믹에서 찾는다
const walkStep = (p, dx, dz) => { const q = step(p, dx, dz); if (!q.why && Math.abs(q.x - p.x - dx) + Math.abs(q.z - p.z - dz) > 1e-6) q.why = gateWhy(p.x + dx, q.z, q.y) || gateWhy(q.x, p.z + dz, q.y) || gateWhy(p.x + dx, p.z + dz, q.y); return q; };

// ---- 3. 지도의 5층 방향 ----
// 남서 계단이 1층부터 5층까지 열려 있을 때, 열쇠를 얻기 전까지 1~4층과 지하의 지도에만 보인다. 계단의 이어짐과 막힘(?)은 가 봐야 아는 그대로다
const HINT = { id: 'T08', text: '5층 ↙ 남서쪽 계단', color: '#6fd6ff' };
const hint5 = (n) => { const l = LINKS.filter((l) => l.id === HINT.id && l.from > 0 && l.to < 6), s = MAP_STAIRS.find((s) => s[0] === HINT.id); return n !== 5 && !gameState.hasKey && l.length === 4 && l.every(passable) ? { x: s[1], z: s[2] } : null; };
function drawHint(g, X, Z, W, H, n) { // 계단이 지도 안에 있으면 그 자리에 테두리를, 밖이면 가장자리에 화살표를 그린다
  const h = hint5(n); drawHint.last = null; if (!h) return; const x = X(h.x), y = Z(h.z), px = X(state.x), py = Z(state.z), L = 44, R = W - 44, T = 88, B = H - 88; g.save(); g.lineJoin = 'round'; g.strokeStyle = '#06222e'; g.fillStyle = HINT.color; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tag = (tx, ty) => { g.lineWidth = 8; g.strokeText('5층', tx, ty); g.fillText('5층', tx, ty); };
  if (x > 34 && x < W - 34 && y > 78 && y < H - 78) { g.lineWidth = 9; g.strokeRect(x - 30, y - 36, 60, 72); g.strokeStyle = HINT.color; g.lineWidth = 5; g.strokeRect(x - 30, y - 36, 60, 72); g.strokeStyle = '#06222e'; tag(x + (x < W / 2 ? 64 : -64), y); drawHint.last = { inside: true, x, y }; }
  else {
    const cx = Math.max(L, Math.min(R, px)), cy = Math.max(T, Math.min(B, py)), dx = x - px, dy = y - py, k = Math.min(dx > 0 ? (R - cx) / dx : dx < 0 ? (L - cx) / dx : Infinity, dy > 0 ? (B - cy) / dy : dy < 0 ? (T - cy) / dy : Infinity), ax = cx + dx * k, ay = cy + dy * k, a = Math.atan2(dy, dx);
    g.save(); g.translate(ax, ay); g.rotate(a); g.lineWidth = 8; g.beginPath(); g.moveTo(26, 0); g.lineTo(-16, -22); g.lineTo(-6, 0); g.lineTo(-16, 22); g.closePath(); g.stroke(); g.fill(); g.restore(); tag(Math.max(40, Math.min(W - 40, ax - Math.cos(a) * 54)), Math.max(66, Math.min(H - 66, ay - Math.sin(a) * 40))); drawHint.last = { inside: false, x: ax, y: ay, a };
  }
  g.fillStyle = 'rgba(10,14,12,.88)'; g.fillRect(144, 8, W - 152, 44); g.fillStyle = HINT.color; g.fillText(HINT.text, 144 + (W - 152) / 2, 31); g.restore();
}
