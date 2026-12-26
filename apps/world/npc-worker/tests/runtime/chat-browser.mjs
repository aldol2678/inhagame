// Run with a local build directory; all network access is mocked, including static resources.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(new URL('../../../tests/browser/package.json',import.meta.url))('playwright');
const root = process.argv[2];
const read = name => readFileSync(join(root,name),'utf8');
const src = read('npc-factory/dev-runtime.mjs');
const panelSource = src.slice(src.indexOf('function addPanel('),src.indexOf('export async function createNpcDevRuntime('));
const main = read('src/main.js');
assert.match(main,/getAiSession: async \(\) => null/);
assert.match(main,/getNpcAiSessionId: \(\) => readSnapshotSessionId\(\)/);
assert.match(src,/chat\?\.close\(\)/);
const browser = await chromium.launch({executablePath: process.env.WORLD_SMOKE_EXECUTABLE || undefined});
try {
  const page = await browser.newPage({ hasTouch:true });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://campus.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html lang="ko"><body></body></html>' });
    if (['/npc-factory/npc-chat-panel.mjs','/npc-factory/npc-chat-policy.mjs'].includes(url.pathname)) {
      return route.fulfill({ contentType:'text/javascript',body:read(url.pathname) });
    }
    return route.abort();
  });
  await page.goto('https://campus.test/');
  await page.addStyleTag({content:read('npc-factory/campus-dialogue.css')});
  await page.addScriptTag({type:'module',content:`
    import {mountNpcChat} from '/npc-factory/npc-chat-panel.mjs';
    ${panelSource}
    const panel=addPanel(true,true), conversation=panel.querySelector('#npc-test-conversation');
    panel.classList.add('npc-conversation-open');
    panel.hidden=conversation.hidden=false;
    const queries=[], replies=[];
    let sid='device-a', allowed=true, resolve;
    const chat=mountNpcChat({conversation,getSessionId:()=>sid,
      fetcher:async(path,init)=>{
        if (path!=='/api/npc-ai'||init.headers['X-Session-Id']!==sid||init.headers.Authorization) throw Error('wrong endpoint');
        if (init.method==='GET') return Response.json({enabled:allowed});
        queries.push(JSON.parse(init.body));
        return new Promise(done=>{resolve=done;}); // intentionally ignores abort
      },
      onReply:(question,line)=>{
        replies.push(line);
        panel.querySelector('#npc-test-line').textContent=line;
        const player=panel.querySelector('#npc-test-player-line');
        player.hidden=false;player.textContent=question;
      }
    });
    panel.querySelector('#npc-test-speaker').textContent='나나율';
    panel.querySelector('#npc-test-line').textContent='정문에서 만나요.';
    const choice=document.createElement('button');
    choice.textContent='관심사 이야기';
    choice.onclick=()=>{chat.suspend();choice.textContent='선택지 사용 가능';};
    panel.querySelector('#npc-test-choices').append(choice);
    window.qa={chat,queries,replies,allow:v=>allowed=v,switch:()=>sid='device-b',
      answer:(data,status=200)=>resolve(Response.json(data,{status}))};
  `});
  await page.waitForFunction(()=>window.qa);
  const form = page.locator('#npc-chat'), input = form.locator('input'), send = form.locator('button');
  const status = form.locator('[role=status]');
  const open = id => page.evaluate(id=>qa.chat.home('INKYUNG-NPC-'+id),id);
  await open('009');
  assert.equal(await form.isVisible(),false);
  await page.evaluate(()=>qa.allow(false));
  await open('001');
  assert.equal(await form.isVisible(),false);
  await page.evaluate(()=>{qa.chat.close();qa.allow(true);});
  await open('001');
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
  await submit('죽고 싶어요');
  assert.match(await status.innerText(),/109/);
  await submit('010-1234-5678');
  assert.match(await status.innerText(),/개인정보/);
  assert.equal(await page.evaluate(()=>qa.queries.length),0);
  await submit('정문은 어때요?');
  await form.evaluate(el=>el.requestSubmit());
  assert.equal(await page.evaluate(()=>qa.queries.length),1);
  assert.match(await status.innerText(),/기다리고/);
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-001',line:'아치가 멋져요.',action:'stay'}));
  await page.waitForFunction(()=>qa.replies.length===1);
  await submit('또 뭐가 보이나요?');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),['정문은 어때요?']);
  await page.evaluate(()=>qa.chat.close());
  await open('023');
  await page.evaluate(()=>qa.answer({npc_id:'INKYUNG-NPC-001',line:'늦은 대사',action:'stay'}));
  assert.equal(await page.evaluate(()=>qa.replies.length),1);
  await submit('어떤 책인가요?');
  assert.deepEqual(await page.evaluate(()=>qa.queries.at(-1).history),[]);
  await page.evaluate(()=>qa.answer({error:'PILOT_USER_DAILY_LIMIT'},429));
  await page.waitForFunction(()=>document.querySelector('#npc-chat [role=status]').textContent.includes('모두 사용'));
  await page.locator('#npc-test-choices button').tap();
  assert.equal(await form.isVisible(),false);
  await open('002');
  await submit('사진은요?');
  await page.evaluate(()=>{qa.switch();qa.answer({npc_id:'INKYUNG-NPC-002',line:'다른 사용자',action:'stay'});});
  await form.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>qa.replies.length),1);
  assert.deepEqual(errors,[]);
  console.log('PASS 5 viewports, eligibility, help, contact rejection, double submit, history, NPC change, 429, choice, account change');
} finally { await browser.close(); }
