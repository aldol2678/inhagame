import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { ANIME_CANAL_TIER_POLICY as POLICY, animeCanalTierPolicy } from '../src/anime-canal/policy.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const HOOK = "if (previewHost && startupParams.get('look') === 'anime') {";
const PUBLIC = "if (startupParams.get('look') !== 'today') {";
const MIB = 1024 * 1024;

test('the look stays behind one switch, which here is off unless a preview host asks for it', () => {
  const main = read('../src/main.js');
  // Twice: the line that lets the ground rise must be there before the first picture, the look itself comes later.
  const inside = main.split(HOOK).slice(1).map(text => text.slice(0, text.indexOf('\n}\n')));
  assert.equal(inside.length, 2);
  assert.match(inside[0], /import\('\.\/anime-canal\/lift-shader\.js'\)/);
  assert.match(inside[1], /import\('\.\/anime-canal\/start\.js'\)/);
  assert.equal(main.split('anime-canal').length - 1, 2, 'loaded inside the switch only');
  assert.match(main, /const previewHost = [^;]*localhost/);
  const walk = folder => readdirSync(new URL(folder, import.meta.url), { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? (entry.name === 'anime-canal' ? [] : walk(`${folder}${entry.name}/`)) : /\.m?js$/.test(entry.name) ? [`${folder}${entry.name}`] : []);
  const users = walk('../src/').filter(path => read(path).includes('anime-canal'));
  assert.deepEqual(users, ['../src/main.js'], 'no other module pulls the look in');
  assert.ok(!read('../campus/index.html').includes('anime-canal'), 'nothing is preloaded');
});

test('the world waits a moment for the line that lets the ground rise, and opens without it when it does not come', async () => {
  const main = read('../src/main.js'), [before, code] = main.split(HOOK), body = code.slice(0, code.indexOf('\n}\n')), start = 'app.start();\n';
  assert.ok(before.endsWith('let animeGround = null;\n') && code.slice(body.length + 3).startsWith(start) && main.split(start).length === 2);
  assert.match(main.split(HOOK)[2], /prepared: Boolean\(animeGround\)/);
  // The game's own lines, with the test's loader and clock in place of the browser's.
  const settle = () => new Promise(resolve => setImmediate(resolve)), chips = [], ready = { installLift(chip) { chips.push(chip); return 'raised'; } };
  const opened = new (async () => {}).constructor('load', 'setTimeout', 'device', `let animeGround = null;${body.replace("import('./anime-canal/lift-shader.js')", 'load()')}\nreturn animeGround;`);
  const late = (ring, ms) => { assert.ok(ms >= 2000 && ms <= 6000, `${ms} ms`); setImmediate(ring); };
  assert.equal(await opened(async () => ready, () => {}, 'chip'), 'raised');
  assert.deepEqual(chips, ['chip']);
  assert.ok(!await opened(async () => { throw new Error('404'); }, () => {}, 'chip'));
  let arrive;
  assert.ok(!await opened(() => new Promise(resolve => { arrive = resolve; }), late, 'chip'), 'the world does not wait for ever');
  arrive(ready); await settle();
  assert.deepEqual(chips, ['chip'], 'and nothing is changed after the first picture');
});

test('the loading screen waits for the look, only after the first complete picture, and the world opens whatever becomes of the look', () => {
  const main = read('../src/main.js'), at = line => { assert.equal(main.split(line).length, 2, line); return main.indexOf(line); };
  const order = [
    'app.start();\nif (animeGround) worldLoading?.reserve(', "let scenery = null;\n" + HOOK + "\n  scenery = import('./anime-canal/start.js')", '\nawait waitForWorldRender(', '\nworldLoading?.setRenderReady(true);\n',
    '\nawait waitForScenery({ scenery, loading: worldLoading, signal: ', '\nif (!await Promise.race([scenery, null])) chunkRenderer.complete?.();\n', '\nworldLoading?.finish({ degraded: bootDegraded });\n', '\nvoid loadOptionalNpcRuntime();\n'
  ].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'one after the other');
  assert.match(main.split(HOOK)[2].split('\n}\n')[0], /\)\.catch\(error => \{[^\n]*\}\);$/, 'a look that cannot be made is no reason to stay out');
});

