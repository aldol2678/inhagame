// Run from apps/world after build-cloudflare-live. Set CAMPUS_LAKE_URL to
// test a deployed preview, CAMPUS_WALK_SHOTS for PNGs and CAMPUS_UI_WIDTH
// for one viewport. Position injection and frame skipping are opt-in.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const env = process.env;
const entry = new URL(env.CAMPUS_LAKE_URL || 'http://127.0.0.1:4172/campus/?lobby=1');
const root = resolve(env.CAMPUS_WALK_BUILD || 'dist-cloudflare-live');
const manifest = JSON.parse(await readFile(new URL('../../release/cloudflare-live/reference.json',import.meta.url)));
const browser = await chromium.launch({
  ...(env.WORLD_SMOKE_EXECUTABLE ? {executablePath:env.WORLD_SMOKE_EXECUTABLE} : {}),
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
});

async function exercise(width,height) {
  const mobile = width < 1000;
  const context = await browser.newContext({
    viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',
    deviceScaleFactor:1,serviceWorkers:'block'
  });
  const errors = [], network = [];
  await context.route('**/*',route=>{
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== entry.origin || !['GET','HEAD'].includes(req.method())) return route.abort();
    if (env.CAMPUS_LAKE_URL) return route.continue();
    if (url.pathname.startsWith('/api/')) return route.fulfill({status:204,body:''});
    const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
    if (!Object.hasOwn(manifest.files,path)) return route.abort();
    return route.fulfill({path:join(root,path),...(path.endsWith('.mjs') ? {contentType:'text/javascript'} : {})});
  });
  const p = await context.newPage();
  p.setDefaultTimeout(75000);
  p.on('pageerror',e=>{ console.error('pageerror',e.message); errors.push(e.message); });
  p.on('response',async res=>{
    const path=new URL(res.url()).pathname;
    if (['/campus/','/src/main.js','/src/ui/campus-lake.js','/src/ui/campus-ui.css','/styles.css'].includes(path)) {
      try { console.log(path, res.status(), createHash('sha256').update(await res.body()).digest('hex')); }
      catch { console.log(path,'body unavailable'); }
    }
  });
  p.on('requestfailed',req=>network.push([new URL(req.url()).pathname, req.failure()?.errorText]));
  p.on('response',res=>{ if (res.status() >= 400) network.push([new URL(res.url()).pathname, res.status()]); });
  const hit = async selector => {
    if (!mobile && await p.evaluate(()=>Boolean(document.pointerLockElement))) {
      await p.evaluate(()=>document.exitPointerLock());
      await p.waitForFunction(()=>!document.pointerLockElement);
    }
    const b = p.locator(selector).first();
    return mobile ? b.tap() : b.click();
  };
  const scene = async label => {
    console.log(width,label,await p.evaluate(()=>window.__INHAGAME_LAKE_WALK__?.status()));
    if (env.CAMPUS_WALK_SHOTS) await p.screenshot({path:env.CAMPUS_WALK_SHOTS+'-'+width+'-'+label+'.png',scale:'css'});
  };
  const state = () => p.evaluate(()=>{
    const d=window.__INHAGAME_P0__;
    return [d.navigation.destination?.poiId, d.navigation.status, d.playerAutoMove?.active, d.controller.inputEnabled];
  });
  const stage = name => p.waitForFunction(name=>window.__INHAGAME_LAKE_WALK__?.status().stage===name,name);
  const take = async topic => {
    await hit('[data-lake="topic-'+topic+'"]');
    await stage('camera');
    const view = await p.evaluate(()=>window.__INHAGAME_P0__.photoCamera.snapshot());
    assert.ok(Math.abs(view.pitch - (topic ? .13 : .36)) < 1e-5);
    if (env.CAMPUS_UI_STATIC==='1') await p.evaluate(()=>new Promise(done=>{
      const {app}=window.__INHAGAME_P0__;
      app.once('postrender',()=>done(true));app.renderNextFrame=true;
    }));
    await scene('camera-'+topic);
    const download = p.waitForEvent('download');
    const shutterAt = Date.now();
    await hit('[data-photo-control=capture]');
    const bytes = await readFile(await (await download).path());
    assert.equal(bytes.subarray(1,4).toString(),'PNG');
    await p.waitForFunction(()=>document.querySelector('.lake-result .walk-scene')?.naturalWidth > 0);
    console.log('shutter to decoded result (ms)',Date.now()-shutterAt);
    assert.match(await p.locator('.lake-result').innerText(),topic ? /반대편 건물에서/ : /무슨 색이었어/);
    await scene('result-'+topic);
  };
  try {
    console.log('boot',width,entry.origin,'injected position',env.CAMPUS_LAKE_INJECT==='1','static',env.CAMPUS_UI_STATIC==='1');
    await p.goto(entry.href,{waitUntil:'domcontentloaded',timeout:120000});
    console.log('dom ready');
    await p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus?.().loading?.finished,null,{timeout:240000});
    if (await p.locator('#main-gate-start').isVisible()) await hit('#main-gate-start');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    if (env.CAMPUS_UI_STATIC==='1') await p.evaluate(()=>{
      Object.defineProperty(window.__INHAGAME_P0__.app,'autoRender',{get:()=>false,set(){},configurable:true});
    });
    await hit('#phone-toggle');
    await scene('phone');
    await hit('[data-walk=tour]');
    await hit('#phone-toggle');
    await hit('.lake-tile');
    await scene('confirm');
    await hit('[data-lake=keep]');
    assert.equal((await state())[0],'poi.main-hall');
    await hit('#phone-toggle');
    await hit('.lake-tile');
    await hit('[data-lake=guide]');
    await stage('guiding');
    assert.deepEqual((await state()).slice(0,3),['poi.inkyung-pond','GUIDING',false]);
    await scene('guide');
    await hit('#campus-walk-action');
    await p.locator('#nav-guidance[data-walk-action=pause]').waitFor();
    if (env.CAMPUS_LAKE_INJECT==='1') await p.evaluate(()=>{
      const d = window.__INHAGAME_P0__, {x,z}=d.navigation.destination.approach;
      d.controller.velocityY=0;
      d.player.setLocalPosition(x,d.controller.groundY,z);
      d.navigation.update({position:d.player.getLocalPosition(),spaceId:'campus'});
    });
    await p.locator('#campus-arrival:visible').waitFor({timeout:360000});
    await scene('arrival');
    await hit('.walk-reveal');
    await stage('note');
    await scene('note');
    // Isolate an album write failure to this disposable browser context.
    await p.evaluate(()=>{
      const transact = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function(stores,mode,...args) {
        if (mode==='readwrite' && Array.isArray(stores) && stores.includes('images')) {
          IDBDatabase.prototype.transaction = transact;
          throw new DOMException('QA','QuotaExceededError');
        }
        return transact.call(this,stores,mode,...args);
      };
    });
    await take(0);
    await p.locator('.lake-status').filter({hasText:'앨범에 저장하지 못했어요'}).waitFor();
    await hit('[data-lake=retry]');
    await p.locator('.lake-status').filter({hasText:'앨범에 저장했어요'}).waitFor();
    await scene('recovered');
    await hit('[data-lake=retake]');
    await take(1);
    await p.locator('.lake-status').filter({hasText:'앨범에 저장했어요'}).waitFor();
    await hit('[data-lake=finish]');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    await scene('finish');
    await hit('#phone-toggle');
    await hit('.lake-tile');
    await stage('note');
    await hit('[data-lake=later]');
    await stage('idle');
    const stats=await p.evaluate(()=>window.__INHAGAME_LAKE_WALK__.status().counts);
    assert.deepEqual(stats,{started:2,guided:1,onsite:1,captured:1,finished:1,cancelled:1,
      pngCancelled:0,albumSaved:2,albumFailed:1,albumRetry:1,retake:1});
    if (mobile) {
      // The campus may request fullscreen during touch entry. Restore the window
      // before resizing it so Chromium can deliver the orientation change.
      await p.evaluate(async()=>{ if (document.fullscreenElement) await document.exitFullscreen(); });
      await p.setViewportSize({width:height,height:width});
      await p.waitForFunction(w=>window.innerWidth===w,height);
    }
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    await scene('returned');
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus?.().loading?.finished,null,{timeout:240000});
    await stage('idle');
    assert.equal(await p.evaluate(()=>window.__INHAGAME_LAKE_WALK__.status().counts.started),0);
    if (await p.locator('#main-gate-start').isVisible()) await hit('#main-gate-start');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    await scene('reentered');
    assert.deepEqual(errors,[]);
    console.log('Campus lake PASS', width, height);
  } catch(e) {
    console.error('UI',await p.evaluate(()=>document.body.innerText.slice(-650)), await state().catch(()=>null));
    await scene('failed').catch(()=>{});
    throw e;
  } finally {
    console.log('errors',errors,'network',network.slice(0,20));
    await context.close();
  }
}
try {
  for (const [w,h] of [[1280,800],[390,844],[844,390]]) {
    if (!env.CAMPUS_UI_WIDTH || w===Number(env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally { await browser.close(); }
