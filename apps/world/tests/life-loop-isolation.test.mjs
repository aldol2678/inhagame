import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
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

test('nothing the trial is made of can reach a server', () => {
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
    if (path.endsWith('.js')) assert.doesNotMatch(code(path), /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\.rpc\s*\(|supabase|indexedDB|document\.cookie|sessionStorage/i, path);
    assert.doesNotMatch(path, /client|wallet|loadout|personal-room-access|room-session|furniture-editor/, 'no module that speaks for an account');
  }
});

test('it keeps one entry of its own on this device', () => {
  assert.match(LIFE_LOOP_STORAGE_KEY, /^inhagame\.world\.life-loop\.local\.v\d+$/);
  const users = own.filter(path => /localStorage|\.setItem\(|\.getItem\(|\.removeItem\(/.test(code(path)));
  assert.deepEqual(users, ['src/life-loop/life-loop-store.js', 'src/life-loop/start.js']);
  assert.deepEqual([...code('src/life-loop/life-loop-store.js').matchAll(/\.(?:get|set|remove)Item\((\w+)/g)].map(match => match[1]).filter(name => name !== 'LIFE_LOOP_STORAGE_KEY'), [], 'no other key');
});

test('the public build carries none of it, and no shared catalog knows the trial’s items', () => {
  const { files } = JSON.parse(read('release/cloudflare-live/reference.json'));
  assert.deepEqual(Object.keys(files).filter(path => /life-?loop/i.test(path)), []);
  const catalog = read('src/collection/item-catalog.js');
  for (const itemId of Object.values(LIFE_ITEM)) assert.equal(catalog.includes(`"${itemId}"`) || catalog.includes(`'${itemId}'`), itemId === LIFE_ITEM.LEAF, itemId);
});
