// 야간 순찰 · H1–H3. Components live inside the original game clock and scene.
const hNode=(parent,x=0,y=0,z=0)=>{
  const m=new Object3D(); parent.add(m); m.position.set(x,y,z); return m;
};
const hFlat=color=>new MeshBasicMaterial({color});
const hPaint=color=>new MeshStandardMaterial({color,roughness:.7});
const hUnit=new BoxGeometry(1,1,1);
function hBox(o,x,y,z,w,h,d,mat){
  const m=new Mesh(hUnit,mat);m.scale.set(w,h,d);m.position.set(x,y,z);o.add(m);return m;
}
function hLabel(o,x,y,z,w,h,txt,bg='#254037',color='#edf1d9'){
  const cv=document.createElement('canvas');cv.width=384;cv.height=96;
  const c=cv.getContext('2d'); c.fillStyle=bg;c.fillRect(0,0,384,96);
  c.fillStyle=color;c.textBaseline='middle';c.textAlign='center';c.font='bold 54px sans-serif';c.fillText(txt,192,49,360);
  const map=new CanvasTexture(cv);map.colorSpace=SRGBColorSpace;
  return hBox(o,x,y,z,w,h,.008,new MeshBasicMaterial({map}));
}
// Original overhead figure: articulated, ink-black limbs, porcelain mask.
function hangingFigure(){
  const root=hNode(scene), body=hPaint(0x252324),face=hPaint(0xafac99), cord=hPaint(0x111113),legs=[];
  root.visible=false;
  hBox(root,0,-.22,0,.36,.28,.72,body);
  const head=hNode(root,0,-.42,.4);
  hBox(head,0,0,0,.24,.34,.22,face);
  hBox(head,0,.105,0,.28,.22,.25,cord);
  for(const s of [-1,1]){
    hBox(head,s*.055,-.044,.115,.034,.026,.014,hFlat(0xffd6a1));
    for(const f of [-1,1]){
      const arm=hNode(root,.145*s,-.19,.22*f);
      legs.push(arm);
      hBox(arm,.18*s,-.15,0,.54,.078,.074,cord).rotation.z=-s*.69;
      hBox(arm,s*.41,-.195,.11*f,.067,.49,.063,body).rotation.x=-f*.48;
      hBox(arm,s*.41,.01,0,.105,.045,.17,face);
    }
  }
  return {ready:true,obj:root,show:v=>root.visible=v,pose(g,k){
    root.position.set(g.x,g.y+CEIL-.045-k*1.66,g.z);
    root.rotation.set(0,g.yaw,0);head.rotation.z=.23+.21*Math.sin(g.anim*4);
    legs.forEach((m,i)=>m.rotation.y=.42*Math.sin(g.anim*6+(i%2)*Math.PI));
  }};
}

