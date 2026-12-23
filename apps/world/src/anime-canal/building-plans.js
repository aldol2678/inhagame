import { FACILITIES } from '../campus-facilities.js';
import { Shell } from './building-shapes.js';
import { dorm2, dream1, dream2, dream3, gym, hall6, hall9, hallC, hitech } from './houses-east.js';
import { hall2North, hall2South, hall4, hall5, hall60 } from './houses-north.js';
import { continuing, dorm1, lawSchool, nabille, rotc, westHall } from './houses-west.js';

/** How every house of the campus looks, by its number in the campus data. */
const PLANS = Object.freeze({
  bldg_02_south: hall2South, bldg_02_north: hall2North, bldg_04: hall4, bldg_05: hall5, bldg_60th: hall60,
  bldg_06: hall6, bldg_09: hall9, bldg_hitech: hitech, bldg_dream1: dream1, bldg_hawaii: gym, bldg_c: hallC,
  bldg_dream2: dream2, bldg_dream3: dream3, bldg_dorm2: dorm2,
  bldg_seoho: westHall, bldg_nabille: nabille, bldg_lawschool: lawSchool, bldg_rotc: rotc, bldg_continuing: continuing, bldg_dorm1: dorm1
});
export const PLANNED = Object.freeze(Object.keys(PLANS));

/** The shell of one house. */
export function drawHouse(id) {
  const shell = new Shell();
  PLANS[id](shell, FACILITIES.find(facility => facility.id === id));
  return shell;
}
