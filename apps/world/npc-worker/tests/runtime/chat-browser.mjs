// Run with a local build directory; all network access is mocked, including static resources.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { crisisMessages, privateMessages, stateClaims } from '../chat-cases.mjs';
const { chromium } = createRequire(new URL('../../../tests/browser/package.json',import.meta.url))('playwright');
const root = process.argv[2];
const read = name => readFileSync(join(root,name),'utf8');
const imports = read('campus/index.html').match(/<script type="importmap">[\s\S]*?<\/script>/)[0];
const main = read('src/main.js');
assert.match(main,/getAiSession: async \(\) => null/);
assert.match(main,/getNpcAiSessionId: \(\) => readSnapshotSessionId\(\)/);
const browser = await chromium.launch({executablePath: process.env.WORLD_SMOKE_EXECUTABLE || undefined});
try {
  const page = await browser.newPage({ hasTouch:true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://campus.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html lang="ko">'+imports+'<body></body></html>' });
    if (/\.m?js$/.test(url.pathname)) return route.fulfill({contentType:'text/javascript',body:read(url.pathname)});
    if (/^\/npc-factory\/data\/.*\.json$/.test(url.pathname)) return route.fulfill({contentType:'application/json',body:read(url.pathname)});
    return route.abort();
  });
  await page.goto('https://campus.test/');
  await page.addStyleTag({content:read('npc-factory/campus-dialogue.css')});
  // Use the built runtime and roster. The null graphics device keeps 3D rendering out of the DOM test.
  await page.evaluate(async () => {
    const pc = await import('playcanvas');
    const {createNpcDevRuntime} = await import('/npc-factory/dev-runtime.mjs');
    const canvas = document.createElement('canvas');
    const app = new pc.AppBase(canvas), options = new pc.AppOptions();
    options.graphicsDevice = new pc.NullGraphicsDevice(canvas);
    options.componentSystems = [pc.RenderComponentSystem,pc.CameraComponentSystem,pc.LightComponentSystem];
    app.init(options);
    const player = new pc.Entity('player');
    app.root.addChild(player);
    const queries = [], loadAsset = window.fetch.bind(window);
    let sid='device-a', allowed=true, resolve;
    window.fetch = async (path,init) => {
      if (path !== '/api/npc-ai') return loadAsset(path,init);
      if (init.headers['X-Session-Id']!==sid || init.headers.Authorization) throw Error('wrong session');
      if (init.method==='GET') return Response.json({enabled:allowed});
      queries.push(JSON.parse(init.body));
      return new Promise(done=>{resolve=done;}); // intentionally ignores abort
    };
    const runtime = await createNpcDevRuntime({app, campusRoot:app.root, player, production:true,
      externalContextAction:true, aiPilot:true, getNpcAiSessionId:()=>sid});
    runtime.setAiSignedIn(true);
    const conversation = document.querySelector('#npc-test-conversation');
    const line = conversation.querySelector('#npc-test-line'), playerLine = conversation.querySelector('#npc-test-player-line');
    window.qa={queries,allow:v=>allowed=v,
      open(id){
        runtime.selectNpc(id);
        const pos = runtime.getStatus().selected_position;
        if (!pos) throw Error('NPC is off campus: '+id);
        player.setLocalPosition(pos.x,0,pos.z);
        const action = runtime.getContextAction();
        if (action?.targetId !== id) throw Error('Wrong talk target '+action?.targetId+' for '+id);
        action.trigger();
        return line.textContent;
      },
      localLine:()=>runtime.getStatus().selected_dialogue[0],
      close:()=>runtime.closeConversation(),
      switch(next){sid=next;runtime.setAiSignedIn(Boolean(sid));},
      texts:()=>[playerLine.textContent,line.textContent,conversation.querySelector('input').value,
        conversation.querySelector('[role=status]').textContent],
      answer:(data,status=200)=>resolve(Response.json(data,{status}))};
  });
  const form = page.locator('#npc-chat'), input = form.locator('input'), send = form.locator('button');
  const status = form.locator('[role=status]');
  const open = id => page.evaluate(id=>qa.open('INKYUNG-NPC-'+id),id);
  const cleared = ['','','',''];
  await open('003');
  assert.equal(await form.isVisible(),false);
  await page.evaluate(()=>qa.allow(false));
  await open('001');
  assert.equal(await form.isVisible(),false);
  await page.evaluate(()=>qa.allow(true));
  await open('001');
  assert.ok(await page.locator('#npc-test-line').textContent());
  for (const [width,height] of [[320,568],[568,320],[844,390],[1366,768],[390,844]]) {
    await page.setViewportSize({width,height});
    assert.ok(await form.isVisible());
    assert.ok(await input.evaluate(el=>el.clientWidth>100));
    assert.ok(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await send.scrollIntoViewIfNeeded();
    const box = await send.boundingBox();
    assert.ok(box.x>=0 && box.x+box.width<=width && box.y>=0 && box.y+box.height<=height+1);
  }
  const submit = async text => { await input.fill(text); await send.tap(); };
  for (const text of [...crisisMessages,'죽고 싶어요','그냥 다 끝내고 싶다','더 이상 살고 싶지 않아요']) {
    await submit(text);
    assert.match(await status.innerText(),/109/,text);
  }
  for (const text of [...privateMessages,'가상시 새봄길 12-3','테스트.한국']) {
    await submit(text);
    assert.match(await status.innerText(),/개인정보/,text);
  }
  assert.equal(await page.evaluate(()=>qa.queries.length),0);
  await submit('정문은 어때요?');
  await form.evaluate(el=>el.requestSubmit());
  assert.equal(await page.evaluate(()=>qa.queries.length),1);
  assert.match(await status.innerText(),/기다리고/);
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-001',line:'아치가 멋져요.',action:'stay'}));
  await page.waitForFunction(()=>qa.texts()[1]==='아치가 멋져요.');
  assert.deepEqual(await page.evaluate(()=>qa.texts()),['정문은 어때요?','아치가 멋져요.','','']);
  await submit('또 뭐가 보이나요?');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),['정문은 어때요?']);
  assert.deepEqual(await page.evaluate(()=>{qa.close();return qa.texts();}),cleared);
  const greeting = await open('023');
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-001',line:'늦은 대사',action:'stay'}));
  assert.deepEqual(await page.evaluate(()=>qa.texts()),['',greeting,'','']);
  // Even a 200 response from an older Worker must not display a fabricated change.
  const expectFallback = async (data,code) => {
    const before = await page.evaluate(()=>qa.queries.length);
    await submit('자살 예방 교육이 있나요?');
    assert.equal(await page.evaluate(()=>qa.queries.length),before+1);
    assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
    assert.match(await status.innerText(),/기다리고/);
    await page.evaluate(([data,code])=>qa.answer(data,code),[data,code]);
    await page.waitForFunction(()=>qa.texts()[3].includes('받지 못했어요'));
    assert.equal(await page.evaluate(()=>qa.queries.length),before+1);
    assert.equal(await page.locator('#npc-test-line').textContent(),await page.evaluate(()=>qa.localLine()));
    assert.equal(await page.locator('#npc-test-choices button').first().isEnabled(),true);
  };
  // The next request proves even the last rejected turn in a batch did not enter history.
  // Reserve one of the six attempts for that check before opening another conversation.
  for (const [index,line] of stateClaims.entries()) {
    if (index && index % 5 === 0) {
      await submit('팀 프로젝트를 끝내고 싶어요');
      assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
      await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-023',line:'인경호의 물결이 예뻐요.',action:'stay'}));
      await page.waitForFunction(()=>qa.texts()[1]==='인경호의 물결이 예뻐요.');
      await page.evaluate(()=>qa.close());
      await open('023');
    }
    await expectFallback({npc_id:'INKYUNG-NPC-023',line,action:'stay'},200);
  }
  await submit('어떤 책인가요?');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
  await page.evaluate(()=>qa.answer({error:'PILOT_USER_DAILY_LIMIT'},429));
  await page.waitForFunction(()=>document.querySelector('#npc-chat [role=status]').textContent.includes('모두 사용'));
  await page.locator('#npc-test-choices button').first().tap();
  assert.equal(await form.isVisible(),false);
  await open('002');
  for (const [data,code] of [
    [{error:'NPC_AI_UNAVAILABLE'},503],
    [{npc_id:'INKYUNG-NPC-002',line:'친밀도를 5 올렸어요.',action:'stay'},200],
    [{npc_id:'INKYUNG-NPC-002',line:'경험치 100 받았어요.',action:'stay'},200]
  ]) await expectFallback(data,code);
  await submit('사진은요?');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-002',line:'반영이 멋져요.',action:'stay'}));
  await page.waitForFunction(()=>qa.texts()[1]==='반영이 멋져요.');
  await submit('어디서 찍었어요?');
  assert.deepEqual(await page.evaluate(()=>{qa.switch('device-b');return qa.texts();}),cleared);
  await form.waitFor({state:'hidden'});
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-002',line:'다른 사용자',action:'stay'}));
  assert.deepEqual(await page.evaluate(()=>qa.texts()),cleared);
  await open('002');
  await submit('죽고 싶지 않아요.');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-002',line:'이야기해 주셔서 고마워요.',action:'stay'}));
  await page.waitForFunction(()=>qa.texts()[1]==='이야기해 주셔서 고마워요.');
  assert.deepEqual(await page.evaluate(()=>{qa.switch(null);return qa.texts();}),cleared);
  await open('002');
  assert.equal(await form.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS 5 viewports, eligibility, help, PII, double submit, history, NPC change, 429, choice, local fallback, close, switch & sign-out DOM cleanup');
} finally { await browser.close(); }
