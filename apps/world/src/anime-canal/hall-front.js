import { hallPoint } from '../main-hall-approach.js';

// The ground before 본관 as it really lies, read from aerial photographs: its road
// runs along the top of a bank. Two wide flights of stairs climb the bank from the
// ends of the canal roads, with two walls of boulders between them, and a few low
// steps lead from the road into the porch. In today's flat game the great stairs
// lie between the road and the house. People go on walking where they do now; only
// the ground under them rises and falls in other places.
//
// `u` runs along the front from its middle, `out` away from the house. Heights
// count from the lawns beside the canal. One unit is about two metres.

/** The bank: its crown at the road, its foot, and the two flights from side to side. */
export const HALL_BANK = Object.freeze({
  road: 3.3, foot: .35, crown: 11.35, toe: 16.6, steps: 32,
  flights: Object.freeze([Object.freeze([-10.9, -5.75]), Object.freeze([3.4, 8.3])])
});
/** The porch, half its width, and where its steps begin and end. */
export const HALL_PORCH = Object.freeze({ floor: 3.85, half: 14.7, from: 5.7, to: 4, steps: 5 });

/** From `low` at `foot` up to `high` at `crown`, rounded where the slope begins and ends. */
function slope(out, { foot, crown, low, high, round }) {
  const run = Math.abs(foot - crown), way = Math.max(-round, Math.min(run + round, (foot - out) * Math.sign(foot - crown))), rise = (high - low) / run;
  if (way < round) return low + rise * (way + round) ** 2 / (4 * round);
  if (way > run - round) return high - rise * (run + round - way) ** 2 / (4 * round);
  return low + rise * way;
}

/** The ground along a flight of the great stairs. */
export const flightHeight = out => slope(out, { foot: HALL_BANK.toe, crown: HALL_BANK.crown, low: HALL_BANK.foot, high: HALL_BANK.road, round: .9 });
/** The ground from the road into the porch. */
export const porchHeight = out => slope(out, { foot: HALL_PORCH.from, crown: HALL_PORCH.to, low: HALL_BANK.road, high: HALL_PORCH.floor, round: .5 });

/**
 * The lawns of the bank begin a little farther out than the flights: the kerb of the road
 * lies at 11.2, and it runs straight only if the ground stays level a cell and a half beyond.
 */
const SHOULDER = 12.6, LAWN = [[SHOULDER, 3.3], [HALL_BANK.toe, .35]];
/** Between the flights: a sloping lawn, boulders, a narrow green shelf, boulders again. */
const BANK = [[SHOULDER, 3.3], [13.6, 2.5], [14.1, 1.6], [14.9, 1.5], [15.25, .35]];
function profile(points, out) {
  const i = points.findIndex(([at]) => at > out);
  if (i < 1) return i ? HALL_BANK.foot : HALL_BANK.road;
  const [[a, high], [b, low]] = [points[i - 1], points[i]];
  return high + (low - high) * (out - a) / (b - a);
}
/** The ground of the whole bank. Every cell a flight touches follows the flight. */
export function bankHeight(u, out) {
  const { flights } = HALL_BANK, [west, east] = flights;
  if (flights.some(([from, to]) => u > from - 1.45 && u < to + 1.45)) return flightHeight(out);
  return profile(u > west[1] && u < east[0] ? BANK : LAWN, out);
}

/** A strip along the front as a ring of [x, z] pairs. */
export const hallStrip = (u0, u1, out0, out1) => [[u0, out0], [u1, out0], [u1, out1], [u0, out1]].map(([u, out]) => { const { x, z } = hallPoint(u, out); return [x, z]; });
