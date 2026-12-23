const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_PATH || './node_modules/playwright');
const assert=require('node:assert/strict');
const port=Number(process.env.CROWD_PORT || 8768);
(async()=>{
 const binary=process.env.CHROMIUM_MODULE ? (await import(pathToFileURL(process.env.CHROMIUM_MODULE))).default : null;
 const browser=await chromium.launch(binary?{executablePath:await binary.executablePath(),args:binary.args,headless:true}:{headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
 for(const mode of (process.argv.length>2?process.argv.slice(2):['baseline','50-full','50-chunk'])){
 const mid=mode==='50-chunk-mid';
 const sticky=mid||mode==='50-chunk-sticky';
 const queryMode=sticky?'50-chunk':mode;
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage(), errors=[], glbs=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)});
 page.on('console',m=>{if(m.type()==='warning'&&/NPC expansion|NPC.*runtime|WebGL/.test(m.text()))errors.push(m.text());});
 page.on('response',r=>{if(/refresh-72\/.*\.glb/.test(r.url()))glbs.push([r.url().split('/').pop(),r.status()]);});
 await context.route('**/*',r=>{
   const url = new URL(r.request().url());
   if(url.pathname==='/campus/'&&url.hostname==='127.0.0.1')return r.fulfill({
     contentType:'text/html',body:require('fs').readFileSync(join(__dirname,'../../campus/index.html'),'utf8')
      .replace('https://cdn.jsdelivr.net/npm/playcanvas@2.22.4/build/playcanvas.mjs','/vendor/playcanvas/2.22.4/playcanvas.min.mjs')});
   return url.hostname==='127.0.0.1'&&Number(url.port)===port?r.continue():r.abort();
 });
 await page.goto('http://127.0.0.1:'+port+'/campus/?lobby=1&npcSync=ng2&npcCrowd='+queryMode+'&npcCrowdFixture=1'+(sticky?'&npcCrowdDetail=sticky':'')+(mid?'&npcCrowdModel=mid':''),{waitUntil:'domcontentloaded',timeout:90000});
 console.log(mode,'loaded');
 const start=page.locator('#main-gate-start');
 await start.waitFor({state:'visible',timeout:90000});
 await start.click({timeout:90000});
 console.log(mode,'clicked start');
 await page.waitForFunction(()=>{const s=window.__INHA_CROWD_SPIKE__?.status();return s?.pending===0&&s?.chunkDrawn>0},null,{timeout:120000});
 console.log(JSON.stringify({mode,boot:await page.evaluate(()=>window.__INHA_CROWD_SPIKE__.status()), errors}));
 const phases=await page.evaluate(async()=>{
   const api=window.__INHA_CROWD_SPIKE__, models=window.__INHA_NPC_REFRESH_QA__;
   const out=[];
   for(const [label,dx,n] of [['cold',0,28],['far',70,28],['return',0,28],['cross',6,28]]){
    const start=models.status();
    api.focus(dx);
    let last, frame=[], npc=[], updates=[], drawn=[], mids=[], sceneDraws=[], avoided=[], maxResident=0, extras=new Set, maxExtras=new Set;
    for(let i=0;i<=n;i++){
      const now=await new Promise(r=>requestAnimationFrame(r));
      if(last!==undefined)frame.push(now-last);
      last=now;
      const s=api.status(), m=models.status();
      const visible=new Set(s.ids);
      const middles=m.registered.filter(r=>r.mid&&visible.has(r.id));
      mids.push(middles.length);
      if(m.sceneDrawCalls!==null)sceneDraws.push(m.sceneDrawCalls);
      avoided.push(middles.reduce((n,r)=>n+r.legacyDraws+1-r.midDraws,0));
      npc.push(s.npcMs); updates.push(s.movementUpdates); drawn.push(s.chunkDrawn);
      maxResident=Math.max(maxResident,m.registered.filter(r=>r.ready||r.pending).length);
      for(const r of m.registered)if(/-0(49|50)$/.test(r.id)){if(r.ready) extras.add(r.id);if(r.visible)maxExtras.add(r.id);}
    }
    const end=models.status();
    const q=(a,p)=>+a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*p)-1].toFixed(2);
    out.push({label,p50:q(frame,.5),p95:q(frame,.95),over50:frame.filter(x=>x>50).length,npcP95:q(npc,.95),
       midP50:q(mids,.5),sceneDrawP50:sceneDraws.length?q(sceneDraws,.5):null,bodyDrawSlotsAvoided:q(avoided,.5),midRecords:end.registered.filter(r=>r.midDraws||r.midFailed).map(({id,midDraws,midTriangles,midShadowCasters,midFailed,legacyDraws})=>({id,midDraws,midTriangles,midShadowCasters,midFailed,legacyDraws})),updateP50:q(updates,.5),drawP50:q(drawn,.5),maxResident,within12:api.status().fixtureWithin12,loads:end.loads-start.loads,evictions:end.evictions-start.evictions,
       extras:[...extras],visibleExtras:[...maxExtras],ids:api.status().ids,registered:end.registered.length});
   }
   return out;
 });
 console.log(mode,'sampled four scenes');
 await page.screenshot({path:'/tmp/ion-crowd-'+mode+'.png',timeout:30000});
 console.log(JSON.stringify({mode,phases,errors,glbs},null,0));
 assert.equal((await page.evaluate(()=>window.__INHA_CROWD_SPIKE__.status())).count,mode==='baseline'?48:50);
 assert(phases.every(p=>p.maxResident<=5));
 assert(phases.filter(p=>p.label==='cold'||p.label==='return').every(p=>p.within12===20));
 assert(phases.some(p=>p.maxResident===5));
 if(queryMode==='50-chunk') assert(phases.some(p=>p.updateP50<50&&p.drawP50<30));
 if(mode!=='baseline') assert(phases.some(p=>p.visibleExtras.length===2),'both extra detailed NPCs visible');
 if(mid){
   assert(phases.some(p=>p.midP50>=8),'middle tier should be visible in the crowd');
   assert(phases.some(p=>p.bodyDrawSlotsAvoided>100));
   assert(phases.flatMap(p=>p.midRecords).every(r=>!r.midFailed&&r.midDraws===6&&r.midShadowCasters===0&&r.midDraws<r.legacyDraws&&r.midTriangles>0));
 }
 assert.equal(errors.length,0);
 assert(glbs.every(([,status])=>status<400));
 await context.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
