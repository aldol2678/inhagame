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
    await p.goto(origin+'/campus/?campusFind=0&campusJournal=0&lobby=1',{waitUntil:'domcontentloaded'});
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
      const r = await p.evaluate(id => {
        const d=window.__INHAGAME_P0__, dest=d.navigation.destination;
        if (dest?.poiId !== id) throw Error('Unexpected POI '+dest?.id);
        const {x,z}=dest.approach;
        d.controller.velocityY=0;
        d.player.setLocalPosition(x,d.controller.groundY,z);
        return d.navigation.update({position:d.player.getLocalPosition(),spaceId:'campus'}).status;
      },id);
      assert.equal(r,'ARRIVED');
      await p.locator('#campus-arrival:visible').waitFor({timeout:18000});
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
    const tab = n => hit('.campus-tabs button:nth-child(' + n + ')');
    const open = '[data-explore-open="next"]';
    const five = '[data-explore-place="poi.building-5"]';
    const hall = '[data-explore-place="poi.main-hall"]';
    const back = () => hit('.smartphone-header button');
    const check = async name => {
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
    await phone();
    assert.equal(await p.locator(open).count(),0);
    await hit('[data-walk=tour]');
    await arrive('poi.main-hall'); await reveal('본관');
    await hit('.walk-next');
    await arrive('poi.inkyung-pond'); await reveal('인경호');
    if (width===390) await p.evaluate(()=>window.__INHAGAME_P0__.navigation.clearDestination('arrived-dismiss'));
    await hit('.walk-next');
    assert.equal(await destination(),null);
    assert.equal(await p.locator('#world-smartphone').isVisible(),false);
    await phone(); await scene('home');
    await hit(open); await check('list');
    assert.equal(await p.locator('[data-explore-place]').count(),3);
    await hit(five); await check('detail');
    assert.ok(await p.locator('.explore-map canvas').isVisible());
    console.log('distances',await p.locator('.explore-metric').innerText());
    assert.equal(await destination(),null);
    await back(); await p.keyboard.press('Escape');
    assert.equal(await destination(),null);
    await hit(open); await hit(five); await hit('.explore-guide');
    await state('start');
    assert.equal(await destination(),'poi.building-5');
    await hit('#campus-walk-action'); await state('pause');
    await hit('#campus-walk-action'); await state('resume');
    await hit('#campus-walk-action'); await state('pause');
    await phone();
    assert.equal(await p.locator(open).count(),0);
    assert.equal(await p.locator('[data-walk=return]').count(),1);
    const alternate = async () => {
      await tab(2); await hit('[data-explore-open=alternate]'); await hit(hall);
      await hit('.explore-guide'); await check('confirm');
      assert.equal(await destination(),'poi.building-5');
    };
    await alternate(); await hit('.explore-keep'); await state('resume');
    assert.equal(await destination(),'poi.building-5');
    await phone(); await alternate(); await hit('.explore-guide'); await state('start');
    assert.equal(await destination(),'poi.main-hall');
    await hit('#nav-guidance-cancel');
    assert.equal(await destination(),null);
    assert.equal(downloads.length,0); assert.deepEqual(errors,[]);
    console.log('Campus explore PASS',width,height);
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
