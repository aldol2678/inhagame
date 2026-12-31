// W08 on the local public build. Both routes start at the lawn.
import { loadFirstWalk } from './first-walk-fixture.mjs';
import { startCampus } from './campus-clients.mjs';
import { join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// By default exercise the original full regression on a new account. WINTER_NAMED_GATE=1
// runs the named gate route in a separate localhost NPC harness with first-walk test data.
const namedGate = process.env.WINTER_NAMED_GATE === '1';
const campus = await startCampus();
const dir = process.env.WINTER_SHOTS;
if (dir) mkdirSync(dir, { recursive:true });
try {
  const { page, place, shot, errors } = await campus.open('겨울산책', { npcTest:namedGate, viewport:{ width:480, height:300 } });
  page.setDefaultTimeout(28000);
  // The optional NPC test panel occupies the rightmost 352 pixels.
  await page.setViewportSize(namedGate ? {width:1800,height:720} : {width:960,height:540});
  const capture = async name => {
    assert.equal(await page.locator('.biryong-cloud-status[data-recovery]').count(), 0);
    if (dir) await shot(join(dir, name+'.png'));
    console.log(new Date().toISOString(), name);
  };
  const click = async selector => {
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await page.evaluate(() => document.exitPointerLock());
      await page.waitForFunction(() => !document.pointerLockElement);
    }
    await page.locator(selector).filter({ visible:true }).first().click();
  };
  const op = name => click('[data-op="' + name + '"]');
  const toggle = () => click('#winter-play > button');
  try {
    await place({ x:6, z:-32 });
    await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport?.winter?.zone === 'AREA_CENTRAL_LAWN');
    await page.waitForTimeout(600);
    await page.waitForFunction(() => document.querySelector('.biryong-cloud-status')?.hidden);
    const calls = campus.stack.calls.filter(path => path === '/api/world-biryong-progress').length;
    assert.ok(calls >= 2, 'Biryong should read and merge progress');
    console.log('Biryong progress requests', calls, 'settled without a warning');
    if (!namedGate) {
      await toggle();
      await op('pack');
      await op('roll');
      await page.keyboard.down('w');
      await page.waitForTimeout(450);
      await page.keyboard.up('w');
      await op('carry');
      await op('drop');
      await op('pack');
      await op('stack');
      await click('[data-style=berry]');
      await page.waitForSelector('[data-style=berry][aria-pressed=true]');
      await capture('snowman');
      await click('[data-tab=festival]');
      await op('pack');
      await op('donate');
      await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport.winter.festival?.giant?.count === 1);
      await op('album');
      await capture('festival');
      await click('[data-tab=match]');
      await click('[data-mode=target]');
      for (let n=0; n<5; n++) await click('[data-op=throw]:enabled');
      await page.waitForSelector('[data-op=start]:enabled');
      assert.match(await page.locator('.match-status').innerText(), /명중 5\/5/);
      await capture('target-practice');
      await op('leave');
      await toggle();
      await page.keyboard.press('m');
      await page.waitForFunction(() => window.__INHAGAME_P0__.controller.mounted);
      await capture('existing-mount');
      await page.keyboard.press('m');
      await page.waitForFunction(() => !window.__INHAGAME_P0__.controller.mounted);
    }
    const searchGate = async () => {
      // A narrow window docks the test panel below the minimap. Widen the window
      // again so every control on the map card is unobstructed.
      if (namedGate) await page.setViewportSize({width:600,height:720});
      await click('#minimap-open-map');
      if (namedGate) await page.setViewportSize({width:1800,height:720});
      const input = page.locator('.full-map-search-input');
      await input.fill('후문');
      await click('.full-map-search-result[data-poi-id="poi.back-gate"]');
      assert.equal(await page.evaluate(() => window.__INHAGAME_P0__.fullMap.selectedPoi.poiId), 'poi.back-gate');
    };
    await searchGate();
    assert.ok(await page.locator('#full-map-set-destination').isDisabled());
    await capture('back-gate-locked');
    await click('#full-map-close');
    if (!namedGate) {
      // A new account can still navigate to the outdoor path by coordinates.
      await click('#minimap-open-map');
      const selected = await page.evaluate(() => {
        const map = window.__INHAGAME_P0__.fullMap;
        const point = { x:144.273, z:103.772 };
        map.centerOnPoint(point);
        const {supported, reason, target} = map.selectMapPoint(point);
        return {supported, reason, approach:target?.approach};
      });
      console.log('back gate', selected);
      assert.ok(selected.supported);
    } else {
      await loadFirstWalk(page);
      await searchGate();
      assert.ok(await page.locator('#full-map-set-destination').isEnabled());
      await capture('back-gate-search');
    }
    await click('#full-map-auto-move');
    // The compact walking HUD and the standalone HUD expose the same pause action.
    await page.waitForSelector('[aria-label="자동이동 일시정지"]:visible');
    const route = await page.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      return { active:d.playerAutoMove.active, status:d.navigation.status, poiId:d.navigation.destination?.poiId };
    });
    assert.ok(route.active);
    assert.equal(route.status, 'GUIDING');
    if (namedGate) assert.equal(route.poiId, 'poi.back-gate');
    console.log('auto move', route);
    await capture('navigation');
    await page.waitForFunction(() => window.__INHAGAME_P0__.navigation.status === 'ARRIVED', null, {timeout:300000});
    const gate = await page.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      return [d.player.getLocalPosition().toArray(), d.online.status().placeZone];
    });
    console.log(gate);
    assert.equal(gate[1],'AREA_BACK_GATE');
    await capture('back-gate');
    if (!namedGate) {
      await click('#phone-toggle');
      await click('.lake-tile');
      await click('[data-lake=guide]');
      await click('#campus-walk-action');
      await page.waitForSelector('#campus-arrival:visible', {timeout:180000});
      await click('.walk-reveal');
      await click('[data-lake=topic-0]');
      await capture('lake-camera');
      // Photo Mode captures the next submitted frame.
      await page.evaluate(() => {
        if (window.requestCampusFrame) {
          const { app } = window.__INHAGAME_P0__;
          app.on('update', () => { if (window.__INHAGAME_P0__.photoMode.active) app.renderNextFrame = true; });
        }
      });
      const download = page.waitForEvent('download', {timeout:90000});
      await click('[data-photo-control=capture]');
      assert.equal(readFileSync(await (await download).path()).subarray(1,4).toString(),'PNG');
      await page.locator('.lake-status').filter({hasText:'앨범에 저장했어요'}).waitFor({timeout:90000});
      await capture('lake-saved');
      await click('[data-lake=finish]');
    }
    assert.deepEqual(errors, []);
  } catch (error) {
    if (dir) await shot(join(dir,'regression-failure.png'));
    console.log(await page.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      return [d.navigation.status, d.navigation.destination?.poiId, d.player.getLocalPosition().toArray(),
        d.controller.mounted, document.querySelector('#winter-panel')?.innerText, document.body.innerText.slice(-300)];
    }), errors.slice(0,3));
    throw error;
  }
} finally { await campus.close(); }
