import { readFileSync } from 'node:fs';
import { fixPart } from './horror-fixes-v05.5.edits.mjs';
const css = readFileSync(new URL('./camcorder-v05.6.css', import.meta.url), 'utf8');
const swap = (s,a,b) => { if(s.split(a).length!==2) throw Error('camcorder patch mismatch: '+a.slice(0,90)); return s.replace(a,()=>b); };
const paths = {
 flash:'<path d="m3 20 5-5m-3-2 6-6 6 6-6 6-6-6ZM12 6l2-2 6 6-2 2M18 3l2-2M21 6l2-1"/>',
 back:'<path d="M7 5 2 10l5 5M3 10h10a6 6 0 1 1 0 12"/>',
 map:'<path d="m3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3V5ZM9 2v17m6-14v17"/>',
 run:'<circle cx="15.5" cy="4" r="2.2"/><path d="m7 10 5-3 4 4 4 1m-8-5-4 9-5 3m5-3 7 2-2 4M2 8h5M1 13h4"/>',
 inspect:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 battery:'<rect x="2" y="6" width="18" height="12" rx="2"/><path d="M22 10v4M6 9v6m4-6v6m4-6v6m3-6v6"/>',
 stamina:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
 note:'<path d="M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8"/>',
 key:'<circle cx="16" cy="7" r="5"/><path d="m12 11-9 9 2 2 3-3 2 1 3-3-1-2"/>'
};
const ico = k => '<svg aria-hidden="true" viewBox="0 0 24 24">'+paths[k]+'</svg>';
export function camcorderPart(name,text){
 let s=fixPart(name,text);
 if(name==='shell-horror-v05.2.html'){
   s=swap(s,'</style>',css+'\n</style>');
   s=swap(s,'<body>','<body class="camcorder">');
   s=swap(s,'<div id="title">5호관: 없는 복도<small>v05.5 · 지하부터 5층까지</small></div>','<div id="title" hidden aria-hidden="true"></div><div id="recBadge">REC<span class="recDot"></span><span id="gameTime">0:00</span></div>');
   const start=s.indexOf('  <button class="btn" id="btnFlash">'), end=s.indexOf('  <button class="btn half active" id="btnPixel">',start);
   if(start<0||end<0)throw Error('button section absent');
   s=s.slice(0,start)+[
    ['btnFlash','flash','손전등',false,'F'],['btnBack','back','뒤돌기',true,'R'],['btnMap','map','지도',true,'M'],['btnRun','run','달리기',false,'Shift'],['btnInteract','inspect','조사',false,'E']
   ].map(([id,k,label,half,key])=>'<button class="btn'+(half?' half':'')+'" id="'+id+'" aria-label="'+label+'" title="'+label+' ('+key+')">'+ico(k)+'<span>'+label+'</span></button>\n').join('')+s.slice(end);
   const a=s.indexOf('<div id="gameHud">'),b=s.indexOf('<div id="camFrame">',a);
   if(a<0||b<0)throw Error('status section absent');
   const seg='<div id="batSegs">'+Array.from({length:5},(_,i)=>'<span class="batSeg on" id="batSeg'+i+'"></span>').join('')+'</div>';
   s=s.slice(0,a)+'<div id="statusHud" aria-label="생존 및 진행 상황"><div id="survivalHud"><div class="status-cell">'+ico('battery')+'<span>배터리 <span id="batText">100%</span></span>'+seg+'</div><div class="status-cell">'+ico('stamina')+'<span>체력 <span id="stamText">100%</span></span><div id="stamBar"><div id="stamFill"></div></div></div></div><div id="gameHud"><div class="status-cell">'+ico('note')+'<span class="pill" id="gameClues">쪽지 0 / 3</span></div><div class="status-cell">'+ico('key')+'<span class="pill" id="gameKey">열쇠 없음</span></div></div></div>\n'+s.slice(b);
   s=swap(s,'<div id="recBadge">REC<span class="recDot"></span></div>','');
   s=swap(s,'<div id="gameObjective"></div>','<div id="guidanceHud"><div id="gameObjective"></div><div id="routeHint" hidden>5층 ↙ 남서쪽 계단</div></div>');
   // Keep legacy IDs for testers and callbacks; expose QA/pixel controls only in explicit QA mode.
   s=swap(s,'<button class="btn half active" id="btnPixel">','<button class="btn half" id="btnPixel">');
 }
 if(name==='horror-v05.2.js'){
   s=swap(s,'pixelOn = true, mapMode','pixelOn = false, mapMode');
   s=swap(s,'const isTouch = () =>','const uiQA = new URLSearchParams(location.search).get("qa") === "1"; document.body.classList.toggle("qa-ui", uiQA);\nconst isTouch = () =>');
   s=swap(s,'if (e.code === \'KeyP\') togglePixel(); if (e.code === \'KeyQ\') runAutoQA();','if (uiQA && e.code === \'KeyP\') togglePixel(); if (uiQA && e.code === \'KeyQ\') runAutoQA();');
   s=swap(s,'function togglePixel() { pixelOn','function togglePixel() { if (!uiQA) return; pixelOn');
   s=swap(s,'if (qaRunning) return; qaRunning = true;','if (!uiQA || qaRunning) return; qaRunning = true;');
   s=swap(s,"$('btnPixel').classList.add('active'); applyPixelFilter();","$('btnPixel').classList.toggle('active', pixelOn); applyPixelFilter();");
   s=swap(s,"setText('gameTime', '시간 ' + clock());","setText('gameTime', clock());");
   s=swap(s,"seeStairs(); setText('floorName', place()); if (mapMode) drawMap();","seeStairs(); setText('floorName', place()); $('routeHint').hidden = !hint5(hereFloor()); if (mapMode) drawMap();");
   // Clear rendering with an adaptive resolution cap, not the old visible pixel filter.
   s=swap(s,'isTouch() ? 1.5 : 2','isTouch() ? 1 : 2');
   // Match knob travel to new physical control radius; input normalization remains identical.
   s=swap(s,'${x * 40}px,${y * 40}px','${x * Math.min(40,(r.width-knob.offsetWidth)/2)}px,${y * Math.min(40,(r.height-knob.offsetHeight)/2)}px');
 }
 return s;
}
