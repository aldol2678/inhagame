import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { campusUiMode, createCampusUi } from '../src/ui/campus-ui.js';

test('Campus UI only activates for an explicit comparison query; no default DOM writes', () => {
  for (const search of ['', '?look=anime', '?campusUi', '?campusUi=PHONE', '?campusUi=invalid']) {
    assert.equal(campusUiMode(search), null);
    assert.equal(createCampusUi({win:{location:{search}}}), null);
  }
  for (const mode of ['classic','hud','phone']) {
    assert.equal(campusUiMode('?lobby=1&campusUi='+mode+'&look=anime'), mode);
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
