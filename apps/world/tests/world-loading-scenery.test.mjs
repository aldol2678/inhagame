import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldLoading, waitForScenery } from '../src/lobby/lobby-loading.js';

const settle = () => new Promise(resolve => setImmediate(resolve));

/** A loading screen, and a clock that a test moves on by hand. */
function visit() {
  const text = () => ({ textContent: '' }), percentElement = text(), detailElement = text(), messageElement = text(), lobby = { inert: false }, signs = [], beats = new Set(), doc = { hidden: false };
  let at = 0;
  const loading = createWorldLoading({
    root: { dataset: {}, hidden: false, classList: { add() {} } }, percentElement, detailElement, messageElement, barElement: { style: {}, setAttribute() {} }, interactionRoot: lobby,
    recovery: { progress: phase => signs.push(phase), refresh() {}, complete() {} }, timers: { setTimeout: () => 1, clearTimeout() {} }
  });
  const timers = { setInterval(call, ms) { const beat = { call, ms }; beats.add(beat); return beat; }, clearInterval: beat => { beats.delete(beat); } };
  return {
    loading, lobby, signs, beats, doc, message: () => messageElement.textContent, detail: () => detailElement.textContent, percent: () => Number(percentElement.textContent.replace('%', '')),
    /** The first complete picture is there. */
    drawn() { for (const phase of ['WORLD', 'ASSETS']) loading.setPhase(phase); loading.setEssentialReady(true); loading.setPhase('RENDERING'); loading.setRenderReady(true); },
    wait(scenery, options) { const result = { answer: 'waiting' }; waitForScenery({ scenery, loading, doc, clock: { now: () => at }, timers, ...options }).then(answer => { result.answer = answer; }); return result; },
    async pass(ms, each = () => {}) { for (const end = at + ms; at < end;) { at += 250; for (const { call } of [...beats]) call(); each(); } await settle(); },
    async blocked(ms) { at += ms; for (const { call } of [...beats]) call(); await settle(); }
  };
}

test('the bar keeps its end for the scenery, never runs back, and is full only when the world opens', () => {
  const plain = visit(), shown = [];
  for (const phase of ['RENDERER', 'WORLD', 'CHARACTER', 'STREAMING', 'ONLINE', 'ASSETS', 'RENDERING']) { plain.loading.setPhase(phase); shown.push(plain.percent()); }
  assert.deepEqual(shown, [18, 36, 54, 76, 90, 94, 98], 'without a look everything is as it was');

  const { loading, percent, signs, message, drawn } = visit(), seen = [percent()], note = () => seen.push(percent());
  loading.setPhase('RENDERER'); note();
  loading.reserve(.4); loading.refresh(); note();
  assert.equal(percent(), 18, 'what the bar has shown it keeps');
  assert.equal(loading.advance(.5), false, 'the scenery has not begun');
  drawn(); note();
  assert.equal(percent(), 59);
  assert.equal(loading.setPhase('SCENERY'), true); note();
  signs.length = 0;
  for (const part of [.25, .2501, .2502, .5]) { assert.equal(loading.advance(part), true); note(); }
  assert.equal(signs.length, 2, 'every new percent is a sign of life for the boot recovery, a smaller step is none');
  assert.equal(loading.advance(.3), false, 'only forwards'); note();
  assert.equal(percent(), 80);
  assert.match(message(), /풍경/);
  loading.advance(1); note();
  assert.equal(percent(), 99, 'the last percent is the opening');
  assert.equal(loading.finish(), true); note();
  assert.equal(percent(), 100);
  assert.deepEqual(seen, [...seen].sort((a, b) => a - b));
  assert.equal(loading.advance(1), false);
  assert.equal(loading.status().phase, 'READY');
});

