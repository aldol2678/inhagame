// Offline CSS geometry only. Live movement and aiming are exercised separately in
// live-worker/tests/runtime/campus-controls.mjs against a running full campus.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const campus = read('campus/index.html');
const controls = campus.slice(campus.indexOf('<div id="joystick"'), campus.indexOf('<p id="follow-status"'));
const styles = ['styles.css', 'phone.css', 'ui-icon-runtime.css', 'src/ui/campus-comfort.css',
  'src/ui/campus-ui.css', 'src/ui/campus-controls.css', 'src/winter/play.css'].map(read).join('\n');
const sizes = [[320, 568], [360, 800], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024]];
const browser = await chromium.launch({ executablePath: process.env.WORLD_SMOKE_EXECUTABLE });
try {
  const desktop = await browser.newPage();
  await desktop.route('**/*', r => r.abort());
  await desktop.setContent(`<!doctype html><html lang="ko" data-world-channel="winter">
    <style>${styles}</style><body><section id="winter-free">
      <div data-op="campus-status">❄ 눈에 맞았어요!</div>
    </section>`);
  for (const [width, height] of [[800,480], [960,540], [1440,900]]) {
    await desktop.setViewportSize({ width, height });
    const rect = await desktop.locator('[data-op=campus-status]').boundingBox();
    // Below the top bar and above the row of names observed at the lawn.
    assert.ok(rect.y >= 56 && rect.y + rect.height < height * .23, JSON.stringify(rect));
  }
  await desktop.close();
  console.log('3 desktop hit feedback layouts');
  const page = await browser.newPage({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await page.route('**/*', r => r.abort());
  await page.setContent(`<!doctype html><html lang="ko" data-campus-walk data-world-channel="winter">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>${styles}</style><body data-campus-ui="phone" data-space="campus" data-hud-mode="EXPLORE" data-hud-overlay="NONE">
    ${controls}
    <section id="winter-play"><div id="winter-panel" hidden></div><div hidden></div><button aria-expanded="false">❄ 눈놀이</button></section>
    <section id="winter-free">
      <button data-op="campus-aim">놓아 던지기</button><button data-op="campus-cancel">취소</button>
      <button data-op="campus-brake">제동</button><button data-op="campus-dismount">내리기</button>
      <div data-op="campus-meter">❄ 65 km/h</div>
    </section>`);
  await page.evaluate(() => {
    document.querySelector('.social-cluster').insertAdjacentHTML('afterbegin',
      '<button id="campus-social" aria-expanded="false">소셜</button>');
    document.querySelector('#transport-action').hidden = false;
    document.querySelector('#context-action').textContent = '정석학술정보관 들어가기';
    for (const selector of ['#nearby-toggle', '#emote-toggle']) document.querySelector(selector).hidden = true;
  });

  const errors = [];
  let cases = 0;
  for (const [width, height] of [...sizes, ...sizes.map(([w, h]) => [h, w])]) {
    await page.setViewportSize({ width, height });
    const rows = await page.evaluate(() => {
      const by = s => document.querySelector(s), body = document.body, all = [];
      for (const right of [false, true]) for (const large of [false, true]) {
        document.documentElement.toggleAttribute('data-walk-large', large);
        body.classList.toggle('joystick-right', right);
        for (const mode of ['aim', 'aim-near-door', 'ride']) {
          const riding = mode === 'ride';
          body.dataset.mountId = riding ? 'mount.winter_sled' : '';
          body.dataset.movementState = riding ? 'MOUNT_GROUND' : 'WALK';
          by('#jump').hidden = riding;
          by('#run').setAttribute('aria-label', riding ? '가속 켜기' : '달리기 켜기');
          by('#transport-action').textContent = riding ? '내리기' : '탑승';
          by('#context-action').hidden = mode !== 'aim-near-door';
          for (const op of ['aim', 'brake', 'cancel', 'dismount', 'meter']) {
            by('[data-op=campus-' + op + ']').hidden = riding !== ['brake', 'dismount', 'meter'].includes(op);
          }
          const issues = [];
          const boxes = {};
          for (const id of ['#joystick', '#run', '#jump', '#transport-action', '#context-action', '#chat-toggle', '#campus-social']) {
            const node = by(id);
            if (node.getClientRects().length) boxes[id] = node.getBoundingClientRect();
          }
          if (!!boxes['#transport-action'] === riding) issues.push('transport visibility');
          if (!boxes['#joystick'] || !boxes['#run']) issues.push('movement controls hidden');
          for (const node of document.querySelectorAll('#winter-play > button, #winter-free [data-op]:not([hidden])')) {
            const id = node.dataset.op || 'menu';
            const rect = node.getBoundingClientRect();
            if (!rect.width || !rect.height || rect.left < 0 || rect.top < 0 ||
                rect.right > innerWidth || rect.bottom > innerHeight) issues.push(id + ' clipped');
            if (node.matches('button')) {
              if (rect.width < 44 || rect.height < 44) issues.push(id + ' small');
              if (document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) !== node) {
                issues.push(id + ' unreachable');
              }
            }
            for (const [name, other] of Object.entries(boxes)) {
              const x = Math.min(rect.right, other.right) - Math.max(rect.left, other.left);
              const y = Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top);
              if (x > 1 && y > 1) issues.push(id + ' overlaps ' + name + ' ' + Math.round(x) + 'x' + Math.round(y));
            }
            boxes[id] = rect;
          }
          all.push({ width: innerWidth, height: innerHeight, right, large, mode, issues });
        }
      }
      return all;
    });
    cases += rows.length;
    errors.push(...rows.filter(row => row.issues.length));
  }
  console.log(cases, 'touch layout cases');
  assert.equal(errors.length, 0, JSON.stringify(errors.slice(0, 5)));
} finally {
  await browser.close();
}
