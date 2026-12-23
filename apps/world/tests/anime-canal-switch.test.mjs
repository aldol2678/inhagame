import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { ANIME_CANAL_TIER_POLICY as POLICY, ANIME_CANAL_ZONE as ZONE, animeCanalTierPolicy, animeCanalWeight, createStartGate } from '../src/anime-canal/policy.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const HOOK = "if (previewHost && startupParams.get('look') === 'anime') {";
const MIB = 1024 * 1024;

test('the pilot stays behind one switch that only preview hosts read, and is off by default', () => {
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
  assert.deepEqual(users, ['../src/main.js'], 'no other module pulls the pilot in');
  assert.ok(!read('../campus/index.html').includes('anime-canal'), 'nothing is preloaded');
});

test('the production build leaves the pilot out', () => {
  const patch = read('../release/cloudflare-live/campus.patch');
  assert.equal(patch.split(`-${HOOK}`).length - 1, 2, 'the release patch removes the switch');
  assert.ok(!/^\+.*anime-canal/m.test(patch));
  assert.ok(!read('../release/cloudflare-live/reference.json').includes('anime-canal'));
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

test('the look never costs a slow device its first picture', async () => {
  const settle = () => new Promise(resolve => setImmediate(resolve));
  assert.equal(createStartGate(() => undefined)(), true, 'no loading screen, nothing to wait for');
  const visit = async (drawnAt, drawn = async () => {}) => {
    const loading = { finished: false, essentialReady: false, elapsedMs: 900 }, answers = [];
    let asked = 0;
    const mayStart = createStartGate(() => loading, () => { asked++; loading.elapsedMs = drawnAt; return drawn(); });
    const frame = async () => { answers.push(mayStart()); await settle(); };
    await frame(); await frame();
    assert.equal(asked, 0, 'the walking model comes first');
    loading.essentialReady = true;
    for (let i = 0; i < 4; i++) await frame();
    assert.equal(asked, 1, 'decided once');
    loading.finished = true;
    await frame();
    return answers;
  };
  assert.deepEqual(await visit(4000), [false, false, false, false, true, true, true], 'a quick device starts it behind the loading screen');
  assert.deepEqual(await visit(11000), [false, false, false, false, false, false, true], 'a slow one opens the world first');
  assert.deepEqual(await visit(4000, async () => { throw new Error('device lost'); }), [false, false, false, false, false, false, true]);
});

test('a page that slept, failed or was left after its first picture does not start the look on an old answer', async () => {
  const loading = { finished: false, failed: false, cancelled: false, essentialReady: true, elapsedMs: 8000 };
  const mayStart = createStartGate(() => loading, async () => { loading.elapsedMs = 9_999; });
  mayStart(); mayStart();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(mayStart(), true, 'in time');
  const later = change => { Object.assign(loading, change); return mayStart(); };
  assert.equal(later({ elapsedMs: 55_000 }), false, 'too little of the minute is left');
  assert.equal(later({ elapsedMs: 9_999, failed: true }), false);
  assert.equal(later({ failed: false, cancelled: true }), false);
  assert.equal(later({ cancelled: false, elapsedMs: 55_000, finished: true }), true, 'the world is open');
});

test('the look covers the canal and is gone before the next district', () => {
  assert.equal(animeCanalWeight(ZONE.center), 1);
  assert.equal(animeCanalWeight({ x: ZONE.center.x + ZONE.inner, z: ZONE.center.z }), 1);
  assert.equal(animeCanalWeight({ x: ZONE.center.x, z: ZONE.center.z - ZONE.outer }), 0);
  assert.equal(animeCanalWeight(null), 0);
  assert.equal(animeCanalWeight({ x: NaN, z: 0 }), 0);
  let last = 1;
  for (let d = ZONE.inner; d <= ZONE.outer; d++) {
    const now = animeCanalWeight({ x: ZONE.center.x + d, z: ZONE.center.z });
    assert.ok(now <= last && last - now < .06, 'fades without a visible step');
    last = now;
  }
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
