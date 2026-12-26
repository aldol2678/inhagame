// WORLD_SMOKE_DISABLE_WEBGPU=1 node tests/browser/campus-ui-smoke.mjs
import assert from 'node:assert/strict';
import { startSmoke, TIMEOUT_MS } from './harness.mjs';
import { mkdir } from 'node:fs/promises';

const output = process.env.CAMPUS_UI_SHOTS;
if (output) await mkdir(output, {recursive:true});
async function exercise(width, height, mobile) {
  const smoke = await startSmoke({viewport: {width,height},
    contextOptions: {isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce', deviceScaleFactor:Number(process.env.CAMPUS_UI_DPR || 1)}});
  try {
    const p = await smoke.context.newPage();
    p.setDefaultTimeout(45000);
    const fatal = smoke.watch(p);
    p.on('pageerror',error=>console.log(error.message,error.stack));
    p.on('console',m=>{if(m.type()==='error') console.log(m.text())});
    const sel = s => p.locator(s).first();
    const hit = async s => {
      // Like boot-smoke, use the browser Escape equivalent when gameplay owns the mouse.
      if (!mobile && await p.evaluate(() => Boolean(document.pointerLockElement))) {
        await p.evaluate(() => document.exitPointerLock());
        await p.waitForFunction(() => document.pointerLockElement === null);
      }
      return mobile ? sel(s).tap() : sel(s).click();
    };
    const app = key => hit('[data-campus-action="'+key+'"]');
    const mode = key => hit('[data-mode="'+key+'"]:visible');
    const shot = async key => {
      if (output) await p.screenshot({path:output+'/'+width+'-'+key+'.png',timeout:60000});
    };
    const checkHome = async () => {
      await sel('.campus-launcher:not([hidden])').waitFor();
      const result = await p.evaluate(() => {
        const box=document.querySelector('.smartphone-content');
        return { width:box.scrollWidth, inside:box.clientWidth, inert:document.querySelector('#application').inert,
          focus:document.activeElement.tagName+' '+document.activeElement.className,
          active:document.querySelector('.smartphone').contains(document.activeElement),text:box.innerText.slice(0,150)};
      });
      assert.ok(result.width<=result.inside+1 && result.inert && result.active,JSON.stringify(result));
    };
    await p.goto(smoke.origin+'/campus/?campusUi=classic&envTime=day&envWeather=clear',{waitUntil:'domcontentloaded'});
    await Promise.race([p.waitForFunction(()=>window.__INHAGAME_P0__?.getStatus().loading?.finished,null,{timeout:TIMEOUT_MS}),fatal]);
    console.log('world ready',width);
    if (process.env.CAMPUS_UI_STATIC === "1") await p.evaluate(()=>{window.__INHAGAME_P0__.app.autoRender=false;});
    await shot('classic');
    await hit('#hud-menu-toggle'); await mode('hud');
    await sel('#campus-social').waitFor();
    assert.ok(await sel('#hud-menu-toggle').isVisible());
    if (!mobile) assert.equal(await p.evaluate(()=>!!document.pointerLockElement), false, 'comparison keeps the cursor free');
    await hit('#hud-menu-toggle'); await mode('phone');
    assert.equal(await sel('#hud-menu-toggle').isVisible(),false);
    assert.ok(await sel('#chat-toggle').isVisible());
    assert.equal(await sel('#emote-toggle').isVisible(),false);
    if (mobile) {
      const glyph = id => sel(id).evaluate(el => getComputedStyle(el, '::before').backgroundImage);
      assert.match(await glyph('#jump'), /campus-v1\/jump\.svg/);
      assert.match(await glyph('#run'), /campus-v1\/run\.svg/);
      await hit('#run'); await sel('#run[aria-pressed="true"]').waitFor();
      assert.match(await glyph('#run'), /campus-v1\/walk\.svg/);
      await hit('#run'); await sel('#run[aria-pressed="false"]').waitFor();
    }
    // As in mobile-hud-smoke, simulate a signed-in chat locally. Never submit.
    assert.equal(await sel('#chat-toggle').getAttribute('aria-disabled'), 'true');
    await p.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      d.__campusOriginalChat = d.online.chat;
      d.online.chat = {signedIn:true, canChat:true, ownBubble:()=>null};
      d.chatPanel.refreshAvailability();
    });
    await hit('#chat-toggle');
    await sel('#chat-form').waitFor();
    assert.equal(await p.evaluate(()=>document.activeElement.id),'chat-input');
    await p.keyboard.press('Escape');
    await sel('#chat-form').waitFor({state:'hidden'});
    await p.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      d.online.chat = d.__campusOriginalChat;
      delete d.__campusOriginalChat;
      d.chatPanel.refreshAvailability();
    });
    await shot('walk');
    await hit('#campus-social');
    assert.ok(await sel('#emote-toggle').isVisible());
    await hit('#campus-social');
    if (mobile) await hit('#phone-toggle'); else await p.keyboard.press('n');
    await shot('phone'); await checkHome();
    await app('student-id'); await sel('.smartphone-student-card').waitFor();
    await p.keyboard.press('Escape'); await checkHome();
    await app('open-inventory'); await sel('#inventory-panel').waitFor();
    await hit('#inventory-panel .profile-close'); await checkHome();
    await app('open-quest-journal'); await sel('#quest-journal-panel').waitFor();
    await p.keyboard.press('Escape'); await checkHome();
    await hit('.campus-tabs button:nth-child(3)'); await app('notifications');
    await sel('.smartphone-notifications-host').waitFor();
    await p.keyboard.press('Escape'); await checkHome();
    assert.equal(await sel('.campus-tabs [aria-pressed=true] span').textContent(),'소통');
    await hit('.campus-tools button:first-child'); await sel('.smartphone-grid').waitFor();
    await p.keyboard.press('Escape'); await checkHome();
    await hit('.campus-tabs button:nth-child(2)');
    await app('maps'); await sel('.full-map-search-input').fill('본관');
    await hit('.full-map-search-result');
    await hit('#full-map-set-destination');
    await sel('#nav-guidance').waitFor(); await shot('route');
    await hit('#minimap-open-map');
    await sel('.full-map-search-input').fill('본관');
    await hit('.full-map-search-result');
    await hit('#full-map-auto-move');
    await sel('#auto-move-cancel').waitFor();
    await hit('#auto-move-cancel'); await sel('#auto-move-resume').waitFor();
    await shot('pause');
    await hit('#auto-move-resume'); await sel('#auto-move-cancel').waitFor();
    await hit('#phone-toggle'); await checkHome();
    await p.keyboard.press('Escape');
    await sel('#auto-move-resume').waitFor();
    await hit('#nav-guidance-cancel'); await sel('#nav-guidance').waitFor({state:'hidden'});
    await hit('#phone-toggle'); await mode('classic');
    assert.equal(await sel('#campus-social').isVisible(),false);
    assert.equal(await sel('#hud-menu-toggle').isVisible(),true);
    await hit('#phone-toggle'); await sel('.smartphone-grid').waitFor();
    assert.deepEqual(smoke.problems,[]);
    console.log('campus UI PASS', width, height);
  } finally { await smoke.close(); }
}
for (const [width,height,mobile] of [[390,844,true],[568,320,true],[1366,768,false]]) {
  if (!process.env.CAMPUS_UI_WIDTH || width===Number(process.env.CAMPUS_UI_WIDTH)) await exercise(width,height,mobile);
}
