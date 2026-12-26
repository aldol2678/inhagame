import { CAMPUS_NIGHT_LAMPS } from '../environment/night-campus-lamp-layout.js';

// The lamps of the campus as the look sets them up. They stand where the game has
// them, but some roads are wider here than the game's lanes and a few squares lie
// elsewhere: lamps that would stand on the asphalt step aside, onto the grass or
// the pavement next to it. Two more stand on the island in the fork before 로스쿨관,
// and the banks of the canal have their real twelve, six on each side.
// The lights the game switches on at night stay its own.

/** Where such a pole stands instead, [x, z]. */
const ASIDE = Object.freeze({
  'gate-road_sosung_ro_frontage_0_0': [-34.05, -94.7], 'gate-road_sosung_ro_frontage_0_4': [-9.77, -107.85], 'gate-road_sosung_ro_frontage_0_1': [-19.4, -91.2], 'gate-road_sosung_ro_frontage_0_3': [9.3, -105.8], 'gate-road_sosung_ro_frontage_0_5': [18.05, -110.37], 'gate-road_sosung_ro_frontage_0_7': [37.16, -121.07], 'gate-road_sosung_ro_frontage_0_9': [57.58, -132.5], 'gate-road_sosung_ro_frontage_0_6': [21.12, -126], 'gate-road_sosung_ro_frontage_0_10': [60.55, -147.57],
  'gate-road_main_gate_approach_0_2': [-6.71, -83.26], 'gate-path_main_gate_red_promenade_0_0': [-2.3, -75.2], 'gate-path_main_gate_pedestrian_exit_1_0': [16.4, -91.4], 'path_site_481241658_3_1': [39.65, -91.3],
  road_road_216916384_1_0: [92.6, 21.22], road_road_216916384_2_0: [71.13, 40.69], road_road_481241661_0_0: [68.87, -110.03],
  road_road_481241681_0_0: [-19.24, 54.28], road_road_481241681_2_0: [-27.24, 39.85], road_road_481241681_2_1: [-48.56, 19.61], road_road_481241681_2_2: [-57.76, 2.63], road_road_481241681_2_3: [-70.72, -22.44],
  road_road_481241675_1_0: [-28.35, 74.76], road_road_481241675_2_0: [-23.05, 79.66], road_road_481241675_3_0: [-4.57, 63.14], road_road_481241675_4_0: [16.77, 51.89], road_road_481241685_0_0: [13.31, 37.69], road_road_481241685_2_0: [-1.77, 9.2], road_road_481241685_4_0: [-31.07, -40.39],
  road_road_1098491074_0_0: [-81.52, -24.56], road_road_1098491074_1_1: [-45.07, -40.47], road_road_481241683_0_0: [-38.85, -52.39], road_road_481241683_1_0: [-20.43, -51.85], road_road_481241683_3_0: [-10.97, -66.22], road_road_481241685_2_1: [-6.56, -13.44], road_road_481241662_1_0: [-73.31, 91.09], road_road_481241662_2_0: [-51.82, 80.64], road_road_481241662_3_0: [-29.06, 69.58], road_road_481241662_9_0: [24.52, 40.56], road_road_481241662_9_1: [48.76, 36.15],
  path_site_481241690_0_1: [6.22, -35.04], path_site_481241657_1_1: [18.24, -49.76], path_site_481241657_2_0: [23.3, -40.68], path_site_481241657_2_1: [33.93, -21.27], path_site_258995842_0_0: [15.15, -75.5], path_site_258995842_2_1: [42.11, -25.15], path_site_481241692_0_0: [13.54, 14.44], path_site_481241692_0_2: [44.03, -3.08], path_site_481241692_0_4: [76.94, -18.38],
  path_site_481241696_0_0: [78.25, 19.63], path_site_481241696_2_0: [104.43, -4.93], path_site_481241696_3_0: [124.9, -6.96], inkyung_promenade_0: [141.25, 33.43], inkyung_promenade_1: [135.87, 22.68], inkyung_promenade_2: [130.15, 12.13]
});

// The lamps of the campus are 5.4 m high; the game's own stand as high as street lamps, which only those of 소성로 are.
const CAMPUS_LAMP = 2.7, isStreetLamp = id => id.includes('road_sosung_');

const lamp = (id, [x, z], [dx, dz]) => Object.freeze({ id, center: Object.freeze({ x, z }), head: Object.freeze({ x: x + dx, y: CAMPUS_LAMP, z: z + dz }) });
const MORE = Object.freeze([
  ...[[-24.56, -52.98], [-27.54, -48.02]].map((place, k) => lamp(`look_fork_${k}`, place, [.5, .87])),
  ...[[6.97, -70.72], [12.54, -60.41], [29.31, -29.57]].map((place, k) => lamp(`look_canal_west_${k}`, place, [-.77, .42])),
  ...[[20.68, -64.63], [26.54, -54.01], [31.34, -45.09], [37.24, -34.14]].map((place, k) => lamp(`look_canal_east_${k}`, place, [.77, -.42]))
]);

const LAMPS = Object.freeze([...CAMPUS_NIGHT_LAMPS.filter(({ head }) => head).map(lamp => {
  const pole = lamp.center ?? lamp.head, [x, z] = ASIDE[lamp.id.replace('campus_night_', '')] ?? [pole.x, pole.z];
  const head = { ...lamp.head, x: lamp.head.x + x - pole.x, z: lamp.head.z + z - pole.z, y: isStreetLamp(lamp.id) ? lamp.head.y : CAMPUS_LAMP };
  return Object.freeze({ ...lamp, center: Object.freeze({ ...pole, x, z }), head: Object.freeze(head) });
}), ...MORE]);
export const campusLamps = () => LAMPS;
