// Ways of the real campus that the game's own layout lacks: middle lines as [x, z]
// pairs in campus units, read by eye from four aerial photographs of 2025 and 2026
// and tied to the houses beside them. They are good to about four metres.
// The ground, the plants and the maps of the anime look all read them here.

/** The brick walk between two rows of plane trees, from the evening college past 6·9호관 to the student hall. */
export const PLANE_WALK = Object.freeze([[69.1, -102.6], [82.2, -77], [120, -22], [126.2, -12.9]]);
export const PLANE_WALK_WIDTH = 2.4;
/**
 * The road for cars in front of 9호관 and 6호관; it ends in the lot of the gym. It
 * really runs straight along the houses. The stairs that lead up to their yard in
 * the game reach further out than the real ones, so it swings around them here, by
 * eight metres at most.
 */
export const HALLS_ROAD = Object.freeze([[62.9, -115.8], [65.6, -110.6], [70.2, -106.4], [75.4, -102.9], [80.1, -98.4], [83.2, -92.4], [85.7, -86], [88.4, -75.8], [93.2, -66.9], [97.9, -60.4], [102.4, -55.3], [105.7, -51.5]]);
export const HALLS_ROAD_WIDTH = 2.8;
/** Middle of the lane beside 로스쿨관's car park, from the road on; the house lies on the right. */
export const LAW_AISLE = Object.freeze([[-26.7, -56.7], [-34.9, -72.9]].map(Object.freeze));
