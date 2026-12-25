import { BUILDINGS } from '../basic-campus.js';
import { REAR_RING } from './hall-back.js';
import { heightOf } from './neighbour-houses.js';
import { neighbourHouses } from './neighbours.js';
import { PLACED } from './placed-houses.js';

const OWN_SHAPE = 'bldg_07';     // 학생회관 stands beside its outline in the campus data
const TOWER = 'bldg_biryong';    // 비룡탑 is no house of the campus data
const HIGHER = 1.2;              // parts that rise this far above the rest throw a shadow of their own

/**
 * Footprints of everything tall enough to throw a shadow (campus coordinates).
 * `blocks` gives the bodies of the houses that are drawn anew, by their number.
 */
export function buildingOutlines(blocks = {}) {
  const own = blocks[OWN_SHAPE];
  return [
    ...BUILDINGS.map(({ vertices, height }) => ({ ring: vertices, height })), { ring: REAR_RING, height: 9 },
    ...PLACED.filter(({ kind, id }) => kind === 'building' && !(own && id === OWN_SHAPE)).flatMap(({ parts, height }) => parts.map(ring => ({ ring, height }))),
    ...[...BUILDINGS, ...PLACED].flatMap(({ id, height }) => id === OWN_SHAPE ? own ?? [] : (blocks[id] ?? []).filter(block => block.height > height + HIGHER)),
    ...blocks[TOWER] ?? [],
    ...neighbourHouses().map(house => ({ ring: house.ring, height: heightOf(house) }))
  ].filter(({ ring, height }) => ring?.length > 2 && height > 1);
}