// Build the graph once, with all physically connected flights. Associate the
// cut through each mouth with its own gate; opening one is then O(parts).
function hBlockGraph(){
  const S=nav.S;
  for(const b of gateBoxes){
    for(let a=Math.floor((b.a-.15)/S);a<=Math.ceil((b.b+.15)/S);a++)
      for(let c=Math.floor((b.c0-.1)/S);c<=Math.ceil((b.c1+.1)/S);c++)
        for(let j=-1;j<=1;j++){
          const n=nav.id.get(navKey(b.ax==='x'?a:c,b.ax==='x'?c:a,b.y+j*.4));
          if(n!==undefined) H.blocks[n]=b.gate;
        }
  }
}
function hGate(g,m,way){
  const [ax,s,q,c0,c1]=m, v=volumes.length,i=infos.length,u=signQuads.length;
  const previous=new Map(batches);batches.clear();
  buildGate(g.kind,m,way);
  const root=hNode(scene); root.userData.zone=zoneOf(ax==='x'?s:c0,ax==='x'?c0:s);
  const zones=Object.fromEntries(ZONES.map(z=>[z,root])); flushZones(zones);
  for(const [k,b] of previous)batches.set(k,b);
  signQuads.length=u;
  const at=s-q*.42,c=(c0+c1)/2, x=ax==='x'?at:c,z=ax==='x'?c:at;
  const face=hNode(root,x,1.57,z);face.rotation.y=ax==='x'?-q*Math.PI/2:q===1?Math.PI:0;
  hLabel(face,0,0,0,.62,.15,{lock:'사슬  /  절단',dark:'정전  /  배전',shutter:'셔터  /  수동'}[g.kind],'#6a261d');
  const parts=volumes.slice(v);for(const obj of parts)obj.hGate=g;
  const records=infos.slice(i);for(const obj of records)obj.body=hNeed(g);
  (g.parts??=[]).push({root,parts,records});
}
function hNeed(g){
  return g.kind==='lock'?'사슬 · 2층 연결통로에서 절단기를 찾으세요.':g.kind==='dark'?'정전 · 4층 쪽지 옆 분전반에서 전원을 돌리세요.':'셔터 · 열면 소리가 멀리 퍼집니다.';
}
function hOpen(g){
  if(!g?.on || !g.parts?.length)return;
  g.on=false;
  for(const {root,parts,records} of g.parts){root.visible=false;for(const p of [...parts,...records])p.off=true;}
  for(const row of H.hidden.filter(r=>r[0]===g.id))if(!NEAR.includes(row))NEAR.push(row);
  for(const n of [g.from,g.from+1])seen.add(g.id+n);
  for(const ghost of [...ghosts,H.walker]){ghost.think=0;ghost.to=null;ghost.slip=null;}
  H.opened.push(g.id+'-'+g.from);
  const caption=SHAFTS[g.id].name+' '+g.from+'↔'+(g.from+1)+'층 개방';
  showGameMessage(caption+' · 유령도 지나갑니다.',2900);
  if(g.kind==='shutter'){
    chairSound(.31,1.45,0); scratchSound(.24,.72); H.clang=1.25;
    signal('loud','sound','셔터가 울린다 · 걸어서 벗어나세요',2600,4);
  }else{scratchSound(.14,.25);beepGame(460,.14);}
}
function hWithin(p,r){return Math.abs(state.y-p.y)<.56&&flatDist(state,p)<r;}
function hNear(){
  if(!H.cutter&&hWithin(H.tool.position,2.15))return {type:'tool',name:'절단기 줍기'};
  if(hWithin(H.box.position,2.25))return {type:'panel',name:H.power?'분전반 · 전환 완료':'분전반 · 남쪽 복도 소등'};
  if(H.seat.visible&&hWithin(H.seat.position,2.2))return {type:'seat',name:'49번 캠코더 재생'};
  for(const b of gateBoxes){
    if(!b.gate.on||Math.abs(b.y-state.y)>.45)continue;
    const d=(b.s-(b.ax==='x'?state.x:state.z))*b.q,c=b.ax==='x'?state.z:state.x;
    if(d>.05&&d<2.05&&c>b.c0-.18&&c<b.c1+.18){
      const g=b.gate;
      return {type:'gate',g,name:g.kind==='shutter'?'셔터 올리기 · 큰 소음':g.kind==='lock'?H.cutter?'사슬 절단 · 2초':'사슬 · 절단기 필요':H.power?'계단 전원 연결':'정전 · 분전반 필요'};
    }
  }
}
function hInteract(){
  const a=hNear();if(!a)return false;
  if(H.work)return true;
  if(a.type==='tool'){
    H.tool.visible=false;H.cutter=true;beepGame(510,.12);showGameMessage('절단기 획득 · 사슬 앞에서 조사한 뒤 2초간 멈추세요.');
  }else if(a.type==='panel'){
    if(H.power){showGameMessage('계단에 전원이 들어옵니다. 정전 표지 앞에서 조사하세요.');return true;}
    H.power=true;H.lamp.material.color.set(0x62f7bd);H.switch.rotation.x=.65;
    scratchSound(.18,.18);showGameMessage('4층 남쪽 복도 전력을 계단으로 돌렸다. 정전 표지 앞에서 조사하세요.');
  }else if(a.type==='seat'){
    H.replay=3.8;chairSound(.085,.35,0);
  }else{
    const g=a.g;
    if(g.kind==='lock'&&!H.cutter||g.kind==='dark'&&!H.power)showGameMessage(hNeed(g));
    else if(g.kind==='lock'){H.work={g,t:0,x:state.x,z:state.z};scratchSound(.1,.2);}
    else hOpen(g);
  }
  return true;
}
function hDevices(dt,it){
  const a=hNear();
  if(H.work){
    const w=H.work;
    if(a?.g!==w.g||flatDist(w,state)>.2){H.work=null;showGameMessage('이동해서 절단을 멈췄습니다.',1300);}
    else if((w.t+=dt)>=2){H.work=null;hOpen(w.g);return;}
  }
  if(!it&&a){$('gamePrompt').style.display='block';setText('gamePrompt',H.work?'절단 중 '+Math.floor(50*H.work.t)+'%':a.name+(isTouch()?' · 조사':' (E)'));}
  const dim=H.power && Math.abs(state.y-FY(4))<1.2 && state.z>-17 && state.x>35;
  if(H.dim!==dim){
    H.dim=dim;hemi.intensity=RULES.ambient*(dim?.38:1);
    for(const m of lamps)m.color.copy(m.userData.glow).multiplyScalar((m.userData.sign?.22:.12)*(dim?.34:1));
  }
  H.tool.visible=!H.cutter&&hWithin(H.tool.position,26);
  H.box.visible=hWithin(H.box.position,30);
}

