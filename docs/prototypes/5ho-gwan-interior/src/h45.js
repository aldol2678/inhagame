// 05.9 · A local tape records the ascent only. Only illustrated archive entries persist.
const tape45=(()=>{
  const memory='5ho.archive.v1', tags=['전체','잔향','목격','비밀','내 동선'];
  const labels=['닫힌 현관','거꾸로 가는 시계','빈 자판기','종강','두 걸음','세 번의 노크','백지 출력','잠기지 않는 수도','소등 순서','안쪽 손잡이','책상 정렬','부재중','사물함','역풍','마지막 필기'];
  const spots=['중앙 현관 안쪽','중앙 홀 서쪽 벽시계','X자 계단 동쪽','5남 복도 중앙','5남 서쪽에서 잠시 멈추기','연결통로 입구','연결통로 끝','남서 계단 북쪽','5서 복도 남쪽','5서 복도 북쪽 끝','중앙 계단 서쪽','5남 서쪽 복도','남서 계단 앞','532호 서쪽 복도','532호 안'];
  const catalog=hEvents.map(([id,f,x,z,r,text],i)=>({id,f,x,z,y:FY(f)+1.42,cat:1,name:labels[i],hint:spots[i],text}));
  const sightings=[
    ['first',2,'먼저 도착한 나','사범대 연결통로 유리','내가 멈추기도 전에 저쪽이 돌아섰다. 등 뒤의 발소리는 한 박자 늦었다.'],
    ['wet',4,'위층 발소리','5남의 젖은 발자국','내가 뛰면 아래층까지 따라온다. 발을 멈추면 길을 잃는다.'],
    ['lamp',3,'불빛잡이','5서 북쪽 복도','빛을 끄고 멈춰라. 지나갈 때까지.'],
    ['row',5,'마지막 줄','쪽지를 모은 후 532호 뒷줄','저 자리는 비어 있다. 내가 등을 보일 때만.'],
    ['seat',5,'49번 좌석','열쇠를 집은 뒤 창가 맨 뒤','책상 위의 캠코더에는 내가 방에 들어오는 장면이 남아 있다.'],
    ['roof',5,'천장에 밴 것','열쇠를 들고 532호를 나온 뒤','먼지가 먼저 떨어진다. 문을 닫아도 오래 붙잡을 수 없다.'],
    ['echo',0,'복사본','귀환 중 올라온 길에서','소등한 자리도, 뒤돌아본 자리도 같다. 나를 보고 나서야 기록에서 벗어났다.']
  ];
  for(const [id,f,name,hint,text] of sightings)catalog.push({id,f,name,hint,text,cat:2});
  const fragments=[
    [102.6,-8.25,'첫 프레임','현관에서 계단을 향해','문은 안에서 잠겼다. 경비실에는 내가 퇴실했다고 적혀 있었다.'],
    [-21.6,-10.8,'반대편','사범대 연결통로 안쪽','저쪽의 나는 처음 두 번까지 내 흉내를 냈다. 세 번째에는 내가 따라 했다.'],
    [3.8,-81.5,'무음 구간','5서 가운데 계단 북쪽','손전등을 끈 순간부터 내 발소리가 두 줄로 녹음됐다.'],
    [74.2,-8.68,'인계','분전반에서 동쪽으로','복도에 남는 건 사람이 아니다. 매일 같은 자리에서 반복한 동작이다.'],
    [16.1,-10.8,'되감기','532호 앞 서쪽 복도','내가 열쇠를 집는 순간, 현관에서 내 발소리가 다시 시작된다.']
  ];
  fragments.forEach(([x,z,name,hint,text],i)=>catalog.push({id:'memo'+(i+1),cat:3,f:i+1,x,z,y:FY(i+1)+1.48,name,hint,text}));
  const meta=new Map(catalog.map((v,i)=>{v.num=String(i+1).padStart(2,'0');return [v.id,v]}));
  const V={catalog,found:new Map(),frames:[],lens:false,zoom:false,paused:false,sealed:false,cut:0,period:.1,
    tab:0,pending:null,readyAt:0,recordAt:0,target:'',lock:0,until:0,marks:[],nextPing:0,
    copy:null,first:0,glass:0,readOnly:false,play:false};
  const sec=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  const floor=f=>f===B1F?'지하 1층':f?f+'층':'귀환';
  function restore(){
    try{
      for(const m of catalog){
        let row;
        try{row=JSON.parse(localStorage.getItem(memory+'.'+m.id)||'null');}catch{continue;}
        if(row&&Number.isFinite(row.at)&&Number.isInteger(row.f)&&row.f>=1&&row.f<=B1F){
          const src=typeof row.src==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(row.src)&&row.src.length<100000?row.src:'';
          V.found.set(m.id,{at:row.at,f:row.f,src});
        }
      }
      if(!window.localStorage)V.readOnly=true;
    }catch{V.readOnly=true;}
    count();
  }
  function count(){
    setText('vCount',String(V.found.size));setText('vTotal',V.found.size+' / '+catalog.length);
  }
  // Position samples can be decimated in long sessions. Action anchors and
  // checkpoint boundaries must never join a failed run to its respawn.
  function sample(action='',run=false){
    if(V.sealed||V.paused||(!action&&H.time+1e-6<V.recordAt))return;
    const a=V.frames,prev=a.at(-1);
    if(a.length>=18000){
      V.frames=a.filter((p,i)=>!(i%2)||p.action||p.cut!==a[i-1]?.cut||i===a.length-1);
      if(V.frames.length>16000)V.frames=V.frames.filter((p,i)=>!(i%2)||i===a.length-1);
      V.period=Math.min(.4,V.period*1.5);
    }
    if(prev&&Math.hypot(state.x-prev.x,state.y-prev.y,state.z-prev.z)>1.2+7*(H.time-prev.t))V.cut++;
    V.frames.push({x:state.x,y:state.y,z:state.z,yaw:state.yaw,pitch:state.pitch,t:H.time,
      light:flashOn,run:!!run,v:motion.v,action,cut:V.cut});
    V.recordAt=H.time+V.period;
  }
  function at(t){
    const a=V.frames;if(!a.length)return null;
    let l=0,r=a.length;
    while(l+1<r){const m=(l+r)>>1;if(a[m].t<=t)l=m;else r=m;}
    const p=a[l],q=a[l+1];
    if(!q||p.cut!==q.cut)return {...p,index:l};
    const k=Math.max(0,Math.min(1,(t-p.t)/Math.max(.0001,q.t-p.t))),d=q.yaw-p.yaw;
    return {...p,x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k,z:p.z+(q.z-p.z)*k,
      yaw:p.yaw+Math.atan2(Math.sin(d),Math.cos(d))*k,pitch:p.pitch+(q.pitch-p.pitch)*k,index:l};
  }
  function begin(){
    sample('입실');document.body.classList.add('vRunning');
  }
  function seal(){sample('열쇠');V.sealed=true;V.first=0;}
  function retry(){
    V.cut++;V.readyAt=H.time+.6;V.copy=null;V.actor.visible=false;V.first=V.glass=0;V.anchor=null;
    if(!V.sealed)sample('이어서 하기');
  }
  function end(){
    if(V.lens)lens(false);
    document.body.classList.remove('vPlaying');V.pending=null;
    setText('vEndBook','도감 열기　'+V.found.size+' / '+catalog.length);
  }
  function model(){
    const root=hNode(scene),coat=hFlat(0x172221),mat=hFlat(0x090f10),skin=hFlat(0xaaa891);
    const rim=hFlat(0x7e958c),led=hFlat(0xff593e),light=hFlat(0xffecc1);
    const round=new SphereGeometry(1,14,10);
    const oval=(parent,x,y,z,sx,sy,sz,mat)=>{
      const m=new Mesh(round,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
    };
    oval(root,0,1.19,0,.24,.325,.163,coat);
    hBox(root,0,1.055,0,.392,.45,.248,coat);
    hBox(root,0,1.13,-.161,.012,.5,.01,mat);
    for(const side of [-1,1]){
      hBox(root,side*.135,1.26,-.135,.046,.36,.035,mat).rotation.z=-side*.14;
      hBox(root,side*.086,1.325,-.158,.009,.16,.012,rim).rotation.z=side*.13;
    }
    hBox(root,0,1.15,.185,.346,.43,.18,mat);
    hBox(root,0,1.23,.285,.29,.024,.014,rim);
    hBox(root,0,1.08,.283,.23,.133,.018,coat);
    const hood=hNode(root,0,1.55,-.02);
    oval(hood,0,.026,.008,.163,.221,.168,mat);
    oval(hood,0,-.002,-.109,.111,.14,.065,skin);
    oval(hood,0,.06,-.125,.136,.102,.085,mat);
    for(const side of [-1,1]){
      oval(hood,.104*side,-.042,-.12,.029,.139,.035,mat).rotation.z=side*.12;
    }
    for(let i=0;i<4;i++){
      const strip=hBox(hood,-.041+.025*i,-.004-.029*i,-.177,.194-.017*i,.012,.008,i%2?skin:mat);
      strip.rotation.z=.031;
    }
    const legs=[],arms=[];
    for(const side of [-1,1]){
      const leg=hNode(root,side*.109,.89,0);legs.push(leg);
      hBox(leg,0,-.424,0,.134,.828,.155,mat);
      oval(leg,0,-.19,0,.094,.298,.094,mat);
      hBox(leg,0,-.837,-.055,.153,.102,.255,coat);
      const arm=hNode(root,side*.24,1.36,0);arms.push(arm);
      oval(arm,0,-.186,0,.077,.285,.082,coat);
      hBox(arm,0,-.409,-.105,.104,.112,.286,coat);
      hBox(arm,0,-.398,-.262,.082,.094,.081,skin);
    }
    const cam=hNode(arms[1],0,-.32,-.296);
    hBox(cam,0,0,0,.17,.13,.258,mat);
    hBox(cam,0,0,-.129,.161,.108,.009,coat);hBox(cam,.054,.03,-.134,.025,.023,.012,led);
    const lamp=hBox(cam,-.018,0,-.134,.068,.066,.02,light);
    const cv=document.createElement('canvas');cv.width=cv.height=96;const ctx=cv.getContext('2d');
    const grad=ctx.createRadialGradient(48,48,1,48,48,46);grad.addColorStop(0,'#ffe0a7aa');grad.addColorStop(1,'#ffdb9a00');ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
    const pool=new Mesh(new BoxGeometry(1.02,.003,1.67),new MeshBasicMaterial({map:new CanvasTexture(cv),transparent:true,depthWrite:false}));
    root.add(pool);pool.position.set(.21,.03,-1.25);
    root.visible=false;
    root.pose=(p,t)=>{
      root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw;
      const stride=Math.sin(t*(p.run?13:8))*Math.min(.58,p.v*.1);
      legs[0].rotation.x=stride;legs[1].rotation.x=-stride;arms[0].rotation.x=-stride;
      hood.rotation.z=p.mode==='tape'?0:.31;
      hood.rotation.x=p.pitch*.52-.08;
      arms[1].rotation.x=(p.mode==='tape'?.66:1.2)+p.pitch*.4;
      cam.rotation.x=-arms[1].rotation.x+p.pitch;lamp.visible=pool.visible=p.light;
    };return root;
  }
  // The figure in the glass briefly breaks synchrony before the sound behind us.
  function glass(dt){
    const inside=hWithin({x:-17.3,z:-10.8,y:FY(2)},10.1)&&state.x<-7.25&&Math.abs(state.z+10.8)<1.68;
    if(!inside){V.first=V.glass=0;V.anchor=null;V.tag.visible=V.led.visible=false;return;}
    V.first+=dt;
    const o=H.other;if(!o.visible&&V.glass!==1)return;
    const k=V.first;
    if(k<1.05){
      V.anchor=o.position.x;V.tag.visible=flashOn;V.led.visible=flashOn;
      o.rotation.y=.27*Math.sin(state.yaw);
    }else if(k<3.85){
      o.position.x=V.anchor??o.position.x;
      o.rotation.y=Math.min(1,(k-1.05)*2.1)*1.77;
      H.legs.forEach(l=>l.rotation.x=0);V.tag.visible=k<2.05;V.led.visible=k<2.05;
      if(k>1.85&&V.glass===0){V.glass=1;signal('early','eye','유리 속 내가 먼저 돌아섰다',1700,2);}
      if(k>2.32){
        const t=k-2.32;o.position.x=Math.max(-26.75,o.position.x-4.5*t);
        H.legs.forEach((l,i)=>l.rotation.x=Math.sin(t*15+i*Math.PI)*.63);
      }
    }
    if((k>=3.85||!o.visible)&&V.glass===1){
      V.glass=2;H.gone=Math.max(H.gone,H.time+3);o.visible=false;
      signal('early','sound','내 뒤에서 발걸음이 멎었다',1850,2);
      hThud({x:state.x+Math.sin(state.yaw),z:state.z+Math.cos(state.yaw)},.22,115);
    }
  }
  function echo(dt){
    const actor=V.actor;
    if(!V.sealed||H.time<V.readyAt||!V.frames.length||!V.copy&&inBox(state,5,KEY_ROOM.box))return;
    const w=V.copy??={mode:'tape',t:0,notice:0,index:-1,cut:-1,fade:0,step:0,grace:0,
      to:null,slip:null,stuck:0,think:0,floors:new Set(),light:true,yaw:0};
    if(w.mode==='done'){actor.visible=false;return;}
    w.t+=dt;const p=at(w.t);
    if(w.mode==='tape'){
      if(w.cut!==p.cut){w.fade=.42;w.cut=p.cut;}
      w.fade-=dt;
      for(let j=w.index+1;j<=p.index;j++){
        const a=V.frames[j];
        if(a.action){w.action=a.action;w.until=w.t+1.25;}
      }
      w.index=p.index;Object.assign(w,{x:p.x,y:p.y,z:p.z,v:p.v,run:p.run,light:p.light,yaw:p.yaw,pitch:p.pitch});
      if(w.t>V.frames.at(-1).t+1.6)w.mode='done';
    }
    const d=flatDist(state,w),dy=Math.abs(w.y-state.y);
    actor.visible=w.fade<=0&&w.mode!=='done'&&dy<4.1&&d<29;
    if(!actor.visible){w.notice=0;if(w.mode!=='tape')w.mode='done';return;}
    const visible=dy<.72&&d<12&&clearLine(eyeOf(),chestOf(w));
    const press=ghosts.some(g=>['lure','hunt','falling','chasing'].includes(g.mode)&&flatDist(g,state)<12&&Math.abs(g.y-state.y)<3)||['hunt','warning'].includes(H.walker.mode);
    if(visible&&w.mode==='tape'){
      if(!w.sighted&&d<10){
        w.sighted=true;signal('arrival','eye','저 캠코더, 내 것과 똑같다',1550,2);
      }
      if(w.until>w.t)signal('trace','eye','복사본 · '+w.action,650,2);
      if(d<8&&Math.abs(turnTo(w))<Math.min(.75,Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect))&&Math.abs(state.pitch-Math.atan2(w.y+1.3-state.y-EYE,d))<.6)w.notice+=dt;else w.notice=0;
      if(w.notice>=.45&&!press){
        w.mode='turn';w.grace=1.7;
        signal('trace','eye','기록이 어긋났다 · 빛을 끄거나 촬영',2100,4);hThud(w,.18,71);
      }
    }
    if(!visible)w.notice=0;
    if(w.mode==='turn'||w.mode==='follow'){
      w.yaw=Math.atan2(w.x-state.x,w.z-state.z);w.light=false;w.pitch=0;w.grace-=dt;
      if(!flashOn||press||dy>.85||d>14||w.grace< -6){
        w.mode='done';actor.visible=false;signal('trace','eye','복사본이 사라졌다',1300,1);return;
      }
      if(w.grace<=0){
        w.mode='follow';w.v=3.1;
        if(visible&&d<.92){
          survival.battery=Math.max(0,survival.battery-8);
          if(!survival.battery)setFlash(false);
          w.mode='done';actor.visible=false;showGameMessage('복사본이 전력을 빼앗았다. 다음엔 불을 끄세요.',2400);return;
        }
        if(nav.done||straight(w,state))walkGhost(w,dt*w.v,dt,state);
      }else w.v=0;
    }
    w.step-=dt*w.v;
    if(w.step<0){w.step=1.12;if(d<12)hThud(w,.095,92);}
    actor.pose(w,w.t);
  }
  // A physical trace is visible through the lens only. World depth and the
  // collision grid both have to agree before a shot is accepted.
  function mark(m){
    const cv=document.createElement('canvas');cv.width=cv.height=144;
    const c=cv.getContext('2d'),secret=m.cat===3;
    c.strokeStyle=c.fillStyle=secret?'#ffe099':'#b0ffdf';c.lineWidth=4;
    c.translate(72,72);
    c.fillStyle=secret?'#2e2318cd':'#0a251ed9';c.beginPath();c.arc(0,0,55,0,Math.PI*2);c.fill();c.fillStyle=c.strokeStyle;
    c.beginPath();c.arc(0,0,50,0,Math.PI*2);c.stroke();
    for(let i=0;i<4;i++){c.rotate(Math.PI/2);c.fillRect(-2,-64,4,18);}
    if(secret){
      c.strokeRect(-17,-23,34,46);
      for(let i=-12;i<19;i+=10)c.fillRect(-10,i,i>7?13:20,4);
    }else for(let i=-3;i<=3;i++){const h=8+Math.abs(Math.cos(i*1.25))*31;c.fillRect(i*8-2,-h/2,4,h);}
    const map=new CanvasTexture(cv);map.colorSpace=SRGBColorSpace;
    const spr=new Sprite(new SpriteMaterial({map,transparent:true,depthWrite:false,fog:false}));
    spr.visible=false;spr.scale.set(.5,.5,1);spr.position.set(m.x,m.y,m.z);scene.add(spr);
    V.marks.push({m,spr});
  }
  function lens(on){
    V.lens=on;V.zoom=false;V.lock=0;V.until=0;V.target='';V.pending=null;
    $('vFinder').hidden=!on;document.body.classList.toggle('vScanning',on);
    $('vLens').setAttribute('aria-pressed',String(on));$('vLens').classList.toggle('active',on);
    if(on){hideInfo();while(mapMode)toggleMap();}else for(const a of V.marks)a.spr.visible=false;
    if(camera){camera.fov=68;camera.updateProjectionMatrix();}
    setText('vZoom','1.0×');
  }
  function zoom(){
    if(!V.lens||V.paused)return;
    V.zoom=!V.zoom;camera.fov=V.zoom?42:68;camera.updateProjectionMatrix();
    setText('vZoom',V.zoom?'1.7×':'1.0×');
  }
  function scan(dt){
    if(!V.lens)return;
    const half=camera.fov*Math.PI/360;
    const wide=Math.atan(Math.tan(half)*camera.aspect);
    let best=null,near=null;
    const add=(m,p,max=13)=>{
      const d=flatDist(p,state);
      if(d>max||d<.26||Math.abs(p.y-state.y-EYE)>3.2||!clearLine(eyeOf(),p))return;
      const dx=turnTo(p),dy=Math.atan2(p.y-state.y-EYE,d)-state.pitch;
      const dev=Math.hypot(dx/wide,dy/half);
      const test={m,p,d,dx,dy,dev};
      if(!V.found.has(m.id)&&(!near||dev<near.dev))near=test;
      if(Math.abs(dx)>Math.min(.29,wide*.45)||Math.abs(dy)>Math.min(.31,half*.45))return;
      const rank=dev+(m.id==='echo'?-5:V.found.has(m.id)?4:m.cat===2?-1:0);
      if(!best||rank<best.rank)best={...test,rank};
    };
    for(const {m,spr} of V.marks){
      spr.visible=(m.cat===3||H.log.includes(m.id))&&hWithin({x:m.x,z:m.z,y:FY(m.f)},13);
      if(!spr.visible)continue;
      spr.material.opacity=V.found.has(m.id)?.28:.94;
      add(m,m);
    }
    const subject=(id,o,y=1.25)=>add(meta.get(id),{x:o.x,z:o.z,y:o.y+y},16);
    if(H.other.visible&&V.first>0)subject('first',H.other.position,1.13);
    if(H.seat.visible)subject('seat',H.seat.position,.87);
    if(V.actor.visible)subject('echo',V.actor.position);
    for(const m of H.marks)if(m.visible)subject('wet',m.position,.04);
    for(const g of ghosts)if(g.mode!=='idle'&&g.looks[g.look]?.obj?.visible){
      const id={ceiling:'roof',lastrow:'row',lampman:'lamp'}[g.T.brain];
      if(id)subject(id,g,id==='roof'&&g.mode!=='chasing'?2.04:g.mode==='sit'?.89:1.22);
    }
    if(V.until>H.time&&best?.m.id!=='echo')return;
    const m=best?.m;
    if(V.target!==m?.id){V.lock=0;V.target=m?.id;}
    let msg='천천히 주변을 비추세요';
    if(m&&m.id!=='echo'&&V.found.has(m.id))msg='✓ '+m.name;
    else if(m){
      V.lock+=dt;
      msg=(m.cat===3?'비밀 기록':m.cat===1?'소리의 잔향':'목격 대상')+'　'+Math.min(100,Math.floor(V.lock/.55*100))+'%';
      if(V.lock>=.55&&!V.pending)V.pending=m;
    }else if(near){
      const t=Math.abs(near.dy/half)>Math.abs(near.dx/wide)?(near.dy>0?'위를 보세요 ↑':'아래를 보세요 ↓'):Math.abs(near.dx)>2.55?'뒤를 보세요 ↶':near.dx>0?'← 왼쪽':'오른쪽 →';
      msg=t+'　'+Math.round(near.d)+'m';
    }
    $('vAim').classList.toggle('locked',!!m);$('vProgress').value=V.lock/.55;setText('vRead',msg);
  }
  function afterRender(){
    const m=V.pending;if(!m)return;V.pending=null;
    if(!playing()||!V.lens||renderer.getContext().isContextLost())return;
    if(m.id==='echo'&&V.copy){
      V.copy.mode='done';V.actor.visible=false;signals.delete('arrival');signals.delete('trace');
      if(V.found.has(m.id)){
        V.until=H.time+1.65;V.lock=0;setText('vRead','✓ 복사본이 사라졌다');return;
      }
    }
    if(V.found.has(m.id))return;
    let src='';
    try{
      const raw=renderer.domElement,W=raw.width,Ht=raw.height;
      const cv=document.createElement('canvas');cv.width=288;cv.height=180;
      const w=Math.min(W,Ht*1.6),h=w/1.6;
      cv.getContext('2d').drawImage(raw,(W-w)/2,(Ht-h)/2,w,h,0,0,288,180);
      src=cv.toDataURL('image/jpeg',.76);
    }catch{/* Restricted canvas: keep the written observation. */}
    const row={at:H.time,f:nearFloor(state.y),src};
    V.found.set(m.id,row);
    try{localStorage.setItem(memory+'.'+m.id,JSON.stringify(row));}
    catch{V.readOnly=true;}
    V.until=H.time+1.65;V.lock=0;$('vProgress').value=0;count();setText('vRead','✓ '+m.name+'　'+V.found.size+'/27');
    scratchSound(.09,.065);beepGame(790,.067);
  }
  const node=(tag,cls,txt)=>{
    const e=document.createElement(tag);e.className=cls;if(txt!==undefined)e.textContent=txt;return e;
  };
  const button=(text,fn,cls='')=>{const b=node('button',cls,text);b.onclick=fn;return b;};
  function tile(m){
    const record=V.found.get(m.id),f=m.f||record?.f;
    const b=button('',()=>detail(m),'vCard'+(record?' vHave':''));
    const photo=node('div','vThumb');
    if(record?.src){const img=node('img','');img.src=record.src;img.alt=m.name;photo.append(img);}
    else photo.append(node('span','vGhost',m.cat===1?'∿':m.cat===2?'◎':'◇'));
    photo.append(node('small','','#'+m.num+'　'+floor(f)));
    b.append(photo,node('b','',record?m.name:'미기록 · '+tags[m.cat]),node('span','',record?'REC  '+sec(record.at):m.hint));
    return b;
  }
  function detail(m){
    V.play=false;
    const item=V.found.get(m.id),b=$('vBody');V.scroll=$('vScroll').scrollTop;
    const box=node('div','vDetail');
    const backButton=button('←　목록',()=>{list(V.tab);$('vScroll').scrollTop=V.scroll;});
    box.append(backButton,node('small','vMeta','#'+m.num+'　/　'+tags[m.cat]+'　/　'+floor(m.f||item?.f)));
    if(item?.src){const img=node('img','');img.src=item.src;img.alt=m.name;box.append(img);}
    box.append(node('h3','',item?m.name:'조사 단서'),node('p','',item?m.text:m.hint+' 부근을 캠코더로 비춰 보세요.'));
    if(item)box.append(node('p','vSub',m.hint+'　·　첫 기록 '+sec(item.at)));
    if(m.cat===3&&catalog.filter(t=>t.cat===3).every(t=>V.found.has(t.id)))
      box.append(node('p','vGold','다섯 장을 겹치면 글자가 남는다. “오늘 먼저 나간 학생의 입실 기록은 내일 아침에 찍힐 예정이다.”'));
    b.replaceChildren(box);$('vScroll').scrollTop=0;backButton.focus();
  }
  function trailMap(parent){
    const cv=node('canvas','vTrace');cv.width=700;cv.height=310;
    const slider=node('input','vRange');slider.type='range';slider.min='0';slider.max=String(V.frames.at(-1)?.t||0);slider.step='any';slider.value='0';slider.setAttribute('aria-label','동선 재생 위치');
    const label=node('p','vClock'),actions=node('div','vCues');
    const play=button('▶　재생',()=>{V.play=!V.play;if(+slider.value>=+slider.max)slider.value='0';V.last=performance.now();play.textContent=V.play?'Ⅱ　정지':'▶　재생';});
    const ctx=cv.getContext('2d'),a=V.frames;
    const fits=new Map();
    for(const v of a){
      const f=nearFloor(v.y);
      if(!fits.has(f))fits.set(f,{x0:v.x,x1:v.x,z0:v.z,z1:v.z});
      const r=fits.get(f);
      r.x0=Math.min(r.x0,v.x);r.x1=Math.max(r.x1,v.x);
      r.z0=Math.min(r.z0,v.z);r.z1=Math.max(r.z1,v.z);
    }
    // A cue names a particular action, even when two actions share one tick.
    const draw=cue=>{
      const t=cue?.t??+slider.value,p=cue?{...cue,index:a.indexOf(cue)}:at(t+1e-7);
      if(!p)return;
      const f=nearFloor(p.y),r=fits.get(f)??{x0:p.x,x1:p.x,z0:p.z,z1:p.z};
      const k=Math.min(18,614/(r.x1-r.x0||1),208/(r.z1-r.z0||1));
      const toX=v=>350+(v.x-(r.x1+r.x0)/2)*k,toY=v=>174+(v.z-(r.z0+r.z1)/2)*k;
      ctx.fillStyle='#101b1a';ctx.fillRect(0,0,700,310);
      ctx.strokeStyle='#1e3231';ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<700;x+=28){ctx.moveTo(x,0);ctx.lineTo(x,310);}
      for(let y=0;y<310;y+=28){ctx.moveTo(0,y);ctx.lineTo(700,y);}ctx.stroke();
      for(const area of areas){
        if(area.f!==f)continue;
        const pos={x:area.x0,z:area.z0};
        const rect=[toX(pos),toY(pos),(area.x1-area.x0)*k,(area.z1-area.z0)*k];
        ctx.fillStyle=area.g==='T'?'#514130':'#233431';
        ctx.strokeStyle='#465a55';ctx.fillRect(...rect);ctx.strokeRect(...rect);
      }
      ctx.fillStyle='#0e1b19ee';ctx.fillRect(0,0,700,45);
      ctx.font='bold 24px monospace';ctx.fillStyle='#f7c288';ctx.fillText(f===B1F?'B1':'F0'+f,22,31);
      ctx.font='18px monospace';ctx.fillStyle='#aec8b9';ctx.fillText(p.light?'LIGHT ON':'LIGHT OFF',565,34);
      for(const all of [true,false]){
        ctx.beginPath();ctx.lineWidth=all?2:4;ctx.strokeStyle=all?'#72817b':'#86e4c8';
        let prev=null;
        for(let i=0;i<(all?a.length:p.index+1);i++){
          const v=a[i];if(nearFloor(v.y)!==f){prev=null;continue;}
          if(prev&&v.cut===prev.cut)ctx.lineTo(toX(v),toY(v));else ctx.moveTo(toX(v),toY(v));
          prev=v;
        }
        ctx.stroke();
      }
      for(const u of a){
        if(!u.action||nearFloor(u.y)!==f)continue;
        ctx.fillStyle=u.t<=t?'#eddfbb':'#838f86';ctx.beginPath();ctx.arc(toX(u),toY(u),4,0,Math.PI*2);ctx.fill();
      }
      ctx.save();ctx.translate(toX(p),toY(p));ctx.rotate(-p.yaw);
      ctx.fillStyle='#ffb755';ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(10,10);ctx.lineTo(0,6);ctx.lineTo(-10,10);ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle='#182121';ctx.stroke();ctx.fill();ctx.restore();
      let j=p.index;while(j>0&&!a[j].action&&t-a[j].t<1.5)j--;
      label.textContent=sec(t)+' / '+sec(+slider.max)+'　·　'+floor(f)+'　'+(t-a[j].t<1.5&&a[j].action|| (p.run?'달리기':p.v>.1?'걷기':'멈춤'));
    };
    slider.oninput=()=>{V.play=false;play.textContent='▶　재생';draw();};
    for(const p of a.filter(p=>p.action).slice(-60)){
      const b=button(sec(p.t)+'　'+p.action,()=>{V.play=false;play.textContent='▶　재생';slider.value=p.t;draw(p);});actions.append(b);
    }
    parent.append(cv,slider,label,play,node('p','vSub','열쇠를 집기 전까지의 동선입니다. 아래 시점을 골라 이 층에서 했던 행동을 다시 볼 수 있습니다.'),actions);draw();
    V.paint=()=>{if(!V.play)return;const now=performance.now();slider.value=+slider.value+(now-V.last)/1000*3;V.last=now;draw();if(+slider.value>=+slider.max-1e-7){V.play=false;play.textContent='▶　재생';}};
  }
  function list(tab){
    V.tab=tab;V.play=false;V.paint=null;
    const b=$('vBody');b.replaceChildren();$('vScroll').scrollTop=0;
    $('vTabs').replaceChildren(...tags.map((name,i)=>{
      const el=button(name,()=>list(i));el.setAttribute('aria-pressed',String(i===tab));return el;
    }));
    if(tab===4){trailMap(b);return;}
    const rows=catalog.filter(v=>!tab||v.cat===tab).sort((a,b)=>Number(V.found.has(b.id))-Number(V.found.has(a.id)));
    const grid=node('div','vGrid');grid.append(...rows.map(tile));
    const info=['기록한 장면이 먼저 표시됩니다. 빈 칸을 누르면 장소 힌트를 볼 수 있습니다.','소리가 멎어도 그 자리에는 잔향이 남습니다.','움직이는 대상을 짧게 따라가며 촬영하세요.','각 층에 금빛 종이가 한 장씩 남아 있습니다.'][tab];
    b.append(node('p','vSub',info),grid);
  }
  function book(){
    if(!gameState.started||qaRunning||frozenAt!==null)return;
    if(V.paused){closeBook();return;}
    V.paused=true;V.began=gameNow();letGo();setHum(0);hideInfo();
    $('btnRun').classList.remove('active');
    $('vJournal').showModal();list(0);$('vClose').focus();
    setText('vFoot',(playing()?'일시 정지':'기록 확인')+'　·　'+(V.readOnly?'저장 제한 · 이번 판만':'도감은 이 브라우저에 저장 · 동선은 이번 판만'));
  }
  function closeBook(){
    if(!V.paused)return;
    V.play=false;V.paint=null;V.paused=false;
    const delta=gameNow()-V.began;
    gameState.startTime+=delta;if(gameState.lost)lostAt+=delta;
    for(const s of signals.values())s.until+=delta;
    if(Number.isFinite(showGameMessage.until))showGameMessage.until+=delta;
    $('vJournal').close();letGo();lastT=gameNow();
  }
  function setup(){
    restore();V.actor=model();
    V.tag=hBox(H.other,.21,1.39,.14,.17,.12,.08,hPaint(0x1b1f1f));
    V.led=hBox(H.other,.21,1.4,.192,.075,.055,.024,hFlat(0xffdb96));
    for(const m of catalog)if(m.cat!==2)mark(m);
    $('vJournal').addEventListener('cancel',e=>{e.preventDefault();closeBook();});
    $('vLens').onclick=()=>{if(playing()&&!V.paused)lens(!V.lens);};
    $('vBook').onclick=$('vEndBook').onclick=book;$('vClose').onclick=closeBook;$('vZoom').onclick=zoom;
    $('btnMap').addEventListener('click',()=>{if(V.lens)lens(false);},true);
    addEventListener('keydown',e=>{
      if(V.paused){
        if(['KeyJ','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)closeBook();}
        e.stopImmediatePropagation();return;
      }
      if(!gameState.started||e.repeat||qaRunning)return;
      if(e.code==='KeyJ')book();
      else if(e.code==='KeyC'&&playing())lens(!V.lens);
      else if(e.code==='KeyZ'&&playing())zoom();
      else if(['Escape','KeyM'].includes(e.code)&&V.lens){lens(false);return;}
      else return;
      e.stopImmediatePropagation();
    },true);
  }
  function tick(dt,run){
    if(!V.sealed)sample('',run);
    glass(dt);echo(dt);scan(dt);
  }
  return {begin,setup,seal,retry,end,tick,afterRender,paused(){if(V.paused)V.paint?.();return V.paused;},note:a=>sample(a),V,at};
})();
