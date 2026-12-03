import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdOptions, rankCrowdDetails } from '../npc-factory/campus-crowd-spike.mjs';

const kept = (rows, margin=2) => rankCrowdDetails(rows.map(([distance, id, occupied]) =>
  [distance, {id, node:occupied === 'resident', pending:occupied === 'pending'}]),5,margin)
  .map(([,r])=>r.id);

test('near ties do not evict loaded or pending models and the limit is five', () => {
  const rows = [[1,'a','resident'],[2,'b','resident'],[3,'c','resident'],
    [5.2,'d','pending'],[6.1,'e','resident'],[4.4,'f'],[4.7,'g']];
  assert.deepEqual(new Set(kept(rows)),new Set(['a','b','c','d','e']));
  assert.deepEqual(new Set(kept(rows,0)),new Set(['a','b','c','f','g']));
});

test('clearly closer arrivals still replace the farthest resident; empty places fill', () => {
  assert.deepEqual(kept([[10,'old','resident'],[2,'near'],[1,'nearer']]),
    ['nearer','near','old']);
  assert(!kept([[1,'a','resident'],[2,'b','resident'],[3,'c','resident'],
    [4,'d','resident'],[9,'e','resident'],[1.8,'new']]).includes('e'));
});

test('same-distance ties are stable, regardless of registration order', () => {
  const rows=[[4,'b'],[4,'a'],[3,'incumbent','resident']];
  assert.deepEqual(kept(rows),['incumbent','a','b']);
  assert.deepEqual(kept([...rows].reverse()),['incumbent','a','b']);
});

test('retention is on in production and opt-in on the local chunk trial', () => {
  const path='/?npcCrowd=50-chunk&npcCrowdDetail=sticky';
  assert.equal(crowdOptions(new URL('https://inhagame.app'+path)).sticky,true);
  assert.equal(crowdOptions(new URL('http://127.0.0.1'+path)).sticky,true);
  assert.equal(crowdOptions(new URL('http://127.0.0.1/?npcCrowd=50-chunk')).sticky,false);
  assert.equal(crowdOptions(new URL('http://127.0.0.1/?npcCrowd=50-full&npcCrowdDetail=sticky')).sticky,false);
});
