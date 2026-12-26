import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { matchesOffer, freshGrant } from '../src/ui/campus-prompts.js';

test('campus purchase rejects any changed listing, lock or missing offer', () => {
  const offer = {listingId:'offer.a', itemId:'a', price:10, quantity:1, currencyId:'coin',
    requiredLevel:2, purchaseLimit:4, status:'ACTIVE', startAt:null, endAt:null, purchasable:true};
  assert.ok(matchesOffer(offer, {...offer}));
  for (const field of Object.keys(offer)) {
    assert.equal(matchesOffer(offer, {...offer,[field]:false}), false, field);
  }
  assert.equal(matchesOffer(offer, undefined),false);
});

test('campus celebration requires a new, positive, server-confirmed grant', () => {
  const reward = {status:'SUCCESS',replayed:false,entries:[{status:'GRANTED',granted:10}]};
  assert.ok(freshGrant([reward]));
  assert.ok(freshGrant([null,{...reward,status:'PARTIAL_SUCCESS'}]));
  for (const result of [undefined,{},[],[null],[{...reward,replayed:true}], [{...reward,replayed:undefined}],
    [{...reward,status:'FAILED'}],[{...reward,entries:null}],[{...reward,entries:[{status:'SKIPPED',granted:10}]}],
    ...[0,-1,1.5,NaN,undefined,'10'].map(granted=>[{...reward,entries:[{status:'GRANTED',granted}]}])]) {
    assert.equal(freshGrant(result),false);
  }
});

test('campus activity assets and modules are included in the Pages release', async () => {
  const {files,versionedModules} = JSON.parse(await readFile(new URL('../release/cloudflare-live/reference.json',import.meta.url)));
  const css = 'src/ui/campus-activities.css';
  assert.ok(files[css]);
  const sheet = await readFile(new URL('../'+css,import.meta.url),'utf8');
  for (const [,path] of sheet.matchAll(/url\(([^)]+)\)/g)) {
    const key = new URL(path,'https://world.invalid/'+css).pathname.slice(1);
    assert.ok(files[key],key);
  }
  for (const module of ['src/ui/campus-prompts.js','src/shop/shop-panel.js','src/attendance/attendance-panel.js',
    'src/daily-quiz/daily-quiz-panel.js','npc-factory/dev-runtime.mjs']) {
    assert.ok(files[module] && versionedModules.includes(module),module);
  }
});
