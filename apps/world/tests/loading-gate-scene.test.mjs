// The loading picture is a picture of the World, and what the style sheet puts into it stands where the World has it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { LOADING_PICTURES, LOADING_WALK, heightAt, pictureView, wayPoint } from '../scripts/loading-scene-view.mjs';
import { OBSTACLES } from '../src/campus-layout.js';
import { MAIN_GATE_REVEAL_V01 } from '../src/cinematic/main-gate-reveal.js';
import { MAIN_GATE_SPAWN } from '../src/campus-spawn.js';

const css = await readFile(new URL('../src/lobby/induck-loading-scene.css', import.meta.url), 'utf8');
const gatePlan = await readFile(new URL('../src/anime-canal/gate-plan.js', import.meta.url), 'utf8');
const near = (value, expected, by, what) => assert.ok(Math.abs(value - expected) <= by, `${what}: ${value} is not ${expected.toFixed(3)}`);

/** The rules of one part of the sheet: outside of every @media, or inside the one with this condition. */
function part(condition) {
  if (!condition) return css.replace(/@media[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const from = css.indexOf(`@media (${condition}) {`), end = css.indexOf('\n}', from);
  assert.ok(from >= 0, condition);
  return css.slice(from, end);
}
const rule = (sheet, selector) => sheet.slice(sheet.indexOf(`${selector} {`)).match(/\{([^}]*)\}/)[1];
const number = (body, name) => Number(body.match(new RegExp(`(?:^|[\\s;{])${name}:\\s*(-?[\\d.]+)`))[1]);

const everywhere = part(), upright = part('max-aspect-ratio: 1/1'), phone = part('max-aspect-ratio: 3/5');
const BASE = rule(everywhere, '.journey-gate-view');

test('Induck walks over the crossing of the World to the very place where the game begins', () => {
  for (const [name, sheet, start] of [['wide', BASE, 0], ['wide', rule(upright, '.journey-gate-view'), .42], ['tall', rule(phone, '.journey-gate-view'), .63]]) {
    const { project } = pictureView(name), end = heightAt(project, wayPoint(1));
    const size = /--size/.test(sheet) ? number(sheet, '--size') : number(BASE, '--size');
    near(size, end * 100, .15, `${name} size`);
    for (const done of [0, 50, 100]) {
      // On the screen the way is a straight line; the World's own is straight on the ground, nearer things take longer steps.
      const [x, y, grown] = ['x', 'y', 'size'].map(axis => number(sheet, `--from-${axis}`) + done * number(sheet, `--step-${axis}`));
      if (done === 50) { assert.ok(x > 0 && x < 100 && y > 50 && y < 90); continue; }
      const point = wayPoint(done ? 1 : start), at = project(point);
      near(x, at.x * 100, .3, `${name} x at ${done}%`);
      near(y, at.y * 100, .3, `${name} y at ${done}%`);
      near(grown, heightAt(project, point) / end * 100, .5, `${name} size at ${done}%`);
    }
  }
  assert.deepEqual(wayPoint(1), { x: MAIN_GATE_SPAWN.x, y: 0, z: MAIN_GATE_SPAWN.z });
  // The crossing as the World paints it: the way goes along its stripes. The game begins just beside them.
  const [, px, pz, qx, qz, deep] = gatePlan.match(/s\.zebra\(\[(-5\.95), (-[\d.]+)\], \[([\d.]+), (-[\d.]+)\], ([\d.]+)/).map(Number);
  const long = Math.hypot(qx - px, qz - pz);
  for (let part = .2; part <= 1; part += .1) {
    const { x, z } = wayPoint(part), aside = Math.abs((x - px) * (qz - pz) - (z - pz) * (qx - px)) / long;
    assert.ok(aside < deep, `${aside.toFixed(2)} beside the crossing at ${part.toFixed(1)}`);
  }
});

test('every name stands on the building it names', () => {
  const pin = (sheet, name) => { const body = rule(sheet, `.journey-pin.${name}`); return { x: /left:\s*[\d.]+%/.test(body) ? number(body, 'left') : null, y: number(body, 'top') }; };
  for (const [picture, sheet] of [['wide', everywhere], ['tall', phone]]) {
    const { project } = pictureView(picture);
    for (const [name, id] of [['library', 'bldg_jungseok'], ['building', 'bldg_05'], ['hall', 'bldg_01']]) {
      const solids = OBSTACLES.filter(solid => solid.id === id || solid.id.startsWith(`${id}_`));
      assert.ok(solids.length, id);
      const top = Math.max(...solids.map(solid => solid.maxY));
      const roof = solids.flatMap(solid => solid.polygon).map(point => project({ x: point.x, y: top, z: point.z })).filter(at => at.far > 1);
      const { x, y } = pin(sheet, name), left = Math.min(...roof.map(at => at.x)) * 100, right = Math.max(...roof.map(at => at.x)) * 100;
      if (x !== null) assert.ok(x > left && x < right, `${picture} ${name}: ${x} is not between ${left} and ${right}`);
      const highest = Math.min(...roof.map(at => at.y)) * 100;
      assert.ok(y > highest - 9 && y < highest + 9, `${picture} ${name}: ${y} is not at the roof ${highest}`);
    }
    const gate = pin(sheet, 'gate'), end = project(wayPoint(1)), above = (end.y - heightAt(project, wayPoint(1))) * 100;
    near(gate.x, end.x * 100, .3, 'the gate');
    near(gate.y, above, .6, 'over the head of Induck');
  }
});

test('the picture is the first frame of the opening, for the same screen', () => {
  for (const name of ['wide', 'tall']) {
    const { pose, aspect } = pictureView(name);
    assert.deepEqual(pose, MAIN_GATE_REVEAL_V01.poseAt(0, { aspect }));
  }
  near(number(BASE, '--ratio'), 1600 / 900, 1e-4, 'wide'); near(number(rule(phone, '.journey-gate-view'), '--ratio'), 780 / 1688, 1e-4, 'tall');
});

/** Size in pixels of a WebP file, from its first bytes. */
function sizeOf(bytes) {
  assert.equal(bytes.toString('latin1', 0, 4) + bytes.toString('latin1', 8, 12), 'RIFFWEBP');
  const kind = bytes.toString('latin1', 12, 16);
  if (kind === 'VP8X') return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  assert.equal(kind, 'VP8 ');
  return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
}

test('the pictures are small, local, recorded, and only one of the two is loaded', async () => {
  const { assets } = JSON.parse(await readFile(new URL('../../../ASSET_PROVENANCE.json', import.meta.url), 'utf8'));
  const files = [LOADING_PICTURES.wide, LOADING_PICTURES.tall, { ...LOADING_WALK, width: LOADING_WALK.width * LOADING_WALK.frames }];
  let all = 0;
  for (const { file, width, height } of files) {
    const bytes = await readFile(new URL(`../src/lobby/${file}`, import.meta.url)), record = assets.filter(asset => asset.path === `apps/world/src/lobby/${file}`);
    assert.deepEqual(sizeOf(bytes), { width, height }, file);
    assert.equal(record.length, 1, `${file} is recorded once`);
    assert.equal(record[0].sha256, createHash('sha256').update(bytes).digest('hex'), file);
    assert.match(record[0].provenance, /capture-loading-scene\.mjs/);
    all += bytes.length;
  }
  assert.ok(all < 200_000, `${all} bytes`);
  assert.deepEqual([...css.matchAll(/url\("([^"]+)"\)/g)].map(match => match[1]), ['./loading-gate-wide.webp', './loading-induck-walk.webp', './loading-gate-tall.webp']);
  // The upright picture takes the place of the other in the same property, so a browser fetches one of them.
  assert.match(rule(phone, '.journey-gate-view'), /background-image: url\("\.\/loading-gate-tall\.webp"\)/);
  assert.ok(!assets.some(asset => /induck-popup/.test(asset.path)), 'the drawing that was turned down is gone');
});

test('the new entry colours the loading screen and leaves the picture and its layout alone', async () => {
  // campus-entry.css is loaded last and is the stronger one: a box, a size or display: none in it takes the picture away.
  const entry = (await readFile(new URL('../src/ui/campus-entry.css', import.meta.url), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.equal(entry.split('#world-loading {').length, 2, 'one block for the loading screen');
  const from = entry.indexOf('#world-loading {') + '#world-loading {'.length, block = entry.slice(from, entry.indexOf('\n}', from));
  assert.doesNotMatch(entry.replace(block, ''), /world-loading-|journey/, 'and nothing about it elsewhere');
  assert.doesNotMatch(block, /world-loading-(?:scene|card)|journey|\bh1\b/);
  assert.doesNotMatch(block, /display:\s*none|position:|font-size:/);
  assert.doesNotMatch(block.replace(/&[^{]*\{[^}]*\}/g, ''), /[a-z-]+:/, 'nothing for the screen itself');
});
