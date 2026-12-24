// Where the people of the campus walk and stand on a whole day of the world while the
// look is shown. The plants and the parked cars are kept out of their way.
import { peopleOfTheCampus } from '../tests/helpers/people-day.mjs';
import { setDetours } from '../src/walk-ways.js';
import { leadAround } from '../src/anime-canal/people-ways.js';

const CELL = 4, key = (i, j) => i * 1000 + j;

/** Resolves with near(x, z): the places people pass within four units, no more than a quarter of a unit apart along their ways. */
export async function peoplesWays() {
  const people = await peopleOfTheCampus(), seen = new Set(), cells = new Map();
  setDetours(leadAround);
  people.day(200, (id, { position: { x, z } }) => {
    const place = Math.round(x * 20) * 100000 + Math.round(z * 20);
    if (seen.has(place)) return;
    seen.add(place);
    const cell = key(Math.floor(x / CELL), Math.floor(z / CELL));
    if (!cells.has(cell)) cells.set(cell, []);
    cells.get(cell).push({ x, z });
  });
  setDetours();
  return (x, z) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => cells.get(key(Math.floor(x / CELL) + i, Math.floor(z / CELL) + j)) ?? []));
}
