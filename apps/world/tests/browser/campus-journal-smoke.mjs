// Run against the release build with an isolated guest. Advance the actual
// controller in fixed steps between UI actions. No teleport, account or reward.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(process.env.CAMPUS_WALK_BUILD || 'dist-cloudflare-live');
const manifest = JSON.parse(await readFile(resolve('release/cloudflare-live/reference.json')));
const origin = 'http://127.0.0.1:9772';
const browser = await chromium.launch({
  ...(process.env.WORLD_SMOKE_EXECUTABLE ? {executablePath:process.env.WORLD_SMOKE_EXECUTABLE} : {}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});

async function exercise(width,height) {
  const mobile = width < 1000;
  const context = await browser.newContext({
    viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',
    deviceScaleFactor:Number(process.env.CAMPUS_UI_DPR || 1),serviceWorkers:'block'
  });
  const errors = [];
  const downloads = [];
  try {
    await context.route('**/*',route=>{
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/world-attendance-claim') errors.push('Unexpected claim');
      if (url.pathname.startsWith('/api/')) return route.fulfill({status:204,body:''});
      const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
      if (!Object.hasOwn(manifest.files,path)) return route.abort();
      return route.fulfill({path:join(root,path),...(path.endsWith('.mjs') ? {contentType:'text/javascript'} : {})});
    });
    const p = await context.newPage();
    p.setDefaultTimeout(35000);
    p.on('download',d=>downloads.push(d));
    p.on('pageerror',e=>{console.error('page error',e.message);errors.push(e.message);});
    const hit = async selector => {
      if (!mobile && await p.evaluate(()=>Boolean(document.pointerLockElement))) {
        await p.evaluate(()=>document.exitPointerLock());
        await p.waitForFunction(()=>!document.pointerLockElement);
      }
      const b = p.locator(selector).first();
      return mobile ? b.tap() : b.click();
    };
    await p.goto(origin+'/campus/?campusExplore=1&campusFind=1&campusJournal=1&lobby=1',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus?.().loading?.finished,null,{timeout:240000});
    console.log('step booted');
    await hit('#main-gate-start');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    if (process.env.CAMPUS_UI_STATIC === '1') await p.evaluate(()=>{
      Object.defineProperty(window.__INHAGAME_P0__.app,'autoRender',{get:()=>false,set(){},configurable:true});
    });
    const scene = async label => {
      console.log('step',label);
      if (process.env.CAMPUS_WALK_SHOTS) await p.screenshot({
        path:process.env.CAMPUS_WALK_SHOTS+'-'+width+'-'+label+'.png',scale:'css',timeout:35000
      });
    };
    const state = async action => p.locator('#nav-guidance[data-walk-action="'+action+'"]:visible').waitFor();
    const arrive = async id => {
      await state('start');
      await hit('#campus-walk-action');
      await state('pause');
      const result=await p.evaluate(id=>{
        const d=window.__INHAGAME_P0__,n=d.navigation,m=d.playerAutoMove,c=d.controller;
        const dest=n.destination;
        if (dest?.poiId!==id||!m.active) throw Error('Unexpected move '+dest?.id);
        const read=()=>{const {x,y,z}=d.player.getLocalPosition();return [x,y,z].map(t=>Number(t.toFixed(1)))};
        const from=read();
        let frames=0,travel=0, maxJump=0, last=d.player.getLocalPosition().clone();
        for(;frames<15000&&m.active;frames++) {
          m.update(n.getSnapshot(),d.player.getLocalPosition());
          c.update(1/60,1.2);
          const pos=d.player.getLocalPosition();
          const jump=Math.hypot(pos.x-last.x,pos.z-last.z);
          travel+=jump; maxJump=Math.max(maxJump,jump);last.copy(pos);
          const r=n.update({position:pos,spaceId:'campus'});
          if(r.status==='ARRIVED')break;
        }
        return {id,from,to:read(),frames,travel:travel.toFixed(1),maxJump:maxJump.toFixed(2),status:n.getSnapshot().status,auto:m.snapshot().status,why:m.snapshot().cancelReason};
      },id);
      console.log(JSON.stringify(result));
      assert.equal(result.status,'ARRIVED'); assert.ok(result.travel>5&&result.maxJump<0.4);
      if(['poi.main-hall','poi.inkyung-pond'].includes(id)) await p.locator('#campus-arrival:visible').waitFor({timeout:18000});
    };
    const reveal = async name => {
      await hit('#campus-arrival .walk-reveal');
      await p.locator('.walk-postcard[open]').waitFor({timeout:14000});
      assert.equal(await p.locator('.walk-postcard h2').innerText(),name);
      await p.waitForFunction(()=>document.querySelector('.walk-scene')?.naturalWidth>0,null,{timeout:10000});
      const b=await p.locator('.walk-postcard').boundingBox();
      assert.ok(b.x>=0 && b.y>=0 && b.x+b.width<=width+1 && b.y+b.height<=height+1);
    };
    const phone = () => hit('#phone-toggle');
    const destination = () => p.evaluate(() => window.__INHAGAME_P0__.navigation.destination?.poiId ?? null);
    const close = () => hit('.smartphone-header button:last-child');
    const open = '[data-explore-open="next"]';
    const five = '[data-explore-place="poi.building-5"]';
    const back = () => hit('.smartphone-header button');
    const checkExplore = async name => {
      await p.locator('[data-explore="'+name+'"]').waitFor({timeout:10000});
      const issues = await p.evaluate(() => {
        const panel = document.querySelector('.explore-panel');
        const container = panel.parentNode;
        const bad = Array.from(panel.querySelectorAll('button')).filter(b=>{
          const r=b.getBoundingClientRect();
          return r.width<44||r.height<44||r.left<0||r.right>innerWidth+1;
        }).map(b=>b.innerText);
        if (container.scrollWidth > container.clientWidth+1) bad.push('overflow');
        return bad;
      });
      assert.deepEqual(issues,[]);
      await scene(name);
    };
    const checkCard = async (step,cover,order) => {
      const label=await p.locator('.journal-paper canvas').getAttribute('aria-label');
      assert.equal(label,cover+' 풍경 · '+order);
      const issues=await p.evaluate(()=>{
        const panel=document.querySelector('.journal-panel'), frame=panel.parentElement;
        const failures=[];
        if(frame.scrollWidth>frame.clientWidth+1) failures.push('overflow');
        for(const node of [...panel.querySelectorAll('button'),panel.querySelector('canvas')]){
          const b=node.getBoundingClientRect();
          if(b.width<44 || b.height<44 || b.left<0 || b.right>innerWidth+1) failures.push(node.textContent);
        }
        if(!document.querySelector('.find-trigger').hidden) failures.push('search still active');
        if(window.__INHAGAME_P0__.playerAutoMove.active) failures.push('auto resumed');
        return failures;
      });
      assert.deepEqual(issues,[]);
      await scene(step);
    };

    await phone();
    assert.equal(await p.locator('.journal-tile').count(),0);
    assert.equal(await p.locator(open).count(),0);
    await hit('[data-walk=tour]');
    await arrive('poi.main-hall');
    await phone(); await hit('.journal-tile'); await checkCard('one','본관','본관');
    assert.equal(await p.locator('.journal-preview').count(),0);
    await hit('.journal-cancel'); await close();
    await reveal('본관');
    await hit('.walk-next');
    await arrive('poi.inkyung-pond'); await reveal('인경호');
    if (width===390) await p.evaluate(()=>window.__INHAGAME_P0__.navigation.clearDestination('arrived-dismiss'));
    await hit('.walk-next');
    assert.equal(await destination(),null);
    assert.equal(await p.locator('#world-smartphone').isVisible(),false);
    await phone(); await scene('home');
    await hit('.journal-tile'); await checkCard('two','본관','본관 → 인경호');
    await hit('.journal-place:nth-child(2)'); await hit('.journal-preview');
    await checkCard('preview','인경호','본관 → 인경호');
    await hit('.journal-cancel');
    assert.equal(await p.locator('.journal-place[aria-pressed=true]').innerText().then(t=>t.includes('인경호')),true);
    assert.equal(downloads.length,0);
    await back();
    await hit(open); await checkExplore('list');
    assert.equal(await p.locator('[data-explore-place]').count(),3);
    await hit(five); await checkExplore('detail');
    assert.ok(await p.locator('.explore-map canvas').isVisible());
    console.log('distances',await p.locator('.explore-metric').innerText());
    assert.equal(await destination(),null);
    await back(); await p.keyboard.press('Escape');
    assert.equal(await destination(),null);
    await hit(open); await hit(five); await hit('.explore-guide');
    await state('start');
    assert.equal(await destination(),'poi.building-5');
    await arrive('poi.building-5');
    await phone(); await hit('.find-trigger');await hit('[data-find-section=recent]');
    const recent=await p.locator('[data-find-item]').allInnerTexts();
    console.log('recent',recent);
    assert.match(recent[0],/5호관/); assert.match(recent[1],/본관/);
    await hit('[data-find-section=all]');
    await p.locator('.find-field input').fill('정문');
    await p.waitForFunction(()=>!window.__INHAGAME_P0__.navigation.destination,null,{timeout:10000});
    await hit('[data-find-item="place:poi.main-gate"]');
    // Let the arrival banner expire before starting a new search result.
    await hit('.find-guide');
    await arrive('poi.main-gate');
    await phone(); await hit('.journal-tile');
    const order='본관 → 인경호 → 5호관 앞 → 정문';
    for(const [i,name] of ['본관','인경호','5호관 앞','정문'].entries()){
      await hit('.journal-place:nth-child('+(i+1)+')');
      await checkCard('cover'+(i+1),name,order);
    }
    await hit('.journal-place:nth-child(2)');
    await hit('.journal-empty');
    await p.keyboard.press('Escape');
    await checkCard('kept','인경호',order);
    if (width===390) {
      await p.setViewportSize({width:844,height:390});await checkCard('rotation','인경호',order);
      await p.setViewportSize({width,height});
    }
    await p.evaluate(()=>{document.documentElement.dataset.walkText='1';});
    await checkCard('large','인경호',order);
    await hit('.journal-preview');
    await checkCard('final','인경호',order);
    if (width===390) {
      // Stage the encoder callback to verify cancellation and late delivery.
      await p.evaluate(()=>{
        const proto=HTMLCanvasElement.prototype;
        window.originalBlob=proto.toBlob;
        proto.toBlob=function(fn){window.late=fn;};
      });
      await hit('.journal-save');
      await hit('.journal-cancel');
      await p.evaluate(()=>{
        window.late(new Blob(['late'],{type:'image/png'}));
        HTMLCanvasElement.prototype.toBlob=()=>{throw new DOMException('blocked','QuotaExceededError');};
      });
      assert.match(await p.locator('.journal-status').innerText(),/취소/);
      await hit('.journal-save');
      assert.match(await p.locator('.journal-status').innerText(),/실패/);
      await p.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=undefined;});
      await back(); await hit('.journal-preview');
      assert.equal(await p.locator('.journal-save').count(),0);
      assert.match(await p.locator('.journal-status').innerText(),/미리보기만/);
      await p.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=window.originalBlob;});
      await back(); await hit('.journal-preview');
    }
    assert.equal(downloads.length,0);
    const ready=p.waitForEvent('download');
    await p.locator('.journal-save').evaluate(b=>{b.click();b.click();});
    const file=await ready;
    assert.equal(file.suggestedFilename(),'INHA-World-Walk.png');
    assert.match(await p.locator('.journal-status').innerText(),/요청했어요/);
    assert.equal(await p.locator('.journal-save').isDisabled(),true);
    const bytes=await readFile(await file.path());
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1350);
    const chunks=new Set();
    for(let i=8;i<bytes.length;i+=12+bytes.readUInt32BE(i)) chunks.add(bytes.toString('ascii',i+4,i+8));
    assert.deepEqual([...chunks].filter(t=>['tEXt','zTXt','iTXt','eXIf'].includes(t)),[]);
    assert.ok(chunks.has('IEND'));
    if(process.env.CAMPUS_CARD_SAMPLE) await file.saveAs(process.env.CAMPUS_CARD_SAMPLE+'-'+width+'.png');
    console.log('PNG',1080,1350,bytes.length,[...chunks]);
    await hit('.journal-cancel'); await hit('.journal-empty'); await hit('.journal-confirm');
    assert.equal(await p.locator('.journal-tile').count(),0);
    assert.equal(downloads.length,1); assert.deepEqual(errors,[]);
    console.log('Campus journal PASS',width,height);

  } catch (error) {
    const p = context.pages()[0];
    if (p) console.log('last UI', await p.evaluate(()=>document.body.innerText.slice(-430)).catch(()=>null));
    throw error;
  } finally {await context.close();}
}
try {
  for (const [w,h] of [[390,844],[320,568],[360,800],[568,320],[844,390],[1366,768]]) {
    if (!process.env.CAMPUS_UI_WIDTH || w === Number(process.env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally {await browser.close();}
