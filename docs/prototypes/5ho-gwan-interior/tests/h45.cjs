// Deterministic game ticks. No rendering here; h45-screen.cjs checks rendered shots independently.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const url=process.argv[2]||'file://'+path.resolve('dist/5ho-gwan-horror-v05.9.html');
const out=process.argv[3]||'qa-h45';fs.mkdirSync(out,{recursive:true});
(async()=>{
const b=await chromium.launch({proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY}:undefined,executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[],result={url,version:b.version(),errors};
try{
const p=await b.newPage({ignoreHTTPSErrors:!!process.env.TEST_PROXY,viewport:{width:640,height:420}});
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('TEST'))console.log(m.text())});
await p.addInitScript(()=>{
 const clock=performance.now.bind(performance);let shift=0,queue=[];
 window.requestAnimationFrame=fn=>queue.push(fn);
 window.advance=(n=1)=>{for(let i=0;i<n;i++){shift+=50;const q=queue;queue=[];q.forEach(f=>f(performance.now()));}};
 performance.now=()=>clock()+shift;
});
await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>window.__game?.tape45,null,{polling:200,timeout:60000});
result.tests=await p.evaluate(()=>{
 const q=[],g=__game,w=__world,{H,tape45:A,gameState:gs,state:s}=g,{V}=A;
 const T=(n,ok,d='')=>{q.push({n,ok:!!ok,d});console.log('TEST',n,ok?'PASS':'FAIL',JSON.stringify(d))};
 const $=id=>document.getElementById(id),key=code=>{for(const type of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));};
 const aim=(x,y,z)=>{s.yaw=Math.atan2(s.x-x,s.z-z);s.pitch=Math.atan2(y-s.y-1.62,Math.hypot(s.x-x,s.z-z))};
 const put=(f,x,z,yaw=0,pitch=0)=>Object.assign(s,{x,z,y:w.FY(f),yaw,pitch});
 g.navBuild(1e9);w.renderer.render=()=>{};$('startBtn').click();advance(3);
 T('시작과 동선 기록',gs.started&&V.frames.length>0&&V.frames[0].action==='입실');
 key('KeyC');advance(5);T('초점 유지 전 미등록',!V.found.size&&V.lens&&V.lock>0,[V.target,V.lock]);
 s.yaw=Math.PI/2;advance(3);T('빗나간 초점 해제',!V.lock&&!V.found.size);
 s.yaw=0;advance(15);T('1층 비밀 기록',V.found.has('memo1'),[...V.found.keys()]);
 key('KeyZ');T('확대',V.zoom&&g.camera.fov===42);key('KeyM');T('지도 전환 시 줌 복원',!V.lens&&g.mapMode===1&&g.camera.fov===68);key('KeyM');key('KeyM');
 const before=[gs.elapsed,H.time,g.survival.battery,H.walker.x,s.x,s.y,s.z,g.flashOn,V.frames.length];
 key('KeyJ');key('KeyW');key('KeyF');advance(28);
 T('도감 중 게임 정지',V.paused&&$('vJournal').open&&JSON.stringify(before)===JSON.stringify([gs.elapsed,H.time,g.survival.battery,H.walker.x,s.x,s.y,s.z,g.flashOn,V.frames.length]));
 T('도감 분류와 개수',$('vBody').querySelectorAll('button').length===27&&V.catalog.length===27);
 for(const [i,n] of [[1,15],[2,7],[3,5]]){
   $('vTabs').children[i].click();T('도감 '+['','잔향','목격','비밀'][i],$('vBody').querySelectorAll('button').length===n);
 }
 $('vBody').querySelector('button').click();T('상세 기록',$('vBody').textContent.includes('첫 프레임'));
 $('vTabs').children[4].click();T('동선 재생 화면',!!$('vBody').querySelector('canvas')&&!!$('vBody').querySelector('input'));
 key('Escape');advance(1);T('도감 복귀',!V.paused&&gs.elapsed-before[0]<.6&&g.survival.battery<before[2],gs.elapsed-before[0]);
 g.keys.KeyW=true;advance(13);g.keys.KeyW=false;key('KeyF');advance(12);key('KeyR');advance(12);key('KeyF');
 T('걷기·소등·뒤돌기·점등',V.frames.some(p=>p.v>3)&&V.frames.filter(p=>p.action).map(p=>p.action).join().includes('소등,뒤돌기,점등'));
 key('KeyF');key('KeyF'); // two actions on the same game tick
 key('KeyJ');$('vTabs').children[4].click();
 const cues=[...document.querySelectorAll('.vCues button')].slice(-2);
 const labels=cues.map(b=>{b.click();return document.querySelector('.vClock').textContent;});
 T('한 프레임 안의 두 행동 구분',labels.length===2&&labels[0].endsWith('소등')&&labels[1].endsWith('점등'),labels);
 key('Escape');
 const earlier=V.frames.find(p=>p.action==='소등');
 const prev=V.frames.at(-1);g.loseGame();advance(5);g.continueGame();advance(4);
 T('이어하기 위치 경계',V.cut>0&&V.frames.some(p=>p.action==='이어서 하기')&&A.at(prev.t-.001).cut===prev.cut);
 put(2,-14.2,-10.8);advance(1);const other=H.other.position;aim(other.x,other.y+1.2,other.z);key('KeyC');advance(16);
 T('유리 속 동행 기록',V.found.has('first'),[V.target,H.other.visible,other.x]);
 s.yaw=0;advance(18);const a=other.x;advance(33);T('먼저 돌아서 달리는 동행',V.glass>=1&&other.x<a,[a,other.x,V.glass]);
 advance(15);T('뒤에서 멎는 소리',V.glass===2&&g.signals.has('early'));
 key('KeyC');
 const coords=[],places=new Map();let blocked;
 for(const m of V.catalog.filter(m=>m.cat===3)){
   for(let x=-10;x<=10&&!blocked;x++)for(let z=-7;z<7;z++){
     const a={x:m.x+x,y:w.FY(m.f),z:m.z+z};
     if(Math.hypot(x,z)>10||w.hitAt(a.x,a.z,a.y)||Math.abs((w.groundAt(a.x,a.z,a.y)??-10)-a.y)>.2)continue;
     if(!g.clearLine({...a,y:a.y+1.62},m)){blocked={a,m};break;}
   }
 }
 if(blocked){
    const {a,m}=blocked;put(m.f,a.x,a.z);aim(m.x,m.y,m.z);
    key('KeyC');advance(15);T('벽 너머 촬영 차단',V.target!==m.id,[m.id,a,V.target]);key('KeyC');
 }else T('벽 너머 촬영 차단',false);
 for(const m of V.catalog.filter(m=>m.cat!==2)){
   let ok=false;
   for(const d of [2,1,3,4]){
     for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0]]){
       const x=m.x+dx*d,z=m.z+dz*d,y=w.FY(m.f);
       if(w.hitAt(x,z,y)||Math.abs((w.groundAt(x,z,y)??-10)-y)>.2||!g.clearLine({x,y:y+1.62,z},m))continue;
       if(!g.navPath({x:102.6,z:-4.2,y:0},{x,y,z})?.length)continue;
       ok=true;places.set(m.id,{x,z});break;
     }if(ok)break;
   }if(!ok)coords.push(m.id);
 }
 T('잔향·비밀 20곳의 보행 지점과 시야',!coords.length,coords);
 put(1,83,-8.5);H.cooldown=0;H.event=null;advance(3);
 put(1,86,-8.5,Math.PI/2);key('KeyC');advance(18);T('시계 잔향 등록',V.found.has('clock'),[V.target,H.log]);
 const total=V.found.size;advance(38);T('같은 대상 중복 방지',total===V.found.size);key('KeyC');
 put(2,-19.25,-10.8,Math.PI/2);key('KeyC');advance(18);T('2층 비밀 기록',V.found.has('memo2'),V.target);key('KeyC');
 const secret=V.catalog.find(m=>m.id==='memo1');
 put(2,102.6,-8.25);key('KeyC');advance(2);T('다른 층 흔적 숨김',!V.marks.find(u=>u.m===secret).spr.visible);key('KeyC');
 const take=(id,n=18)=>{key('KeyC');advance(n);key('KeyC');return V.found.has(id);};
 put(3,3.82,-79);g.setFlash(false);advance(3);const lamp=g.ghosts[1];aim(lamp.x,lamp.y+1.22,lamp.z);
 T('불빛잡이 기록',take('lamp'),[lamp.z,lamp.mode]);
 put(4,H.walker.x-4.5,H.walker.z,-Math.PI/2,-.26);
 T('젖은 발자국 기록',take('wet',28),[H.walker.x,s.x]);
 const missed=[];
 for(const m of V.catalog.filter(m=>m.cat!==2&&!V.found.has(m.id))){
    const a=places.get(m.id);if(!a){missed.push(m.id);continue;}
    H.event=null;H.cooldown=0;
    put(m.f,a.x,a.z);aim(m.x,m.y,m.z);advance(3);
    if(!take(m.id)&&!take(m.id))missed.push([m.id,a,H.log.includes(m.id)]);
 }
 T('15개 잔향과 5개 비밀 개별 등록',!missed.length,missed);
 key('KeyJ');$('vTabs').children[3].click();$('vBody').querySelector('button').click();
 T('층별 비밀 완성 문장',!!$('vBody').querySelector('.vGold'));key('Escape');
 for(const c of g.CLUES){put(c.f,c.x,c.z);g.setFlash(true);g.tryInteract();advance(1);}
 T('조사 행동 보존',gs.clues===3&&V.frames.some(p=>p.action.includes('사범대')));
 put(5,24,-16.55,Math.PI/2);key('KeyC');advance(18);T('마지막 줄 기록',V.found.has('row'),[V.target,g.ghosts[2].mode]);key('KeyC');
 put(5,g.KEY.x,g.KEY.z);g.tryInteract();const len=V.frames.length;advance(2);
 T('열쇠로 동선 봉인',V.sealed&&V.frames.at(-1).action==='열쇠'&&V.frames.length===len);
 put(5,20.25,-18.9);aim(19.16,w.FY(5)+.87,-20.15);T('49번 좌석 기록',take('seat'));
 put(5,19.3,-10.9,-Math.PI/2,.06);advance(2);T('복사본 출발',V.copy?.mode==='tape'&&V.copy.y===0);
 T('천장 추격자 기록',take('roof'),g.ghosts[0].mode);
 put(1,102.6,-8.8,Math.PI);V.copy.t=earlier.t-.05;V.copy.fade=0;advance(2);
 T('복사본 소등 재현',!V.copy.light&&Math.abs(V.copy.z-earlier.z)<.1,[V.copy.mode,V.copy.light]);
 g.setFlash(true);V.copy.t=0;V.copy.cut=0;V.copy.fade=0;V.copy.index=-1;advance(11);
 T('마주치면 기록을 이탈',V.copy.mode==='turn',V.copy.mode);
 key('KeyF');advance();T('소등 회피',V.copy.mode==='done'&&!V.actor.visible);
 g.loseGame();g.continueGame();put(1,102.6,-8.8,Math.PI);advance(24);
 T('열쇠 이후 재시작과 동선 보전',V.copy&&V.frames.length===len&&gs.hasKey);
 key('KeyC');advance(15);T('복사본 촬영 회피',V.found.has('echo')&&V.copy.mode==='done',[V.target,V.copy.mode]);
 key('KeyC');
 T('전체 도감 완성',V.found.size===27,V.catalog.filter(m=>!V.found.has(m.id)).map(m=>m.id));
 const reset=()=>{g.loseGame();g.continueGame();put(1,102.6,-8.8,Math.PI);advance(24);};
 reset();const row=V.found.get('echo');take('echo');
 T('재촬영 회피와 최초 사진 보전',V.copy.mode==='done'&&V.found.get('echo')===row);
 reset();const start=g.survival.battery;advance(44);
 T('유예 후 추격',V.copy.mode==='follow',V.copy.mode);advance(34);
 T('접촉 시 전력 감소와 생존',V.copy.mode==='done'&&start-g.survival.battery>7.99&&!gs.lost,start-g.survival.battery);
 reset();advance(9);const mode=V.copy.mode;Object.assign(H.walker,{mode:'warning',warn:.55,aim:{x:s.x,y:s.y,z:s.z}});advance(3);
 T('다른 추격 경고 중 복사본 해제',mode==='turn'&&V.copy.mode==='done',[mode,H.walker.mode,V.copy.mode]);
 g.loseGame();$('vEndBook').click();T('잡힌 뒤 도감 열기',V.paused&&gs.lost);
 $('vTabs').children[4].click();
 const mismatch=[];
 for(const b of document.querySelectorAll('.vCues button')){
   b.click();
   const action=b.textContent.split('　').slice(1).join('　');
   const clock=document.querySelector('.vClock').textContent;
   if(!clock.endsWith(action)||!clock.startsWith(b.textContent.split('　')[0]+' /'))mismatch.push(action);
 }
 T('모든 행동 버튼의 시간과 설명 일치',!mismatch.length&&document.querySelectorAll('.vCues button').length>=8,mismatch);
 $('vClose').click();g.continueGame();
 T('복귀 후 도감 보전',V.found.size>=5&&gs.started&&!gs.lost,V.found.size);
 return q;
});
}finally{fs.writeFileSync(out+'/tests.json',JSON.stringify(result,null,2));await b.close();if(errors.length||!result.tests?.every(t=>t.ok))process.exitCode=1;}
})()
