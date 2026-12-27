const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const url=process.argv[2]||'file://'+path.resolve('dist/5ho-gwan-horror-v05.8.html');
const out=process.argv[3]||'qa';fs.mkdirSync(out,{recursive:true});
(async()=>{
const b=await chromium.launch({proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY}:undefined,executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[],result={url,version:b.version(),errors};
try{
const p=await b.newPage({ignoreHTTPSErrors:!!process.env.TEST_PROXY,viewport:{width:800,height:480}});
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
p.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.text().startsWith('TEST'))console.log(m.text())});
await p.addInitScript(()=>{
 const clock=performance.now.bind(performance);let shift=0,queue=[];
 window.requestAnimationFrame=fn=>queue.push(fn);
 window.advance=(n=1)=>{for(let i=0;i<n;i++){shift+=50;const q=queue;queue=[];q.forEach(f=>f(performance.now()));}};
 performance.now=()=>clock()+shift;
});
await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>window.__game,null,{polling:200,timeout:45000});
await p.evaluate(()=>{const g=__game,w=__world;g.navBuild(1e9);document.querySelector('#startBtn').click();window.paint=w.renderer.render.bind(w.renderer);w.renderer.render=()=>{};advance(2)});
if(process.env.TOUR){
 const source=fs.readFileSync(path.join(__dirname,'horror-v05.2.browser.cjs'),'utf8');
 const guide=source.slice(source.indexOf('const GUIDE = ')+14,source.indexOf('\nconst go = async')).trim().replace(/;$/,'')
   .replace('await new Promise((r) => requestAnimationFrame(r));','advance();')
   .replace('if (R.mode ===', "if(g.H.walker.mode==='hunt'||g.H.walker.mode==='warning'){hold=true;stuck=now;} if (R.mode ===");
 if(!guide.includes('advance();'))throw Error('guide changed');
 await p.evaluate('('+guide+')()');
 result.tests=await p.evaluate(async(routes)=>{
  const g=__game,a=[],s=g.state;
  const walk=async(name,goal,near,run=false)=>{
   g.keys.ShiftLeft=run;const r=await guide(goal,near,230);g.keys.ShiftLeft=false;
   const d={at:r.at,via:r.via,ghost:r.gvia,hold:r.waits,look:r.looks,over:g.gameState.lost,why:g.gameState.lost?document.getElementById('endText').textContent:''};
   a.push({n:name,ok:!!r.ok,d});console.log('TEST',name,r.ok,JSON.stringify(d));return r.ok;
  };
  if(routes){
   const P=(f,x,z)=>({y:(f-1)*3.96,x,z});
   for(const p of [...g.CLUES,g.KEY]){Object.assign(s,{x:p.x,y:p.y,z:p.z});g.tryInteract();}
   for(const [id,x,z] of [['T08',3.6,-13.8],['T10',42.4,-10.5],['T09',102.6,-10.5],['T01',143,-10.2]]){
    if(!g.gameState.lost)g.loseGame();g.continueGame();
    let ok=true;const via=[],ghost=[];
    const path=[P(4,3.6,-13.8),P(4,x,z),P(3,x,z),P(2,x,z),P(1,x,z),P(1,102.6,1.1)];
    for(const goal of path){
      g.keys.ShiftLeft=true;
      const r=await guide(goal,.71,90);via.push(...r.via);ghost.push(...r.gvia);
      if(!r.ok){ok=false;break;}
    }
    const d={via,ghost,at:[s.x,s.y,s.z],why:g.gameState.lost?document.getElementById('endText').textContent:''};
    const pass=ok&&via.some(v=>v===id+'3')&&ghost.includes(id+'3');
    console.log('TEST',id,pass,JSON.stringify(d));a.push({n:id,ok:pass,d});
   }
   return a;
  }
  for(const p of [...g.CLUES,g.KEY]){
   if(!await walk(p.where,p,1.3))return a;
   g.tryInteract();advance(4);
  }
  a.push({n:'열쇠 획득',ok:g.gameState.hasKey});
  if(!await walk('교탁',{x:26.9,y:15.84,z:-13.75},.52))return a;
  if(!await walk('뒷걸음',{x:19.2,y:15.84,z:-10.9},.8))return a;
  if(!await walk('남서 계단 탈출',{x:102.6,y:0,z:1.2},.45,true))return a;
  s.yaw=Math.PI;g.keys.KeyW=true;advance(10);a.push({n:'일반 경로 완주',ok:g.gameState.won});return a;
 },!!process.env.ROUTES);
}else
result.tests=await p.evaluate(()=>{
 const a=[],g=__game,w=__world,{state:s,H,gameState:gs}=g;
 const T=(n,ok,d='')=>{a.push({n,ok:!!ok,d});console.log('TEST',n,ok?'PASS':'FAIL',JSON.stringify(d))};
 const put=(f,x,z,yaw=0,pitch=0)=>Object.assign(s,{x,z,y:w.FY(f),yaw,pitch});
 const eye=(f,x,z)=>({x,z,y:w.FY(f)});
 const key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}));
 const use=()=>{key('KeyE',true);key('KeyE',false)};
 T('시작 및 경로망',gs.started&&g.nav.done&&g.GATES.length===24,[g.nav.x.length,H.blocks.filter(Boolean).length]);
 const at=(b,d=.695)=>{let v=b.s-b.q*d,c=(b.c0+b.c1)/2;return {x:b.ax==='x'?v:c,z:b.ax==='x'?c:v,y:b.y}};
 const gates=g.GATES,marks=g.stairMarks(4);
 const wall=(b)=>{let q=at(b);for(let i=0;i<14;i++)q=g.walkStep(q,b.ax==='x'?b.q*.09:0,b.ax==='x'?0:b.q*.09);return ((b.ax==='x'?q.x:q.z)-b.s)*b.q<-.2};
 let closed=g.gateBoxes.filter(b=>!wall(b));
 T('봉쇄 양쪽 물리 충돌',!closed.length,[g.gateBoxes.length,closed.map(b=>b.gate.id)]);
 const pre=g.navPath(eye(4,59.5,-9),eye(5,59.5,-11.5));
 T('잠긴 X자 계단 우회',pre?.length>200,pre?.length);
 T('초기 지도',marks.find(r=>r.id==='T10')?.up===false);
 const chain=g.gateBoxes.find(b=>b.gate.id==='T01'),dark=g.gateBoxes.find(b=>b.gate.id==='T02');
 for(const b of [chain,dark]){Object.assign(s,at(b));use();T(b.gate.kind+' 선행 조건',b.gate.on&&!H.work&&g.hNear()?.g===b.gate);}
 put(2,-14.3,-10.8);use();T('절단기',H.cutter);
 Object.assign(s,at(chain));use();advance(8);s.x-=.42;advance();T('절단 취소',chain.gate.on&&!H.work);
 Object.assign(s,at(chain));use();advance(44);T('절단 완료',!chain.gate.on);
 put(4,68,-8.7);use();advance(1);T('분전반과 남쪽 복도 소등',H.power&&H.dim);
 Object.assign(s,at(dark));use();advance();T('정전 해제와 다른 구역 복귀',!dark.gate.on&&!H.dim);
 const shutter=g.gateBoxes.find(b=>b.gate.id==='T10'&&b.y===w.FY(4));
 Object.assign(s,at(shutter));use();T('셔터 소음',H.clang>0);
 const post=g.navPath(eye(4,59.5,-9),eye(5,59.5,-11.5));
 T('유령 길찾기 갱신',post?.length<80,[pre?.length,post?.length]);
 const missed=[];
 for(const gate of gates){
   const boxes=g.gateBoxes.filter(b=>b.gate===gate);
   if(gate.on){Object.assign(s,at(boxes[0]));use();if(H.work)advance(44);}
   if(gate.on||gate.parts.some(p=>p.root.visible||p.parts.some(v=>!v.off))||boxes.some(wall)||!g.stairMarks(gate.from).find(m=>m.id===gate.id)?.up||!g.stairMarks(gate.from+1).find(m=>m.id===gate.id)?.down)missed.push([gate.id,gate.from,gate.on,boxes.map(wall),g.stairMarks(gate.from).find(m=>m.id===gate.id),g.stairMarks(gate.from+1).find(m=>m.id===gate.id)]);
 }
 T('24개 개방 · 왕복 충돌과 지도',!missed.length&&H.opened.length===24,missed);
 H.clang=0;
 put(2,-16,-10.8);advance();T('유리 통로 동행',H.other.visible);
 const p=H.other.position;s.yaw=Math.atan2(s.x-p.x,s.z-p.z);s.pitch=-.08;advance(65);T('응시 후 소멸',!H.other.visible&&H.gone>H.time);
 put(1,61,-8.6);advance(130);T('난간 재등장',H.other.visible);
 const reset=()=>{if(!gs.lost)g.loseGame();g.continueGame();};
 reset();put(3,69,-8.7);advance(43);T('위층 경고',g.signals.has('steps')&&H.walker.mode==='patrol');
 key('ShiftLeft',true);key('KeyD',true);advance(8);key('ShiftLeft',false);key('KeyD',false);
 T('3층 달리기 감지',H.walker.mode==='warning',H.walker.mode);
 let minY=20;for(let i=0;i<470;i++){advance();minY=Math.min(minY,H.walker.y);}
 T('4층에서 계단으로 내려옴',minY<=w.FY(3)+.1,[minY,H.walker.mode,H.walker.x,H.walker.z]);
 T('정지 회피와 복귀',!gs.lost&&['return','patrol'].includes(H.walker.mode));
 reset();put(4,60,-8.65);advance(42);key('ShiftLeft',true);key('KeyD',true);advance(75);key('ShiftLeft',false);key('KeyD',false);
 T('달리기 중 발자국에 잡힘',gs.lost&&document.querySelector('#endText').innerText.includes('발자국'),[s.x,H.walker.x,H.walker.mode]);
 reset();T('이어하기 개방 상태 보존',!gs.lost&&H.opened.length===24&&H.cutter&&H.power);
 for(const [id,f,x,z] of g.hEvents){
    put(f,x,z);H.cooldown=0;H.event=null;advance(54);
 }
 T('생활 이상현상 15종',new Set(H.log).size===15,H.log);
 for(const c of g.CLUES){put(c.f,c.x,c.z);g.setFlash(true);use();}
 T('쪽지와 열쇠 생성',gs.clues===3&&g.keySpawned);
 put(5,19.3,-13);advance(8);T('입실 48석',!H.seat.visible);
 put(5,g.KEY.x,g.KEY.z);use();advance(3);T('열쇠와 49번째 자리',gs.hasKey&&H.seat.visible);
 put(5,19.28,-19.1);use();advance(3);T('CAM 49 좌표 재생',H.frames.length&&H.replay>0&&!document.querySelector('#hReplay').hidden);
 put(5,19.3,-10.9);advance(3);T('교실 밖 추격 개시',!H.seat.visible&&g.ghosts[0].mode!=='idle');
 put(1,102.6,1.8,Math.PI);key('KeyW',true);advance(4);key('KeyW',false);T('열쇠로 현관 통과',gs.won);
 return a;
});
}finally{fs.writeFileSync(out+'/tests.json',JSON.stringify(result,null,2));await b.close();if(errors.length||!result.tests?.every(t=>t.ok))process.exitCode=1;}
})()
