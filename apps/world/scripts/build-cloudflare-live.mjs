// Build the public PlayCanvas site from the reviewed paths in this checkout.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { askForModules, campusBootAssets, campusModules, digest as sha256 } from './campus-boot-assets.mjs';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const world = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] || join(world, 'dist-cloudflare-live'));
if (existsSync(output)) throw new Error('Choose a new build directory: ' + output);
const release = join(world, 'release/cloudflare-live');
const reference = JSON.parse(readFileSync(join(release, 'reference.json'), 'utf8'));
const files = Object.keys(reference.files);
const overrides = new Set(reference.overrides);
for (const name of overrides) assert.ok(files.includes(name), 'Override is outside the public file list: ' + name);
const duckPath = 'assets/induck-v3.glb';
const dragonPath = 'assets/annyongi-flight-v1.glb';
const pins = {
  [duckPath]: 'bec8585e3e64f092585c23e353ae833215a25ceffa850d819bce7d34d70f01ea',
  [dragonPath]: '5b53dd9a13e2123bab399f68483c3fa72259b75888edf67b9bab32553a53fc23'
};
for (const name of [duckPath, dragonPath, 'campus/index.html', 'styles.css', 'src/main.js', 'hub-account.js', 'hub-friends.js', 'hub-messages.js']) {
  assert.ok(files.includes(name), 'Missing release input: ' + name);
}

