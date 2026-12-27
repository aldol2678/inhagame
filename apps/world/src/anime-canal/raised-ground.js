import { atLanding, landingGround, landingLift, landingWalk } from './five-east.js';
import { backGround, backLift, backOf, backSoil, backWalk } from './hall-back.js';
import { frontGround, frontLift, frontWalk } from './library-front.js';
import { atStand, standGround, standLift, standWalk } from './north-stand.js';
import { atWest, westGround, westLift, westWalk } from './stadium-west.js';
import { atHall, hallGround, hallLift, hallWalk } from './student-front.js';
import { atTech, techGround, techLift, techWalk } from './tech-square.js';
import { atTower, towerGround, towerLift, towerSoil, towerWalk } from './tower-square.js';

// Eight places of the campus have floors of their own above the hills: the grounds of 정석, the rear of 본관, the squares of 비룡탑 and
// of 하이테크센터, the stand north of the stadium and its western side, the landing before the side door of 5호관 and the front of
// 학생회관. Whoever needs the hills under such a floor, or the height people walk at, asks here.

const atRear = (x, z) => { const [u, b] = backOf(x, z); return u > -50 && b > -7; };
/** The height of the hills where one of the eight decides it, or null. */
export const hillLift = (x, z) => standLift(x, z) ?? westLift(x, z) ?? techLift(x, z) ?? towerLift(x, z) ?? landingLift(x, z) ?? hallLift(x, z) ?? backLift(x, z) ?? frontLift(x, z);
/** The hills as they are drawn around these places. */
export const hillGround = (x, z) => (atStand(x, z) ? standGround : atWest(x, z) ? westGround : atTech(x, z) ? techGround : atTower(x, z) ? towerGround : atLanding(x, z) ? landingGround : atHall(x, z) ? hallGround : atRear(x, z) ? backGround : frontGround)(x, z);
/** How high people walk above the flat ground plan of the game, or null. `feet()` tells how high the one stands who asks. */
export const hillWalk = (x, z, feet) => standWalk(x, z) ?? westWalk(x, z) ?? techWalk(x, z) ?? towerWalk(x, z) ?? landingWalk(x, z) ?? hallWalk(x, z, feet) ?? backWalk(x, z, feet) ?? frontWalk(x, z);
/** The same for plants, which may stand in raised beds. */
export const hillSoil = (x, z) => towerSoil(x, z) ?? backSoil(x, z) ?? hillWalk(x, z);
