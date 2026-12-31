// W08 on the local public build. Start at the lawn and use only gameplay inputs afterwards.
import { startCampus } from './campus-clients.mjs';
import { join } from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const campus = await startCampus();
const dir = process.env.WINTER_SHOTS;
if (dir) mkdirSync(dir, { recursive:true });
try {
  const { page, place, shot, errors } = await campus.open('겨울산책', { viewport:{ width:480, height:300 } });
  page.setDefaultTimeout(28000);
  await page.setViewportSize({width:960,height:540});
  const capture = async name => {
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
    // A new account has a locked spawn marker. Select the actual gate coordinate
    // through the same map selection API as tapping on an outdoor path.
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
    await click('#full-map-auto-move');
    await page.waitForSelector('#auto-move-cancel:visible');
    await capture('navigation');
    await page.waitForFunction(() => window.__INHAGAME_P0__.navigation.status === 'ARRIVED', null, {timeout:300000});
    const gate = await page.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      return [d.player.getLocalPosition().toArray(), d.online.status().placeZone];
    });
    console.log(gate);
    assert.equal(gate[1],'AREA_BACK_GATE');
    await capture('back-gate');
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
    assert.deepEqual(errors, []);
  } catch (error) {
    await capture('regression-failure');
    console.log(await page.evaluate(() => {
      const d = window.__INHAGAME_P0__;
      return [d.navigation.status, d.navigation.destination?.poiId, d.player.getLocalPosition().toArray(),
        d.controller.mounted, document.querySelector('#winter-panel')?.innerText, document.body.innerText.slice(-300)];
    }), errors.slice(0,3));
    throw error;
  }
} finally { await campus.close(); }
