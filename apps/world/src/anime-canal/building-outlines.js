import { BUILDINGS } from '../basic-campus.js';
import { BACK_ALLEY_BLOCKS } from '../back-alley-layout.js';
import { MARKET_BUILDINGS } from '../back-market-layout.js';
import { BACK_WEST_BUILDINGS } from '../back-west-layout.js';
import { FACILITIES } from '../campus-facilities.js';
import { CULTURE_BUILDINGS } from '../culture-street-layout.js';
import { INTERIOR_BUILDINGS } from '../market-interior-layout.js';

/** Footprints of everything tall enough to throw a shadow (campus coordinates). */
export function buildingOutlines() {
  return [
    ...BUILDINGS.map(({ vertices, height }) => ({ ring: vertices, height })),
    ...FACILITIES.filter(({ kind }) => kind === 'building').flatMap(({ parts, height }) => parts.map(ring => ({ ring, height }))),
    ...[...MARKET_BUILDINGS, ...CULTURE_BUILDINGS, ...BACK_ALLEY_BLOCKS, ...INTERIOR_BUILDINGS, ...BACK_WEST_BUILDINGS]
      .map(({ polygon, h, height = h }) => ({ ring: polygon, height }))
  ].filter(({ ring, height }) => ring?.length > 2 && height > 1);
}
