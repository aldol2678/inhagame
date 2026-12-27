const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const url=process.argv[2]||'file://'+path.resolve('dist/5ho-gwan-horror-v05.8.html');
const dir=process.argv[3]||'screen';fs.mkdirSync(dir,{recursive:true});
(async()=>{
const b=await chromium.launch({proxy:process.env.TEST_PROXY?{server:process.env.HTTPS_PROXY}:undefined,executablePath:process.env.CHROME||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu-sandbox','--disable-features=Vulkan','--num-raster-threads=2','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const errors=[],result={url,version:b.version(),errors};
try{
 for(const [name,width,height,touch] of [['mobile',390,844,true],['desktop',960,540,false]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,ignoreHTTPSErrors:!!process.env.TEST_PROXY});
  p.setDefaultTimeout(60000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const r=await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>!!globalThis.__game);
  const click=async id=>touch?p.tap(id):p.click(id);
  const shot=async id=>{await p.screenshot({path:dir+'/'+name+'-'+id+'.png',timeout:60000});console.log(name,id)};
  const pose=(f,x,z,yaw,pitch=0)=>p.evaluate(a=>Object.assign(__game.state,a),{x,z,y:(f-1)*3.96,yaw,pitch});
  const q=result[name]={status:r?.status(),title:await p.title()};await shot('title');await click('#startBtn');
  await p.waitForFunction(()=>__game.gameState.started);
  if(touch){
    const box=await p.locator('#joy').boundingBox();const cd=await p.context().newCDPSession(p);
    const act=(type,dy)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:dy==null?[]:[{x:box.x+box.width/2,y:box.y+box.height*dy,id:1}]});
    await act('touchStart',.5);await act('touchMove',.23);
    await p.waitForFunction(()=>__game.state.z< -4.25);
    await act('touchCancel');await p.waitForFunction(()=>!__game.joy.on);q.joy='move/cancel';
  }else{await p.keyboard.down('w');await p.waitForFunction(()=>__game.state.z< -4.25);await p.keyboard.up('w');q.walk=true;}
  await click('#btnMap');await p.waitForFunction(()=>__game.mapMode===1);
  await click('#btnMap');await click('#btnMap');
  await pose(2,-13.3,-10.9,2.55,-.36);await shot('tool');
  if(touch)await click('#btnInteract');else await p.keyboard.press('e');
  q.tool=await p.evaluate(()=>__game.H.cutter);
  await pose(4,68,-9.32,Math.PI,-.12);await shot('panel');
  await click('#btnInteract');q.panel=await p.evaluate(()=>__game.H.power);
  await pose(4,60,-8.98,Math.PI/2,-.13);await shot('shutter');await click('#btnInteract');
  q.open=await p.evaluate(()=>__game.H.opened);
  if(touch){await p.setViewportSize({width:844,height:390});await shot('landscape');}
  else{await pose(2,-15,-10.8,1.04,-.18);await shot('glass');await pose(4,67,-8.7,-Math.PI/2,-.33);await shot('wet');}
  await p.evaluate(()=>{let g=__game;for(const c of [...g.CLUES,g.KEY]){Object.assign(g.state,{x:c.x,z:c.z,y:__world.FY(c.f)});g.tryInteract()}});
  await pose(5,20.25,-18.9,.7,-.42);await shot('seat');
  q.seat=await p.evaluate(()=>__game.H.seat.visible);
  console.log(q,errors);await p.close();
 }
}finally{fs.writeFileSync(dir+'/screen.json',JSON.stringify(result,null,2));await b.close();}
})()
