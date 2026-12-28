import test from 'node:test';
import assert from 'node:assert/strict';
import { festivalMenu, festivalNow, CRYSTALS } from '../src/winter/festival.js';
import { craftingMenu } from '../src/winter/crafting.js';

const giant = { expiresAt: 15000, count: 1 };
const crystals = [0, 1, 2].map(kind => ({ id: 'c' + kind, kind, x: kind * 5, y: 0, z: 0, expiresAt: 8000 }));
const album = { donations: 0, kinds: [0], collected: ['c0'], claimed: false };
const session = { festival: { giant, crystals, now: 5000 }, festivalReceived: 3000, album };
const options = (...args) => festivalMenu(...args).actions.map(([, input]) => input);

test('show only live and uncollected crystals, even if a room update is delayed', () => {
  const current = festivalNow(session, 4000);
  assert.deepEqual(current.crystals.map(c => c.id), ['c1', 'c2']);
  assert.deepEqual(options(current, album, true, false, { x: 0, y: 1.15, z: 0 }), [
    { op: 'donate' }, { op: 'album' }
  ]);
  assert.deepEqual(options(current, album, true, false, { x: 5, y: 1.15, z: 0 }), [
    { op: 'collect', id: 'c1' }, { op: 'donate' }, { op: 'album' }
  ]);
  assert.deepEqual(festivalNow(session, 6000).crystals, []);
  assert.equal(festivalNow(session, 13000).giant, null);
  assert.equal(options(current, null, true, false).length, 0);
  assert.equal(options({ ...current, giant: { count: 6 } }, album, true, false)[0].op, 'album');
});

test('album waits for the room claim before exposing the costume, without writing campus inventory', () => {
  const all = { ...album, kinds: CRYSTALS.map((_, i) => i) };
  const claimable = progress => options({}, progress, false, true).some(input => input.op === 'claim');
  assert.equal(claimable(all), false);
  assert.equal(claimable({ ...all, donations: 1 }), true);
  assert.equal(claimable({ ...all, donations: 1, claimed: true }), false);
  const outfits = unlocked => craftingMenu([{ id: 'a', x: 0, y: 0, z: 0, kind: 'snowman' }],
    { sid: 'me', x: 0, y: 1.15, z: 0 }, unlocked).actions.map(([, a]) => a.style);
  assert.equal(outfits(false).includes('aurora'), false);
  assert.equal(outfits(true).includes('aurora'), true);
});
