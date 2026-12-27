import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { updateCampusEntry } from '../src/ui/campus-mode.js';
import { campusComparisonEnabled, campusUiMode, createCampusUi } from '../src/ui/campus-ui.js';

test('Development pages without a deployment default retain the opt-in launcher', () => {
  for (const search of ['', '?look=anime', '?campusUi', '?campusUi=PHONE', '?campusUi=invalid']) {
    assert.equal(campusUiMode(search), null);
    assert.equal(createCampusUi({win:{location:{search}}}), null);
  }
  for (const mode of ['classic','hud','phone']) {
    assert.equal(campusUiMode('?lobby=1&campusUi='+mode+'&look=anime'), mode);
  }
});

test('Public pages use the new phone unless a known mode is requested', async () => {
  for (const search of ['', '?lobby=1', '?look=anime', '?campusUi=typo']) {
    assert.equal(campusUiMode(search, 'phone'), 'phone');
  }
  for (const mode of ['classic','hud','phone']) {
    assert.equal(campusUiMode('?campusUi='+mode+'&lobby=1', 'phone'), mode);
  }
  const read = path => readFile(new URL('../release/cloudflare-live/'+path,import.meta.url),'utf8');
  assert.match(await read('overrides/index.html'), /<html [^>]*data-campus-default="phone"/);
  assert.match(await read('campus.patch'), /^\+<html [^>]*data-campus-default="phone"/m);
  const { files, versionedModules } = JSON.parse(await read('reference.json'));
  assert.ok(files['src/ui/campus-mode.js'] && versionedModules.includes('src/ui/campus-mode.js'));
});

test('Classic survives hub navigation and switching back restores the default lobby', () => {
  const entries = [{href:'https://example.org/campus/'}, {href:'https://example.org/campus/?lobby=1'}];
  const dataset = {campusDefault:'phone'};
  const doc = {documentElement:{dataset}, getElementById:()=>null, querySelectorAll:()=>entries};
  updateCampusEntry(doc,'classic');
  assert.deepEqual(entries.map(a=>a.href), ['/campus/?campusUi=classic','/campus/?lobby=1&campusUi=classic']);
  assert.equal(dataset.campusEntry,undefined);

  doc.getElementById = () => ({});
  for (const mode of ['classic','hud','phone','classic']) {
    updateCampusEntry(doc,mode);
    assert.equal(dataset.campusEntry,mode === 'classic' ? undefined : 'lobby');
    for (const link of entries) assert.equal(link.href,mode === 'phone' ? '/' : '/?campusUi='+mode);
  }
});

test('Source and guest build both use the same campus launcher and input owner', async () => {
  const read = file => readFile(new URL('../'+file,import.meta.url),'utf8');
  const build = JSON.parse(await read('release/cloudflare-live/reference.json'));
  for (const name of ['src/phone/smartphone.js','src/ui/campus-ui.js','src/ui/campus-ui.css']) {
    assert.ok(build.files[name]);
    if (name.endsWith('.js')) assert.ok(build.versionedModules.includes(name));
  }
  const phone = await read('src/phone/smartphone.js');
  const guest = await read('release/cloudflare-live/overrides/src/phone/smartphone.js');
  const bridge = code => code.match(/campusUi = createCampusUi\([\s\S]+?\n  \}\);/)?.[0];
  assert.ok(bridge(phone));
  assert.equal(bridge(phone), bridge(guest));
  const launcher = await read('src/ui/campus-ui.js');
  assert.doesNotMatch(launcher,/localStorage|sessionStorage|\.rpc\(|\bfetch\(|createInputFocusOwner/);
  const html = await read('campus/index.html');
  for (const [_,id] of launcher.matchAll(/\['((?:open-|toggle-)[a-z-]+|(?:nearby|chat|emote)-toggle)',/g)) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
});

test('Comparison controls are restricted to local and project preview hosts, independent of recovery mode', () => {
  const pages = 'inhagame-playcanvas-live.pages.dev';
  for (const host of ['localhost','127.0.0.1','[::1]', '012abcde.' + pages, 'ui-compare.' + pages]) {
    assert.equal(campusComparisonEnabled(host), true, host);
  }
  for (const host of ['inhagame.app','www.inhagame.app',pages,'main.' + pages,'preview.other.pages.dev',
    'a.b.' + pages, 'preview.' + pages + '.example.org', '', undefined]) {
    assert.equal(campusComparisonEnabled(host), false, host);
  }
  for (const mode of ['classic','hud','phone']) {
    const recovery = new URL('https://inhagame.app/campus/?campusUi=' + mode + '&lobby=1');
    assert.equal(campusUiMode(recovery.search, 'phone'), mode);
    assert.equal(campusComparisonEnabled(recovery.hostname), false);
  }
});
