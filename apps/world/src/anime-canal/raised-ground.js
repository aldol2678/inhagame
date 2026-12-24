import { backGround, backLift, backOf, backSoil, backWalk } from './hall-back.js';
import { frontGround, frontLift, frontWalk } from './library-front.js';

// Two places of the campus have floors of their own above the hills: the grounds of
// 정석학술정보관 (library-front.js) and the rear of 본관 (hall-back.js). Whoever needs
// the hills under such a floor, or the height people walk at, asks here.

const atRear = (x, z) => { const [u, b] = backOf(x, z); return u > -50 && b > -7; };
/** The height of the hills where one of the two decides it, or null. */
export const hillLift = (x, z) => backLift(x, z) ?? frontLift(x, z);
/** The hills as they are drawn around both places. */
export const hillGround = (x, z) => (atRear(x, z) ? backGround : frontGround)(x, z);
/** How high people walk above the flat ground plan of the game, or null. `feet()` tells how high the one stands who asks. */
export const hillWalk = (x, z, feet) => backWalk(x, z, feet) ?? frontWalk(x, z);
/** The same for plants, which may stand in raised beds. */
export const hillSoil = (x, z) => backSoil(x, z) ?? hillWalk(x, z);