mkdirSync(dirname(output), { recursive: true });
const stage = mkdtempSync(output + '.tmp-');
try {
  for (const name of files) {
    assert.ok(name.split('/').every(part => part && !part.startsWith('.')) && !name.includes('\\'), 'Invalid public path: ' + name);
    const dest = join(stage, name);
    mkdirSync(dirname(dest), { recursive: true });
    if (name === duckPath) {
      const encoded = readFileSync(join(world, 'private-qa/induck-legacy-production-202610.glb.base64'), 'utf8');
      writeFileSync(dest, Buffer.from(encoded, 'base64'));
    } else {
      const source = overrides.has(name) ? join(release, 'overrides', name) : join(world, name);
      copyFileSync(source, dest);
    }
    if (pins[name]) assert.equal(sha256(readFileSync(dest)), pins[name], 'Unexpected model: ' + name);
  }
  // Apply only the guest wiring to the shared campus entry points. A conflicting edit fails the build.
  execFileSync('git', ['apply', '--no-index', '--whitespace=nowarn', join(release, 'campus.patch')], {
    cwd: stage, env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(stage) }, stdio: 'inherit'
  });
  const entry = join(stage, 'campus/index.html');
  let html = readFileSync(entry, 'utf8');
  // Publish ordinary ES modules so reading immutable geometry never suspends module evaluation.
  // The source JSON imports also work directly in Node. Only release-listed data is embedded.
  const revisions = {};
  for (const name of files.filter(path => path.startsWith('src/') && path.endsWith('.js'))) {
    const path = join(stage, name);
    const source = readFileSync(path, 'utf8');
    const compiled = source.replace(
      /^import (\w+) from '([^']+\.json)' with \{ type: 'json' \};$/gm,
      (_, binding, specifier) => {
        const dataPath = posix.normalize(posix.join(posix.dirname(name), specifier));
        assert.ok(dataPath.startsWith('data/') && files.includes(dataPath), 'Unexpected data import: ' + dataPath);
        const data = JSON.parse(readFileSync(join(stage, dataPath), 'utf8'));
        return 'const ' + binding + ' = JSON.parse(' + JSON.stringify(JSON.stringify(data)) + ');';
      }
    );
    if (compiled === source) continue;
    writeFileSync(path, compiled);
    revisions['/' + name] = '/' + name + '?v=' + sha256(compiled).slice(0, 12);
  }
  // Changed prop owners must not reuse four-hour cached modules from the
  // prior release. Map the reviewed graph to content-addressed URLs.
  for (const name of reference.versionedModules ?? []) {
    assert.match(name, /^(?:src|npc-factory)\/[a-z0-9/_.-]+\.m?js$/);
    assert.ok(files.includes(name), 'Missing versioned campus module: ' + name);
    revisions['/' + name] = '/' + name + '?v=' + sha256(readFileSync(join(stage, name))).slice(0, 12);
  }
  html = html.replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/, (_, start, body, end) => {
    const map = JSON.parse(body);
    Object.assign(map.imports, revisions);
    return start + '\n' + JSON.stringify(map, null, 2) + '\n  ' + end;
  });
  for (const [asset, pattern] of [
    ['src/main.js', /src="\/src\/main\.js(?:\?v=[a-zA-Z0-9_-]+)?"/g],
    ['src/lobby/boot-recovery.js', /src="\/src\/lobby\/boot-recovery\.js(?:\?v=[a-zA-Z0-9_-]+)?"/g],
    // The page's own tag does not ask the import map. Both must name one address, or the loading screen exists twice.
    ['src/lobby/lobby-loading.js', /src="\/src\/lobby\/lobby-loading\.js(?:\?v=[a-zA-Z0-9_-]+)?"/g],
    ['styles.css', /href="\/styles\.css(?:\?v=[a-zA-Z0-9_-]+)?"/g]
  ]) {
    assert.equal([...html.matchAll(pattern)].length, 1, 'Expected one campus reference to ' + asset);
    const revision = sha256(readFileSync(join(stage, asset))).slice(0, 12);
    html = html.replace(pattern, match => match.slice(0, match.indexOf('"')) + '"/' + asset + '?v=' + revision + '"');
  }
  const { engine, geometry, urls } = campusBootAssets(html);
  for (const url of urls) {
    const [path, version] = url.slice(1).split('?');
    assert.ok(files.includes(path), 'Missing campus boot asset: ' + path);
    const hash = sha256(readFileSync(join(stage, path)));
    if (version) assert.equal(version, 'v=' + hash.slice(0, 12), 'Stale campus boot URL: ' + url);
    if (url === engine) assert.equal(hash, reference.files[path], 'Unreviewed campus engine bytes');
  }
  // Node rejects require() for ESM graphs containing top-level await, including in dependencies.
  // Modules that draw ask for the engine by its name. The import map of the page answers that in a
  // browser; for this check a package of that name does. It is gone before the build is handed out.
  const packages = join(stage, 'node_modules'), named = join(packages, 'playcanvas');
  mkdirSync(named, { recursive: true });
  writeFileSync(join(named, 'package.json'), JSON.stringify({ name: 'playcanvas', type: 'module', exports: './engine.mjs' }));
  writeFileSync(join(named, 'engine.mjs'), 'export * from ' + JSON.stringify(pathToFileURL(join(stage, engine.slice(1))).href) + ';\n');
  const requireGeometry = createRequire(entry);
  for (const path of geometry) requireGeometry(join(stage, path.slice(1)));
  rmSync(packages, { recursive: true });

  // The page names every module the campus starts with. Its tags ask for the first ones themselves, all but the entry.
  const [tags, ...found] = campusModules(html, path => readFileSync(join(stage, path), 'utf8'));
  const modules = [...tags.filter(name => name.startsWith('/src/main.js?v=')), ...found.flat()];
  for (const name of modules) assert.ok(files.includes((name === 'playcanvas' ? engine : name).slice(1).replace(/\?.*$/, '')), 'Missing campus module: ' + name);
  const shell = '<script type="module" src="/src/lobby/lobby-shell.js"></script>';
  assert.equal(html.split(shell).length, 2, 'Expected one campus reference to src/lobby/lobby-shell.js');
  html = html.replace(shell, () => '<script>(' + askForModules + ')(' + JSON.stringify(modules) + ');</script>\n  ' + shell);

  writeFileSync(entry, html);
  renameSync(stage, output);
  console.log('Built ' + files.length + ' static files at ' + output);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
