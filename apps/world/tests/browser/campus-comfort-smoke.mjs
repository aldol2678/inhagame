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
    p.setDefaultTimeout(65000);
    p.on('pageerror',e=>{console.error('page error',e.message);errors.push(e.message);});
    const hit = async selector => {
      if (!mobile && await p.evaluate(()=>Boolean(document.pointerLockElement))) {
        await p.evaluate(()=>document.exitPointerLock());
        await p.waitForFunction(()=>!document.pointerLockElement);
      }
      const b = p.locator(selector).first();
      return mobile ? b.tap() : b.click();
    };
    await p.goto(origin+'/campus/?campusWalk=1&campusUi=phone&lobby=1',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus?.().loading?.finished,null,{timeout:240000});
    console.log('step booted');
    await hit('#main-gate-start');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    if (process.env.CAMPUS_UI_STATIC === '1') await p.evaluate(()=>{
      Object.defineProperty(window.__INHAGAME_P0__.app,'autoRender',{get:()=>false,set(){},configurable:true});
    });
    const open = async () => {
      await hit('#phone-toggle');
      await hit('[data-campus-action="settings"]');
      await hit('[data-settings-target="controls"]');
      await p.locator('#walk-controls').waitFor();
    };
    const choice = name => hit('[data-choice="' + name + '"]');
    const apply = () => hit('.walk-commit button:last-child');
    const state = () => p.evaluate(() => [
      document.body.classList.contains('joystick-right'),
      document.documentElement.hasAttribute('data-walk-large'),
      document.documentElement.hasAttribute('data-walk-text')
    ]);
    const keys = async () => p.evaluate(()=>{
      for (const c of 'NQFMVE') {
        document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Key'+c,key:c,isComposing:true,bubbles:true}));
      }
      return [window.__INHAGAME_P0__.controller.keys.size,document.querySelector('#world-smartphone').hidden];
    });
    assert.deepEqual(await keys(),[0,true]);
    assert.deepEqual(await state(),[false,false,false]);
    await open();
    if (await p.locator('#walk-browser-zoom').isVisible()) {
      console.log('step exit fullscreen');
      await hit('#walk-browser-zoom');
      await p.locator('#walk-browser-zoom').waitFor({state:'hidden'});
    }
    await choice('side-right');
    await choice('buttons-1.2');
    await choice('text-1.2');
    await hit('.walk-caption button');
    assert.match(await p.locator('.walk-sample').innerText(),/상승/);
    assert.deepEqual(await state(),[false,false,false]);
    await hit('.walk-commit button:nth-child(2)');
    assert.equal(await p.locator('.walk-sample').getAttribute('data-side'),'left');
    await choice('side-right');
    await choice('buttons-1.2');
    await choice('text-1.2');
    await apply();
    assert.deepEqual(await state(),[true,true,true]);
    console.log('step settings applied');
    await hit('.walk-commit button:first-child');
    assert.deepEqual(await state(),[true,true,true]);
    await p.keyboard.press('Escape');
    await hit('[data-settings-target="controls"]');
    assert.equal(await p.locator('.walk-sample').getAttribute('data-side'),'right');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    const loc = p.locator('.location-chip');
    await loc.focus();
    await p.keyboard.press('Enter');
    await p.locator('.walk-place[open]').waitFor();
    assert.equal(await p.locator('.walk-place strong').first().textContent(),await p.locator('#zone').textContent());
    assert.equal(await p.evaluate(()=>window.__INHAGAME_P0__.controller.inputEnabled),false);
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    console.log('step location closed');
    let scale;
    if (mobile) {
      const cdp = await context.newCDPSession(p);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      console.log('viewport',await p.evaluate(()=>document.querySelector('meta[name=viewport]').content));
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2});
      await p.waitForFunction(()=>visualViewport.scale===2);
      console.log('zoom',await p.evaluate(()=>[visualViewport.scale,innerWidth,visualViewport.width]));
      scale = await p.evaluate(()=>visualViewport.scale);
      await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
      await p.waitForFunction(()=>visualViewport.scale===1);
      const point = async (id, index, shift=0) => {
        const b = await p.locator(id).boundingBox();
        return {x:b.x+b.width/2+shift,y:b.y+b.height/2,id:index};
      };
      const touch = (type,...touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      const pad = await point('#joystick',1,32);
      const jump = await point('#jump',2);
      assert.ok(pad.x > jump.x);
      await touch('touchStart',pad);
      await touch('touchStart',pad,jump);
      await p.waitForFunction(()=>{const c=window.__INHAGAME_P0__.controller; return c.touchVector.x>0 && c.ascendHeld;});
      await p.setViewportSize({width:height,height:width});
      await p.waitForFunction(()=>{const c=window.__INHAGAME_P0__.controller; return !c.touchVector.x && !c.ascendHeld;});
      await touch('touchCancel');
      await touch('touchStart',await point('#joystick',3,-32));
      await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.touchVector.x<0);
      await touch('touchCancel');
      await p.waitForFunction(()=>!window.__INHAGAME_P0__.controller.touchVector.x);
      await hit('#run');
      assert.equal(await p.locator('#run').getAttribute('aria-pressed'),'true');
      await hit('#run');
      await p.setViewportSize({width,height});

      console.log('step two touches, rotate, cancel, sprint, zoom');
    }
    console.log('step guidance');
    await p.keyboard.press('n');
    await hit('[data-walk="tour"]');
    const action = p.locator('#campus-walk-action');
    await action.waitFor();
    await action.focus();
    await p.keyboard.press('Space');
    await p.locator('#nav-guidance[data-walk-action=pause]').waitFor();
    await loc.focus();
    await p.keyboard.press('Space');
    await p.locator('.walk-place[open]').waitFor();
    assert.match(await p.locator('.walk-place').innerText(),/본관/);
    await p.keyboard.press('Escape');
    await p.locator('#nav-guidance[data-walk-action=resume]').waitFor();
    await p.locator('#nav-guidance-cancel').press('Enter');
    await p.locator('#nav-guidance').waitFor({state:'hidden'});
    await open();
    await hit('.walk-commit button:first-child');
    await apply();
    assert.deepEqual(await state(),[false,false,false]);
    if (mobile) assert.equal(scale,2);
    const position = () => p.evaluate(()=>{const v=window.__INHAGAME_P0__.player.getLocalPosition();return [v.x,v.z]});
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.controller.inputEnabled);
    await p.keyboard.press('n');
    const before = await position();
    for (const mode of ['classic','hud','phone']) {
      if (mode!=='classic') await hit('#hud-menu-toggle');
      await hit('.campus-compare [data-mode="'+mode+'"]:visible');
      assert.equal(await p.evaluate(()=>document.documentElement.dataset.campusWalk==='1'),mode!=='classic');
      assert.equal(await p.locator('#walk-controls').count(),mode==='classic'?0:1);
      assert.equal(new URL(p.url()).searchParams.get('campusUi'),mode);
      const hub = new URL(await p.locator('.campus-topbar .return-home').getAttribute('href'),origin);
      assert.equal(hub.searchParams.get('campusWalk'),'1');
      assert.equal(hub.searchParams.get('campusUi') || 'phone',mode);
    }
    assert.deepEqual(await position(),before);
    console.log('step classic, hud, phone and return links');
    assert.deepEqual(errors,[]);
    console.log('Campus comfort PASS',width,height);
  } catch (error) {
    const p=context.pages()[0];
    if (p) console.error('Last UI',await p.evaluate(()=>[document.body.innerText.slice(-340),document.activeElement?.id]));
    throw error;
  } finally { await context.close(); }
}

try {
  for (const [w,h] of [[390,844],[1366,768]]) {
    if (!process.env.CAMPUS_UI_WIDTH || w === Number(process.env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally { await browser.close(); }
