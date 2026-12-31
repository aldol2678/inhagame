// W06/W07/W09. Full public campus, synthetic accounts. No device farm.
import { startCampus } from './campus-clients.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.WINTER_SHOTS;
if (dir) mkdirSync(dir, { recursive: true });
const campus = await startCampus();
const report = [];
const note = data => {
  report.push({ time: new Date(), ...data });
  console.log(JSON.stringify(data));
  if (dir) writeFileSync(join(dir, 'controls.json'), JSON.stringify(report, null, 2));
};
async function exercise(mobile) {
  const look = mobile ? 'anime' : 'today';
  const { page, place, frames, errors, context, shot } = await campus.open('눈송이', { mobile, look,
    viewport:mobile ? { width:390,height:600 } : { width:520,height:340 } });
  await page.setViewportSize(mobile ? {width:390,height:844} : {width:960,height:540});
  page.setDefaultTimeout(25000);
  const capture = name => dir && shot(join(dir, look + '-' + name + '.png'));
  const unlock = async () => {
    if (await page.evaluate(() => !!document.pointerLockElement)) {
      await page.evaluate(() => document.exitPointerLock());
      await page.waitForFunction(() => !document.pointerLockElement);
    }
  };
  const click = async selector => {
    const el = page.locator(selector).filter({ visible: true }).first();
    if (!mobile) await unlock();
    if (mobile) await el.tap();
    else await el.click();
  };
  const toggle = '#winter-play > button';
  const menu = async op => {
    await click(toggle);
    await click('#winter-panel [data-op=campus-' + op + ']');
    await page.waitForSelector('#winter-panel', { state: 'hidden' });
  };
  const state = () => page.evaluate(() => {
    const d = window.__INHAGAME_P0__;
    return {
      p: d.player.getLocalPosition().toArray().map(x => +x.toFixed(3)),
      yaw: d.orbit.yaw, mounted: d.controller.onSled, fight: !!d.online.transport.winter?.consent?.enabled,
      zone: d.online.status().placeZone, channel: d.online.channel, input: d.controller.inputEnabled,
    };
  });
  const shots = () => frames.filter(e => e.message.t === 'campus-shot').length;
  const expectImpact = async n => {
    for (let i = 0; i < 90 && frames.filter(e => e.message.t === 'campus-impact').length < n; i++) await page.waitForTimeout(80);
    assert.equal(shots(), n);
    assert.equal(frames.filter(e => e.message.t === 'campus-impact').length, n);
  };
  const charge = async () => page.waitForSelector('[data-op=campus-sight]:visible');
  const release = () => page.waitForSelector('[data-op=campus-sight]', { state: 'hidden' });
  const wait = ms => page.waitForTimeout(ms);
  try {
    await place({ x: 6, z: -30, distance: 4 });
    await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport?.winter?.zone === 'AREA_CENTRAL_LAWN');
    await wait(700);
    await click(toggle);
    await capture('menu');
    await click('[data-op=campus-join]');
    await page.waitForSelector('[data-op=campus-aim]:visible');
    const start = await state();
    note({ look, start });
    assert.ok(start.fight);
    let rideTouch;
    if (mobile) {
      const cdp = await context.newCDPSession(page);
      const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      async function center(selector, id) {
        const { x,y,width,height } = await page.locator(selector).boundingBox();
        return { x:x+width/2, y:y+height/2, id };
      }
      rideTouch = async () => {
        const brake = await center('[data-op=campus-brake]', 2);
        const start = await state();
        await touch('touchStart', pad);
        await touch('touchMove', forward);
        await page.waitForFunction(() => window.__INHAGAME_P0__.controller.groundMotion.speed > 1);
        const steering = { ...forward, x:pad.x + 20 };
        await touch('touchMove', steering);
        await wait(180);
        await touch('touchStart', steering, brake);
        await page.waitForFunction(() => {
          const c = window.__INHAGAME_P0__.controller;
          return c.sledBrake && c.groundMotion.speed < .05;
        });
        await touch('touchCancel');
        await page.waitForFunction(() => !window.__INHAGAME_P0__.controller.sledBrake);
        const stopped = await state();
        assert.notEqual(stopped.p[2], start.p[2]);
        assert.ok(stopped.mounted);
        note({ mobile, startRide:start.p, brakeAt:stopped.p });
      };
      const pad = await center('#joystick', 1), forward = { ...pad, y:pad.y-32 };
      const button = await center('[data-op=campus-aim]', 2);
      await touch('touchStart', button);
      await charge();
      await touch('touchCancel');
      await release();
      assert.equal(shots(), 0);
      await touch('touchStart', pad);
      await touch('touchMove', forward);
      await touch('touchStart', forward, button);
      await charge();
      await touch('touchMove', forward, { ...button, x:button.x+30, y:button.y-10 });
      await wait(320);
      await capture('moving-aim');
      const moving = await state();
      assert.notEqual(start.yaw, moving.yaw);
      assert.notEqual(start.p[2], moving.p[2]);
      await touch('touchEnd', forward);
      await wait(100);
      await touch('touchEnd');
      await expectImpact(1);
      note({ mobile, moving, shots: shots(), cancelled: true });
      await wait(1000);
      await touch('touchStart', button);
      await charge();
      await cdp.send('Page.setWebLifecycleState', { state:'frozen' });
      await wait(250);
      await cdp.send('Page.setWebLifecycleState', { state:'active' });
      await touch('touchCancel');
      await release();
      assert.equal(shots(), 1);
      note({ mobile, resumed: await state() });
    } else {
      await page.keyboard.down('r');
      await charge();
      await page.keyboard.press('Escape');
      await page.keyboard.up('r');
      await release();
      assert.equal(shots(), 0);
      await click('#chat-toggle');
      await page.locator('#chat-input').pressSequentially('rrr');
      await page.keyboard.press('Escape');
      await wait(250);
      assert.equal(shots(), 0);
      await page.keyboard.down('r');
      await charge();
      await wait(300);
      await capture('unlocked');
      await page.keyboard.up('r');
      await expectImpact(1);
      await wait(1050);
      await page.mouse.click(420, 290);
      await page.waitForFunction(() => !!document.pointerLockElement);
      await page.mouse.down();
      await charge();
      await wait(320);
      await capture('locked');
      await page.mouse.up();
      await expectImpact(2);
      await unlock();
      note({ mobile, chat: true, pointerLock: true, shots: shots() });
      for (let i=0; i<3; i++) {
        await wait(1000);
        await page.keyboard.down('r');
        await charge();
        await wait(350);
        await page.keyboard.up('r');
        await expectImpact(i+3);
      }
      await wait(1500);
      assert.equal(await page.evaluate(() => window.__INHAGAME_P0__.app.root.findByName('campus-puff') != null), false);
      note({ mobile, consecutive: shots() });
    }
    await menu('ride');
    await page.waitForSelector('[data-op=campus-brake]:visible');
    if (mobile) await rideTouch();
    await capture('riding');
    assert.ok((await state()).mounted);
    await click('#winter-free [data-op=campus-dismount]');
    await page.waitForFunction(() => !window.__INHAGAME_P0__.controller.mounted);
    await menu('join');
    await page.waitForFunction(() => window.__INHAGAME_P0__.online.transport.winter?.consent?.enabled === false);
    for (let i = 0; i < 4; i++) {
      await click(toggle);
      await page.waitForSelector('#winter-panel:visible');
      await click(toggle);
      await page.waitForSelector('#winter-panel', { state: 'hidden' });
    }
    note({ look, dismount: true, menus: 4 });
    for (let i = 0; i < 2; i++) {
      for (const channel of ['normal','winter']) {
        await click('#phone-toggle');
        await click('.campus-tabs button:nth-child(2)');
        await click('.world-channels [data-world-channel=' + channel + ']');
        await click('.smartphone-header button:last-child');
        await page.waitForFunction(value => {
          const d = window.__INHAGAME_P0__;
          return d.online.channel === value && d.online.status().state === 'ONLINE' &&
            (value === 'winter' ? d.online.transport.winter?.scene : !d.online.transport.winter);
        }, channel);
        await page.waitForSelector('#winter-play', { state: channel === 'normal' ? 'hidden' : 'visible' });
        assert.equal(await page.locator('#winter-free').count(), 1);
        assert.ok(!(await state()).fight);
      }
    }
    assert.deepEqual(errors, []);
    const counts = {};
    for (const { action, message } of frames) {
      const key = action + '-' + (message.op || message.t);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    note({ look, end: await state(), counts, pageErrors: errors.length });
  } catch (error) {
    await capture('failure');
    note({ look, failure: error.message.slice(0, 350), state: await state(), errors: errors.slice(0,3),
      denials: frames.filter(f => f.message.t === 'winter-deny').map(f => f.message.reason) });
    throw error;
  } finally { await context.close(); }
}
try {
  for (const mode of (process.env.WINTER_MODES || 'desktop,touch').split(',')) await exercise(mode === 'touch');
} finally { await campus.close(); }
