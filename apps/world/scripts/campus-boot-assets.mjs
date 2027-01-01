import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { posix } from 'node:path';

export const digest = data => createHash('sha256').update(data).digest('hex');

// These modules supplied the asynchronous map data in the physical iPad incident.
const layouts = [
  'back-approach-layout', 'back-gate-layout', 'back-west-layout', 'basic-campus',
  'campus-facilities', 'campus-road-layout', 'editor/main-gate-production',
  'library-garden-layout', 'pond-east-access-p1a', 'reality-adapter'
].map(name => '/src/' + name + '.js');

export function campusBootAssets(html) {
  const body = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  assert.ok(body, 'Missing campus import map');
  const { imports } = JSON.parse(body[1]);
  const engine = imports.playcanvas;
  assert.match(engine, /^\/(?!\/)/, 'Campus engine must load from the site itself');
  const main = html.match(/<script\b[^>]*\bdata-world-entry\b[^>]*\bdata-src="([^"]+)"/)?.[1];
  const recovery = html.match(/<script\b[^>]*\bsrc="(\/src\/lobby\/boot-recovery\.js[^"]*)"/)?.[1];
  assert.match(main ?? '', /^\/src\/main\.js\?v=[a-f0-9]{12}$/);
  assert.match(recovery ?? '', /^\/src\/lobby\/boot-recovery\.js\?v=[a-f0-9]{12}$/);
  const loading = html.match(/<script\b[^>]*\bsrc="(\/src\/lobby\/lobby-loading\.js[^"]*)"/)?.[1];
  assert.match(loading ?? '', /^\/src\/lobby\/lobby-loading\.js\?v=[a-f0-9]{12}$/);
  assert.equal(imports['/src/lobby/lobby-loading.js'], loading, 'The page and its modules must share one loading screen');
  for (const path of layouts) assert.ok(imports[path], 'Missing versioned campus geometry: ' + path);
  const geometry = Object.keys(imports).filter(path => path.startsWith('/src/'));
  for (const path of geometry) {
    const [name, version] = imports[path].split('?');
    assert.equal(name, path, 'Unexpected campus module alias');
    assert.match(version ?? '', /^v=[a-f0-9]{12}$/);
  }
  return {
    engine, geometry,
    urls: [...new Set([engine, main, recovery, loading, '/src/webgpu-device.js', ...geometry.map(path => imports[path])])]
  };
}

const IMPORT = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[\w*\s{},$]*?\s*from\s*)?["']([^"']+)["']/g;

/**
 * All modules the campus page starts with, in the order it needs them: for each script of the page, as
 * they run one after another, the script itself and then what it imports, step by step as a browser finds
 * it. So the lobby never waits for the world, and when the world's entry fails the visitor hears of it at
 * once. Every module is given once, by the name its import map knows. `read` answers with the text of a path.
 */
export function campusModules(html, read) {
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
  const address = name => imports[name] ?? name;
  const scripts = [...html.matchAll(/<script\b[^>]*\btype="module"[^>]*\s(?:data-)?src="([^"]+)"/g)].map(([, url]) => url);
  const known = new Set(scripts.map(address));
  return scripts.map(script => {
    const names = [];
    for (let step = [script]; step.length;) {
      names.push(...step);
      const next = new Map();
      for (const name of step) {
        if (name === 'playcanvas') continue;                   // the engine is one file
        const path = address(name).replace(/[?#].*$/, '');
        for (const [, asked] of read(path).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(IMPORT)) {
          const found = asked.startsWith('.') ? posix.join(posix.dirname(path), asked) : asked;
          if (!known.has(address(found))) next.set(address(found), found);
        }
      }
      step = [...next.values()];
      for (const name of step) known.add(address(name));
    }
    return names;
  });
}

/**
 * The build writes this into the public page, so it may use nothing from outside. A browser finds the
 * modules one import after another, and every step costs a round trip; here it hears of all of them at
 * once, as soon as the two pictures of the loading screen are there. It only fetches them: what runs,
 * and when, is still decided by the imports. Only Chrome and its relatives do so. WebKit gives what was
 * asked for ahead to the next page, too, without a word to the server, so that loading the page again
 * after an error would meet the same broken module. There, and everywhere else, they are found as ever.
 */
export function askForModules(names) {
  try {
    if (!navigator.vendor.startsWith('Google')) return;
    const { imports } = JSON.parse(document.querySelector('script[type="importmap"]').textContent);
    const pictures = new Set(), watch = new PerformanceObserver(list => {
      for (const { name } of list.getEntries()) if (/\/lobby\/loading-[\w-]+\.webp/.test(name)) pictures.add(name);
      if (pictures.size > 1) ask();
    });
    const ask = () => {
      clearTimeout(late);
      watch.disconnect();
      document.head.append(...names.splice(0).map(name => Object.assign(document.createElement('link'), { rel: 'modulepreload', href: imports[name] ?? name })));
    };
    const late = setTimeout(ask, 3000);
    watch.observe({ type: 'resource', buffered: true });
  } catch { /* The world opens without this, only later. */ }
}
