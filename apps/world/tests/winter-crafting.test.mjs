import { test } from 'node:test';
import assert from 'node:assert/strict';
import { craftingMenu } from '../src/winter/crafting.js';

const me = { sid: 'mine', x: 1, y: 1.15, z: 0 };
const ball = { id: 'base', kind: 'ball', x: 1, y: 0, z: 1, radius: .13 };
const actions = objects => craftingMenu(objects, me).actions.map(([, input]) => input);

test('pick the nearest free snowball, excluding other hands, different floors and distant objects', () => {
  const other = { ...ball, id: 'other', z: .3, holder: 'someone' };
  const far = { ...ball, id: 'far', z: 3 };
  assert.deepEqual(actions([far, other, { ...ball, y: 5 }]), [{ op: 'pack' }]);
  assert.deepEqual(actions([other, { ...ball, id: 'farther', z: 2 }, ball]),
    [{ op: 'pack' }, { op: 'take', id: 'base' }]);
  const held = { ...ball, id: 'mine', holder: me.sid, mode: 'roll' };
  assert.deepEqual(actions([held, ball]), [{ op: 'stack', id: 'base' }, { op: 'carry' }, { op: 'drop' }]);
  assert.deepEqual(actions([{ ...held, mode: 'carry' }]), [{ op: 'roll' }, { op: 'drop' }]);
});

test('a collaborator can change the nearest snowman without client-supplied coordinates', () => {
  const choices = craftingMenu([{ ...ball, kind: 'snowman', style: 'pine' }], me).actions.slice(1);
  assert.deepEqual(choices.map(([, a, selected]) => [a, selected]), ['berry', 'pine', 'sky'].map(style =>
    [{ op: 'decorate', style, id: 'base' }, style === 'pine']));
});
