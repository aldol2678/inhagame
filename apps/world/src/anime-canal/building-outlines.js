import { BUILDINGS } from '../basic-campus.js';
import { FACILITIES } from '../campus-facilities.js';
import { ANIME_CANAL_ZONE } from './policy.js';

/** Footprints tall enough to throw a shadow into the pilot area (campus coordinates). */
export function buildingOutlines({ map } = ANIME_CANAL_ZONE, margin = 30) {
  const reaches = ring => ring.some(({ x, z }) => x > map.minX - margin && x < map.minX + map.size + margin
    && z > map.minZ - margin && z < map.minZ + map.size + margin);
  return [
    ...BUILDINGS.map(({ vertices, height }) => ({ ring: vertices, height })),
    ...FACILITIES.filter(({ kind }) => kind === 'building').flatMap(({ parts, height }) => parts.map(ring => ({ ring, height })))
  ].filter(({ ring, height }) => ring?.length > 2 && height > 1 && reaches(ring));
}
