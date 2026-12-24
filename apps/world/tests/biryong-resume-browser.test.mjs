import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createWorldResumeStore, WORLD_RESUME_STORAGE_KEY } from '../src/lobby/world-resume.js';
import { bindResumeEntry } from '../src/lobby/lobby-resume.js';
const file = new URL('./browser/biryong-resume-smoke.mjs', import.meta.url);
test('regional resume has exact-head hosted-only offline acceptance without local browser fallback', () => {
  assert.equal(existsSync(file), true, 'the resume acceptance script exists');
  const source = readFileSync(file, 'utf8');
  assert.ok(source.indexOf('assertHostedBrowserExecution(process.env)') < source.indexOf("await import('./harness.mjs')"));
  assert.match(source, /EXPECTED_BIRYONG_HEAD/);
  assert.match(source, /await page.reload/);
  assert.match(source, /savedAt > seededAt/);
  assert.match(source, /BIRYONG_REALM/);
  assert.match(source, /invalid/);
  assert.match(source, /invalid\.position\.z - MAIN_GATE_SPAWN\.z/);
  const workflow = readFileSync(new URL('../../../.github/workflows/biryong-map-guidance-browser.yml', import.meta.url), 'utf8');
  assert.match(workflow, /node apps\/world\/tests\/browser\/biryong-resume-smoke.mjs/);
});


test('invalid fallback fixture is consumed in the new document after the final old frame save', () => {
  const source = readFileSync(file, 'utf8');
  const match = source.match(/await page\.addInitScript\(([\s\S]*?), \{ key, seed, invalidNextDocument \}\);/);
  assert.ok(match, 'the existing early init callback consumes the one-shot marker');
  assert.match(source, /page\.evaluate\(flag => sessionStorage\.setItem\(flag, '1'\), invalidNextDocument\);\s*await page\.reload/);
  const memory = () => { const data = new Map(); return {
    getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  }; };
  const localStorage = memory(), sessionStorage = memory();
  const init = vm.runInNewContext('(' + match[1] + ')', { localStorage, sessionStorage });
  const key = WORLD_RESUME_STORAGE_KEY, invalidNextDocument = 'fixture-next-document';
  const seed = { version: 2, regionId: 'BIRYONG_REALM', x: 0, y: 1.15, z: 75,
    yawDeg: 47, cameraYaw: .8, savedAt: 10_000 };
  const args = { key, seed, invalidNextDocument };
  init(args);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), seed);
  assert.equal(sessionStorage.getItem('resume-qa-seeded'), '1');
  let now = 10_000;
  const oldStore = createWorldResumeStore({ storage: localStorage, clock: { now: () => now } });
  const frame = { position: { x: 2, y: 1.15, z: 75 }, regionId: 'BIRYONG_REALM',
    place: { id: 'BR_MARKET' }, grounded: true, yawDeg: 47, cameraYaw: .8 };
  assert.equal(oldStore.maybeSave(frame), true);
  // The old ordering can overwrite a genuinely invalid record on a legitimate save boundary.
  localStorage.setItem(key, JSON.stringify({ ...seed, x: -24, z: 58 }));
  assert.equal(oldStore.read().state, 'INVALID');
  now += 2_000;
  assert.equal(oldStore.maybeSave(frame), true);
  assert.equal(oldStore.read().state, 'VALID');
  assert.equal(oldStore.read().record.x, 2);

  // The old document only queues a marker; even a final valid save cannot erase it.
  sessionStorage.setItem(invalidNextDocument, '1');
  now += 2_000;
  assert.equal(oldStore.maybeSave(frame), true);
  init(args); // new document, no old gameplay frame can run after this callback
  assert.equal(sessionStorage.getItem(invalidNextDocument), null);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), { ...seed, x: -24, z: 58 });
  const newStore = createWorldResumeStore({ storage: localStorage, clock: { now: () => now } });
  assert.equal(newStore.read().state, 'INVALID');
  const button = { hidden: false };
  assert.equal(bindResumeEntry({ button, resume: newStore.read() }).available, false);
  assert.equal(button.hidden, true);
  // A later reload without the marker preserves an ordinary valid resumed record.
  localStorage.setItem(key, JSON.stringify(seed));
  init(args);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), seed);
});
