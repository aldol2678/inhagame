// Render account-specific states without credentials, RPC, equipment writes or a running 3D scene.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { startSmoke } from './harness.mjs';

const out = process.env.CAMPUS_UI_SHOTS;
if (out) await mkdir(out, {recursive:true});
const markup = (await readFile(new URL('../../campus/index.html', import.meta.url),'utf8'))
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
  .replace('</head>', '<link rel="stylesheet" href="/src/ui/campus-ui.css"><link rel="stylesheet" href="/src/ui/campus-apps.css"></head>');
const fixture = await startSmoke({contextOptions:{isMobile:true,hasTouch:true,reducedMotion:'reduce'}});
try {
  const page = await fixture.context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/campus/ui08-fixture', route => route.fulfill({contentType:'text/html; charset=utf-8',body:markup}));
  await page.goto(fixture.origin + '/campus/ui08-fixture');
  await page.evaluate(async () => {
    const get = id => document.getElementById(id);
    get('world-loading').remove(); get('world-lobby').remove();
    document.body.dataset.campusUi = 'phone';
    const {createInventoryPanel} = await import('/src/inventory/inventory-panel.js');
    const {createWardrobePanel} = await import('/src/appearance/wardrobe-panel.js');
    const {createQuestJournal} = await import('/src/quest/quest-journal.js');
    const {createMobilityBook} = await import('/src/mobility/mobility-book.js');
    const {createQuestRuntime} = await import('/src/quest/quest-runtime.js');
    const runtime = createQuestRuntime();
    runtime.update({quest:{signedIn:true,ready:true,stage:1},main2Quest:{signedIn:true,ready:true,stage:0,available:false}});
    const stub = {accountId:'local-test',state:'READY',onChange(){},refresh(){}};
    const items = ['head.induck_cap','top.inha_basic','material.campus_leaf','badge.main_gate'].map((itemId,index) =>
      ({itemId,quantity:index+1,catalogStatus:'ACTIVE',sourceType:'DEFAULT'}));
    const inventory = {...stub,snapshot:{items}};
    const loadout = {...stub,snapshot:{slots:{HEAD:items[0]}},isPending:()=>false};
    window.panels = {
      inventory:createInventoryPanel({panel:get('inventory-panel'),inventory}),
      wardrobe:createWardrobePanel({panel:get('wardrobe-panel'),inventory,loadout}),
      'quest-journal':createQuestJournal({panel:get('quest-journal-panel'),runtime,
        onNavigate:target=>{window.previewTarget=target;return true;}}),
      'mobility-book':createMobilityBook({panel:get('mobility-book-panel'),storage:null})
    };
    window.readers = {inventory,loadout,runtime};
  });
  for (const [width,height] of [[390,844],[320,568],[568,320],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    const shot = async name => {
      if (out) await page.screenshot({path:out+'/'+width+'-'+name+'.png'});
    };
    for (const id of ['inventory','wardrobe','quest-journal','mobility-book']) {
      const panel = page.locator('#'+id+'-panel');
      await page.evaluate(id=>window.panels[id].setOpen(true),id);
      await panel.waitFor();
      if (id === 'inventory') {
        assert.equal(await panel.locator('.inventory-item').count(),4);
        await panel.locator('.browse-more').first().tap();
        assert.ok(await panel.locator('.inventory-item-description').first().isVisible());
      }
      if (id === 'wardrobe') {
        await panel.locator('[data-preview-item="head.induck_cap"]').tap();
        await panel.locator('[data-preview-item="head.inha_cap"]').tap();
        await panel.locator('[data-preview-item="top.inha_basic"]').tap();
        await panel.locator('[data-preview-item="back.freshman_bag"]').tap();
        assert.equal(await panel.locator('.browse-slot[aria-pressed=true]').count(),3);
        assert.equal(await panel.locator('.browse-layer').count(),4);
        assert.equal(await page.evaluate(()=>window.readers.loadout.snapshot.slots.HEAD.itemId),'head.induck_cap');
      }
      if (id === 'quest-journal') {
        assert.ok(await panel.locator('.campus-goal').isVisible());
        assert.match(await panel.locator('.campus-goal').innerText(),/본관/);
        await panel.locator('[data-state=LOCKED].quest-journal-item').tap();
        assert.equal(await panel.locator('.campus-goal,.quest-journal-primary').count(),0);
        await panel.locator('[data-state=ACTIVE].quest-journal-item').tap();
      }
      if (id === 'mobility-book') {
        await panel.locator('.mobility-search').fill('자전거');
        await panel.locator('.mobility-card-main').first().tap();
        assert.match(await panel.locator('.mobility-detail h3').innerText(),/자전거/);
        await panel.locator('.mobility-search').fill('');
        await panel.locator('[data-filter=ALL]').tap();
      }
      await shot(id);
      const layout = await panel.evaluate(e=>{
        const {x,y,right,bottom} = e.getBoundingClientRect();
        const boxes = [e,...e.querySelectorAll('.shop-panel-body,.quest-journal-body,.mobility-book-body,.mobility-detail,.browse-slots')];
        return {x,y,right,bottom,overflow:boxes.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.className)};
      });
      assert.ok(layout.x>=-1&&layout.y>=-1&&layout.right<=width+1&&layout.bottom<=height+1&&!layout.overflow.length,
        JSON.stringify({width,id,layout}));
      await panel.locator('.profile-close').tap();
    }
    console.log('PASS panels',width,height);
  }
  // Signed-out or unavailable data never grants inventory, starts a quest or changes equipment.
  await page.evaluate(()=>{
    const {inventory,loadout,runtime}=window.readers;
    runtime.update(null);
    for (const state of [inventory,loadout]) {
      state.accountId=null; state.snapshot=null; state.state='UNAVAILABLE';
    }
  });
  for (const [width,height] of [[320,568],[568,320],[390,844]]) {
    await page.setViewportSize({width,height});
    for (const id of ['inventory','wardrobe','quest-journal']) {
      const panel=page.locator('#'+id+'-panel');
      await page.evaluate(id=>window.panels[id].setOpen(true),id);
      await panel.waitFor();
      if (id === 'inventory') {
        assert.equal(await panel.locator('.inventory-item,.wardrobe-action').count(),0);
        await panel.locator('[data-preview-item="material.fish_carp"]').tap();
        assert.match(await panel.locator('.browse-info').innerText(),/붕어/);
        assert.ok(await panel.locator('.shop-retry').isVisible());
      } else if (id === 'wardrobe') {
        assert.equal(await panel.locator('.wardrobe-action').count(),0);
        assert.equal(await panel.locator('.browse-layer').count(),1);
        await panel.locator('[data-preview-item="head.induck_cap"]').tap();
        assert.equal(await panel.locator('.browse-layer').count(),2);
      } else {
        assert.equal(await panel.locator('progress').count(),0);
        await panel.locator('[data-stop="poi.main-hall"]').tap();
        await panel.locator('.quest-journal-primary').tap();
        assert.equal(await page.evaluate(()=>window.previewTarget),'poi.main-hall');
        assert.equal(await page.evaluate(()=>window.readers.runtime.snapshot.quests.length),0);
      }
      if (out) await page.screenshot({path:out+'/'+width+'-guest-'+id+'.png'});
      await panel.locator('.profile-close').tap();
    }
    console.log('PASS guest',width,height);
  }
  assert.deepEqual(errors,[]);
} finally { await fixture.close(); }
