import assert from 'node:assert/strict';
import test from 'node:test';
import { startLocalStack } from '../../tools/local-stack.mjs';

test('synthetic Biryong merges persist per account, never across accounts', async t => {
  const stack = await startLocalStack();
  t.after(() => stack.stop());
  const endpoint = stack.origin + '/api/world-biryong-progress';
  const request = (id, progress) => fetch(endpoint, {
    headers: { 'X-Session-Id': id, 'Content-Type': 'application/json' },
    ...(progress === undefined ? {} : { method: 'POST', body: JSON.stringify({ progress }) })
  });
  stack.accounts.set('desktop', { userId: 'a', nickname: '겨울' });
  stack.accounts.set('mobile', { userId: 'a', nickname: '겨울' });
  stack.accounts.set('other', { userId: 'b', nickname: '산책' });
  assert.equal((await request('missing')).status, 401);
  assert.equal((await request('desktop', null)).status, 400);
  assert.equal(await (await request('desktop')).json(), null);
  const first = await (await request('desktop', { shouts: 4, lore: ['first'] })).json();
  assert.equal(first.shouts, 4);
  assert.deepEqual(await (await request('mobile')).json(), first);
  const merged = await (await request('mobile', { shouts: 2, lore: ['second'] })).json();
  assert.equal(merged.shouts, 4);
  assert.deepEqual(merged.lore, ['first', 'second']);
  assert.deepEqual(await (await request('desktop')).json(), merged);
  assert.equal(await (await request('other')).json(), null);
  stack.state.apiDown = true;
  assert.equal((await request('mobile')).status, 503);
});
