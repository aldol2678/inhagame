import { KIND } from './ground-kinds.js';
import { mix } from './library-frame.js';
import { BANK, bankSide, bankSurface, CAGE, CLIMB, CLIMB_RING, climbHeight, footHeight, HEDGES, LOW_STEPS, PAVED_RINGS, PAVED_TO, pavedHeight, roadEdge, rowHeight, ROWS_RING, SLOPE_FOOT, SLOPE_RING, SLOPE_TOP, slopeHeight, SOUTH_END, STAND, standAt } from './north-stand.js';
import { PAINT } from './road-tools.js';
import { CAGES, courtsOf, FLOOR, inStadium, SPORT, stadiumOf } from './sports-ground.js';

// The stand north of the basketball courts with the stone slope beside it, the pavement
// that goes on from the courts to the caged pitches, and the avenue along its upper edge
// (places and heights: north-stand.js). All of it takes the place of today's ground.
// Read from an aerial photograph of April 2026; the avenue also from one of 2025.

const stone = paint => Object.freeze({ kind: KIND.court, paint });
/** Weathered stone: five greys between beige and brown, and the pale one of newer blocks. */
const STONES = ['#bdb5a4', '#c7c0b0', '#b2ab99', '#cdc7b8', '#aaa290'].map(stone), NEW = stone('#ded9cc'), DRAIN = stone('#6d675c');
/** The uppermost row, which is the kerb of the avenue. */
export const EDGE = stone('#cbc6ba');
/** The same number for the same two numbers, between 0 and 1. */
const any = (k, n) => { const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
const box = ([a, b], [c, d]) => [standAt(a, c), standAt(b, c), standAt(b, d), standAt(a, d)], field = places => places.map(([u, v]) => inStadium(u, v)), stand = places => places.map(([a, out]) => standAt(a, out));
/** Lays what `work` lays at a height that is given in the frame of the stand, or of the stadium. */
const level = (s, heightAt, work) => s.shaped((x, z) => heightAt(...courtsOf(x, z)), work), levelIn = (s, heightAt, work) => s.shaped((x, z) => heightAt(...stadiumOf(x, z)), work);

/** The three parts of the stand between its hedges. */
export const PARTS = Object.freeze([[.02, HEDGES[1] - .28], [HEDGES[1] + .28, HEDGES[2] - .28], [HEDGES[2] + .28, STAND.to]].map(Object.freeze));

/** Seventeen rows of long blocks, up a pale line in the middle of every part where most people climb. */
function rows(s) {
  s.hole(stand(ROWS_RING));
  level(s, a => footHeight(a) - .01, () => { for (const [from, to] of [[0, 39.6], [39.6, 43], [43, STAND.to + .2]]) s.area(PAINT.concrete, box([from, to], [-.1, STAND.foot]), 0); });
  for (let k = 1; k <= STAND.rows; k++) {
    const near = STAND.foot + (k - 1) * STAND.run, far = near + STAND.run;
    level(s, a => rowHeight(a, k), () => {
      if (k === STAND.rows) { for (const [from, to] of [[0, 13.6], [13.6, 46.24], [46.24, STAND.to]]) s.area(EDGE, box([from, to], [near, STAND.kerb]), 0); return; }
      PARTS.forEach(([from, to], part) => {
        const middle = (from + to) / 2 + (any(part, 5) - .5) * 2;
        for (let a = from, n = 0; a < to - 1e-6; n++) {
          const at = part * 100 + n, long = 1.3 + any(k, at) * 2.6, end = to - a - long < .9 ? to : a + long, aisle = Math.abs((a + end) / 2 - middle) < 1.5;
          s.area(k === 1 || any(k + 40, at) < (aisle ? .55 : .13) ? NEW : STONES[Math.floor(any(k + 80, at) * STONES.length)], box([a, end], [near, far]), 0);
          a = end;
        }
      });
      // Under the hedges the rows go on.
      for (const a of HEDGES.slice(1)) s.area(STONES[4], box([a - .28, a + .28], [near, far]), 0);
    });
  }
}

/** The slope beside it: the same stone in rows from the corner of the courts to the bollards. */
function slope(s) {
  const long = SLOPE_TOP.slice(1).map(([a, out], i) => Math.hypot(a - SLOPE_TOP[i][0], out - SLOPE_TOP[i][1])), all = long.reduce((x, y) => x + y);
  const top = t => { let left = t * all, i = 0; while (i < long.length - 1 && left > long[i]) left -= long[i++]; return [0, 1].map(n => mix(SLOPE_TOP[i][n], SLOPE_TOP[i + 1][n], left / long[i])); };
  const place = (t, w) => [0, 1].map(n => mix(mix(SLOPE_FOOT[0][n], SLOPE_FOOT[1][n], t), top(t)[n], w)), many = 14, bends = [long[0] / all, (long[0] + long[1]) / all];
  s.hole(stand(SLOPE_RING));
  level(s, (a, out) => slopeHeight(a, out) * 1.015 - .02, () => {
    for (let k = 0; k < many; k++) {
      const cuts = [0, ...bends, 1];
      for (let i = 1; i < cuts.length; i++) {
        const parts = Math.max(1, Math.round((cuts[i] - cuts[i - 1]) * 9));
        for (let n = 0; n < parts; n++) {
          const [t0, t1] = [n, n + 1].map(m => mix(cuts[i - 1], cuts[i], m / parts)), at = 700 + i * 10 + n;
          s.area(any(k + 40, at) < .05 ? STONES[3] : STONES[[0, 2, 4, 2, 1][Math.floor(any(k + 80, at) * STONES.length)]], stand([place(t0, (k || t0 / 5 - .2) / many), place(t1, (k || t1 / 5 - .2) / many), place(t1, (k + 1) / many), place(t0, (k + 1) / many)]), 0);
        }
      }
    }
  });
}

/** One pavement from the courts to the pitches, with a blue band along both of them. It reaches a little below the walk of today that it meets. */
function pavement(s) {
  for (const ring of PAVED_RINGS) s.hole(field(ring));
  const [first, second, third] = LOW_STEPS.at, { from, to } = LOW_STEPS, BAND = -1.6, OPEN = .03, [long, short] = CAGES, edge = PAVED_RINGS[1];
  const flat = (height, us, vs, paint = SPORT.mauve) => levelIn(s, () => height, () => s.area(paint, field([[us[0], vs[0]], [us[1], vs[0]], [us[1], vs[1]], [us[0], vs[1]]]), 0));
  flat(0, [from, to], [OPEN, -first]); flat(CAGE / 3, [from, to], [-first, -second]); flat(CAGE * 2 / 3, [from, to], [-second, -third]); flat(CAGE, [from, to], [-third, BAND]); flat(CAGE, [from, to], [BAND, PAVED_TO], SPORT.strip);
  levelIn(s, pavedHeight, () => {
    s.area(SPORT.mauve, field([[SOUTH_END, OPEN], [from, OPEN], [from, PAVED_TO], [SOUTH_END, PAVED_TO]]), 0);
    const [, north] = PAVED_RINGS[1], stop = u => mix(edge[0][1], north[1], (u - edge[0][0]) / (north[0] - edge[0][0]));
    // North of the steps it rises evenly; the band ends round beside the way up to the road and begins again behind it.
    const rounding = Array.from({ length: 7 }, (_, k) => { const a = k * Math.PI / 6, middle = (BAND + PAVED_TO) / 2, half = (BAND - PAVED_TO) / 2; return [long.along[1] - .85 + Math.sin(a) * half, middle + Math.cos(a) * half]; });
    s.area(SPORT.mauve, field([[to, OPEN], [edge[0][0], stop(edge[0][0]) + .01], [88.55, stop(88.55)], [88.7, BAND], [short.along[0] + .5, BAND], [short.along[0] + .5, PAVED_TO], [long.along[1] - .85, PAVED_TO], ...rounding.slice(0, -1).reverse(), [to, BAND]]), 0);
    s.area(SPORT.strip, field([[to, BAND], ...rounding, [to, PAVED_TO]]), 0); s.area(SPORT.strip, field([[short.along[0] + .5, BAND], [88.7, BAND], [88.75, PAVED_TO], [short.along[0] + .5, PAVED_TO]]), 0);
    // In the corner between the courts, the stand and the short pitch: brown soil.
    s.area(PAINT.litter, field([[88.55, stop(88.55)], north, [92.23, PAVED_TO], [88.75, PAVED_TO], [88.7, BAND]]), 0);
  });
}

/** The ground round the short pitch, the way up to the road between the two, and the bank along that road. */
function pitches(s) {
  const [long, short] = CAGES;
  s.area(SPORT.mauve, field([[long.along[1] + .5, PAVED_TO], [short.along[0] + .05, PAVED_TO], [short.along[0] + .05, -12.4], [long.along[1] + .5, -12.4]])); s.area(SPORT.mauve, field([[short.along[0] + .05, PAVED_TO], [88.75, PAVED_TO], [short.along[1], short.across[0]], [short.along[0] + .05, short.across[0]]]));
  s.area(SPORT.rim, field([[long.along[1], PAVED_TO], [long.along[1] + .5, PAVED_TO], [long.along[1] + .5, -12.4], [long.along[1], -12.4]])); s.area(SPORT.mauve, field([[36.4, long.across[1]], [CLIMB.us[0], long.across[1]], [CLIMB.us[0], long.across[1] - 1.9], [36.4, long.across[1] - 1.9]]));
  s.area(PAINT.litter, [inStadium(88.75, PAVED_TO), inStadium(92.23, PAVED_TO), standAt(bankSide(0), 0), standAt(bankSide(-3.35), -3.35), inStadium(short.along[1], short.across[0])]);
  s.hole(field(CLIMB_RING));
  levelIn(s, (u, v) => climbHeight(u, v) * 1.07 - .02, () => s.area(SPORT.mauve, field(CLIMB_RING.map(([u, v]) => [u, v < -25 ? -25.5 : v])), 0));
  const outs = [BANK.from, -9.5, -6.5, -3.35, -.05], ring = [...outs.map(out => [bankSide(out), out]), ...[...outs].reverse().map(out => [roadEdge(out), out])], upper = [[STAND.to, 0], [STAND.to, BANK.to], [roadEdge(BANK.to), BANK.to], [roadEdge(0), 0]];
  for (const part of [ring, upper]) s.hole(stand(part));
  level(s, bankSurface, () => { s.area(PAINT.litter, stand(ring), 0); s.area(PAINT.litter, stand([[bankSide(-.05), -.05], [STAND.to, 0], ...upper.slice(1), [roadEdge(-.05), -.05]]), 0); });
}

export function northStand(s) { rows(s); slope(s); pavement(s); pitches(s); s.line([standAt(.1, -.07), standAt(39.5, -.07)], { paint: DRAIN, width: .14, y: FLOOR + .06 }); }