test('the lobby stays closed until the scenery is there, and opens as well when it cannot come', async () => {
  for (const settles of [(yes, no) => yes('look'), (yes, no) => no(new Error('no memory'))]) {
    const { loading, lobby, beats, drawn, wait, pass } = visit();
    let yes, no;
    drawn();
    const waiting = wait(new Promise((...ends) => { [yes, no] = ends; }));
    assert.equal(loading.status().phase, 'SCENERY');
    for (let i = 1; i < 9; i++) { loading.advance(i / 10); await pass(2000); }
    assert.deepEqual([waiting.answer, lobby.inert], ['waiting', true]);
    settles(yes, no); await settle();
    assert.deepEqual([waiting.answer, beats.size], ['there', 0]);
    assert.equal(loading.finish(), true);
    assert.equal(lobby.inert, false);
  }
});

test('a look that nobody has to wait for opens the lobby at the next beat', async () => {
  const { loading, drawn, wait, pass } = visit();
  drawn();
  const waiting = wait(new Promise(() => {}));
  await pass(500);
  loading.advance(1);
  await pass(250);
  assert.equal(waiting.answer, 'there');
});

test('nobody waits for ever: not for a standstill, and not for a phone that is far too slow', async () => {
  const still = visit();
  still.drawn();
  const first = still.wait(new Promise(() => {}));
  await still.pass(9750);
  assert.equal(first.answer, 'waiting');
  still.loading.advance(.1); await still.pass(9750);
  assert.equal(first.answer, 'waiting', 'something has moved');
  await still.pass(500);
  assert.equal(first.answer, 'late');

  const slow = visit();
  slow.drawn();
  const second = slow.wait(new Promise(() => {}));
  let part = 0;
  await slow.pass(29500, () => slow.loading.advance(part += .001));
  assert.equal(second.answer, 'waiting');
  await slow.pass(750, () => slow.loading.advance(part += .001));
  assert.equal(second.answer, 'late');
  assert.equal(slow.beats.size, 0);
  assert.equal(slow.loading.finish(), true, 'and the world opens');
});

test('time in which nobody looks or nothing can run is not counted', async () => {
  const { doc, drawn, wait, pass, blocked } = visit();
  drawn();
  const waiting = wait(new Promise(() => {}));
  await pass(5000);
  doc.hidden = true; await pass(600_000); doc.hidden = false;
  await blocked(60_000);
  await pass(3500);
  assert.equal(waiting.answer, 'waiting');
  await pass(750);
  assert.equal(waiting.answer, 'late');
});

test('a visit that is left stops waiting, and one without a look or with a failed world never begins to', async () => {
  const left = visit(), stop = new AbortController();
  left.drawn();
  const waiting = left.wait(new Promise(() => {}), { signal: stop.signal });
  await left.pass(500);
  stop.abort(); await settle();
  assert.deepEqual([waiting.answer, left.beats.size], ['left', 0]);
  const late = left.wait(new Promise(() => {}), { signal: stop.signal }); await settle();
  assert.deepEqual([late.answer, left.beats.size], ['left', 0]);

  const none = visit();
  none.drawn();
  const nothing = none.wait(null); await settle();
  assert.deepEqual([nothing.answer, none.loading.status().phase, none.beats.size], ['none', 'RENDERING', 0]);

  const failed = visit();
  failed.drawn(); failed.loading.fail();
  const never = failed.wait(new Promise(() => {})); await settle();
  assert.deepEqual([never.answer, failed.beats.size], ['none', 0]);
});

