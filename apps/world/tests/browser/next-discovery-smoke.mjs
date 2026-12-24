// Real Chromium rendering of the committed Main 2 HUD, minimap, CSS and controller.
// Quest state is a fixture: this proves layout/input, not production authentication/RPCs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const html = await readFile(new URL('../../campus/index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../../styles.css', import.meta.url), 'utf8');
const source = await readFile(new URL('../../src/next-discovery.js', import.meta.url), 'utf8');
const hud = html.match(/<section\b[^>]*id="quest-hud"[^>]*>[\s\S]*?<\/section>/)?.[0];
const minimap = html.match(/<aside\b[^>]*id="minimap"[^>]*>[\s\S]*?<\/aside>/)?.[0];
assert.ok(hud && minimap, 'use actual committed HUD and minimap markup');
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body data-space="campus">${hud}${minimap}</body></html>`);
  await page.addScriptTag({ content: source.replace(/export /g, '') + '\nwindow.createNextDiscovery = createNextDiscovery;' });
  await page.evaluate(() => {
    document.getElementById('quest-hud').hidden = false;
    document.getElementById('quest-hud-objective').textContent = '퀘스트를 불러오지 못했어요';
    document.getElementById('minimap').hidden = false;
    document.getElementById('minimap').removeAttribute('data-minimap-state');
    window.calls = 0; window.retries = 0;
    window.progress = { quest: { enabled: true, signedIn: true, ready: true, stage: 5 },
      main2Quest: { enabled: true, signedIn: true, ready: true, available: true, stage: 0 } };
    window.unavailable = { ...progress, main2Quest: { enabled: true, signedIn: true, ready: false, available: false, stage: 0, statusState: 'UNAVAILABLE' } };
    window.controller = createNextDiscovery({ root: document.getElementById('next-discovery'),
      primaryButton: document.getElementById('next-discovery-primary'), onPrimary: () => { window.calls++; return true; },
      onRetry: () => { window.retries++; } });
    controller.syncProgress(progress);
  });
  const action = page.locator('#next-discovery-primary');
  const ownState = () => page.evaluate(() => { const root = document.getElementById('next-discovery'), button = document.getElementById('next-discovery-primary');
    return { shown: !root.hidden, enabled: !button.disabled, label: button.getAttribute('aria-label') }; });
  for (const width of [360, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => { delete document.getElementById('quest-hud').dataset.recovery; controller.syncProgress(progress); });
    assert.equal(await page.locator('#quest-hud').isVisible(), false, 'quest guidance stays off the campus screen');
    assert.deepEqual(await ownState(), { shown: true, enabled: true, label: '후문 안내 학생까지 길 안내' });
    await page.evaluate(() => document.getElementById('next-discovery-primary').click());
    await page.evaluate(() => { document.getElementById('quest-hud').dataset.recovery = 'true'; controller.syncProgress(unavailable); });
    const layout = await page.evaluate(() => {
      const r = document.getElementById('quest-hud').getBoundingClientRect();
      const b = document.getElementById('next-discovery-primary').getBoundingClientRect();
      const m = document.getElementById('minimap').getBoundingClientRect();
      return { inside: b.left >= r.left && b.right <= r.right && b.top >= r.top && b.bottom <= r.bottom,
        onScreen: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
        overlapsMinimap: r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top,
        buttonWidth: b.width, buttonHeight: b.height };
    });
    assert.ok(layout.inside && layout.onScreen && !layout.overlapsMinimap, JSON.stringify({ width, ...layout }));
    await page.getByRole('button', { name: 'Main 2 퀘스트 다시 불러오기' }).click();
    assert.equal(await action.isVisible(), true, 'action remains retryable');
    console.log('next-discovery layout PASS', JSON.stringify({ width, ...layout }));
  }
  assert.deepEqual(await page.evaluate(() => [window.calls, window.retries]), [3, 3], 'each action reached its own handler');
  await page.evaluate(() => controller.syncProgress(null));
  assert.equal(await action.isVisible(), false, 'logout hides the action');
  await page.evaluate(() => controller.syncProgress(progress));
  assert.equal((await ownState()).shown, true, 'status restores the action');
  await page.evaluate(() => controller.syncProgress({ ...progress, main2Quest: { ...progress.main2Quest, stage: 1 } }));
  assert.equal((await ownState()).shown, false, 'starting Main 2 removes the handoff action');
  console.log('next-discovery browser smoke: PASS');
} finally { await browser.close(); }
