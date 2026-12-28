import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { nullApp } from './helpers/anime-canal-app.mjs';
import { IIAC_HITECH_WALK } from '../src/back-approach-layout.js';
import { OBSTACLES } from '../src/campus-layout.js';
import { campusReliefHeight } from '../src/campus-relief.js';
import { LIBRARY_ENTRY_HEIGHT } from '../src/library-route-layout.js';
import { MOUNT_SHAPE, WALK_SHAPE } from '../src/player-dimensions.js';
import { polygonOverlap } from '../src/polygon-collision.js';
import { AGORA, roadviewGroundHeight, setRaisedGround } from '../src/roadview-layout.js';
import { canOccupy, moveAroundObstacles } from '../src/world-collision.js';

// The houses of the campus as the photographs show them: how high they are, the shade they throw, what stands before them, and the square of 하이테크센터.
await nullApp();
const [annexes, { drawHouse, PLANNED }, { streetSteps }, { finish }, tech, { builtSolids, keptSolids }, { hillWalk }, { loadLiftField }, { within }, { buildingOutlines }, { Shell, wallFrom }, { STYLES }, { BUILDING_CHUNKS }, { engravedStrokes, strokesOf }, { KIND, groundPaint }, { neighbourHouses }] =
  await Promise.all(['house-annexes', 'building-plans', 'street-things', 'steps', 'tech-square', 'solids', 'raised-ground', 'lift', 'real-map', 'building-outlines', 'building-shapes', 'building-styles', 'building-shader', 'lettering', 'ground-kinds', 'neighbours']
    .map(name => import(`../src/anime-canal/${name}.js`)));
const { annexSolids, HALL_C, HALLS_YARD, isLowered, LAW_COURT, PORCHES, yardAt } = annexes, { atTech, COURT, COURT_RING, DECK, FLOOR, PARAPET_TOP, ROOFS, techAt, techGround, techOf, techSolids, techWalk, TUBS } = tech;
const drawn = new Map([...PLANNED.map(id => ({ id, shell: drawHouse(id) })), ...finish(streetSteps())].map(({ id, shell }) => [id, { shell, ...shell.finish() }]));
const look = [...keptSolids(OBSTACLES), ...builtSolids()], foot = WALK_SHAPE.footOffset, field = loadLiftField();
const topOf = id => { const { position } = drawn.get(id); let top = -Infinity; for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i]); return top; };
/** Walks in small steps towards a place and tells where one arrives. */
function walk(from, to, solids = look) {
  let at = { ...from, y: roadviewGroundHeight(from.x, from.z) + foot }, steepest = 0;
  const level = ({ x, z }) => roadviewGroundHeight(x, z) + field.heightAt(x, z);
  for (let n = 0; Math.hypot(to.x - at.x, to.z - at.z) > .05 && n < 900; n++) {
    const long = Math.hypot(to.x - at.x, to.z - at.z), s = Math.min(.1, long), before = level(at), next = moveAroundObstacles(at, (to.x - at.x) / long * s, (to.z - at.z) / long * s, solids, WALK_SHAPE);
    if (Math.hypot(next.x - at.x, next.z - at.z) < 1e-4) break;
    at = { x: next.x, z: next.z, y: roadviewGroundHeight(next.x, next.z) + foot };
    steepest = Math.max(steepest, Math.abs(level(at) - before));
  }
  return { ...at, steepest, left: Math.hypot(to.x - at.x, to.z - at.z), level: level(at) };
}

