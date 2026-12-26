// Real panel code, isolated in-memory clients. No account, RPC or remote writes.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { startSmoke } from './harness.mjs';
const shots = process.env.CAMPUS_UI_SHOTS;
if (shots) await mkdir(shots,{recursive:true});
const source = path => readFile(new URL('../../'+path,import.meta.url),'utf8');
const css = ['src/ui/campus-ui','src/ui/campus-controls','src/ui/campus-apps','npc-factory/campus-dialogue','src/ui/campus-activities'];
const markup = (await source('campus/index.html')).replace(/<script\b(?! type="importmap")[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</head>',css.map(path=>'<link rel="stylesheet" href="/'+path+'.css">').join('')+'</head>');
// Load the production conversation view without instantiating PlayCanvas or the AI pilot.
const runtime = await source('npc-factory/dev-runtime.mjs');
const functions = ['addPanel','addDialogueChoice','questChoiceLabel','renderQuestMenu'].map(name=>{
  const match = runtime.match(new RegExp('^( *)function '+name+'\\([\\s\\S]*?^\\1}', 'm'));
  assert.ok(match,name);
  return match[0];
}).join('\n');
const fixture = await startSmoke({contextOptions:{isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
const page = await fixture.context.newPage();
const errors = [];
page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
page.setDefaultTimeout(5000);
const loc = selector => page.locator(selector).first();
const tap = selector => loc(selector).tap();
const check = async (name,selector)=>{
  const dims = await loc(selector).evaluate(el=>[el.scrollWidth,el.clientWidth]);
  assert.ok(dims[1]>0 && dims[0]<=dims[1]+1,name+' '+dims);
  if (shots && page.viewportSize().width === 390) await page.waitForTimeout(245);
  if (shots) await page.screenshot({path:shots+'/'+page.viewportSize().width+'-'+name+'.png'});
};
try {
  await page.route('**/campus/ui15',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:markup}));
  await page.goto(fixture.origin+'/campus/ui15');
  await page.evaluate(async()=>{
    const get = id => document.getElementById(id);
    for (const el of [...document.body.children]) if (!['shop-panel','attendance-panel','daily-quiz-panel'].includes(el.id)) el.remove();
    document.body.dataset.campusUi='phone';
    document.body.style.background='url(/assets/hub/renewal/hero-campus-mobile.webp) center/cover';
    const {createShopPanel} = await import('/src/shop/shop-panel.js');
    const {createAttendancePanel} = await import('/src/attendance/attendance-panel.js');
    const {createDailyQuizPanel} = await import('/src/daily-quiz/daily-quiz-panel.js');
    const base = {accountId:'local-test',state:'READY',onChange(){},refresh(){},pending:false};
    const offer = {listingId:'offer.hat',itemId:'head.induck_cap',price:80,currencyId:'currency.induck_coin',
      quantity:1,requiredLevel:1,purchasable:true,status:'ACTIVE',purchaseLimit:1};
    const shop = window.shop = {...base,shopId:'shop.department_mcm',mode:'ready',isPending:()=>false,
      async purchase(){window.calls++;return {outcome:'SUCCESS',offer};},
      snapshot:{displayName:'캠퍼스 상점',playerLevel:3,offers:[offer,
        {...offer,listingId:'offer.hoodie',itemId:'top.induck_hoodie',price:120,requiredLevel:5,purchasable:false,unavailableReason:'LISTING_LOCKED'},
        {...offer,listingId:'offer.bag',itemId:'back.freshman_bag',price:60}]}};
    const rewardDate='2026-12-26';
    const reward={status:'SUCCESS',replayed:false,entries:[{status:'GRANTED',granted:10}]};
    const attendance = window.attendance = {...base,async claim(){
      const s=this.snapshot;
      s.attendedDates.push(s.rewardDate);
      s.attendedDays++; s.claimedToday=true;
      s.milestones[1].claimed=true; s.nextMilestone=s.milestones[2];
      return {outcome:'CLAIMED',rewards:[reward]};
    }};
    const quiz = window.quiz = {...base,async start(){
      const s=this.snapshot;
      s.status='ACTIVE';s.runId='run1';
      s.question={index:0,questionId:'q0',prompt:'첫 캠퍼스 탐방에서 본관 다음에 방문할 곳은 어디일까요?',options:['인경호','후문','학생회관','정석학술정보관']};
      return {outcome:'OK'};
    },async answer(index){
      const s=this.snapshot;
      s.progress.answered++;
      if (index===0) s.progress.correct++;
      s.lastAnswer={correct:index===0};
      if (s.progress.answered===3) {
        s.status='PASSED';s.question=null;
        return {outcome:'OK',reward};
      }
      s.question.index++;s.question.questionId='q'+s.question.index;
      return {outcome:'OK'};
    }};
    window.panels={shop:createShopPanel({panel:get('shop-panel'),shop}),
      attendance:createAttendancePanel({panel:get('attendance-panel'),attendance}),
      quiz:createDailyQuizPanel({panel:get('daily-quiz-panel'),quiz})};
    window.resetPanels=()=>{
      window.calls=0;
      attendance.snapshot={month:'2026-12',rewardDate,claimedToday:false,attendedDays:6,dailyCoin:10,
        attendedDates:[1,2,4,12,16,21].map(day=>'2026-12-'+String(day).padStart(2,'0')),
        nextMilestone:{days:7,bonusCoin:70},milestones:[3,7,14,21].map(days=>({days,bonusCoin:days*10,claimed:days===3}))};
      quiz.snapshot={rewardDate,runId:null,status:'AVAILABLE',progress:{total:3,answered:0,correct:0},
        rewardPreview:[{grantType:'CURRENCY',amount:20},{grantType:'EXP',amount:15}]};
    };
  });
  await page.addScriptTag({type:'module',content:`
    import {askFirstWalk} from '/src/ui/campus-prompts.js';
    import {createDialogueIcon,dialogueIconFor} from '/npc-factory/campus-dialogue-icons.mjs';
    ${functions}
    const production=true, panel=addPanel(true,true), conversation=document.querySelector('#npc-test-conversation');
    const choices=panel.querySelector('#npc-test-choices'), line=panel.querySelector('#npc-test-line');
    panel.classList.add('npc-conversation-open');conversation.hidden=false;
    panel.querySelector('#npc-test-portrait').textContent='나';
    const activeConversation={id:'npc1',name:'나나율'},dialogueSession={snapshot:()=>({state:'QUEST'})};
    panel.querySelector('#npc-test-speaker').textContent=activeConversation.name;
    const NPC_DIALOGUE_STATE={QUEST:'QUEST'},captureDialogueContract=()=>{},setPlayerDialogueLine=()=>{},sideEvent=null;
    const quest={eventForNpc:()=>window.questEvent,advanceNpc:async()=>{window.advances++;window.questEvent=null;}};
    window.showNpc=()=>{window.advances=0;window.questEvent='start';panel.hidden=false;renderQuestMenu(activeConversation);};
  `});
  await page.waitForFunction(()=>!!window.showNpc);
  for (const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    const motion = width === 390;
    await page.emulateMedia({reducedMotion:motion ? 'no-preference' : 'reduce'});
    await page.evaluate(()=>{resetPanels();panels.shop.setOpen(true);});
    await check('shop','#shop-panel .shop-panel-body');
    await tap('.campus-product-info');await check('detail','.campus-prompt');
    await page.keyboard.press('Escape');
    assert.ok(await loc('#shop-panel').isVisible());
    assert.ok(await page.locator('.shop-offer-buy').nth(1).isDisabled());
    await page.locator('.campus-product-info').nth(1).tap();
    assert.equal(await page.locator('.campus-accept').count(),0);
    await tap('.campus-dismiss');
    await tap('.shop-offer-buy');await check('buy','.campus-prompt');
    await tap('.campus-dismiss');
    await tap('.shop-offer-buy');
    await page.evaluate(()=>{shop.snapshot.offers[0].price++;});
    await tap('.campus-accept');
    await page.evaluate(()=>{shop.snapshot.offers[0].price--;});
    await tap('.shop-offer-buy');
    await page.evaluate(()=>{shop.accountId='other';});
    await tap('.campus-accept');
    await page.evaluate(()=>{shop.accountId='local-test';});
    assert.equal(await page.evaluate(()=>calls),0);
    await tap('.shop-offer-buy');
    await page.evaluate(()=>{const btn=document.querySelector('.campus-accept');btn.click();btn.click();});
    assert.equal(await page.evaluate(()=>calls),1);
    await page.evaluate(()=>{
      panels.shop.setOpen(false);
      window.catalog=shop.snapshot;
      shop.shopId='shop.dorm_furniture';
      shop.snapshot={...catalog,displayName:'기숙사 가구 전시장',offers:[{
        ...catalog.offers[0],listingId:'offer.dorm_furniture.induck_cushion',itemId:'furniture.induck_cushion'}]};
      panels.shop.setOpen(true);
    });
    await check('showroom','#shop-panel .shop-panel-body');
    await tap('.shop-showroom-view');
    await loc('.shop-showroom-stage canvas').waitFor({timeout:12000});
    await tap('.shop-showroom-rotate');
    await check('furniture','#shop-panel .shop-panel-body');
    await tap('.shop-showroom-detail-bottom .shop-offer-buy');
    await check('furniture-buy','.campus-prompt');
    await page.evaluate(()=>{
      panels.shop.setOpen(false);
      shop.shopId='shop.department_mcm';shop.snapshot=catalog;
      showNpc();
    });
    assert.equal(await page.locator('.campus-prompt').count(),0);
    assert.equal(await page.evaluate(()=>calls),1);
    await check('talk','#npc-test-conversation');
    await tap('.npc-quest-choice');await check('accept','.campus-prompt');
    await tap('.campus-dismiss');
    assert.equal(await page.evaluate(()=>advances),0);
    await tap('.npc-quest-choice');await tap('.campus-accept');
    assert.equal(await page.evaluate(()=>advances),1);
    await page.evaluate(()=>{document.querySelector('#npc-test-panel').hidden=true;panels.attendance.setOpen(true);});
    await check('attendance','.attendance-panel .shop-panel-body');
    await tap('.attendance-claim');
    assert.equal(await page.locator('.attendance-summary .campus-grant-burst').count(),1);
    const animation = await loc('.campus-grant-burst i').evaluate(el=>getComputedStyle(el).animationName);
    assert.equal(animation, motion ? 'inha-rays' : 'none');
    assert.equal(await page.locator('.attendance-stamped').count(),7);
    await check('stamp','.attendance-panel .shop-panel-body');
    await page.evaluate(()=>{panels.attendance.setOpen(false);panels.attendance.setOpen(true);});
    assert.equal(await page.locator('.campus-grant-burst').count(),0);
    await page.evaluate(()=>{panels.attendance.setOpen(false);panels.quiz.setOpen(true);});
    await check('quiz','.daily-quiz-body');await tap('.daily-quiz-start');
    await check('question','.daily-quiz-body');
    for (const index of [0,1,0]) await tap('.daily-quiz-option[data-index="'+index+'"]');
    assert.equal(await page.locator('.daily-quiz-passed .campus-grant-burst').count(),1);
    await check('result','.daily-quiz-body');
    await page.evaluate(()=>panels.quiz.setOpen(false));
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height);
  }
} finally {await fixture.close();}
