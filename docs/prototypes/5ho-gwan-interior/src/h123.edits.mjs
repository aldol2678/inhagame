import { readFileSync } from 'node:fs';
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
// v05.7 assembly stays byte-identical. Fail on drift instead of silently losing a hook.
export function expandH123(kind, source) {
  let s=source;
  const swap=(a,b)=>{
    if (s.split(a).length!==2) throw Error('H123 anchor changed: '+a);
    s=s.replace(a,()=>b);
  };
  if(kind==='shell'){
    swap('<h1>5호관: 없는 복도</h1>', '<div class="archive">● REC　 /　 05.8　　 야간 순찰</div><h1>5호관: 없는 복도</h1>');
    swap('이 건물에는 습관들이 배어 있습니다. 피하는 법은 <b>쪽지</b>에 적혀 있습니다. 열쇠를 들고 나서면 천장에서 하나가 내려와 따라오니 뛰세요. <b>막힌 계단</b>은 지도에 남고, 잡혀도 쪽지는 남습니다.', '3·4층에서 <b>젖은 발자국</b>이 보이면 벽에 붙어 멈추세요. 2층 절단기와 4층 분전반으로 지름길을 열 수 있습니다. 열린 길은 유령도 씁니다. 잡혀도 쪽지와 열린 길은 남습니다.');
    swap('</style>',read('h123.css')+'</style>');
    swap('<div id="startOverlay">','<div id="hFx"></div><div id="hReplay" hidden><canvas width="360" height="204"></canvas><small>CAM 49　·　532호 입실 기록</small></div><div id="startOverlay">');
    swap('PC: WASD 이동','<span class="hKeys">WASD 이동');
    swap('M 지도<br>','M 지도</span>');
    swap('휴대폰: 왼쪽 조이스틱','<span class="hTouch">왼쪽 조이스틱');
    swap('물건 탭 · 조사 버튼','조사 버튼으로 사용</span>');
    swap('게임 시작</button>', '녹화 시작　▶</button>');
    return s;
  }
  const a=s.indexOf('const GHOST_SPRITE_B64 ='), b=s.indexOf('  shadow() {',a);
  if(a<0||b<a)throw Error('art boundary');
  s=s.slice(0,a)+'const LOOKS = { voxel: hangingFigure, sprite: hangingFigure,\n'+s.slice(b);
  if(/%%B64:|GLTFLoader\(|GHOST_\w+_B64/.test(s))throw Error('unapproved asset');
  // Keep collision, GPU geometry and both plaques removable at runtime.
  swap("buildGate(g.kind, m, 'up')","hGate(g, m, 'up')");
  swap("buildGate(g.kind, m, 'dn')","hGate(g, m, 'dn')");
  swap('NEAR.splice(i, 1);','H.hidden.push(...NEAR.splice(i, 1));');
  swap('const GATES = [', "const H = {hidden:[], baking:false, blocks:[], marks:[], log:[], time:0, cooldown:0, cutter:false, power:false, work:null, replay:0};\nconst GATES = [");
  swap('({ ax, s, q, y: FY(n), a:', '({ gate:g, ax, s, q, y: FY(n), a:');
  swap('gateBoxes.find((g) => Math.abs','gateBoxes.find((g) => g.gate.on && Math.abs');
  swap('if (navPass ? v.door : v.off)', 'if (v.hGate ? H.baking || !v.hGate.on : navPass ? v.door : v.off)');
  swap('while (nav.at < nav.x.length) {','H.baking=true; try { while (nav.at < nav.x.length) {');
  swap('nav.done = true; nav.next', '} finally { H.baking=false; } hBlockGraph(); nav.done = true; nav.next');
  swap('if (q >= 0 && seen[q] !== m)', 'if (q >= 0 && !H.blocks[q]?.on && seen[q] !== m)');
  swap('if (n === undefined) continue; const d = Math.hypot(nav.x[n]', 'if (n === undefined || H.blocks[n]?.on) continue; const d = Math.hypot(nav.x[n]');
  swap('buildDoorMeshes(); buildEscapeGame();','buildDoorMeshes(); buildEscapeGame(); hSetup();');
  swap('if (atExit() && !exitOpen)', 'if (hInteract()) return; if (atExit() && !exitOpen)');
  swap('if (!gameState.lost) return; for (const g of ghosts)', 'if (!gameState.lost) return; hReset(); for (const g of ghosts)');
  swap('trackPlayer(); if (gameState.hasKey', 'hTick(dt, run && motion.v>RULES.walk, it); if(!playing())return; trackPlayer(); if (gameState.hasKey');
  swap('window.__game = { gameNow,','window.__game = { H, hNear, hTick, hEvents, gameNow,');
  swap('// ================= 시작 =================\n{',read('h123.js')+'\n{');
  return s;
}
