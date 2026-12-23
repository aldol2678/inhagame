import { POND_RING, edgeFrame } from './roadview-layout.js';
import { STUDENT_BACK_GATE_WALK } from './back-approach-layout.js';

// A short game-scale promenade, not a new survey line. Join the existing
// student-center walkway at its node; do not move the water or fishing stand.
const shore=edgeFrame(POND_RING,0);
export const INKYUNG_NORTH_SHORE=Object.freeze({
  id:'inkyung_north_shore',width:1.9,
  points:Object.freeze([
    shore.at(.20,3.75),shore.at(3.3,3.12),shore.at(8.8,2.85),
    {x:141.4,z:45.8},STUDENT_BACK_GATE_WALK.points[2]
  ].map(Object.freeze))
});
