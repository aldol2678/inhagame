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
  let memberOnly = false;
  try {
    await context.route('**/*',route=>{
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/api/world-attendance') return route.fulfill({
        status:memberOnly ? 403 : 401, json:{error:memberOnly ? 'PERMANENT_ACCOUNT_REQUIRED' : 'AUTH_REQUIRED'}
      });
      if (url.pathname === '/api/world-attendance-claim') errors.push('Unexpected claim');
      if (url.pathname.startsWith('/api/')) return route.fulfill({status:204,body:''});
      const path = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
      if (!Object.hasOwn(manifest.files,path)) return route.abort();
      return route.fulfill({path:join(root,path),...(path.endsWith('.mjs') ? {contentType:'text/javascript'} : {})});
    });
    const p = await context.newPage();
    p.setDefaultTimeout(90000);
    p.on('pageerror',e=>errors.push(e.message));
    const hit = async selector => {
      if (!mobile && await p.evaluate(()=>Boolean(document.pointerLockElement))) {
        await p.evaluate(()=>document.exitPointerLock());
        await p.waitForFunction(()=>!document.pointerLockElement);
      }
      const b = p.locator(selector).first();
      return mobile ? b.tap() : b.click();
    };
    const check = async action => {
      await p.locator('#nav-guidance[data-walk-action="'+action+'"]:visible').waitFor();
      const rect = id => p.locator(id).boundingBox();
      const [bar,button,cancel,map,old] = await Promise.all(
        ['#nav-guidance','#campus-walk-action','#nav-guidance-cancel','#minimap','#auto-move-hud'].map(rect));
      assert.equal(old,null);
      for (const box of [button,cancel]) assert.ok(box.width>=44 && box.height>=44);
      assert.ok(button.x + button.width <= cancel.x + 1);
      assert.ok(!map || bar.x+bar.width <= map.x+1 || map.x+map.width <= bar.x+1 || bar.y+bar.height <= map.y+1);
      assert.equal(await p.locator('#nav-guidance-title').textContent(),'본관');
    };
    await p.goto(origin+'/campus/?campusWalk=1&campusUi=phone&lobby=1',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus?.().loading?.finished,null,{timeout:240000});
    await hit('#main-gate-start');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    if (process.env.CAMPUS_UI_STATIC === '1') await p.evaluate(()=>{window.__INHAGAME_P0__.app.autoRender=false;});
    await hit('#phone-toggle');
    await hit('[data-walk="tour"]'); await check('start');
    await hit('#campus-walk-action'); await check('pause');
    await hit('#campus-walk-action'); await check('resume');
    await hit('#campus-walk-action'); await check('pause');
    await hit('#phone-toggle');
    await hit('[data-walk="return"]'); await check('resume');
    await hit('#nav-guidance-cancel');
    await p.locator('#nav-guidance').waitFor({state:'hidden'});
    await hit('#phone-toggle');
    await hit('.campus-tabs button:nth-child(2)');
    await hit('[data-campus-action="attendance"]');
    const panel = p.locator('#attendance-panel');
    await panel.getByText('접속 다시 확인').waitFor();
    memberOnly = true;
    await hit('#attendance-panel .shop-retry');
    await panel.getByText(/회원 전용/).waitFor();
    assert.equal(await panel.locator('.shop-retry').count(),0);
    await hit('.smartphone-header button');
    await hit('.campus-compare [data-mode="classic"]:visible');
    await p.locator('#hud-menu-toggle').waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.campusWalk),undefined);
    assert.deepEqual(errors,[]);
    console.log('Campus Walk PASS',width,height);
  } finally { await context.close(); }
}

try {
  for (const [w,h] of [[390,844],[320,568],[568,320],[1366,768]]) {
    if (!process.env.CAMPUS_UI_WIDTH || w === Number(process.env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally { await browser.close(); }
