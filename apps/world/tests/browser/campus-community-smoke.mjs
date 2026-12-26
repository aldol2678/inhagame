// Account reads are local fixtures. There is no backend, post, RPC transport or user data.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { startSmoke } from './harness.mjs';
const shots=process.env.CAMPUS_UI_SHOTS;
if(shots) await mkdir(shots,{recursive:true});
const markup=(await readFile(new URL('../../campus/index.html',import.meta.url),'utf8'))
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const fixture=await startSmoke({contextOptions:{isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
const page=await fixture.context.newPage();
const errors=[];
page.on('pageerror', e=>{errors.push(e.message);console.error(e.stack);});
page.setDefaultTimeout(6000);
try {
  await page.route('**/campus/ui11*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:markup}));
  await page.goto(fixture.origin+'/campus/ui11?campusUi=phone');
  await page.evaluate(async()=>{
    const get=id=>document.getElementById(id);
    get('world-loading').remove();get('world-lobby').remove();
    const {createSmartphone}=await import('/src/phone/smartphone.js');
    const {createInputFocusManager}=await import('/src/input/input-focus-manager.js');
    const {createGuestbookPanel}=await import('/src/guestbook/guestbook-panel.js');
    const {createChatPanel}=await import('/src/online/chat-panel.js');
    const accountId='00000000-0000-4000-8000-000000000001';
    const nickname='인하캠퍼스를걷는인덕이';
    const mock={accountId,state:'READY',snapshot:{rewardDate:'2026-12-26',claimedToday:false},onChange(){}};
    window.InhaHubMessagesClient={createHubMessagesClient:()=>({
      setAccount(id){this.accountId=id;},
      refreshUnread:async()=>({outcome:'READY',unreadCount:2}),
      list:async()=>({outcome:'READY',unreadCount:2,conversations:[{other:{nickname},updatedAt:'2026-12-26T02:22:00Z',
        lastMessage:{body:'인경호에서 만나자!'},unreadCount:2}]})
    })};
    const settingsElement=get('view-settings');
    const phone=window.phone=createSmartphone({
      inputFocus:createInputFocusManager(),getIdentity:()=>({userId:accountId,displayName:nickname}),
      getProgression:()=>({state:'READY',snapshot:{level:7,totalExp:150,nextLevelExp:220,progressExp:30,progressRequired:100}}),
      getClient:()=>({rpc:async name=>{
        if(name==='get_my_profile')return {data:{profile:{department:'인공지능공학과',title:'캠퍼스 탐험가',avatar:'explorer',inhaVerified:true},stats:{playedGames:12}}};
        if(name==='get_my_achievements')return {data:{achievements:[{title:'첫 발걸음',earned:true}]}};
        throw Error('Unexpected request');
      }}),
      getSettings:()=>({setOpen(next){settingsElement.hidden=!next;}}),settingsElement,
      getMap:()=>null,getAttendance:()=>mock,canOpen:()=>true,photoMode:{subscribe(){return ()=>{};}},
      toggle:get('phone-toggle'),mapElement:get('full-map-panel'),attendanceElement:get('attendance-panel'),dailyQuizElement:get('daily-quiz-panel')
    });
    phone.setAccount(accountId);
    const book=window.book=createGuestbookPanel({panel:get('guestbook-panel'),guestbook:{available:true,
      load:async()=>({dailyUsed:1,dailyLimit:3,dailyRemaining:2,entries:[{id:'own',mine:true,nickname,avatar:'scholar',
        inhaVerified:true,createdAt:'2026-12-26T02:22:00Z',content:'오늘은 인하월드에서 한 바퀴! <em>정문</em>'}]})}});
    book.setAvailable(true,accountId);
    window.chat=createChatPanel({toggle:get('chat-toggle'),form:get('chat-form'),feedList:get('chat-feed'),input:get('chat-input'),
      hint:get('chat-hint'),getChat:()=>({signedIn:true,submit:()=>{throw Error('Unexpected send');}})});
  });
  await page.waitForFunction(()=>Array.from(document.styleSheets).some(s=>s.href?.includes('campus-community.css')));
  const loc=s=>page.locator(s).first();
  const tap=s=>loc(s).tap();
  const screen=async (width,name,selector='.smartphone-content')=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const sizes=await loc(selector).evaluate(n=>[n.scrollWidth,n.clientWidth]);
    if(shots) await page.screenshot({path:shots+'/'+width+'-'+name+'.png'});
    assert.ok(sizes[0]<=sizes[1]+1,JSON.stringify({width,name,sizes}));
  };
  for(const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{phone.open();phone.launch('student-id');});
    await loc('.campus-pass-profile img').waitFor();
    assert.match(await loc('.campus-pass-stats').innerText(),/Lv\.7/);
    await screen(width,'student');
    await tap('.campus-pass-flip');
    assert.equal(await loc('.smartphone-student-card progress').getAttribute('value'),'0.3');
    assert.match(await loc('.smartphone-badges').innerText(),/첫 발걸음/);
    await screen(width,'record');
    await tap('.campus-pass-flip');
    const app=key=>page.evaluate(id=>{phone.shell.home();phone.launch(id);},key);
    await app('settings');
    await screen(width,'settings');
    await app('messages');
    await loc('.phone-messages-inbox-item').waitFor();
    await screen(width,'messages');
    await app('notifications');
    await loc('.campus-unread-only').waitFor();
    await screen(width,'alerts');
    await tap('.campus-unread-only');
    if (await loc('.phone-notifications-settings-button').getAttribute('aria-expanded') === 'false') await tap('.phone-notifications-settings-button');
    await loc('.phone-notifications-switch').scrollIntoViewIfNeeded();
    await screen(width,'switches');
    await tap('.phone-notifications-switch');
    assert.equal(await loc('.phone-notifications-switch').getAttribute('aria-checked'),'false');
    await tap('.phone-notifications-switch');
    assert.equal(await loc('.phone-notifications-switch').getAttribute('aria-checked'),'true');
    if(width===1366){
      await tap('.phone-notifications-mark-all');
      assert.equal(await page.locator('.phone-notification-item[data-category=daily]').count(),0);
      assert.equal(await page.locator('.phone-notification-item[data-category=messages]').count(),1);
      await tap('.campus-unread-only');
      assert.equal(await page.locator('.phone-notification-item[data-category=daily][data-unread=false]').count(),1);
    }
    await page.evaluate(async()=>{phone.close();await book.setOpen(true);});
    await loc('.guestbook-textarea').fill('캠퍼스');
    assert.equal(await loc('.guestbook-counter').innerText(),'3/150');
    assert.equal(await page.locator('.guestbook-content em').count(),0);
    await screen(width,'book','#guestbook-panel');
    await tap('.guestbook-entry-edit');
    await tap('.guestbook-cancel');
    await tap('#guestbook-panel .profile-close');
    await page.evaluate(()=>{
      chat.renderFeed([{name:'인덕이',text:'정문에서 만나요.'},{name:'나',self:true,text:'좋아요!'}]);chat.setOpen(true);
    });
    await loc('#chat-input').fill('한  🦆');
    assert.equal(await loc('.campus-chat-count').innerText(),'3 / 120');
    await loc('#chat-input').dispatchEvent('keydown',{key:'Enter',code:'Enter',isComposing:true});
    await screen(width,'chat','#chat-form');
    await loc('#chat-input').fill('한'.repeat(121));
    assert.match(await loc('.campus-chat-count').innerText(),/초과/);
    await tap('.campus-chat-tools button');
    assert.equal(await loc('#chat-form').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height);
  }
  await page.evaluate(()=>{book.setAvailable(false,null);phone.setAccount(null);});
  assert.equal(await page.evaluate(()=>book.setOpen(true)),false);
  assert.deepEqual(errors,[]);
} finally {await fixture.close();}