// H1. Sound travels vertically, the listener travels over the actual navigation mesh.
const hHome=()=>({x:68,y:FY(4),z:-8.68});
function hReset(){
  H.walker={...hHome(),floors:new Set([4]),to:null,slip:null,stuck:0,think:0,mode:'patrol',dir:1,
    beat:0,wait:0,grace:2,aim:null,warn:0,total:0};
  for(const m of H.marks){m.visible=false;m.life=0;}
  H.work=null;H.clang=0;H.replay=0;H.frames=[];H.warned=false;H.fx=0;
  $('hReplay').hidden=true;$('hFx').style.boxShadow='';
}
function hThud(p,vol,high=112){
  const a=audio;if(!a||a.state!=='running')return;
  const osc=a.createOscillator(),env=a.createGain(),t=a.currentTime;
  osc.frequency.setValueAtTime(high,t);osc.frequency.exponentialRampToValueAtTime(38,t+.16);
  env.gain.setValueAtTime(.001,t);env.gain.linearRampToValueAtTime(vol,t+.013);
  env.gain.exponentialRampToValueAtTime(.0001,t+.27);osc.connect(env);
  if(a.createStereoPanner){
    const pan=a.createStereoPanner();pan.pan.value=-Math.sin(turnTo(p))*.82;
    env.connect(pan);pan.connect(a.destination);
  }else env.connect(a.destination);
  osc.start(t);osc.stop(t+.29);
}
function hListen(dt,run){
  const w=H.walker,d=flatDist(w,state),dy=w.y-state.y;
  const south=state.z>-16.5&&state.z<-5.2&&state.x>37&&state.x<148;
  const on3=south&&Math.abs(state.y-FY(3))<.48,on4=south&&Math.abs(state.y-FY(4))<.48;
  const c=ghosts[0],rush=c.mode==='chasing'&&flatDist(c,state)<16&&Math.abs(c.y-state.y)<5;
  const near=on3||on4, loud=H.clang>0, heard=near&&(loud&&d<55||run&&d<12||motion.v>.12&&d<1.5&&Math.abs(dy)<.6);
  const warn=on3?'위층에서 발소리 · 걸으세요':'젖은 발자국 · 멈추세요';
  w.grace=Math.max(0,w.grace-dt);H.clang=Math.max(0,H.clang-dt);
  if(near&&!H.warned&&d<23){H.warned=true;w.grace=Math.max(w.grace,1.35);}
  if(!near||rush){H.warned=false;signals.delete('steps');}
  if(!near)signals.delete('loud');
  const chase=()=>{w.mode='hunt';w.wait=0;w.to=null;w.think=0;};
  if(!rush&&heard&&w.grace<=0){
    if(w.mode!=='hunt'&&w.mode!=='warning'){
      w.mode='warning';w.warn=.85;hThud(w,.21);
    }
    w.aim={x:state.x,y:state.y,z:state.z};w.wait=0;
  }
  if(rush&&w.mode!=='patrol'&&w.mode!=='return'){w.mode='return';w.to=null;w.grace=1.6;}
  if(w.mode==='warning'&&(w.warn-=dt)<=0)chase();
  if(!rush&&near&&(d<21||w.mode==='hunt'||w.mode==='warning')){
    const warnText=w.mode==='warning'?'소리를 들켰다 · 멈추세요':w.mode==='hunt'?
      (dy>1?'계단을 내려온다 · 멈추세요':'가만히 있으면 지나간다'):warn;
    signal('steps','sound',warnText,450,4);
    if(run||w.mode==='warning')H.fx=.3;
  }
  H.fx=Math.max(0,H.fx-dt);
  $('hFx').style.boxShadow=H.fx?'inset 0 0 55px rgba(126,187,204,'+H.fx+')':'';
  const px=w.x,pz=w.z;
  if(w.mode==='patrol'){
    if(w.x>=110)w.dir=-1;if(w.x<=60)w.dir=1;
    const q=ghostStep(w,w.dir*dt*1.5,0);
    if(Math.abs(q.x-w.x)<dt*.5)w.dir*=-1;
    w.x=q.x;w.z=q.z;w.y=q.y;
  }else if(w.mode==='hunt'||w.mode==='return'){
    const hunt=w.mode==='hunt',target=hunt?w.aim:hHome();
    if(flatDist(w,target)>.28||Math.abs(target.y-w.y)>.3){
      if(nav.done||straight(w,target))walkGhost(w,(hunt?7:3.2)*dt,dt,target);
    }else if(!hunt){w.mode='patrol';w.dir=1;w.to=null;w.slip=null;}
    else if((w.wait+=dt)>2){w.mode='return';w.to=null;w.grace=1.4;}
    // Standing still always works, including at a wall and during a chase handoff.
    if(hunt&&!rush&&near&&w.grace<=0&&motion.v>.12&&Math.abs(w.y-state.y)<.62&&flatDist(w,state)<.83&&clearLine(chestOf(w),eyeOf()))
      loseGame({T:{lost:{any:'젖은 발자국이 걸음 소리를 들었습니다. 벽 쪽에서 멈추고 발자국이 멀어질 때까지 기다리세요.'}}});
  }
  w.beat-=Math.hypot(w.x-px,w.z-pz);
  if(w.beat<0){
    w.beat=w.mode==='hunt'?1.23:.77;
    const m=H.marks[w.total++%H.marks.length],angle=Math.atan2(w.x-px,w.z-pz);
    m.position.set(w.x+(w.total%2?.1:-.1)*Math.cos(angle),w.y+.026,w.z-(w.total%2?.1:-.1)*Math.sin(angle));
    m.rotation.y=angle;m.life=3.4;
    if(d<23&&Math.abs(dy)<5&&!rush)hThud(w,(.035+.2*(1-d/23))*(Math.abs(dy)>2?.54:1),Math.abs(dy)>2?81:124);
  }
  for(const m of H.marks){
    m.life-=dt;m.visible=m.life>0&&Math.abs(state.y-m.position.y)<2.1;
    if(m.visible)m.children[0].material.opacity=.89*Math.min(1,m.life);
  }
}

