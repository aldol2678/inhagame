import { CAMPUS_NIGHT_LAMPS } from '../environment/night-campus-lamp-layout.js';

// The lamps of the campus as the look sets them up. They stand where the game has
// them, but some roads are wider here than the game's lanes and a few squares lie
// elsewhere: lamps that would stand on the asphalt step aside, onto the grass or
// the pavement next to it. Two more stand on the island in the fork before 로스쿨관.
// The lights the game switches on at night stay its own.

/** Where such a pole stands instead, [x, z]. */
const ASIDE = Object.freeze({
  'gate-road_sosung_ro_frontage_0_0': [-34.05, -94.7], 'gate-road_sosung_ro_frontage_0_4': [-9.77, -107.85], 'gate-road_sosung_ro_frontage_0_1': [-19.4, -91.2], 'gate-road_sosung_ro_frontage_0_3': [9.3, -105.8], 'gate-road_sosung_ro_frontage_0_5': [18.05, -110.37], 'gate-road_sosung_ro_frontage_0_7': [37.16, -121.07], 'gate-road_sosung_ro_frontage_0_9': [57.58, -132.5], 'gate-road_sosung_ro_frontage_0_6': [21.12, -126], 'gate-road_sosung_ro_frontage_0_10': [60.55, -147.57],
  'gate-road_main_gate_approach_0_2': [-6.71, -83.26], 'gate-path_main_gate_red_promenade_0_0': [-2.3, -75.2], 'gate-path_main_gate_pedestrian_exit_1_0': [16.4, -91.4], 'path_site_481241658_3_1': [39.65, -91.3],
  road_road_216916384_1_0: [92.6, 21.22], road_road_216916384_2_0: [71.13, 40.69], road_road_481241661_0_0: [68.87, -110.03],
  road_road_481241681_0_0: [-19.24, 54.28], road_road_481241681_2_0: [-27.24, 39.85], road_road_481241681_2_1: [-48.56, 19.61], road_road_481241681_2_2: [-49.79, -1.54], road_road_481241681_2_3: [-69.1, -20.4],
  road_road_481241675_4_0: [16.77, 51.89], road_road_481241685_0_0: [13.31, 37.69], road_road_481241685_2_0: [-1.77, 9.2], road_road_481241685_4_0: [-31.07, -40.39],
  road_road_1098491074_1_1: [-45.07, -40.47], road_road_481241683_0_0: [-38.85, -52.39], road_road_481241685_2_1: [-6.56, -13.44], road_road_481241662_9_0: [24.52, 40.56], road_road_481241662_9_1: [48.76, 36.15],
  path_site_481241657_2_1: [25.36, -20.49], path_site_258995842_0_0: [16.1, -71.6], path_site_258995842_2_1: [47.51, -30.95], path_site_481241692_0_0: [13.54, 14.44], path_site_481241692_0_2: [44.03, -3.08], path_site_481241692_0_4: [76.94, -18.38],
  path_site_481241696_0_0: [78.25, 19.63], path_site_481241696_2_0: [104.43, -4.93], path_site_481241696_3_0: [124.9, -6.96], inkyung_promenade_2: [132.47, 9.21]
});

const MORE = Object.freeze([[-24.56, -52.98], [-27.54, -48.02]].map(([x, z], k) => Object.freeze({ id: `look_fork_${k}`, center: Object.freeze({ x, z }), head: Object.freeze({ x: x + .5, y: 4.2, z: z + .87 }) })));

const LAMPS = Object.freeze([...CAMPUS_NIGHT_LAMPS.filter(({ head }) => head).map(lamp => {
  const to = ASIDE[lamp.id.replace('campus_night_', '')], pole = lamp.center ?? lamp.head;
  if (!to) return lamp;
  const [dx, dz] = [to[0] - pole.x, to[1] - pole.z];
  return Object.freeze({ ...lamp, center: Object.freeze({ ...pole, x: to[0], z: to[1] }), head: Object.freeze({ ...lamp.head, x: lamp.head.x + dx, z: lamp.head.z + dz }) });
}), ...MORE]);
export const campusLamps = () => LAMPS;
