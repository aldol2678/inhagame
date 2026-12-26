// Ways of the real campus that the game's own layout lacks: middle lines as [x, z]
// pairs in campus units, read by eye from four aerial photographs of 2025 and 2026
// and tied to the houses beside them. They are good to about four metres.
// The ground, the plants and the maps of the anime look all read them here.

/** The lanes on both sides of the canal, from the gate to the main hall; their kerbs lie 1.75 towards the water. */
export const CANAL_ROADS = Object.freeze({ west: [[3.4, -74.38], [18.07, -45.13], [36.76, -12.2]], east: [[14.08, -80.18], [30.48, -50.05], [48.1, -17.66]], kerb: 1.75 });
/** The brick walk between two rows of plane trees, from the evening college past 6·9호관 to the student hall. */
export const PLANE_WALK = Object.freeze([[69.1, -102.6], [82.2, -77], [120, -22], [126.2, -12.9]]);
export const PLANE_WALK_WIDTH = 2.4;
/** The brick walk between 인경호 and 학생회관, from the plane trees across the road to the stairs of the hall and the walk to the back gate. Before the hall it keeps to the strip that its steps leave free (student-front.js). */
export const POND_WALK = Object.freeze([[126.9, -11.3], [125.3, -7.2], [126.4, -3], [127.81, 2.39], [130.72, 8.43], [133.21, 14.43], [136.3, 20.67], [139.43, 26.59], [142.53, 32.25], [144.32, 34.04]].map(Object.freeze));
export const POND_WALK_WIDTH = 2.6;
/**
 * The way round the western and northern shore of 인경호, from the corner of the road at its southern end to the walk
 * behind 학생회관: slabs beside the road, trodden earth under the trees, and brown stone between low hedges around the
 * northern end, where the last part follows the game's own promenade: people stop there. `SHORE_PARTS` are the
 * first and the last point of each part.
 */
export const SHORE_WALK = Object.freeze([
  [100.9, 4.9], [101.6, 7.5], [101.9, 9.8], [102.4, 12.1], [104.3, 14], [107.6, 15.7], [112.7, 17.9], [115.6, 20.8], [118.2, 23.6], [119.9, 25.8], [121.2, 28.2], [122.4, 31.8],
  [122.9, 34.6], [122.6, 37.6], [121.4, 40.6], [121.4, 43.8], [123.1, 46], [124.9, 47.8], [127.3, 48.5], [130, 48.1], [133.3, 47.6], [136, 46.95], [138.7, 46.15], [141.5, 45.8], [143.75, 45.9]
].map(Object.freeze));
export const SHORE_WALK_WIDTH = 1.4, SHORE_PARTS = Object.freeze({ slabs: Object.freeze([0, 4]), earth: Object.freeze([4, 14]), stone: Object.freeze([14, 24]) });
/** The corners of the game's promenade along the northern shore, and where they lie on this walk: for the guide. */
export const SHORE_MOVES = Object.freeze([[[130.8, 50.16], SHORE_WALK[19]], [[133.45, 48.43], SHORE_WALK[20]], [[138.46, 46.14], SHORE_WALK[22]], [[141.4, 45.8], SHORE_WALK[23]]].map(Object.freeze));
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
/** The road from the fork before 로스쿨관 to the main gate, the game's own line; the wood lies on the right. */
export const GATE_LANE = Object.freeze([[-34.78, -49.3], [-25.83, -54.86], [-19.75, -57.74], [-16.26, -62.95], [-2.99, -84.97]].map(Object.freeze));
/** The road between 로스쿨관 and the garden of the library, from the fork to the road along the stadium; the garden lies on the right. The game has a thin lane here. */
export const LAW_ROAD = Object.freeze([[-34.78, -49.3], [-70.42, -28.45]].map(Object.freeze));
/**
 * The road at the southern end of the square before 학생회관, from the ring road to the street of the college beyond.
 * It lies half way between the open map, which the guide follows, and two aerial photographs, one metre from each.
 */
export const HALL_ROAD = Object.freeze([[119.7, -8.07], [128.6, -12.4], [134, -15.4], [141.5, -19.4], [149, -22.9], [157, -26.9], [165, -31.2]].map(Object.freeze));
/** The service lane behind 학생회관, from that road to the lane of the side gate. */
export const HALL_LANE = Object.freeze([[150.2, -21.3], [150.8, -17.7], [153.1, -14.3], [157.1, -10.3], [172.2, 13]].map(Object.freeze));
/** Round bed with a zelkova in the yard beside 드림센터1: middle and radius. */
export const YARD_BED = Object.freeze({ x: 139, z: -33, radius: 2.1 });
