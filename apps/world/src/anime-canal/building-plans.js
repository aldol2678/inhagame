import { BUILDINGS } from '../basic-campus.js';
import { FACILITIES } from '../campus-facilities.js';
import { HALL_FOUNDATION_HEIGHT } from '../main-hall-approach.js';
import { Shell } from './building-shapes.js';
import { library, mainHall, mainHallFront } from './houses-center.js';
import { dorm2, dream1, dream2, dream3, gym, hall6, hall9, hallC, hitech } from './houses-east.js';
import { studentCenter } from './house-student.js';
import { hall2North, hall2South, hall4, hall5, hall60 } from './houses-north.js';
import { continuing, dorm1, lawSchool, nabille, rotc, westHall } from './houses-west.js';

/** How every house of the campus looks, by its number in the campus data. */
const PLANS = Object.freeze({
  bldg_01: mainHall, bldg_01_front: mainHallFront, bldg_jungseok: library,
  bldg_02_south: hall2South, bldg_02_north: hall2North, bldg_04: hall4, bldg_05: hall5, bldg_60th: hall60,
  bldg_06: hall6, bldg_07: studentCenter, bldg_09: hall9, bldg_hitech: hitech, bldg_dream1: dream1, bldg_hawaii: gym, bldg_c: hallC,
  bldg_dream2: dream2, bldg_dream3: dream3, bldg_dorm2: dorm2,
  bldg_seoho: westHall, bldg_nabille: nabille, bldg_lawschool: lawSchool, bldg_rotc: rotc, bldg_continuing: continuing, bldg_dorm1: dorm1
});
export const PLANNED = Object.freeze(Object.keys(PLANS));
/** Drawn for the hills, and only with them: on flat ground 본관 keeps today's stairs and foundation. */
export const ON_HILLS = 'bldg_01_front';

/** The shell of one house. 본관 stands on a stone foundation, the others on the ground. */
export function drawHouse(id) {
  const shell = new Shell({ floor: id === 'bldg_01' ? HALL_FOUNDATION_HEIGHT : 0 }), building = BUILDINGS.find(item => item.id === (id === ON_HILLS ? 'bldg_01' : id));
  PLANS[id](shell, building ? { ...building, rings: [building.vertices] } : FACILITIES.find(facility => facility.id === id));
  return shell;
}
