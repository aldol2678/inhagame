// W09. Run unchanged on the base checkout and the candidate on the same computer.
import { startCampus } from './campus-clients.mjs';
import assert from 'node:assert/strict';

assert.notEqual(process.env.WINTER_CAPTURE_ONLY, '1');
const campus = await startCampus();
try {
  const viewport = { width: 640, height: 360 };
  const { page, place, frames, errors } = await campus.open('겨울산책', { viewport });
  await place({ x: 6, z: -24 });
  await page.waitForFunction(() => window.__INHAGAME_P0__.online?.transport.winter?.scene &&
    window.__INHAGAME_P0__.online.status().placeZone === 'AREA_CENTRAL_LAWN');
  await page.waitForTimeout(3000);
  const samples = [];
  for (const moving of [false, true]) {
    const start = Date.now();
    if (moving) await page.keyboard.down('w');
    const sample = await page.evaluate(() => new Promise(resolve => {
      const { app, player } = window.__INHAGAME_P0__;
      const ms = [], from = player.getLocalPosition().toArray();
      let last;
      const frame = () => {
        const now = performance.now();
        if (last !== undefined) ms.push(Math.round(now - last));
        last = now;
        if (ms.length === 31) {
          app.off('postrender', frame);
          resolve({ from, to: player.getLocalPosition().toArray(), ms });
        }
      };
      app.on('postrender', frame);
    }));
    const end = Date.now();
    if (moving) await page.keyboard.up('w');
    if (moving) assert.notEqual(sample.from[2], sample.to[2]);
    const sorted = [...sample.ms].sort((a,b) => a - b);
    const messages = {};
    for (const packet of frames.filter(f => f.time >= start && f.time <= end)) {
      const key = packet.action + '-' + (packet.message.t ?? 'heartbeat');
      messages[key] = (messages[key] ?? 0) + 1;
    }
    samples.push({ moving, start: new Date(start), elapsedMs: end-start, ...sample,
      median: sorted[15], messages });
  }
  console.log(JSON.stringify({ viewport, chromium: campus.browser.version(), samples, errors: errors.length }));
  assert.deepEqual(errors, []);
} finally { await campus.close(); }
