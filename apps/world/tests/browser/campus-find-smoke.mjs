// Run after build-cloudflare-live.mjs. Offline release UI checks, never an FPS benchmark.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(process.env.CAMPUS_WALK_BUILD || 'dist-cloudflare-live');
const manifest = JSON.parse(await readFile(new URL('../../release/cloudflare-live/reference.json',import.meta.url)));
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
    p.setDefaultTimeout(18000);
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
    await p.goto(origin+'/campus/?campusExplore=1&campusFind=1&lobby=1',{waitUntil:'domcontentloaded'});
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
    const find='.find-trigger', term='.find-field input', more='.find-more';
    const item=id=>'[data-find-item="'+id+'"]';
    const back=()=>hit('.smartphone-header button:first-child');
    const search=async q=>{await p.locator(term).fill(q);};
    const get=()=>p.locator(term).inputValue();
    const world=()=>p.evaluate(()=>window.__INHAGAME_P0__.navigation.destination?.poiId || null);
    const phone=()=>hit('#phone-toggle');
    const check=async label=>{
      await scene(label);
      const issues=await p.evaluate(()=>{
        const root=document.querySelector('#world-smartphone'), inside=root.querySelector('.smartphone-content');
        const failures=[];
        if(inside.scrollWidth>inside.clientWidth+1)failures.push('width');
        for(const el of root.querySelectorAll('button:not([hidden])')){
          const b=el.getBoundingClientRect();
          if(!b.height)continue;
          if(b.width<43.9||b.height<43.9||b.left<0||b.right>innerWidth+1)failures.push(el.className+':'+el.innerText);
          if(el.matches('.find-guide,.find-more,.find-star,.find-zoom button') && (b.top<0||b.bottom>innerHeight+1))failures.push('clipped '+el.className);
        }
        return failures;
      });
      assert.deepEqual(issues,[]);
    };
    await phone(); await scene('home'); await hit(find);
    assert.equal(await p.locator(term).evaluate(i=>document.activeElement===i),false);
    await check('all');
    await hit('.find-samples button:first-child');
    assert.equal(await get(),'사진'); await check('media');
    assert.equal(await p.locator('[data-find-item]').count(),2);
    await hit(item('app:album'));
    await p.waitForFunction(()=>document.querySelector('#world-smartphone').dataset.state==='APP');
    await back(); assert.equal(await get(),'사진');
    assert.equal(await p.locator(item('app:album')).evaluate(b=>document.activeElement===b),true);
    if(width===390){
      await hit(item('app:camera'));
      await p.waitForFunction(()=>window.__INHAGAME_P0__.photoMode.active);
      assert.equal(await p.locator('#world-smartphone').isVisible(),false);
      await p.keyboard.press('Escape');
      await p.locator(term).waitFor();
      assert.equal(await get(),'사진');
      assert.equal(await p.evaluate(()=>window.__INHAGAME_P0__.photoMode.active),false);
    }
    await search('정석');
    await p.locator(term).evaluate(input=>{
      input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
      for(const key of ['Enter','Escape'])input.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key,code:key,isComposing:true,keyCode:229}));
      input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
    });
    await p.keyboard.press('Enter');
    assert.equal(await get(),'정석');
    const lib=item('place:poi.jungseok');
    await hit(lib); await p.locator('.find-picture canvas').waitFor(); await check('place');
    assert.equal(await world(),null);
    await hit('.find-zoom button:last-child'); await hit(more); await check('expanded');
    if(width===390){
      await p.setViewportSize({width:568,height:320});await check('rotation');
      await p.setViewportSize({width,height});
      assert.equal(await p.locator('.find-zoom span').innerText(),'2×');
    }
    await hit('.find-star');
    assert.equal(await p.locator('.find-star').getAttribute('aria-pressed'),'true');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator(more).getAttribute('aria-expanded'),'false');
    assert.equal(await p.locator('.find-zoom span').innerText(),'2×');
    await back(); assert.equal(await get(),'정석');
    await hit('[data-find-section=favorites]'); await hit(lib);
    await hit(more); assert.equal(await p.locator('.find-star').getAttribute('aria-pressed'),'true');
    await back(); await back();
    await hit('[data-find-section=all]');
    if(width===390) {
      await search('지도');await hit(item('app:maps'));
      await p.locator('#full-map-panel:visible').waitFor();
      assert.ok((await p.locator('.smartphone-map-history').innerText()).includes('즐겨찾기'));
      await p.keyboard.press('Escape');
      await p.locator(term).waitFor();
      assert.equal(await get(),'지도');
      assert.equal(await p.locator('#full-map-panel').isVisible(),false);
    }
    await search('  5 호관  '); await hit(item('place:poi.building-5'));
    await hit('.find-guide');
    await p.locator('#nav-guidance[data-walk-action="start"]:visible').waitFor();
    assert.equal(await world(),'poi.building-5');
    await phone(); await hit(find); assert.equal(await get(),'');
    await hit('[data-find-section=recent]');
    await p.locator(item('place:poi.building-5')).waitFor(); await check('recent');
    await hit('[data-find-section=all]');
    await search('비룡탑');
    assert.equal(await p.locator('[data-find-item]').count(),0);
    await search('없는검색어'); assert.match(await p.locator('.find-status').innerText(),/없어요/);
    await search('   '); assert.ok(await p.locator('[data-find-item]').count()>5);
    await search('정석'); await hit(lib);
    await hit('.find-guide'); await check('confirm'); await hit('.find-keep');
    assert.equal(await world(),'poi.building-5');
    await hit('.find-guide'); await hit('.find-guide');
    assert.equal(await world(),'poi.jungseok');
    await p.locator('#nav-guidance[data-walk-action="start"]:visible').waitFor();
    await hit('#nav-guidance-cancel');
    await phone(); await hit('.campus-tabs button:nth-child(2)'); await hit(find);
    const lastItem=p.locator('[data-find-item]').last(); await lastItem.scrollIntoViewIfNeeded();
    const offset=()=>p.locator('.find-list').evaluate(list=>list.scrollTop);
    const position=await offset();assert.ok(position>0);
    await lastItem.click(); await back(); assert.ok(Math.abs(await offset()-position)<2);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.campus-tabs button:nth-child(2)').getAttribute('aria-pressed'),'true');
    await hit(find); await search('사진'); await hit('.smartphone-header button:last-child');
    await phone(); await hit(find); assert.equal(await get(),'');
    if(width===320||width===568) {
      await p.evaluate(()=>{document.documentElement.dataset.walkText='1';});
      await search('정석'); await hit(lib); await hit(more); await check('large');
    }
    assert.deepEqual(errors,[]);assert.equal(downloads.length,0);
    console.log('Campus find PASS',width,height);
  } catch (error) {
    const p = context.pages()[0];
    if (p) console.log('last UI', await p.evaluate(()=>document.body.innerText.slice(-430)).catch(()=>null));
    throw error;
  } finally {await context.close();}
}
try {
  for (const [w,h] of [[390,844],[320,568],[568,320],[1366,768]]) {
    if (!process.env.CAMPUS_UI_WIDTH || w === Number(process.env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally {await browser.close();}
