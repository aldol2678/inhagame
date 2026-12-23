import { BUILDINGS } from '../basic-campus.js';
import { BACK_ALLEY_BLOCKS } from '../back-alley-layout.js';
import { MARKET_BUILDINGS } from '../back-market-layout.js';
import { BACK_WEST_BUILDINGS } from '../back-west-layout.js';
import { FACILITIES } from '../campus-facilities.js';
import { CULTURE_BUILDINGS } from '../culture-street-layout.js';
import { INTERIOR_BUILDINGS } from '../market-interior-layout.js';

const OWN_SHAPE = 'bldg_07';     // 학생회관 stands beside its outline in the campus data
const HIGHER = 1.2;              // parts that rise this far above the rest throw a shadow of their own

/**
 * Footprints of everything tall enough to throw a shadow (campus coordinates).
 * `blocks` gives the bodies of the houses that are drawn anew, by their number.
 */
export function buildingOutlines(blocks = {}) {
  const own = blocks[OWN_SHAPE];
  return [
    ...BUILDINGS.map(({ vertices, height }) => ({ ring: vertices, height })),
    ...FACILITIES.filter(({ kind, id }) => kind === 'building' && !(own && id === OWN_SHAPE)).flatMap(({ parts, height }) => parts.map(ring => ({ ring, height }))),
    ...[...BUILDINGS, ...FACILITIES].flatMap(({ id, height }) => id === OWN_SHAPE ? own ?? [] : (blocks[id] ?? []).filter(block => block.height > height + HIGHER)),
    ...[...MARKET_BUILDINGS, ...CULTURE_BUILDINGS, ...BACK_ALLEY_BLOCKS, ...INTERIOR_BUILDINGS, ...BACK_WEST_BUILDINGS]
      .map(({ polygon, h, height = h }) => ({ ring: polygon, height }))
  ].filter(({ ring, height }) => ring?.length > 2 && height > 1);
}
