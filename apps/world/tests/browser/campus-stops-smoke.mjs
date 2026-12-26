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
  const downloads=[];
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
    await p.goto(origin+'/campus/?campusWalk=1&campusUi=phone&lobby=1'+(width===390?'&jeongseok=jsl-b':''),{waitUntil:'domcontentloaded'});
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
        path:process.env.CAMPUS_WALK_SHOTS+'-'+width+'-'+label+'.png',scale:'css',timeout:65000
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
    await hit('#phone-toggle');
    await hit('[data-walk="tour"]');
    await state('start');
    await scene('guide');
    await hit('#campus-walk-action');
    await state('pause');
    await hit('#phone-toggle');
    await hit('[data-campus-action="camera"]');
    await p.waitForFunction(()=>window.__INHAGAME_P0__.photoMode.active,null,{timeout:10000});
    assert.equal(await p.locator('#nav-guidance').isVisible(),false);
    await p.keyboard.press('Escape');
    await p.locator('.campus-tabs:visible').waitFor({timeout:10000});
    await hit('[data-walk="return"]');
    await state('resume');
    await scene('phone');
    await hit('#campus-walk-action');
    await state('pause');
    await p.evaluate(()=>{
      const d=window.__INHAGAME_P0__;
      d.__walkChat=d.online.chat;
      d.online.chat={signedIn:true,canChat:true,ownBubble:()=>null,submit(){throw Error('Unexpected chat send');}};
      d.chatPanel.refreshAvailability();
    });
    if (!await p.locator('#chat-toggle').isVisible()) await hit('#campus-social');
    await hit('#chat-toggle');
    await p.locator('#chat-form:visible').waitFor();
    await p.locator('#chat-input').fill('인하');
    await p.locator('#chat-input').dispatchEvent('compositionstart');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('#chat-input').inputValue(),'인하');
    assert.equal(await p.locator('#nav-guidance').isVisible(),false);
    await p.locator('#chat-input').dispatchEvent('compositionend');
    await p.keyboard.press('Escape');
    await state('resume');
    await p.evaluate(()=>{
      const d=window.__INHAGAME_P0__;
      d.online.chat=d.__walkChat;
      delete d.__walkChat;
      d.chatPanel.clearDraft();
      d.chatPanel.refreshAvailability();
    });
    await scene('after-chat');
    // Capture the route before the four-second arrival notice expires.
    const destination=await p.evaluate(()=>window.__INHAGAME_P0__.navigation.destination);
    await arrive('poi.main-hall');
    await scene('hall');
    await reveal('본관');
    await scene('postcard');
    assert.equal(downloads.length,0);
    if (width === 390) {
      // Click the shutter only after an explicit camera action. This context is discarded after QA.
      await hit('.walk-camera');
      await p.waitForFunction(()=>window.__INHAGAME_P0__.photoMode.active,null,{timeout:8000});
      assert.equal(downloads.length,0);
      const wait=p.waitForEvent('download',{timeout:40000});
      await hit('[data-photo-control="capture"]');
      const download=await wait;
      assert.match(download.suggestedFilename(),/\.png$/);
      assert.equal(await download.failure(),null);
      const bytes=await readFile(await download.path());
      assert.equal(bytes.subarray(1,4).toString(),'PNG');
      console.log('captured',bytes.length);
      await hit('[data-photo-control="close"]');
      assert.equal(await p.locator('#campus-arrival').isVisible(),false);
      await p.evaluate(destination=>{
        const d=window.__INHAGAME_P0__;
        d.navigation.setDestination(destination,{spaceId:'campus',position:d.player.getLocalPosition()});
      },destination);
      await arrive('poi.main-hall');await reveal('본관');
    }
    await hit('.walk-next');
    await state('start');
    await arrive('poi.inkyung-pond');
    await reveal('인경호');
    await scene('lake');
    await hit('.walk-next');
    assert.equal(await p.locator('.walk-postcard').count(),0);
    assert.equal(await p.evaluate(()=>window.__INHAGAME_P0__.navigation.destination),null);
    await p.waitForTimeout(350);
    assert.equal(await p.locator('#campus-arrival').isVisible(),false);
    await scene('end');
    // UI 20 uses local visual QA mode exclusively. Production entry checks remain untouched.
    if (width === 390) {
      const navigate = async (point, y=1.15) => {
        await p.evaluate(({point,y})=>{
          const d=window.__INHAGAME_P0__;
          d.controller.velocityY=0;d.player.setLocalPosition(point.x,y,point.z);
        },{point,y});
      };
      const plan=await p.evaluate(async()=>{
        const {JEONGSEOK_ENTRANCE,JEONGSEOK_LAYOUTS}=await import('/src/jeongseok/interior-rooms.js');
        const {JEONGSEOK_GATE}=await import('/src/jeongseok/gate-layout.js');
        return {door:JEONGSEOK_ENTRANCE.position,reader:JEONGSEOK_GATE.position,
          floors:Object.fromEntries(Object.entries(JEONGSEOK_LAYOUTS).map(([id,r])=>[id,{
            portals:r.portals.map(portal=>({target:portal.target,position:portal.position})),
            exit:r.exit.position}]))};
      });
      const transition=async (name,id)=>{
        const to='ROOM_JEONGSEOK_'+name;
        await p.waitForFunction(id=>window.__INHAGAME_P0__.contextActions.active?.id===id,id,{timeout:18000});
        await hit('#context-action');
        await p.waitForFunction(to=>{
          const d=window.__INHAGAME_P0__;
          return d.rooms.currentSpace===to && !d.rooms.status().busy;
        },to,{timeout:23000});
        await p.waitForFunction(lobby=>{
          const el=document.getElementById('campus-exit');
          return el && !el.hidden && el.textContent.includes(lobby?'캠퍼스 출구':'1층 로비');
        },name==='LOBBY',{timeout:10000});
        assert.equal(await p.locator('#nav-guidance').isVisible(),false);
        assert.ok(await p.locator('#campus-exit').isVisible());
        console.log('room',name,await p.locator('#campus-exit').innerText());
        await p.waitForTimeout(1000);
      };
      await navigate(plan.door,2.8);
      await p.locator('#campus-exit:visible').waitFor({timeout:20000});
      assert.match(await p.locator('#campus-exit').innerText(),/공개 로비 입장 가능/);
      await transition('LOBBY','jeongseok-door');
      await navigate(plan.reader);
      await p.locator('#jeongseok-gate:visible').waitFor({timeout:15000});
      await scene('reader');
      const [gate,sign]=await Promise.all(['#jeongseok-gate','#campus-exit'].map(id=>p.locator(id).boundingBox()));
      assert.ok(gate.y>=sign.y+sign.height);
      let from='LOBBY';
      for (const name of ['B1_READING','B1_CREATIVE','B1','B2','B1','1F','2F','3F','4F','5F','6F']){
        const current=plan.floors['ROOM_JEONGSEOK_'+from];
        await navigate(current.portals.find(portal=>portal.target==='ROOM_JEONGSEOK_'+name).position);
        await transition(name,'jeongseok-portal');
        from=name;
      }
      await scene('sixth');
      await navigate(plan.floors.ROOM_JEONGSEOK_6F.exit);
      await transition('LOBBY','room-door');
    }
    assert.deepEqual(errors,[]);
    console.log('Campus stops PASS',width,height);
  } catch (error) {
    console.error('Page errors', errors);
    const p=context.pages()[0];
    if (p) console.error('Last UI',await p.evaluate(()=>[document.body.innerText.slice(-340),
      window.__INHAGAME_P0__?.navigation?.errors(),document.querySelector('#campus-arrival')?.outerHTML?.slice(0,300)]));
    throw error;
  } finally { await context.close(); }
}

try {
  for (const [w,h] of [[390,844],[320,568],[568,320],[1366,768]]) {
    if (!process.env.CAMPUS_UI_WIDTH || w === Number(process.env.CAMPUS_UI_WIDTH)) await exercise(w,h);
  }
} finally { await browser.close(); }
