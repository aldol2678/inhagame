import { BUILDINGS } from '../basic-campus.js';
import { HALL_FOUNDATION_HEIGHT } from '../main-hall-approach.js';
import { Shell } from './building-shapes.js';
import { mainHall, mainHallFront } from './houses-center.js';
import { dorm2, dream1, dream2, dream3, gym, hallC, hitech } from './houses-east.js';
import { hall5 } from './house-five.js';
import { fountainGarden } from './house-fountain.js';
import { libraryGarden } from './house-garden.js';
import { hall6, hall9 } from './house-halls.js';
import { lawSchool } from './house-law.js';
import { library, libraryFront } from './house-library.js';
import { LIBRARY_RING } from './library-frame.js';
import { hallTerraces } from './house-terraces.js';
import { studentCenter } from './house-student.js';
import { studentFlatFront, studentFrontHouse } from './house-student-front.js';
import { techTerrace } from './house-tech.js';
import { tower } from './house-tower.js';
import { hall2North, hall2South, hall4, hall60 } from './houses-north.js';
import { continuing, dorm1, nabille, rotc, westHall } from './houses-west.js';
import { placed } from './placed-houses.js';
import { FLOOR } from './student-front.js';

/** How every house of the campus looks, by its number in the campus data. */
const PLANS = Object.freeze({
  bldg_01: mainHall, bldg_01_front: mainHallFront, bldg_01_back: hallTerraces, bldg_jungseok: library, bldg_jungseok_front: libraryFront, bldg_jungseok_garden: libraryGarden, bldg_jungseok_fountain: fountainGarden, bldg_biryong: tower,
  bldg_02_south: hall2South, bldg_02_north: hall2North, bldg_04: hall4, bldg_05: hall5, bldg_60th: hall60,
  bldg_06: hall6, bldg_07: studentCenter, bldg_07_front: studentFrontHouse, bldg_09: hall9, bldg_hitech: hitech, bldg_hitech_front: techTerrace, bldg_dream1: dream1, bldg_hawaii: gym, bldg_c: hallC,
  bldg_dream2: dream2, bldg_dream3: dream3, bldg_dorm2: dorm2,
  bldg_seoho: westHall, bldg_nabille: nabille, bldg_lawschool: lawSchool, bldg_rotc: rotc, bldg_continuing: continuing, bldg_dorm1: dorm1
});
export const PLANNED = Object.freeze(Object.keys(PLANS));
/** Stairs, terraces and the square of 비룡탑, drawn for the hills and only with them: on flat ground 본관, 정석, 학생회관 and the tower stand before what they have today. */
export const ON_HILLS = Object.freeze(['bldg_01_front', 'bldg_01_back', 'bldg_07_front', 'bldg_jungseok_front', 'bldg_jungseok_garden', 'bldg_jungseok_fountain', 'bldg_biryong', 'bldg_hitech_front']);
/** What stands on flat ground instead of such a part. */
const FLAT = Object.freeze({ bldg_07_flat: studentFlatFront });
export const ON_FLAT = Object.freeze(Object.keys(FLAT));
/** The house such a part belongs to. */
export const houseOf = id => id.replace(/_(front|back|garden|fountain|flat)$/, '');
/** Two houses count their heights from a floor above the ground they are drawn on. */
const FLOORS = Object.freeze({ bldg_01: HALL_FOUNDATION_HEIGHT, bldg_07_front: FLOOR });

/** The shell of one house. 본관 stands on a stone foundation, the others on the ground; the plans of ON_HILLS give heights above the lawns of the canal, but for the one of 학생회관, which counts from its floor. With the hills 정석 stands at its real place. */
export function drawHouse(id, hills = true) {
  const shell = new Shell({ floor: FLOORS[id] ?? 0 }), building = BUILDINGS.find(item => item.id === houseOf(id)), moved = hills && building?.id === 'bldg_jungseok', vertices = moved ? LIBRARY_RING : building?.vertices;
  (PLANS[id] ?? FLAT[id])(shell, building ? { ...building, vertices, rings: [vertices], moved } : placed(id));
  return shell;
}
