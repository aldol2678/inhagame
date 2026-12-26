import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { draftStatus, portraitFor } from '../src/ui/campus-community.js';
import { CHAT_MAX_LENGTH } from '../src/network/protocol.js';
import { STUDENT_AVATARS } from '../src/phone/student-id.js';

test('chat counter matches normalized Korean, emoji and actual protocol limits', () => {
  assert.equal(draftStatus('  한    🦆 ').text, '3 / ' + CHAT_MAX_LENGTH);
  assert.equal(draftStatus('  ').text,'0 / ' + CHAT_MAX_LENGTH);
  assert.equal(draftStatus('🦆'.repeat(CHAT_MAX_LENGTH)).over, false);
  assert.equal(draftStatus('가'.repeat(CHAT_MAX_LENGTH+1)).over,true);
});

test('only registered artwork can be used for student portraits', async () => {
  const icons = Object.values(STUDENT_AVATARS).map(portraitFor);
  assert.equal(new Set(icons).size,4);
  assert.equal(portraitFor('../../private.svg'),'profile');
  for (const icon of icons) assert.ok((await readFile(new URL('../assets/ui-icons/campus-apps/'+icon+'.svg',import.meta.url))).length);
});

test('social presentation modules ship to both the source and guest phone',async()=>{
  const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');
  const manifest=JSON.parse(await read('release/cloudflare-live/reference.json'));
  for (const file of ['src/ui/campus-community.js','src/phone/phone-notification-center.js']) {
    assert.ok(manifest.files[file] && manifest.versionedModules.includes(file));
  }
  const css=await read('src/ui/campus-community.css');
  for(const [,file] of css.matchAll(/\.\.\/\.\.\/(assets\/[^)]+)/g)) assert.ok(manifest.files[file],file);
  for (const prefix of ['', 'release/cloudflare-live/overrides/']) {
    const phone=await read(prefix+'src/phone/smartphone.js');
    assert.match(phone,/campusUi\?\.studentCard\(card,p,flip,games\)/);
  }
  const presentation=await read('src/ui/campus-community.js');
  assert.doesNotMatch(presentation,/innerHTML|localStorage|sessionStorage|\.rpc\(|\bfetch\(/);
});
