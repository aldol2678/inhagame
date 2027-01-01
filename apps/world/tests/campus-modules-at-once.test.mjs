import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { askForModules, campusModules } from '../scripts/campus-boot-assets.mjs';

// The public page tells the browser all of its modules at once. Found one import after another, every step
// of them costs a visitor a round trip. But the pictures of the loading screen go first.
const root = new URL('../', import.meta.url), read = path => readFileSync(new URL(path.replace(/^\//, ''), root), 'utf8');

const page = (map, tags) => `<script type="importmap">${JSON.stringify({ imports: map })}</script>${tags}`;

test('the modules of a page are found script by script and step by step, each once and by the name its import map knows', () => {
  const files = {
    '/src/shell.js': "import './panel.js';\nimport { a,\n  b } from '/src/shared.js';\nexport * from \"./panel.js\";",
    '/src/panel.js': "/* import './never.js'; */ export const text = `import './neither.js'`;import('./later.js');",
    '/src/main.js': "import * as pc from 'playcanvas'; import{a}from'./shared.js';import './deep/one.js';",
    '/src/shared.js': "export { c as a } from './deep/two.js?v=3'; export const b = 1;",
    '/src/deep/one.js': "import '../panel.js';\nimport '../main.js';",
    '/src/deep/two.js': 'export const c = 1;'
  };
  const html = page({ playcanvas: '/vendor/engine.min.mjs', '/src/shared.js': '/src/shared.js?v=1', '/src/main.js': '/src/main.js?v=2' },
    '<script type="module" src="/src/shell.js"></script><script type="module" data-world-entry data-src="/src/main.js?v=2"></script>');
  assert.deepEqual(campusModules(html, path => files[path]), [
    ['/src/shell.js', '/src/panel.js', '/src/shared.js', '/src/deep/two.js?v=3'],
    ['/src/main.js?v=2', 'playcanvas', '/src/deep/one.js']
  ], 'what the page runs first comes first: nothing of the world stands before the lobby');
});

test('the modules of the campus are all there, and the look is not among them', () => {
  const html = read('campus/index.html'), scripts = campusModules(html, read), names = scripts.flat();
  const world = scripts.findIndex(([script]) => script.startsWith('/src/main.js?v='));
  assert.ok(world > 0 && scripts[world].length > 500);
  // The entry runs after the scripts above it. Should it fail, the visitor reads that as soon as their few modules are there.
  assert.ok(scripts.slice(0, world).flat().length < 150, 'the lobby is small');
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.ok(name === 'playcanvas' || existsSync(new URL(name.slice(1).replace(/\?.*$/, ''), root)), name);
  assert.ok(!names.some(name => name.includes('anime-canal')), 'the look is fetched when the world has its first picture');
});

/** Runs the script as the page does: from its text alone. */
function visit({ without, vendor = 'Google Inc.' } = {}) {
  const asked = [], timers = new Map(), watching = [];
  const around = {
    document: {
      querySelector: selector => selector === 'script[type="importmap"]' ? { textContent: JSON.stringify({ imports: { playcanvas: '/engine.mjs', '/src/a.js': '/src/a.js?v=1' } }) } : null,
      createElement: tag => ({ tag }), head: { append: (...links) => asked.push(...links) }
    },
    navigator: { vendor },
    PerformanceObserver: class {
      constructor(tell) { this.tell = tell; }
      observe(options) { assert.equal(options.type, 'resource'); assert.equal(options.buffered, true, 'pictures that came first count, too'); watching.push(this); }
      disconnect() { watching.splice(0); }
    },
    setTimeout: (run, ms) => { timers.set(timers.size + 1, { run, ms }); return timers.size; }, clearTimeout: id => timers.delete(id)
  };
  delete around[without];
  runInNewContext(`(${askForModules})(["/src/main.js?v=2","playcanvas","/src/a.js","/src/b.js"])`, around);
  return { asked, timers, watching, came: (...names) => { for (const one of [...watching]) one.tell({ getEntries: () => names.map(name => ({ name: 'https://inhagame.app' + name })) }); } };
}
const links = ['/src/main.js?v=2', '/engine.mjs', '/src/a.js?v=1', '/src/b.js'].map(href => ({ tag: 'link', rel: 'modulepreload', href }));

test('a visitor gets the pictures of the loading screen first, then all modules at once', () => {
  const { asked, timers, watching, came } = visit();
  came('/styles.css?v=1', '/src/lobby/lobby-loading.js?v=1', '/src/lobby/loading-gate-tall.webp');
  assert.equal(asked.length, 0, 'one picture is still on its way');
  came('/src/lobby/loading-gate-tall.webp');
  assert.equal(asked.length, 0);
  came('/src/lobby/loading-induck-walk.webp');
  assert.deepEqual(asked, links, 'by the address the imports will ask for, so that nothing is fetched twice');
  assert.equal(timers.size + watching.length, 0, 'and nothing stays behind');
});

test('pictures that do not come hold the modules up for a moment only, and a browser without this opens the world as ever', () => {
  const { asked, timers, came } = visit();
  const [{ run, ms }] = timers.values();
  assert.ok(ms <= 3000);
  run();
  came('/src/lobby/loading-gate-wide.webp', '/src/lobby/loading-induck-walk.webp');
  assert.deepEqual(asked, links, 'once');
  const old = visit({ without: 'PerformanceObserver' });
  assert.equal(old.asked.length + old.timers.size, 0, 'an error later on would count as a failed start');
});

test('Safari and Firefox open the world as ever', () => {
  // WebKit keeps what was asked for ahead for the next page. The button that tries again after an error
  // loads the page again, and it has to get every module from the server.
  for (const vendor of ['Apple Computer, Inc.', '']) {
    const { asked, timers, watching, came } = visit({ vendor });
    came('/src/lobby/loading-gate-wide.webp', '/src/lobby/loading-induck-walk.webp');
    assert.equal(asked.length + timers.size + watching.length, 0, vendor);
  }
});

test('the loading screen shows the two pictures that are waited for', () => {
  const pictures = [...read('src/lobby/induck-loading-scene.css').matchAll(/url\("\.\/(loading-[\w-]+\.webp)"\)/g)].map(([, name]) => name);
  assert.deepEqual(pictures, ['loading-gate-wide.webp', 'loading-induck-walk.webp', 'loading-gate-tall.webp'], 'the gate, wide or tall, and Induck');
});