// H2. The silhouette runs along the glazing and across the atrium.
function hCompanion(dt){
  const o=H.other,f=nearFloor(state.y);
  const glass=f===2&&state.x<-7.2&&state.x>-27.4&&Math.abs(state.z+10.8)<1.7;
  const rail=f<=4&&state.y>=0&&state.x>59&&state.x<110&&state.z>-15.9&&state.z<-4;
  o.visible=(glass||rail)&&H.time>H.gone;
  if(!o.visible){H.gaze=0;return;}
  const ahead=gameState.hasKey?1:-1;
  const x=glass?Math.min(-7.8,Math.max(-26.6,state.x+ahead*2.7)):Math.min(109,Math.max(60,state.x+ahead*3.4));
  const far=state.z<-11.6;
  o.position.set(x,glass?FY(2)+.36:FY(far||f===4?Math.max(1,f-1):f+1),glass?-12.38:far?-9.5:-13.65);
  o.scale.setScalar(glass?.82:1);o.rotation.y=far&&!glass?Math.PI:0;
  const swing=Math.sin(state.x*3)*.32;H.legs[0].rotation.x=swing;H.legs[1].rotation.x=-swing;
  const look=Math.abs(turnTo(o.position))<.29&&Math.abs(Math.atan2(o.position.y+1.25-state.y-EYE,flatDist(o.position,state))-state.pitch)<.44;
  H.gaze=look?H.gaze+dt:0;
  if(H.gaze>=3){H.gone=H.time+6;o.visible=false;H.gaze=0;}
}
// The miniature LCD replays sampled player coordinates only. No camera API.
function hCamera(dt){
  const room=inBox(state,5,KEY_ROOM.box);
  if(room&&!gameState.hasKey&&H.frames.length<80&&H.time>=H.sample){
    H.frames.push([state.x,state.z,state.yaw]);H.sample=H.time+.125;
  }
  H.seat.visible=gameState.hasKey&&room;
  if(!room)signals.delete('seat');
  if(H.seat.visible&&!H.noticed){
    signal('seat','eye','맨 뒤에 49번 책상이 있다',3150,2);H.noticed=true;
  }
  const panel=$('hReplay');
  H.replay=room?Math.max(0,H.replay-dt):0;panel.hidden=H.replay<=0;
  if(panel.hidden)return;
  const ctx=panel.querySelector('canvas').getContext('2d');
  const k=1-H.replay/3.8,p=H.frames[Math.floor(k*H.frames.length)]||[19.3,-12.6,0];
  ctx.fillStyle='#354541';ctx.fillRect(0,0,360,204);ctx.fillStyle='#95afa2';
  ctx.fillRect(72,12,216,74);ctx.fillStyle='#172122';ctx.fillRect(121,29,112,58);
  for(let j=0;j<6;j++)for(let i=0;i<4;i++){
    const w=27+j*5,x=180+(i-1.5)*(w+22),y=86+j*j*4;
    ctx.fillStyle='#52665b';ctx.fillRect(x-w/2,y,w,w*.36);
    ctx.fillStyle='#bacabc';ctx.fillRect(x-w/2,y,w,3);
  }
  const z=Math.max(.52,1-(p[0]-19)*.058),x=180+(p[1]+17)*24*z,y=98-20*(1-z);
  ctx.fillStyle='#101818';ctx.beginPath();ctx.arc(x,y-18*z,11*z,0,Math.PI*2);ctx.fill();
  ctx.fillRect(x-15*z,y-10*z,30*z,65*z);ctx.fillStyle='#b0c1ae';ctx.fillRect(x+Math.cos(p[2])*13*z,y,5,4);
  ctx.fillStyle='#17231f55';for(let i=0;i<204;i+=4)ctx.fillRect(0,i,360,1);
  ctx.fillStyle='#f6b794';ctx.font='14px monospace';ctx.fillText('● PLAY  49    '+k.toFixed(2),10,19);
}

