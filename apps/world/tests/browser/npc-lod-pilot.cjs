const { chromium }=require(process.env.PLAYWRIGHT_PATH||'./node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),{join}=require('node:path');
const home=join(__dirname,'../..');
const pilot=['003','012','026'].map(n=>'INKYUNG-NPC-'+n);
const output=process.env.PILOT_OUT||'/tmp/inha-lod-results';
const modes=process.argv.slice(2).length?process.argv.slice(2):['compare','1','1','compare','fail'];
const port=Number(process.env.CROWD_PORT||8768);
const origin='http://127.0.0.1:'+port;
const query='?lobby=1&npcSync=ng2&npcCrowd=50-chunk&npcCrowdFixture=1&npcCrowdDetail=sticky&npcCrowdModel=mid';
(async()=>{
 const bin=(await import(process.env.CHROMIUM_MODULE)).default;
 fs.mkdirSync(output,{recursive:true});
 const browser=await chromium.launch({executablePath:await bin.executablePath(),args:bin.args,headless:true});
 try {
 for(const [i,mode] of modes.entries()){
 const isBad=mode==='fail',isControl=mode==='compare';
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await c.newPage(),errors=[],glbs=[];
 await page.addInitScript(()=>performance.setResourceTimingBufferSize(3000));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(/\/npcs\/(lod-pilot|refresh-72)\/.*\.glb$/.test(r.url()))glbs.push([new URL(r.url()).pathname,r.status()]);});
 await c.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin) return r.abort();
   if(u.pathname==='/campus/')return r.fulfill({contentType:'text/html',body:fs.readFileSync(join(home,'campus/index.html'),'utf8').replace('https://cdn.jsdelivr.net/npm/playcanvas@2.22.4/build/playcanvas.mjs','/vendor/playcanvas/2.22.4/playcanvas.min.mjs')});
   if(isBad&&/\/lod-pilot\/026\//.test(u.pathname))return r.fulfill({status:404,body:'test missing asset'});
   return r.continue();
 });
 await page.goto(origin+'/campus/'+query+'&npcLodPilot='+(isControl?'compare':'1'),{waitUntil:'domcontentloaded',timeout:90000});
 await page.locator('#main-gate-start').click({timeout:90000});
 const skip=page.locator('#cinematic-skip');
 await skip.waitFor({state:'visible',timeout:25000}).catch(()=>{});
 if(await skip.isVisible())await skip.click();
 await skip.waitFor({state:'hidden'});
 await page.waitForFunction(()=>window.__INHA_CROWD_SPIKE__?.status()?.pending===0&&window.__INHA_CROWD_SPIKE__.status().chunkDrawn>0,null,{timeout:90000});
 console.error(mode,i,'controllable fixture');
 const boot=await page.evaluate(()=>Math.round(performance.now()));
 const phases=[];
 for(const [label,offset,n] of (process.env.PILOT_NEAR_ONLY?[]:[['plaza',0,30],['approach',5,30],['across',-7,30],['away',70,25],['return',0,30]])){
  const s=await page.evaluate(async({offset,n,pilot})=>{
    const api=window.__INHA_CROWD_SPIKE__,mods=window.__INHA_NPC_REFRESH_QA__,a=[],draws=[],near=[],light=[],npcs=[],seen={};
    api.focus(offset);
    let t;
    for(let k=0;k<n;k++){
     const now=await new Promise(r=>requestAnimationFrame(r));if(k>=10)a.push(now-t);t=now;
     const q=mods.status(),world=api.status(),visible=new Set(world.ids);
     near.push(q.registered.filter(x=>x.pending||x.ready).length);
     light.push(q.registered.reduce((s,x)=>s+(x.lightResident||0),0));
     if(k>=10){draws.push(q.sceneDrawCalls);npcs.push(world.chunkDrawn);}
     for(const v of q.registered.filter(x=>pilot.includes(x.id))){
      const o=seen[v.id]??={kinds:[],fallback:false,missing:false,failed:false,clips:[],draws:[]};
      if(!visible.has(v.id))continue;
      if(v.pilotModes!==null&&v.pilotModes!==1)o.missing=true;
      if(v.light&&!o.kinds.includes(v.light))o.kinds.push(v.light);
      if(v.visible&&!o.kinds.includes('near'))o.kinds.push('near');
      if(v.mid&&!v.light){o.fallback=true;if(!o.kinds.includes('batched'))o.kinds.push('batched');}
      if(!v.visible&&!v.light&&!v.mid&&!o.kinds.includes('primitive'))o.kinds.push('primitive');
      if(v.lightFailed)o.failed=true;
      if(v.lightClip&&!o.clips.includes(v.lightClip))o.clips.push(v.lightClip);
      if(v.midDraws&&!o.draws.includes(v.midDraws))o.draws.push(v.midDraws);
     }
    }
    function p(a,n){return +(a.sort((a,b)=>a-b)[Math.ceil(a.length*n)-1]??0).toFixed(2);}
    return {within:api.status().fixtureWithin12,frameP50:p(a,.5),frameP95:p(a,.95),over50:a.filter(d=>d>50).length,samples:a.length,sceneDrawP50:p(draws,.5),visibleP50:p(npcs,.5),maxNear:Math.max(...near),maxLight:Math.max(...light),lightFinal:light.at(-1),seen};
  },{offset,n,pilot});
  phases.push({label,...s});
  if(i<2&&label==='plaza')await page.screenshot({path:join(output,isControl?'existing.png':'v05.png')});
 }
 const close=[];
 if(!isControl&&!isBad&&!process.env.PILOT_SKIP_NEAR){
  for(const [id,expect] of [[pilot[0],'Campus_Read'],[pilot[1],'Campus_Coffee'],[pilot[2],null]]){
   await page.evaluate(()=>window.__INHA_CROWD_SPIKE__.focus(70));
   await page.waitForFunction(()=>window.__INHA_CROWD_SPIKE__.status().fixtureWithin12===0&&
     !window.__INHA_NPC_REFRESH_QA__.status().registered.some(r=>/^INKYUNG-NPC-0(03|12|26|3[1-9]|4[0-9]|50)$/.test(r.id)&&(r.ready||r.pending)),null,{timeout:16000});
   assert(await page.evaluate(id=>window.__INHA_CROWD_SPIKE__.focusActor(id),id));
   await page.waitForFunction(({id,expect})=>{const r=window.__INHA_NPC_REFRESH_QA__.status().registered.find(r=>r.id===id);return r?.visible&&(!expect||r.pilotSockets?.includes(expect));},{id,expect},{timeout:16000}).catch(async error=>{console.error('near check failed',id,await page.evaluate(id=>({person:window.__INHA_NPC_REFRESH_QA__.status().registered.find(r=>r.id===id),position:window.__INHA_CROWD_SPIKE__.status().player,near:window.__INHA_NPC_REFRESH_QA__.status().registered.filter(r=>r.ready).map(r=>r.id)}),id));throw error;});
   close.push(await page.evaluate(id=>window.__INHA_NPC_REFRESH_QA__.status().registered.find(r=>r.id===id),id));
   if(id===pilot[2])await page.screenshot({path:join(output,'woo-near.png')});
  }
 }
 const report={mode,boot,phases,close,errors,glbs,transfer:await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/lod-pilot/')).reduce((n,r)=>n+r.transferSize,0))};
 fs.writeFileSync(join(output,i+'-'+mode+'.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
 assert.equal(errors.length,0);
 if(process.env.PILOT_NEAR_ONLY){await c.close();continue;}
 assert(phases.every(p=>Object.values(p.seen).every(s=>!s.missing)), 'one drawable representation per visible pilot NPC');
 assert(phases.every(p=>p.maxNear<=5&&p.maxLight<=6));
 assert(phases.filter(p=>['plaza','return'].includes(p.label)).every(p=>p.within===20));
 assert.equal(phases.find(p=>p.label==='away').lightFinal,0);
 const lightRequests=glbs.filter(([u])=>u.includes('/lod-pilot/'));
 if(isControl)assert.equal(lightRequests.length,0);
 else if(isBad)assert(phases.some(p=>p.seen['INKYUNG-NPC-026']?.failed&&p.seen['INKYUNG-NPC-026']?.fallback));
 else {if(!process.env.PILOT_SKIP_NEAR)assert.equal(close.length,3);assert(lightRequests.length>=3);assert(lightRequests.every(([,code])=>code<400));assert(pilot.every(id=>phases.some(p=>p.seen[id]?.kinds.some(k=>k==='mid'||k==='far'))));}
 await c.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
