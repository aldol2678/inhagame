import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {browseItems, toggleFitting} from '../src/ui/campus-collection.js';
import {distanceLabel,landmark} from '../src/ui/campus-places.js';
import {getQuestDefinition,QUEST_ID_MAIN_FIRST_CAMPUS} from '../src/quest/quest-registry.js';
import {PHONE_SYSTEM_APPS,PHONE_EXTERNAL_APPS} from '../src/phone/phone-app-catalog.js';

const read = name => readFile(new URL('../'+name, import.meta.url), 'utf8');

test('Catalog samples exclude unavailable and unillustrated items',()=>{
  const [item] = browseItems();
  assert.ok(item);
  const any = ['DISABLED','HIDDEN','LOCKED','COMING_SOON'].map(status=>({...item,status}));
  assert.deepEqual(browseItems([...any, {...item,itemId:'other.fake'}, item]),[item]);
});

test('Fitting uses one layer per slot without touching the worn or owned snapshots',()=>{
  const items = new Map(browseItems().map(i=>[i.itemId,i]));
  const original = new Map();
  const one = toggleFitting(original,items.get('head.inha_cap'));
  const two = toggleFitting(one,items.get('head.induck_cap'));
  const three = toggleFitting(two,items.get('top.inha_basic'));
  const four = toggleFitting(three,items.get('back.freshman_bag'));
  assert.equal(original.size,0);
  assert.equal(one.get('HEAD'),'head.inha_cap');
  assert.equal(two.size,1);
  assert.equal(four.get('HEAD'),'head.induck_cap');
  assert.equal(four.size,3);
  assert.equal(toggleFitting(four,items.get('head.induck_cap')).size,2);
  assert.equal(toggleFitting(four,items.get('material.campus_leaf')),four);
});

test('Distance uses the same map scale as guidance and never invents missing coordinates',()=>{
  assert.equal(distanceLabel({x:3,z:4},{x:0,z:0}), '직선 10m');
  assert.equal(distanceLabel({x:0,z:0},{x:0,z:0}), '현재 위치');
  assert.equal(distanceLabel(null,{x:0,z:0}), '');
  assert.equal(distanceLabel({x:NaN,z:1},{x:0,z:0}), '');
});

test('Guest directions use illustrated targets from the public first tour only',async()=>{
  const tour = getQuestDefinition(QUEST_ID_MAIN_FIRST_CAMPUS);
  const ids = [...new Set(tour.objectives.map(o=>o.navigationTarget))];
  assert.deepEqual(ids.map(id=>landmark(id).name), ['정문','본관','인경호']);
  for (const id of ids) assert.ok((await readFile(new URL(landmark(id).image))).length > 0);
  assert.equal(landmark('poi.unknown'),null);
});

test('App, ride and fitting SVG files ship intact and all personal home apps have art',async()=>{
  const manifest = JSON.parse(await read('release/cloudflare-live/reference.json'));
  const root = 'assets/ui-icons/campus-apps/';
  const names = await readdir(new URL('../'+root,import.meta.url));
  const css = await read('src/ui/campus-apps.css');
  const launcher = await read('src/ui/campus-ui.js');
  for (const [,name] of launcher.matchAll(/\['[a-z-]+', '[^']+', '([a-z-]+)'\]/g)) {
    assert.ok(names.includes(name+'.svg'),name);
  }
  for (const app of [...PHONE_SYSTEM_APPS,...PHONE_EXTERNAL_APPS]) assert.ok(css.includes('data-app-id="'+app.id+'"'),app.id);
  for (const [,name] of css.matchAll(/campus-apps\/([a-z-]+\.svg)/g)) assert.ok(names.includes(name),name);
  for (const name of names) {
    const svg = await read(root+name);
    assert.match(svg,/<svg .*viewBox=/);
    assert.doesNotMatch(svg,/<script|href=|<image|<foreignObject|\son\w+=/i);
    assert.equal(createHash('sha256').update(svg).digest('hex'), manifest.files[root+name]);
  }
});
