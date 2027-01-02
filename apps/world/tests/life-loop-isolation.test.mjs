import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getItemDefinition } from '../src/collection/item-catalog.js';
import { LIFE_RPC } from '../src/life-loop/life-loop-account.js';
import { LIFE_ITEM } from '../src/life-loop/life-loop-catalog.js';
import { LIFE_LOOP_STORAGE_KEY } from '../src/life-loop/life-loop-store.js';

const world = fileURLToPath(new URL('../', import.meta.url)), read = path => readFileSync(world + path, 'utf8');
const code = path => read(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const own = readdirSync(world + 'src/life-loop').filter(name => name.endsWith('.js')).map(name => `src/life-loop/${name}`);
const importsOf = path => [...code(path).matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)].map(match => match[1] ?? match[2] ?? match[3]);

test('the World fetches the trial only when it is asked for, on a preview host', () => {
  const main = code('src/main.js'), lines = main.split('\n').filter(line => /life-?loop/i.test(line));
  assert.match(main, /const lifeLoopPreview = previewHost && startupParams\.get\('life'\) === 'loop';/);
  assert.match(main, /const previewHost = location\.hostname\.endsWith\('\.vercel\.app'\) \|\| \['localhost','127\.0\.0\.1'\]\.includes\(location\.hostname\);/);
  assert.match(main, /if \(lifeLoopPreview\) \{\s*import\("\.\/life-loop\/start\.js"\)/);
  assert.equal(lines.length, 5, 'the flag, the room of a guest, the door to the module and its start');
  assert.equal(importsOf('src/main.js').filter(path => path.includes('life-loop')).length, 1);
  for (const other of ['campus/index.html', 'styles.css']) assert.ok(!/life-loop/.test(read(other)), other);
});

test('only the trial, and only without an account, opens the room without preparing it', () => {
  const [condition] = /prepareRoom: [^\n]*\n[^\n]*/.exec(code('src/main.js')), opens = new Function('context', 'lifeLoopPreview', 'online', 'preparePersonalRoom', `return (${condition.replace('prepareRoom: ', '').replace(/,\s*$/, '')})(context);`);
  const prepared = { prepare: () => 'PREPARED' }, room = { roomId: 'ROOM_PERSONAL_BASIC' }, somebody = { userId: 'u' };
  assert.equal(opens(room, true, { userId: null }, prepared), undefined, 'a guest of the trial: the empty room');
  assert.equal(opens(room, true, undefined, prepared), undefined);
  for (const [why, args] of Object.entries({
    'without the trial': [room, false, { userId: null }], 'with an account': [room, true, somebody], 'without the trial, with an account': [room, false, somebody],
    'a room that names its owner': [{ ...room, metadata: { personalRoomId: 'r' } }, true, { userId: null }]
  })) assert.equal(opens(...args, prepared), 'PREPARED', `${why}: prepared as ever`);
  assert.equal(opens({ roomId: 'ROOM_DORM1_LOBBY' }, true, somebody, prepared), undefined);
});

const ACCOUNT = 'src/life-loop/life-loop-account.js', START = 'src/life-loop/start.js';
test('one module alone speaks to the server, and only through the four reviewed functions of the life RPG', () => {
  const seen = new Set(), queue = ['src/life-loop/start.js'];
  while (queue.length) {
    const path = queue.pop();
    if (seen.has(path)) continue;
    seen.add(path);
    if (!path.endsWith('.js')) continue;
    for (const target of importsOf(path)) if (target.startsWith('.')) queue.push(posix.join(posix.dirname(path), target)); else assert.equal(target, 'playcanvas', `${path} asks for ${target}`);
  }
  assert.ok(own.every(path => seen.has(path)), 'every module is in use');
  for (const path of seen) {
    assert.ok(existsSync(world + path), path);
    if (path.endsWith('.js')) assert.doesNotMatch(code(path), /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|indexedDB|document\.cookie|sessionStorage/i, path);
    if (path.endsWith('.js') && path !== ACCOUNT) assert.doesNotMatch(code(path), /\brpc\b|\.from\s*\(\s*['"`]|_my_world_/, path);
    if (path.endsWith('.js') && path !== START) assert.doesNotMatch(code(path), /supabase/i, path);
    assert.doesNotMatch(path, /client|wallet|loadout|personal-room-access|room-session|furniture-editor/, 'no module that speaks for an account');
  }
  const account = code(ACCOUNT);
  assert.deepEqual(Object.values(LIFE_RPC).sort(), ['act_my_world_life_rpg_v1', 'get_my_world_life_rpg_v1', 'sell_my_world_life_rpg_item_v1', 'start_my_world_life_rpg_harvest_v1']);
  assert.deepEqual([...account.matchAll(/\bclient\b\.?\w*/g)].map(([use]) => use).filter(use => use !== 'client'), ['client.rpc'], 'the connection is used for nothing else');
  assert.deepEqual([...account.matchAll(/\bask\(([\w.]+)/g)].map(match => match[1]).filter(name => name !== 'name').sort(), ['LIFE_RPC.ACT', 'LIFE_RPC.ACT', 'LIFE_RPC.BEGIN', 'LIFE_RPC.READ', 'LIFE_RPC.SELL']);
  // The entry point only hands the connection of the World on; the inventory and the wallet are read again, never told what to hold.
  assert.deepEqual([...code(START).matchAll(/online\??\.supabase/g)].length, 2);
  assert.deepEqual([...code(START).matchAll(/\b(?:inventory|wallet)\b\??\.(\w+)/g)].map(match => match[1]), ['refresh', 'refresh']);
});

test('it keeps one entry of its own on this device', () => {
  assert.match(LIFE_LOOP_STORAGE_KEY, /^inhagame\.world\.life-loop\.local\.v\d+$/);
  const users = own.filter(path => /localStorage|\.setItem\(|\.getItem\(|\.removeItem\(/.test(code(path)));
  assert.deepEqual(users, ['src/life-loop/life-loop-store.js', 'src/life-loop/start.js']);
  assert.deepEqual([...code('src/life-loop/life-loop-store.js').matchAll(/\.(?:get|set|remove)Item\((\w+)/g)].map(match => match[1]).filter(name => name !== 'LIFE_LOOP_STORAGE_KEY'), [], 'no other key');
});

test('the public build carries none of it, and the shared catalog hands none of its items out', () => {
  const { files } = JSON.parse(read('release/cloudflare-live/reference.json'));
  assert.deepEqual(Object.keys(files).filter(path => /life-?loop/i.test(path)), []);
  for (const itemId of Object.values(LIFE_ITEM)) assert.equal(getItemDefinition(itemId).status, itemId === LIFE_ITEM.LEAF ? 'ACTIVE' : 'COMING_SOON', itemId);
});
