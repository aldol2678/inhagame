import { backGround, backLift, backOf, backSoil, backWalk } from './hall-back.js';
import { frontGround, frontLift, frontWalk } from './library-front.js';
import { atTech, techGround, techLift, techWalk } from './tech-square.js';
import { atTower, towerGround, towerLift, towerSoil, towerWalk } from './tower-square.js';

// Four places of the campus have floors of their own above the hills: the grounds of
// 정석학술정보관 (library-front.js), the rear of 본관 (hall-back.js), the square of 비룡탑
// (tower-square.js) and that of 하이테크센터 (tech-square.js). Whoever needs the hills
// under such a floor, or the height people walk at, asks here.

const atRear = (x, z) => { const [u, b] = backOf(x, z); return u > -50 && b > -7; };
/** The height of the hills where one of the four decides it, or null. */
export const hillLift = (x, z) => techLift(x, z) ?? towerLift(x, z) ?? backLift(x, z) ?? frontLift(x, z);
/** The hills as they are drawn around these places. */
export const hillGround = (x, z) => (atTech(x, z) ? techGround : atTower(x, z) ? towerGround : atRear(x, z) ? backGround : frontGround)(x, z);
/** How high people walk above the flat ground plan of the game, or null. `feet()` tells how high the one stands who asks. */
export const hillWalk = (x, z, feet) => techWalk(x, z) ?? towerWalk(x, z) ?? backWalk(x, z, feet) ?? frontWalk(x, z);
/** The same for plants, which may stand in raised beds. */
export const hillSoil = (x, z) => towerSoil(x, z) ?? backSoil(x, z) ?? hillWalk(x, z);