const hEvents=[
 // id, floor, emitter, trigger distance, subtitle, rhythm (seconds), timbre
 ['card',1,102.6,1.6,7,'밖에서 학생증을 찍는 소리',[0,.55,1.28],'card'],
 ['clock',1,83,-8.5,6,'벽시계가 거꾸로 간다',[0,.42,.84,1.26],'tick'],
 ['can',1,65,-8.5,6,'자판기 안에서 캔이 굴러간다',[0,.28,.46,.59],'metal'],
 ['bell',2,74,-8.4,6,'빈 강의실의 종소리',[0,.85],'bell'],
 ['steps',2,28,-10.8,6,'내가 멈춰도 두 걸음 더',[0,.5],'step'],
 ['tube',2,-10,-10.8,4,'유리 너머에서 세 번 두드린다',[0,.27,.9],'knock'],
 ['pages',2,-24,-10.8,4,'프린터가 빈 종이를 뱉는다',[0,.31,.62],'paper'],
 ['water',3,3.8,-24,5,'세면대 물이 저절로 흐른다',[0,.8],'water'],
 ['switch',3,3.8,-51,6,'복도 끝에서 스위치가 꺼진다',[0,.42,.84],'tick'],
 ['handle',3,3.8,-100,5,'문 너머에서 손잡이를 돌린다',[0,.66],'metal'],
 ['desk',4,86,-8.6,6,'빈 강의실에서 책상을 민다',[0,.9],'chair'],
 ['phone',4,31,-10.8,6,'닫힌 문 안에서 휴대폰 진동',[0,.52,1.04],'buzz'],
 ['locker',4,4,-16,5,'사물함이 차례로 닫힌다',[0,.42,.72],'knock'],
 ['paper',5,11,-10.8,4,'쪽지가 바람을 거슬러 간다',[0,.21,.64],'paper'],
 ['chalk',5,25,-18,5,'칠판에서 분필이 긁힌다',[0,.45,1.14],'chalk']
];
function hAtmos(dt){
  H.cooldown-=dt;
  const hazard=ghosts.some(g=>['lure','hunt','chasing'].includes(g.mode)&&Math.abs(g.y-state.y)<3&&flatDist(g,state)<14)||H.walker.mode==='hunt';
  if(!H.event&&H.cooldown<=0&&!hazard){
    const e=hEvents.find(([id,f,x,z,r])=>!H.log.includes(id)&&hWithin({x,y:FY(f),z},r)&&(id!=='steps'||motion.v<=.12));
    if(e){H.log.push(e[0]);H.event={e,t:0,j:0};signal('ambient','sound',e[5],2450,0);}
  }
  if(!H.event)return;
  const ev=H.event,[id,,x,z,,,seq,kind]=ev.e;ev.t+=dt;
  const u=ev.t;
  if(id==='clock')H.hand.rotation.z=u*6;
  if(id==='paper'||id==='pages'){
    const o=H.paper;o.visible=u<2.5;o.position.set(x+(u-1)*1.2,FY(ev.e[1])+.12+.7*Math.sin(u*1.2),z);
    o.rotation.set(u*3,u*1.5,.4);
  }
  if(id==='switch')H.strip.visible=u<.9;
  if(ev.j<seq.length&&u>=seq[ev.j] ){
    const n=++ev.j;
    if(!hazard)switch(kind){
      case 'card':beepGame(n===3?167:790,.09);break;
      case 'bell':beepGame(560,.34);break;
      case 'chair':chairSound(.14,.72,-.5);break;
      case 'chalk':chairSound(.078,.28,.65);break;
      case 'buzz':hThud({x,z},.1,55);scratchSound(.042,.31);break;
      case 'water':scratchSound(.068,.95);break;
      case 'paper':scratchSound(.08,.2);break;
      case 'tick':scratchSound(.09,.043);break;
      case 'metal':scratchSound(.12,.09);hThud({x,z},.08,235/n);break;
      case 'knock':hThud({x,z},.17,172);break;
      case 'step':hThud({x:state.x+Math.sin(state.yaw),z:state.z+Math.cos(state.yaw)},.14);break;
    }
  }
  if(u>2.6){H.event=null;H.cooldown=3.5;}
}
function hSetup(){
  H.opened=[];H.sample=0;H.gone=0;H.gaze=0;H.clang=0;
  CLUES[1].text='위층은 네 발소리를 듣는다. 멈춰라. 5층은 남서 계단, 또는 셔터를 열어라.';
  GHOST_TYPES.ceiling.speed=4.55;
  const steel=hPaint(0x5b6969),dark=hPaint(0x282d31),red=hFlat(0xc15432),ivory=hFlat(0xc9c9ad),wood=hPaint(0xc6986c);
  const tool=H.tool=hNode(scene,-14.3,FY(2),-9.53);
  hBox(tool,0,.84,0,.52,.85,.1,hPaint(0x202625));
  hBox(tool,0,.81,.057,.465,.595,.009,hFlat(0x17201e));
  hBox(tool,0,.922,.117,.09,.08,.015,steel);
  hLabel(tool,0,.476,.058,.34,.07,'BOLT CUTTER','#34342e');
  for(const s of [-1,1]){
    hBox(tool,s*.075,.75,.08,.048,.47,.05,red).rotation.z=s*.27;
    hBox(tool,s*.04,1.03,.08,.054,.14,.065,ivory).rotation.z=-s*.3;
  }
  hLabel(tool,0,1.19,.08,.42,.11,'절 단 기','#81331f');tool.rotation.y=Math.PI;
  const panel=H.box=hNode(scene,68,FY(4),-7.49);panel.rotation.y=Math.PI;
  hBox(panel,0,1.35,0,.71,.99,.19,dark);
  hBox(panel,0,1.35,.092,.68,.95,.026,hPaint(0x354040));
  for(const x of [-.307,.307])for(const y of [.91,1.78])hBox(panel,x,y,.11,.025,.025,.01,dark);
  for(let i=0;i<4;i++)hBox(panel,0,.93+i*.034,.11,.42,.012,.01,dark);
  hLabel(panel,0,1.68,.11,.56,.14,'계단 분전반','#493922','#ffdc87');
  hBox(panel,0,1.28,.111,.46,.35,.04,hFlat(0x181d1d));
  hLabel(panel,-.12,1.38,.14,.17,.05,'MAIN','#183333');
  hLabel(panel,-.12,1.18,.14,.17,.05,'4F → S','#883c2e');
  for(let k=0;k<7;k++)hBox(panel,.08,1.23+k*.012,.213,.09,.004,.005,dark);
  hBox(panel,.08,1.28,.139,.145,.29,.012,steel);
  H.lamp=hBox(panel,-.125,1.28,.14,.05,.05,.03,hFlat(0xff6133));
  H.switch=hBox(panel,.08,1.28,.167,.11,.24,.08,ivory);H.switch.rotation.x=-.6;
  const seat=H.seat=hNode(scene,19.16,FY(5),-20.15);seat.visible=false;
  hBox(seat,0,.76,0,.5,.055,.8,wood);
  for(const x of [-.19,.19])for(const z of [-.32,.32])hBox(seat,x,.38,z,.032,.74,.032,steel);
  hBox(seat,-.43,.42,0,.42,.055,.44,wood);hBox(seat,-.61,.68,0,.06,.52,.44,wood);
  for(const z of [-.17,.17])hBox(seat,-.44,.2,z,.045,.4,.045,steel);
  hBox(seat,0,.88,0,.28,.18,.18,hPaint(0x1a1f22));
  hBox(seat,0,.88,.102,.2,.114,.025,hFlat(0x233439));hLabel(seat,0,.88,.12,.18,.054,'● REC','#233439','#cfebdd');
  hBox(seat,.178,.88,0,.026,.11,.11,hFlat(0x0f1719));
  hBox(seat,-.115,.99,0,.13,.045,.1,dark);
  hBox(seat,.14,.88,0,.078,.13,.12,steel);
  hBox(seat,.185,.89,.04,.024,.026,.021,hFlat(0xff4433));
  hLabel(seat,0,.66,.406,.47,.14,'49  •  REC','#771e1c');
  const o=H.other=hNode(scene);o.visible=false;
  const ink=hFlat(0x101614);
  hBox(o,0,1.2,0,.42,.73,.22,ink);
  const head=new Mesh(new SphereGeometry(.164,10,10),ink);o.add(head);head.position.y=1.71;head.scale.y=1.22;
  H.legs=[-1,1].map(s=>{hBox(o,.246*s,1.14,0,.085,.76,.09,ink);return hBox(o,s*.11,.48,0,.14,.94,.15,ink);});
  hBox(o,0,1.37,.118,.16,.02,.015,hFlat(0xa4bda6));
  for(let i=0;i<12;i++){
    const mark=hNode(scene),wet=new MeshBasicMaterial({color:0x73c4c9,transparent:true,depthWrite:false});
    for(const [z,x,r] of [[.06,.056,.086],[-.087,.045,.046]]){
      const m=new Mesh(new CylinderGeometry(1,1,.007,10),wet);m.scale.set(x,1,r);m.position.z=z;mark.add(m);
    }H.marks.push(mark);
  }
  const clockFace=hNode(scene,83,2,-7.42);clockFace.rotation.y=Math.PI;
  hBox(clockFace,0,0,0,.53,.53,.04,ivory);H.hand=hNode(clockFace,0,0,.032);
  hBox(H.hand,0,.09,0,.021,.21,.015,dark);
  H.strip=hBox(scene,3.8,FY(3)+2.54,-54,1.2,.04,.19,ivory);
  H.paper=hBox(scene,0,0,0,.24,.33,.009,ivory);H.paper.visible=false;
  hReset();
}
function hTick(dt,run,it){
  H.time+=dt;hCamera(dt);hDevices(dt,it);hCompanion(dt);hListen(dt,run);
  if(playing())hAtmos(dt);else {$('hReplay').hidden=true;$('hFx').style.boxShadow='';}
}