test('the campus is built without its old houses and trees only where the look can come, and has them before anybody sees it without the look', async () => {
  const main = read('../src/main.js');
  assert.match(main, /new CampusChunkRenderer\(app,campusRoot,registry,\{\n  redrawn: Boolean\(animeGround\),/, 'as `prepared` for the look');
  // The game's own line: only a look that is there spares them, not one that is late, failed or never asked for.
  const line = main.split('\n').find(text => text.includes('chunkRenderer.complete'));
  const opens = async scenery => { let whole = false; await new (async () => {}).constructor('scenery', 'chunkRenderer', line)(scenery, { complete() { whole = true; } }); return whole; };
  assert.equal(await opens(Promise.resolve({ status() {} })), false);
  for (const scenery of [null, Promise.resolve(null), Promise.resolve(undefined), new Promise(() => {})]) assert.equal(await opens(scenery), true);
  await new (async () => {}).constructor('scenery', 'chunkRenderer', line)(null, {});   // a chunk renderer from before, as the comparing suites bring it
});

test('the public build shows the look to everybody, and ?look=today is the way back', () => {
  const patch = read('../release/cloudflare-live/campus.patch');
  assert.equal(patch.split(`-${HOOK}\n+${PUBLIC}\n`).length - 1, 2, 'both switches');
  // Nothing else of the look is patched: collisions, ground heights and maps are published as they are here.
  assert.equal(patch.split('\n').filter(line => /^[-+].*(anime|RaisedGround|raisedHeight|AddedObstacles|campusObstacles|setCampusNavigation)/.test(line)).length, 2);
  const shown = new Function('startupParams', `return ${PUBLIC.slice('if '.length, -' {'.length)}`);
  assert.deepEqual(['', '?look=anime', '?look=today'].map(search => shown(new URLSearchParams(search))), [true, true, false]);
});

test('every file of the look is published as it is here, under the address of its own revision', () => {
  const { files, versionedModules } = JSON.parse(read('../release/cloudflare-live/reference.json'));
  const here = folder => readdirSync(new URL(`../${folder}/`, import.meta.url)).map(name => `${folder}/${name}`);
  const modules = here('src/anime-canal'), all = [...modules, ...here('assets/anime-canal')];
  assert.deepEqual(Object.keys(files).filter(path => path.includes('anime-canal')).sort(), all.sort());
  for (const path of all) assert.equal(files[path], createHash('sha256').update(readFileSync(new URL(`../${path}`, import.meta.url))).digest('hex'), path);
  // A browser keeps a module for four hours. Neither the look nor what it changed in the game may meet an older copy.
  const changed = [...['world-collision', 'player-controller', 'roadview-layout', 'lobby/lobby-loading', 'lobby/world-resume', 'navigation/world-navigation-bootstrap', 'walk-ways'].map(name => `src/${name}.js`), ...['dev-runtime', 'npc-shared-schedule', 'npc-shared-meetings'].map(name => `npc-factory/${name}.mjs`)];
  assert.deepEqual([...modules, ...changed].filter(path => !versionedModules.includes(path)), []);
});

test('every graphics tier has its own budget and phones get the cheap shaders', () => {
  const order = ['very_low', 'low', 'medium', 'high', 'ultra'];
  assert.deepEqual(Object.keys(POLICY), order);
  for (const key of ['leafCards', 'coreRings', 'treeFar', 'plantDensity', 'grassTufts'])
    for (let i = 1; i < order.length; i++) assert.ok(POLICY[order[i]][key] >= POLICY[order[i - 1]][key], `${key} grows with the tier`);
  for (const name of order) {
    const phone = name === 'very_low' || name === 'low';
    assert.equal(POLICY[name].lite, phone);
    assert.equal(POLICY[name].paintedBuildingShadows, phone, 'phones draw no shadow map, so buildings paint theirs');
  }
  assert.equal(animeCanalTierPolicy('unknown'), POLICY.medium);
});

test('the added pictures are the baked ones, are recorded, and fit the download goal', () => {
  const folder = new URL('../assets/anime-canal/', import.meta.url), names = readdirSync(folder).sort();
  assert.deepEqual(names, ['brush.webp', 'clouds.webp', 'paint.webp', 'skyline.webp']);
  const recorded = new Map(JSON.parse(read('../../../ASSET_PROVENANCE.json')).assets.map(asset => [asset.path, asset]));
  let pictures = 0;
  for (const name of names) {
    const bytes = readFileSync(new URL(name, folder)), entry = recorded.get(`apps/world/assets/anime-canal/${name}`);
    pictures += bytes.length;
    assert.ok(entry, `${name} has a provenance entry`);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, name);
    assert.match(entry.provenance, /bake-anime-canal-textures\.py/);
  }
  const code = readdirSync(new URL('../src/anime-canal/', import.meta.url)).reduce((sum, name) => sum + readFileSync(new URL(`../src/anime-canal/${name}`, import.meta.url)).length, 0);
  assert.ok(pictures + code < 2 * MIB, `${pictures + code} bytes`);
  assert.match(read('../../../NOTICE.md'), /Central canal anime look/);
});
