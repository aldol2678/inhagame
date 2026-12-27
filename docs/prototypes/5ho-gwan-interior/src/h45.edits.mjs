import { readFileSync } from 'node:fs';
import { expandH123 } from './h123.edits.mjs';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
export function expandH45(kind,source){
  let s=expandH123(kind,source);
  const swap=(before,after)=>{
    if(s.split(before).length!==2)throw Error('v05.9 anchor: '+before);
    s=s.replace(before,()=>after);
  };
  if(kind==='shell'){
    swap('</style>',read('h45.css')+'</style>');
    swap('<div id="sideBtns">','<div id="sideBtns">'+read('h45-buttons.html'));
    swap('<div id="hFx">',read('h45-panel.html')+'<div id="hFx">');
    const a=s.indexOf('<div class="archive">'),b=s.indexOf('<label class="calm">',a);
    if(a<0||b<a)throw Error('opening');
    s=s.slice(0,a)+read('h45-title.html')+s.slice(b);
    swap('녹화 시작　▶','▶　기록 시작');
    swap('<button id="endContinue">','<button class="vIndex" id="vEndBook">도감 열기</button><button id="endContinue">');
    return s;
  }
  swap('function startEscapeGame() { if (gameState.started) return;', 'function startEscapeGame() { if (gameState.started) return; tape45.begin();');
  swap('if (it === KEY) { keyTaken = true;', "if (it === KEY) { tape45.seal(); keyTaken = true;");
  swap('taken[it.id] = true;', "tape45.note(it.where); taken[it.id] = true;");
  swap('function readMemo(w) { w.read = true;', "function readMemo(w) { tape45.note('벽 쪽지'); w.read = true;");
  swap('H.opened.push(g.id+', "tape45.note('계단 개방'); H.opened.push(g.id+");
  swap('H.tool.visible=false;H.cutter=true;', "tape45.note('절단기'); H.tool.visible=false;H.cutter=true;");
  swap('H.power=true;H.lamp', "tape45.note('전원 전환'); H.power=true;H.lamp");
  swap('if (playing()) back.left +=','if (playing()) tape45.note("뒤돌기"); if (playing()) back.left +=');
  swap('setFlash(!flashOn);','setFlash(!flashOn); if(playing()) tape45.note(flashOn?"점등":"소등");');
  swap('gameState.lost = false;','gameState.lost = false; tape45.retry();');
  swap('function endGame(title, text, more) {', 'function endGame(title, text, more) { tape45.end();');
  swap('if (holdFrame()) return;', 'if (holdFrame() || tape45.paused()) return;');
  swap('updateGhost(g, dt); const [x0','updateGhost(g, dt); if(playing()) tape45.tick(dt,run&&moving); const [x0');
  swap('if (mapMode) drawMap(); renderer.render(scene, camera);','if (mapMode) drawMap(); renderer.render(scene, camera); tape45.afterRender();');
  swap('hSetup(); }; VIEWS.unshift','hSetup(); tape45.setup(); }; VIEWS.unshift');
  swap('window.__game = { H,', 'window.__game = { tape45, H,');
  swap('function hTick(dt,run,it){',read('h45.js')+'\nfunction hTick(dt,run,it){');
  return s;
}