test('what stops people before a house is drawn there, up to about that height', () => {
  const grid = new Map(), solids = annexSolids();
  for (const { position, index } of drawn.values()) for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const i = index[t + k] * 3; return [position[i], position[i + 1], -position[i + 2]]; });
    const n = Math.min(24, Math.max(1, Math.ceil(Math.max(Math.hypot(...a.map((v, i) => v - b[i])), Math.hypot(...a.map((v, i) => v - c[i]))) / .35)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const [x, y, z] = a.map((v, k) => v + (b[k] - v) * i / n + (c[k] - v) * j / n), key = `${Math.floor(x)},${Math.floor(z)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push([x, y, z]);
    }
  }
  assert.equal(new Set(solids.map(({ id }) => id)).size, solids.length);
  assert.ok(solids.length > 40 && solids.every(({ polygon, minY, maxY }) => polygon.length > 2 && minY === 0 && maxY > .4));
  for (const { id, polygon, maxY } of solids) {
    const xs = polygon.map(({ x }) => x), zs = polygon.map(({ z }) => z);
    let top = -Infinity;
    for (let i = Math.floor(Math.min(...xs) - .1); i <= Math.max(...xs) + .1; i++) for (let j = Math.floor(Math.min(...zs) - .1); j <= Math.max(...zs) + .1; j++)
      for (const [x, y, z] of grid.get(`${i},${j}`) ?? []) if (polygonOverlap(x, z, polygon, .06)) top = Math.max(top, y);
    assert.ok(top > maxY * .5, `${id} stops people up to ${maxY}, where the picture ends at ${top}`);
  }
});

test('the posts of the porches and the shaft of 하이테크센터 are solid, and one can stand between the posts', () => {
  assert.equal(PORCHES.length, 4);
  const free = ({ x, z }) => canOccupy({ x, y: foot, z }, WALK_SHAPE, look);
  for (const { house, before, places } of PORCHES) {
    for (const [u, v] of places) assert.ok(!free(before.at(u, v)), `${house}: the post at ${u}, ${v}`);
    const [[a, v], [b]] = places;
    assert.ok(free(before.at((a + b) / 2, v + .4)), `${house}: before the porch`);
  }
  const shaft = annexSolids().find(({ id }) => id === 'annex_hitech_shaft');
  assert.ok(shaft.maxY > 20 && !free({ x: shaft.polygon.reduce((sum, { x }) => sum + x, 0) / 4, z: shaft.polygon.reduce((sum, { z }) => sum + z, 0) / 4 }));
});

test('every wall and roof of the houses and of the things beside the streets has its corners', () => {
  // A ring handed over as pairs instead of places gives walls without numbers: they are not drawn at all, and the roof floats.
  assert.ok(drawn.has('street_yards') && drawn.size > PLANNED.length + 10);
  for (const [id, { position, span, index }] of drawn) assert.ok(index.length > 0 && position.every(Number.isFinite) && span.every(Number.isFinite), id);
});

test('the houses are as high as the aerial photographs show them, to within a unit', () => {
  // The highest roof of each house, counted from its floor. Two metres are one unit.
  const measured = { bldg_02_north: 9.4, bldg_04: 7.5, bldg_seoho: 9.3, bldg_nabille: 7.3, bldg_continuing: 6.6, bldg_dorm1: 10.3, bldg_dream1: 14.1, bldg_06: 11.4, bldg_09: 11.4, bldg_hitech: 29.7, bldg_c: .8 };
  for (const [id, roof] of Object.entries(measured)) {
    const highest = Math.max(...drawn.get(id).shell.blocks.map(({ height }) => height));
    assert.ok(Math.abs(highest - roof) < 1, `${id}: ${highest} instead of ${roof}`);
  }
  // The street wing of 2호관 and its wing towards the pond are lower than its stair tower.
  const wings = drawn.get('bldg_02_south').shell.blocks.map(({ height }) => height);
  for (const height of [7.8, 8.2, 12.3]) assert.ok(wings.some(one => Math.abs(one - height) < .5), `${height}: ${wings}`);
});

test('every house throws the shade of the bodies that are drawn, none higher than it is', () => {
  const blocks = Object.fromEntries([...drawn].map(([id, { shell }]) => [id, shell.blocks])), today = buildingOutlines(), shade = buildingOutlines(blocks);
  assert.ok(shade.length > today.length && shade.every(({ ring, height }) => ring.length > 2 && height > 0));
  for (const id of PLANNED) {
    if (!blocks[id].length) continue;
    const top = topOf(id), highest = Math.max(...blocks[id].map(({ height }) => height));
    assert.ok(highest <= top + .01 && highest > top * .5, `${id}: shade of ${highest}, drawn up to ${top}`);
  }
  // The height at which a place throws its shade: 평생교육관 and 2호관 are lower than their obstacles, C호관 throws hardly any.
  const at = (list, x, z) => list.reduce((high, { ring, height }) => polygonOverlap(x, z, ring) ? Math.max(high, height) : high, 0);
  for (const [name, x, z, height] of [['평생교육관', 47, -112, 6.45], ['2호관', 80, 45, 8.2], ['서호관', -80, 121, 9.3], ['C호관', 170, 27, .88]]) {
    assert.ok(Math.abs(at(shade, x, z) - height) < .4, `${name}: ${at(shade, x, z)}`);
    assert.ok(at(today, x, z) > height + 1, `${name} was ${at(today, x, z)} high`);
  }
});

test('C호관 stops people only as high as its railing stands', () => {
  const [old] = OBSTACLES.filter(isLowered), [body] = annexSolids().filter(({ id }) => id === `annex_${HALL_C.id}_0`);
  assert.ok(old.maxY > 9 && body.maxY === HALL_C.high && !look.includes(old) && look.some(({ id }) => id === body.id));
  assert.ok(!keptSolids(OBSTACLES, { hills: false }).includes(old), 'also on flat ground');
  const { x, z } = body.polygon.reduce((sum, p) => ({ x: sum.x + p.x / body.polygon.length, z: sum.z + p.z / body.polygon.length }), { x: 0, z: 0 });
  assert.ok(!canOccupy({ x, y: foot, z }, WALK_SHAPE, look));
  // Whoever jumps beside it does not get onto the roof: a jump carries 1.225 up.
  assert.ok(HALL_C.high > 1.225 && !canOccupy({ x, y: foot + 1.225, z }, WALK_SHAPE, look));
});

test('the square of 하이테크센터 is stored as it was planned, and people walk on its slabs', context => {
  setRaisedGround((x, z) => hillWalk(x, z, () => 0)); context.after(() => setRaisedGround());
  let slabs = 0, court = 0, many = 0;
  for (let x = 130; x < 200; x++) for (let z = 40; z < 95; z++) if (atTech(x, z)) { many++; assert.ok(Math.abs(field.heightAt(x, z) - techGround(x, z)) < .01, `the ground at ${x}, ${z}`); }
  for (let u = -26; u < 5; u += .55) for (let v = -15.4; v < 13; v += .55) {
    const { x, z } = techAt(u, v);
    assert.ok(Math.hypot(techOf(x, z)[0] - u, techOf(x, z)[1] - v) < 1e-9);
    if (techWalk(x, z) !== null) { slabs++; assert.ok(techWalk(x, z) >= 0 && Math.abs(techWalk(x, z) + techGround(x, z) - FLOOR) < .02, `${techWalk(x, z)} at ${u.toFixed(1)}, ${v.toFixed(1)}`); }
    // The low hump of the game is taken off: the court is as flat as it is drawn.
    if (within([u, v], COURT_RING) && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([du, dv]) => within([u + du, v + dv], COURT_RING))) { court++; assert.ok(Math.abs(field.heightAt(x, z) + campusReliefHeight(x, z) - COURT) < .03, `the court at ${u.toFixed(1)}, ${v.toFixed(1)}`); }
  }
  assert.ok(many > 600 && slabs > 500 && court > 200, `${many} ${slabs} ${court}`);
});

test('one comes from the lane to the doors of the tower and into the court, and nobody falls off the square', context => {
  setRaisedGround((x, z) => hillWalk(x, z, () => 0)); context.after(() => setRaisedGround());
  const arrive = (name, from, ...stops) => { let at = techAt(...from), steepest = 0; for (const stop of stops) { at = walk(at, techAt(...stop)); steepest = Math.max(steepest, at.steepest); assert.ok(at.left < .06, `${name}: ${at.left.toFixed(2)} before ${stop}`); } return { ...at, steepest }; };
  const door = arrive('the drive', [-29, -10.4], [-22, -10], [-14, -9.6], [-1.6, -7.5]);
  assert.ok(Math.abs(door.level - FLOOR) < .02 && door.steepest < .1, `${door.level}, a step of ${door.steepest}`);
  const lane = arrive('the court', [-27.4, 9], [-23, 8.8], [-14, 8.8], [-5.6, 9]);
  assert.ok(Math.abs(lane.level - COURT) < .06 && lane.steepest < .1, `${lane.level}, a step of ${lane.steepest}`);
  // The parapet holds whoever walks or jumps against it.
  for (const u of [-9.8, -6.8, -2, 1.8]) { const { x, z } = walk(techAt(u, .4), techAt(u, 6)); assert.ok(techOf(x, z)[1] < 3, `over the wall at ${u}`); }
  assert.ok(PARAPET_TOP > FLOOR + .4 && techSolids().filter(({ id }) => id.startsWith('tech_square_wall_')).every(({ minY, maxY }) => minY === 0 && maxY > .4));
});

test('the walk of the game over that bank stays free, and the tubs, benches and roofs beside it are solid', context => {
  setRaisedGround((x, z) => hillWalk(x, z, () => 0)); context.after(() => setRaisedGround());
  const solids = techSolids(), ids = solids.map(({ id }) => id), way = IIAC_HITECH_WALK.points;
  assert.equal(new Set(ids).size, ids.length); assert.equal(ids.filter(id => id.includes('_tub_')).length, TUBS.length); assert.equal(ids.filter(id => id.includes('_roof_')).length, ROOFS.length);
  let many = 0;
  way.forEach((b, i) => {
    if (!i) return;
    const a = way[i - 1];
    for (let t = 0; t <= 1; t += .04) { const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (canOccupy({ x, y: foot, z }, WALK_SHAPE, OBSTACLES)) { many++; assert.ok(canOccupy({ x, y: roadviewGroundHeight(x, z) + foot, z }, WALK_SHAPE, look), `${x.toFixed(1)}, ${z.toFixed(1)}`); } }
  });
  assert.ok(many > 100, `${many} places on the walk`);
  for (const [u, v] of TUBS) { const { x, z } = techAt(u, v); assert.ok(!canOccupy({ x, y: roadviewGroundHeight(x, z) + foot, z }, WALK_SHAPE, solids)); }
  // Its borders and joints are ground of the look too, or they would stand as thin lines over the new paving.
  for (const colour of ['#a48a73', '#9e998d']) assert.equal(groundPaint(`campus-material-test-${colour}`)?.kind, KIND.marking);
});

test('the yard between 6호관 and 9호관 keeps the floor and the stairs of the game', () => {
  const [near6, far6, far9, near9] = AGORA.ring;
  for (const [[u, d], corner] of [[[0, 0], near9], [[HALLS_YARD.length, 0], near6], [[HALLS_YARD.length, HALLS_YARD.deep], far6], [[0, HALLS_YARD.deep], far9]]) { const [x, z] = yardAt(u, d); assert.ok(Math.hypot(x - corner.x, z - corner.z) < 1e-6); }
  // Up the stairs beside the round bushes, over the path to the other end.
  const street = (u, out) => { const { x, z } = HALLS_YARD.at(u, out); return { x, z }; }, yard = (u, d) => { const [x, z] = yardAt(u, d); return { x, z }; }, middle = (HALLS_YARD.path[0] + HALLS_YARD.path[1]) / 2;
  const up = walk(street(middle, AGORA.run + 1), yard(middle, 2)), along = walk(yard(middle, 2), yard(middle, HALLS_YARD.deep - 3));
  assert.ok(up.left < .06 && along.left < .06 && Math.abs(roadviewGroundHeight(up.x, up.z) - AGORA.height) < .02, `${up.left} ${along.left}`);
  const [from, to] = HALLS_YARD.bed, bed = street((from + to) / 2, AGORA.run / 2);
  assert.ok(!canOccupy({ ...bed, y: roadviewGroundHeight(bed.x, bed.z) + foot }, WALK_SHAPE, look), 'nobody walks through the bed that takes half of the stairs');
});

test('people walk below the great canopy before 정석, and nobody flies through it', () => {
  const canopy = look.find(({ id }) => id === 'library_front_canopy'), middle = canopy.polygon.reduce((sum, { x, z }) => ({ x: sum.x + x / 4, z: sum.z + z / 4 }), { x: 0, z: 0 });
  const { position } = drawn.get('bldg_jungseok_front'), above = [];
  for (let i = 0; i < position.length; i += 3) if (polygonOverlap(position[i], -position[i + 2], canopy.polygon) && position[i + 1] > canopy.minY - .01) above.push(position[i + 1]);
  assert.ok(above.length > 20 && Math.max(...above) < canopy.maxY + .6, 'it is drawn where it stops people');
  assert.ok(canOccupy({ ...middle, y: LIBRARY_ENTRY_HEIGHT + foot }, WALK_SHAPE, look), 'a person on the terrace');
  assert.ok(!canOccupy({ ...middle, y: canopy.minY + .2 }, MOUNT_SHAPE, look) && canOccupy({ ...middle, y: canopy.maxY + 3 }, MOUNT_SHAPE, look));
});

test('the closed courts hold nobody inside', () => {
  const [court] = annexSolids().filter(({ id }) => id === 'annex_lawschool_court'), [yard] = annexSolids().filter(({ id }) => id === 'annex_two_yard');
  assert.ok(court.maxY === LAW_COURT.top && LAW_COURT.top > LAW_COURT.floor);
  for (const { polygon } of [court, yard]) {
    const xs = polygon.map(({ x }) => x), zs = polygon.map(({ z }) => z);
    let inside = 0;
    for (let x = Math.min(...xs); x < Math.max(...xs); x += .5) for (let z = Math.min(...zs); z < Math.max(...zs); z += .5) if (polygonOverlap(x, z, polygon)) { inside++; assert.ok(!canOccupy({ x, y: foot, z }, WALK_SHAPE, look), `${x}, ${z}`); }
    assert.ok(inside > 100);
  }
});

test('every look of a wall is worn by some house, and none is asked for that does not exist', () => {
  const folder = new URL('../src/anime-canal/', import.meta.url), names = Object.keys(STYLES), text = readdirSync(folder).filter(name => name.endsWith('.js') && name !== 'building-styles.js').map(name => readFileSync(new URL(name, folder), 'utf8')).join('\n');
  assert.ok(names.length <= 128, `${names.length}`);
  assert.deepEqual(names.filter(name => !new RegExp(`'${name}'`).test(text)), []);
  assert.deepEqual([...new Set([...text.matchAll(/\bstyle: '([a-z0-9_]+)'/g)].map(([, name]) => name))].filter(name => !names.includes(name)), []);
});

test('galleries, storeys behind tall glass and the shade of trees are the same in both languages', () => {
  for (const [language, chunks] of Object.entries(BUILDING_CHUNKS)) {
    const text = Object.values(chunks).join('\n').replace(/vec2f\(/g, 'vec2(');
    for (const rule of [/rooms = gallery \* step\(1\.5, panes\.x\)/, /gallery = step\(vAcMake2\.w, \.2\)/, /layered = step\(1\.5, vAcMake1\.w\)/, /part = fract\(panes\.y \+ \.001\)/, /1\.0 - smoothstep\(7\.0, 10\.0, high\)/])
      assert.equal(text.match(new RegExp(rule.source, 'g'))?.length, 1, `${language}: ${rule.source}`);
  }
  // And there are looks that ask for each of them: storeys behind tall glass, open galleries with and without rooms, lights that stand ajar.
  const list = Object.values(STYLES).filter(({ kind }) => kind === 1), open = list.filter(({ mirror }) => mirror <= .2);
  assert.ok(list.some(({ arch }) => arch > 1) && list.every(({ arch }) => arch <= 1 || arch > 2.5), 'a storey is higher than a person');
  assert.ok(open.some(({ panes }) => panes[0] >= 2) && open.some(({ panes }) => panes[0] < 2) && list.some(({ panes }) => panes[1] % 1 > .01));
  assert.ok(list.every(({ mirror }) => mirror <= .2 || mirror >= .3), 'nothing between an open gallery and glass');
});

test('letters: capitals on the court, more vowels on walls and roads, and an error for what is unknown', () => {
  const inFrame = strokes => strokes.length > 0 && strokes.flat(2).every(Number.isFinite);
  for (const sign of [...'CLRSTUVNIHEAY', ...'0123469', ...'평생교육원', ...'법학전문대학원']) assert.ok(inFrame(engravedStrokes(sign)), sign);
  for (const sign of [...'교육원', '4', '6']) assert.deepEqual(engravedStrokes(sign), strokesOf(sign));
  for (const sign of ['?', 'Q', '5', '워']) assert.throws(() => engravedStrokes(sign), /No strokes/);
  const wall = wallFrom({ x: 0, z: 0 }, { x: 9, z: 0 }), many = text => { const s = new Shell(); s.word(wall, .5, 2, .6, text); return s.triangles; };
  assert.ok(many('평생교육원') > many('평') && many('CL46') > many('CL') && many('CL') > 0);
});

test('the underside of a canopy may have a look of its own', () => {
  const ring = [{ x: 0, z: 0 }, { x: 3, z: 0 }, { x: 3, z: 2 }, { x: 0, z: 2 }], under = look => {
    const s = new Shell(); s.body(ring, 2, 2.3, { color: '#808080', under: look });
    const { position, normal, color, count } = s.finish();
    return Array.from({ length: count }, (_, i) => i).filter(i => normal[i * 4 + 1] < -100 && Math.abs(position[i * 3 + 1] - 2) < 1e-6).map(i => [...color.subarray(i * 4, i * 4 + 3)].join());
  };
  assert.ok(under(true).length > 2 && new Set(under(true)).size === 1 && new Set(under({ color: '#fff6f1' })).size === 1);
  assert.notEqual(under(true)[0], under({ color: '#fff6f1' })[0]);
  assert.equal(under(undefined).length, 0);
});

test('the school behind 하이테크센터 wears its bricks', () => {
  const school = neighbourHouses().find(({ id }) => id === 'real_40');
  assert.deepEqual([school.look, school.floors], ['bricks', 4]);
  assert.ok(neighbourHouses().filter(({ look: wears }) => wears === 'bricks').length < 3, 'no other house of the open map is known to look like that');
  assert.ok(DECK.length > 5);
});
