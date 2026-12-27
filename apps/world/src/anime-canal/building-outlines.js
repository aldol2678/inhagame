import { BUILDINGS } from '../basic-campus.js';
import { REAR_RING } from './hall-back.js';
import { LIBRARY_RING } from './library-frame.js';
import { heightOf } from './neighbour-houses.js';
import { neighbourHouses } from './neighbours.js';
import { PLACED } from './placed-houses.js';

const OWN_SHAPE = 'bldg_07';     // 학생회관 stands beside its outline in the campus data
const OTHERS = ['bldg_biryong', 'sports_stand'];      // 비룡탑 and the covered stand of the stadium are no houses of the campus data
const LEAST = 1;                 // what rises less throws no shade worth painting

const HOUSES = [
  ...BUILDINGS.map(({ id, vertices, height }) => ({ id, rings: [vertices], height })),
  ...PLACED.filter(({ kind }) => kind === 'building').map(({ id, parts, height }) => ({ id, rings: parts, height }))
];

/**
 * Footprints of everything tall enough to throw a shadow (campus coordinates). `blocks` gives the bodies of the houses that are
 * drawn anew, by their number: each of them throws its own shade, and where they leave a gap in the outline of the campus data that
 * is as high as the lowest of them. With the hills 정석 stands at its real place.
 */
export function buildingOutlines(blocks = {}, hills = true) {
  const houses = HOUSES.flatMap(({ id, rings, height }) => {
    const bodies = blocks[id] ?? [], low = Math.min(height, ...bodies.map(body => body.height));
    const outline = id === OWN_SHAPE && bodies.length ? [] : (hills && id === 'bldg_jungseok' ? [LIBRARY_RING] : rings).map(ring => ({ ring, height: low }));
    return [...outline, ...bodies.filter(body => body.height > Math.max(low, LEAST))];
  });
  return [
    ...houses, { ring: REAR_RING, height: 9 }, ...OTHERS.flatMap(id => blocks[id] ?? []).filter(({ height }) => height > LEAST),
    ...neighbourHouses().map(house => ({ ring: house.ring, height: heightOf(house) })).filter(({ height }) => height > LEAST)
  ].filter(({ ring }) => ring?.length > 2);
}
