/**
 * Sorts the steep pairs of terrain-weather-audit.mjs into places that look wrong and places that
 * are only a slope. Reads the source only; changes no NPC, schedule, ground or weather behavior.
 */
import { fileURLToPath } from 'node:url';
import { sampleSegment } from './terrain-weather-audit.mjs';
const root = new URL('../../../apps/world/', import.meta.url);

/** The audit asks about every pair steeper than this. */
export const SUSPECT_GRADE = .5;
/** From 45 degrees on, the look tears a person apart: it raises every point of a body by the ground under that point. */
export const LEANING_GRADE = 1;
/** The ground is looked at every 5 cm of the campus: a pair spans up to half a unit and may hide a short, steeper bank. */
const FINE = .05;

export function insideRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** The steepest piece of the ground between two places. */
export function steepestBetween(from, to, feet) {
  const long = Math.hypot(to.x - from.x, to.z - from.z), parts = Math.max(1, Math.ceil(long / FINE));
  let before = feet(from.x, from.z), steepest = 0;
  for (let i = 1; i <= parts; i++) {
    const height = feet(from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts);
    steepest = Math.max(steepest, Math.abs(height - before) / (long / parts));
    before = height;
  }
  return steepest;
}

/** `leadsToWater`: the same walk, without a pause, goes over the water of the canal or the pond. */
export function judge({ steepest, leadsToWater }) {
  if (leadsToWater) return 'REAL_WAY_OVER_WATER';
  return steepest >= LEANING_GRADE ? 'REAL_BODY_LEANS' : 'SLOPE_ONLY';
}

export async function steepPlaces({ stepMs = 400, nearby = 4 } = {}) {
  const { nullApp } = await import(new URL('tests/helpers/anime-canal-app.mjs', root));
  const { app } = await nullApp();
  const [{ DAY_MS, peopleOfTheCampus }, { createSolids }, { loadLiftField }, { peopleGroundHeight, POND_RING }, { canalPool }, { WALK_SHAPE }] = await Promise.all([
    'tests/helpers/people-day.mjs', 'src/anime-canal/solids.js', 'src/anime-canal/lift.js', 'src/roadview-layout.js', 'src/anime-canal/campus-map.js', 'src/player-dimensions.js'
  ].map(name => import(new URL(name, root))));
  const player = { x: 40, z: -118, y: WALK_SHAPE.footOffset }, solids = createSolids({ getPlayerPosition: () => player });
  const people = await peopleOfTheCampus(), field = loadLiftField(), water = [canalPool(), POND_RING];
  const feet = (x, z) => peopleGroundHeight(x, z) + field.heightAt(x, z);
  const pairs = [], overWater = new Map();
  try {
    solids.setActive(true);
    for (const id of people.ids) {
      let previous = null, walk = [], wet = false;
      const endWalk = () => { for (const pair of walk) pairs.push({ ...pair, verdict: judge({ ...pair, leadsToWater: wet && pair.nearWater }) }); walk = []; wet = false; };
      for (let ms = 0; ms < DAY_MS; ms += stepMs) {
        const state = people.at(id, ms);
        if (state.transfer || !state.visible) { endWalk(); previous = null; continue; }
        const { x, z } = state.position, sample = { ms, x, z, drawnFeet: feet(x, z), moving: state.moving, scheduleIndex: state.scheduleIndex };
        if (!sample.moving || previous?.scheduleIndex !== sample.scheduleIndex) endWalk();
        if (water.some(ring => insideRing(x, z, ring))) { wet = true; overWater.set(id, (overWater.get(id) ?? 0) + 1); }
        const segment = sampleSegment(previous, sample);
        if (segment?.grade > SUSPECT_GRADE) {
          // The bank of the water itself: within two steps of it.
          const nearWater = [-1, 0, 1].some(a => [-1, 0, 1].some(b => water.some(ring => insideRing(x + a, z + b, ring))));
          walk.push({ id, ms: previous.ms, from: { x: previous.x, z: previous.z }, to: { x, z }, grade: segment.grade, steepest: steepestBetween(previous, sample, feet), nearWater });
        }
        previous = sample;
      }
      endWalk();
    }
  } finally { solids.destroy(); app.destroy(); }
  const places = [];
  for (const pair of [...pairs].sort((a, b) => b.steepest - a.steepest)) {
    const x = (pair.from.x + pair.to.x) / 2, z = (pair.from.z + pair.to.z) / 2;
    let place = places.find(p => Math.hypot(p.x - x, p.z - z) < nearby);
    if (!place) places.push(place = { x, z, pairs: 0, steepest: pair.steepest, example: { id: pair.id, ms: pair.ms }, people: new Set(), verdicts: {} });
    place.pairs++; place.people.add(pair.id); place.verdicts[pair.verdict] = (place.verdicts[pair.verdict] ?? 0) + 1;
  }
  const verdicts = { REAL_WAY_OVER_WATER: 0, REAL_BODY_LEANS: 0, SLOPE_ONLY: 0 };
  for (const { verdict } of pairs) verdicts[verdict]++;
  return { stepMs, suspects: pairs.length, verdicts, pairs, overWater: Object.fromEntries(overWater),
    places: places.map(place => ({ ...place, people: [...place.people].sort() })) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { pairs, ...result } = await steepPlaces({ stepMs: Number(process.argv[2] ?? 400) });
  console.log(JSON.stringify(result, null, 2));
}
