import test from 'node:test';
import assert from 'node:assert/strict';
import { readComfort, saveComfort } from '../src/ui/campus-comfort.js';
import { SETTINGS_STORAGE_KEY as device, LEGACY_SETTINGS_KEYS as legacy } from '../src/settings-registry.js';

function rig() {
  const data = new Map([
    [device, JSON.stringify({ controls:{ joystickSide:'left' }, audio:{music:.33}, hud:{scale:.95} })],
    [legacy.campusControls, JSON.stringify({ side:'right', other:3 })]
  ]);
  return { data, getItem:k=>data.get(k) ?? null, setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k) };
}

test('reading or applying unchanged preferences never migrates or mirrors device records', () => {
  const s=rig(), before=new Map(s.data);
  const view = readComfort(s);
  assert.deepEqual(view, {side:'right',buttons:1,text:1});
  assert.equal(saveComfort(s, view, {...view}),true);
  assert.deepEqual(s.data,before);
  assert.deepEqual(readComfort(null), {side:'left',buttons:1,text:1});
});
test('text-only edits preserve pre-existing side, nonpreset scale and unrelated preferences', () => {
  const s=rig(), a=readComfort(s);
  const side=s.getItem(legacy.campusControls);
  assert.equal(saveComfort(s,a,{...a,text:1.2}),true);
  assert.equal(s.getItem(legacy.campusControls),side);
  const raw=JSON.parse(s.getItem(device));
  assert.equal(raw.hud.scale,.95);
  assert.equal(raw.audio.music,.33);
  assert.equal(s.data.size,2);
  assert.deepEqual(readComfort(s),{...a,text:1.2});
});
test('hand change updates both records, preserves siblings and supports restore', () => {
  const s=rig(), a=readComfort(s);
  const b={ side:'left', text:1.2, buttons:1.2 };
  assert.ok(saveComfort(s,a,b));
  assert.deepEqual(JSON.parse(s.getItem(legacy.campusControls)),{side:'left',other:3});
  assert.equal(JSON.parse(s.getItem(device)).controls.joystickSide,'left');
  assert.deepEqual(readComfort(s),b);
  const defaults=readComfort(null);
  assert.ok(saveComfort(s,b,defaults));
  assert.deepEqual(readComfort(s),defaults);
});
test('an intervening handedness edit survives a size-only commit', () => {
  const s=rig(), a=readComfort(s);
  s.setItem(legacy.campusControls,JSON.stringify({side:'left'}));
  assert.ok(saveComfort(s,a,{...a,buttons:1.2}));
  assert.deepEqual(readComfort(s),{...a,side:'left',buttons:1.2});
});
test('storage failures, including partial writes, leave the original values in place', () => {
  for (const key of [device,legacy.campusControls]) {
    const s=rig(), a=readComfort(s), old=new Map(s.data);
    s.setItem=(k,v)=>{if(k===key) throw Error('full'); s.data.set(k,v);};
    assert.equal(saveComfort(s,a,{side:'left',buttons:1.2,text:1.2}),false);
    assert.deepEqual(s.data,old);
  }
});
test('do not store invalid sizes or unknown hands', () => {
  const s=rig(), a=readComfort(s), old=new Map(s.data);
  for (const update of [{text:3},{buttons:0},{side:'auto'}]) {
    assert.equal(saveComfort(s,a,{...a,...update}),false);
  }
  assert.deepEqual(s.data,old);
});
