const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const url=process.argv[2]||'file://'+path.resolve('dist/5ho-gwan-horror-v05.9.html');
const dir=process.argv[3]||"qa-h45-screen";fs.mkdirSync(dir,{recursive:true});
(async()=>{
const b=await chromium.launch({proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY}:undefined,executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-sandbox','--disable-features=Vulkan','--num-raster-threads=2','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[],result={url,version:b.version(),errors};
try{
 for(const [name,width,height,touch] of [['mobile',390,844,true],['desktop',960,540,false]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,ignoreHTTPSErrors:!!process.env.TEST_PROXY});
  p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const r=await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>!!globalThis.__game);
  const click=async id=>touch?p.tap(id):p.click(id);
  const shot=async id=>{await p.screenshot({path:dir+"/"+name+"-"+id+".png",timeout:90000});console.log(name,id)};
  const q=result[name]={status:r?.status(),title:await p.title(),checks:[]};
  const check=(n,ok)=>{q.checks.push({n,ok:!!ok});console.log(name,n,ok?'PASS':'FAIL')};
  const press=(id,key)=>touch?click(id):p.keyboard.press(key);
  const wait=fn=>p.waitForFunction(fn);
  check('첫 화면',q.status===200&&q.title.includes('v05.9'));
  await shot('title');await click('#startBtn');await wait(()=>__game.gameState.started);
  await press('#vLens','c');
  await wait(()=>__game.tape45.V.found.has('memo1'));
  check('첫 프레임 촬영',await p.isVisible('#vFinder'));
  await shot('lens');
  await press('#vZoom','z');await wait(()=>__game.tape45.V.zoom);
  await press('#btnMap','m');await wait(()=>__game.mapMode===1);
  check('확대 후 지도 열기',await p.evaluate(()=>!__game.tape45.V.lens&&__game.camera.fov===68));
  await press('#btnMap','m');await press('#btnMap','m');
  await press('#vBook','j');
  await wait(()=>document.querySelector('.vHave img')?.naturalWidth===288);
  const contrast=await p.evaluate(()=>{
    const img=document.querySelector('.vHave img'),cv=document.createElement('canvas');
    cv.width=288;cv.height=180;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);
    const data=ctx.getImageData(0,0,288,180).data;
    let lo=255,hi=0;for(let i=1;i<data.length;i+=4){lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i]);}
    return hi-lo;
  });
  q.contrast=contrast;check('도감에 게임 화면 저장',contrast>20);
  await shot('book');await click('#vBody .vHave');
  check('상세보기',(await p.innerText('#vBody')).includes('경비실'));
  await shot('detail');
  await click('#vTabs button:nth-child(5)');
  await click('#vBody > button');
  await wait(()=>Number(document.querySelector('.vRange')?.value)>0);
  check('동선 재생',await p.isVisible('.vTrace'));
  await shot('trail');
  await press('#vClose','Escape');await wait(()=>!__game.tape45.V.paused);
  if(touch){
    await p.setViewportSize({width:844,height:390});
    await click('#vLens');await click('#vZoom');
    await shot('landscape');
    check('가로 터치',await p.evaluate(()=>__game.tape45.V.zoom&&['vBook','vLens','vZoom','btnInteract'].every(id=>{
      const e=document.getElementById(id),r=e.getBoundingClientRect();
      return r.bottom<=innerHeight&&r.top>=0&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })));
    await click('#vBook');await shot('widebook');await click('#vClose');
  }else{
    // Stage an immediate return after a real recording and all three clue/key interactions.
    await p.evaluate(()=>{
      const g=__game;
      for(const c of [...g.CLUES,g.KEY]){
        Object.assign(g.state,{x:c.x,z:c.z,y:__world.FY(c.f)});g.tryInteract();
      }
      Object.assign(g.state,{x:102.6,z:-8.15,y:0,yaw:Math.PI,pitch:-.17});
    });
    await wait(()=>__game.tape45.V.copy?.mode==='turn');
    await shot('copy');
    await p.keyboard.press('c');
    await wait(()=>__game.tape45.V.found.has('echo'));
    check('복사본 촬영 후 소멸',await p.evaluate(()=>!__game.tape45.V.actor.visible));
    await p.keyboard.press('j');await click('#vTabs button:nth-child(3)');await click('#vBody .vHave');await shot('echo');
  }
  await p.reload({waitUntil:'load'});await wait(()=>!!window.__game?.tape45);
  check('재접속 시 도감 보전과 동선 삭제',await p.evaluate(()=>{
    const v=__game.tape45.V;
    return v.found.get('memo1')?.src.startsWith('data:image/jpeg')&&v.frames.length===0;
  }));
  await p.close();
 }
}finally{
 fs.writeFileSync(dir+'/screen.json',JSON.stringify(result,null,2));await b.close();
 if(errors.length||!['desktop','mobile'].every(key=>result[key]?.checks.length===8&&result[key].checks.every(x=>x.ok)))process.exitCode=1;
}
})()
