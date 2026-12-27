import { EAST_LINE, FIVE_FLOOR, LANDING, LANDING_SLAB, WALLS } from './five-east.js';
import { hillWalls } from './hill-walls.js';
import { between } from './library-frame.js';

// What belongs to 5호관 on its eastern side: the landing before the side door, and the
// low white walls round the yard, beside the stairs and at the end of the lawn. Heights
// count from the floor of the house.

const WHITE = '#eff0ec', floor = height => height - FIVE_FLOOR;
/** The side door stands on the landing. */
export const SIDE_DOOR = floor(LANDING.level);

export function eastSide(s) {
  const { slab } = hillWalls(s, EAST_LINE, () => 0), white = { color: WHITE }, fall = u => between([[-8.2, -.5], [-4.95, .3]], u);
  for (const { line, half, top } of WALLS) slab(line, half, () => -1.1, () => floor(top), white);
  for (const cheek of [[[-4.95, 2.12], [-8.2, 2.84]], [[-4.95, 5.45], [-8.2, 6.02]]]) slab(cheek, .09, () => -1.4, fall, white);
  s.box(EAST_LINE, LANDING.us, [0, LANDING.out], [-1, SIDE_DOOR + LANDING_SLAB], { ...white, lid: { color: '#cfcec8', style: 'slabs', size: [1.1, 1.1] } });
}