test('journey map advances only with the authoritative loader bar; failure and finish preserve gates', () => {
  const signs = [25, 50, 75, 100].map(at => ({ dataset: { journeyAt: String(at) } }));
  let visual, aria, errorText;
  const journey = { style: { setProperty(name, value) { assert.equal(name, '--journey-progress'); visual = value; } },
    querySelectorAll(selector) { assert.equal(selector, '[data-journey-at]'); return signs; } };
  const root = { dataset: {}, querySelector(selector) { assert.equal(selector, '.induck-journey-map'); return journey; }, classList: { add() {} } };
  const percent = {}, message = {}, bar = { style: {}, setAttribute() {}, parentElement: { setAttribute(name, value) { aria = Number(value); } } };
  const lobby = { inert: false };
  const loading = createWorldLoading({ root, percentElement: percent, messageElement: message, barElement: bar, interactionRoot: lobby,
    recovery: null, timers: { setTimeout() { return 1; }, clearTimeout() {} } });
  const check = () => {
    assert.equal(visual, percent.textContent);
    assert.equal(visual, bar.style.width);
    assert.equal(aria + '%', visual);
    assert.deepEqual(signs.map(sign => sign.dataset.reached), signs.map(sign => String(aria >= Number(sign.dataset.journeyAt))));
  };
  check();
  assert.equal(lobby.inert, true);
  loading.reserve(.4); loading.setPhase('WORLD'); check();
  loading.setPhase('CHARACTER'); check();
  loading.setPhase('RENDERING'); loading.setPhase('SCENERY'); loading.advance(.8); check();
  assert.equal(loading.finish(), false, 'illustration cannot release the world');
  assert.notEqual(visual, '100%');
  loading.setEssentialReady(true); loading.setRenderReady(true);
  loading.finish(); check(); assert.equal(visual, '100%'); assert.equal(lobby.inert, false);

  const failed = createWorldLoading({ root, messageElement: message, interactionRoot: lobby,
    recovery: null, timers: { setTimeout() { return 1; }, clearTimeout() {} } });
  failed.setPhase('WORLD');
  const frozen = visual;
  failed.fail('Error'); errorText = message.textContent;
  assert.equal(failed.setPhase('ASSETS'), false); assert.equal(failed.finish(), false);
  assert.equal(visual, frozen); assert.equal(errorText, 'Error'); assert.equal(lobby.inert, true);
});

test('the full-screen picture of the World is small and local, and keeps the original accessible loading gate', async () => {
  const { readFile, stat } = await import('node:fs/promises');
  const [html, css] = await Promise.all([
    readFile(new URL('../campus/index.html', import.meta.url), 'utf8'),
    readFile(new URL('../src/lobby/induck-loading-scene.css', import.meta.url), 'utf8')
  ]);
  const loader = html.slice(html.indexOf('id="world-loading"'), html.indexOf('id="application"'));
  const arrival = html.slice(html.indexOf('id="induck-journey-arrival"'), html.indexOf('id="cinematic-skip"'));
  assert.deepEqual([...loader.matchAll(/data-journey-at="(\d+)"/g)].map(m => Number(m[1])), [25,50,75,100]);
  assert.match(loader, /role="progressbar"[^>]+aria-valuenow="6"/);
  for (const id of ['message', 'detail', 'bar', 'percent', 'retry', 'continue']) assert.match(loader, new RegExp(`id="world-loading-${id}"`));
  assert.match(loader, /id="world-loading"[^>]+aria-live="polite"/);
  assert.match(loader, /class="[^"]*induck-journey-map[^"]*"[^>]*aria-hidden="true"/, 'the picture says nothing to a screen reader that the words do not');
  assert.match(arrival, /aria-hidden="true"/);
  assert.doesNotMatch(arrival, /<(img|picture|video|svg)|data-journey-at/, 'the arrival is the World itself, with two lines of words on it');
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.doesNotMatch(css, /induck-popup/);
  assert.doesNotMatch(css, /url\(["']?(https?:|\/\/|data:)/);
  for (const [, file] of css.matchAll(/url\("([^"]+)"\)/g)) assert.ok((await stat(new URL(`../src/lobby/${file}`, import.meta.url))).size < 100_000, `${file} is one light decoration`);
  // Neither the picture nor the walk is fetched ahead of what the game itself needs.
  assert.doesNotMatch(html, /<link[^>]+(preload|prefetch)[^>]+loading-/);
});
