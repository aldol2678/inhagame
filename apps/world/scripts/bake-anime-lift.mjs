// Bakes the ground heights of the anime look: node scripts/bake-anime-lift.mjs [--check]
//
// The game's campus is flat. This table says how much higher or lower the real
// ground lies, in campus units (1 unit = 2 m) above the lawns beside the canal.
// Inside the campus the numbers were measured in four aerial photographs whose
// cameras were worked out from far-away hills and the corners of the canal; they
// are good to about one unit, and better beside each other. Around the campus an
// open elevation model fills in (land-heights.js). None of it is a survey.
// See docs/implementation/anime-campus.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { nullApp } from '../tests/helpers/anime-canal-app.mjs';

const { pc, app } = await nullApp();
const { SITE_FEATURES, BUILDINGS } = await import('../src/basic-campus.js');
const { PLACED, placed } = await import('../src/anime-canal/placed-houses.js');
const { CAMPUS_ROADS } = await import('../src/campus-road-layout.js');
const { BACK_ROADS } = await import('../src/back-gate-layout.js');
const { STUDENT_BACK_GATE_WALK } = await import('../src/back-approach-layout.js');
const { NORTH_LANES, NORTH_APPROACHES, ANNIVERSARY_BACK_GATE_LINKS } = await import('../src/north-campus-layout.js');
const { GATE_DORM_CORRIDORS } = await import('../src/main-gate-road-layout.js');
const { SPORTS_CUT_RING } = await import('../src/stadium-stands-layout.js');
const { cageRing, CAGES, TENNIS_LEVEL } = await import('../src/anime-canal/sports-ground.js');
const { AGORA, pondSeatTrees } = await import('../src/roadview-layout.js');
const { POND_BANK, POND_LEVEL } = await import('../src/anime-canal/pond-frame.js');
const { toPond } = await import('../src/anime-canal/pond-bank.js');
const { HALL_LANE, POND_WALK, POND_WALK_WIDTH, SHORE_WALK, SHORE_WALK_WIDTH } = await import('../src/anime-canal/campus-ways.js');
const { hallApproachHeight, hallPoint } = await import('../src/main-hall-approach.js');
const { HALL_BANK, HALL_PORCH, bankHeight, porchHeight } = await import('../src/anime-canal/hall-front.js');
const { frontOf, TERRACE } = await import('../src/anime-canal/library-front.js');
const { LIBRARY_RING } = await import('../src/anime-canal/library-frame.js');
const { FIVE_MIDDLE, fiveOf, LANE_KERB } = await import('../src/anime-canal/five-front.js');
const { backAt } = await import('../src/anime-canal/hall-back.js');
const { hillLift } = await import('../src/anime-canal/raised-ground.js');
const { behindRooms, FLOOR: HALL_FLOOR, LANE_HEIGHTS, SQUARE: HALL_SQUARE } = await import('../src/anime-canal/student-front.js');
const { TECH_LANE, TECH_LANE_WIDTH } = await import('../src/anime-canal/tech-square.js');
const { avenueHeight, CAGE, standAt } = await import('../src/anime-canal/north-stand.js');
const { BAYS, LOT_DRIVE, LOT_DRIVE_WIDTH, ROUND, TABLES } = await import('../src/anime-canal/plane-avenue.js');
const { RAMP_LINE } = await import('../src/anime-canal/stadium-west.js');
const { CANAL_FRAME, fromCanal } = await import('../src/anime-canal/pool-frame.js');
const { wideHeight } = await import('../src/anime-canal/land-heights.js');
const { LIFT_GRID } = await import('../src/anime-canal/lift-shader.js');
const { WEST_FRONT, WEST_HALL, WEST_LANE, WEST_STONES, westFall } = await import('../src/anime-canal/house-annexes.js');
const { eastGround, eastOf } = await import('../src/anime-canal/five-east.js');
const { northAt } = await import('../src/anime-canal/north-gate.js');
const { COLLEGE_GROUND, COLLEGE_LANES, LANE, LANE_WIDTH, SCHOOL_FLAT, SCHOOL_LEVEL, sideAt } = await import('../src/anime-canal/side-lane.js');
const { createLiftField, unpackLift } = await import('../src/anime-canal/lift-field.js');
const { packLift } = await import('./anime-packing.mjs');
const { simplifyLift } = await import('./anime-lift-leaves.mjs');
const { joinEdges, straighten } = await import('./anime-lift-edges.mjs');
const { CORE, within } = await import('../src/anime-canal/real-map.js');

const { minX, minZ, columns, rows } = LIFT_GRID;
const OUT = new URL('../src/anime-canal/lift-data.js', import.meta.url);

// ---------------------------------------------------------------- the table --

/**
 * Heights along every road: one per vertex of the game's own line, or the two
 * ends, or [part of the way, height] stations where a long line needs more.
 */
const GATE = -.85, HALL_ROAD = HALL_BANK.road;
const ROADS = {
  // Around the lawns
  site_481241658: [-.9, -.75, -.5, -.25, .75, .8, 1, 2, 2.1, 2.75],          // gate → east side → 비룡탑
  site_481241657: [-.4, -.3, 0, .3], site_258995842: [-.4, -.4, 0, .3],        // both canal roads
  site_481241659: [0, 1, 1.35], site_481241690: [0, 0], site_481241689: [-.45, -.5],
  site_481241692: [[0, 1.2], [.15, 1.75], [.22, 2.2], [.285, 3.15], [.32, HALL_ROAD], [.7, HALL_ROAD], [.8, 2.8], [.88, 2.4], [1, 2]],     // front of 본관
  site_481241696: [[0, 2.2], [.22, 2.25], [.482, 2.65], [.555, 2.72], [.787, 3.1], [1, 3.7]],                                                 // rear of 본관 → 학생회관
  road_481241685: [2.05, 1.2, 1.15, 0, .05, .1],                              // front of 정석
  road_481241683: [.3, .2, .1, 0, -.45, -.65, -.75],
  road_1098491075: [.1, .3], road_1098491076: [.1, .1, .1, .1],
  // North side: the lower road past the stadium and the upper one before 5호관
  road_481241662: [1.55, 1.45, 1.55, 1.65, 1.6, 1.6, 2, 2.05, 2.05, 2.1, 2.2],
  road_481241675: [2.8, 2.8, 2.85, 3.1, 3.2, 2.8, 2], road_481241676: [[0, 3.1], [.35, 2.95], [.54, 2.15], [1, 1.65]],
  road_481241681: [1.6, 1.2, .9, .2], road_1098491074: [.05, .2, .3],
  // 2호관 stands more than two floors above the pond; the way to the back gate climbs on
  road_481241665: [[0, 5.3], [.72, 2.15], [1, 2.1]], road_216916384: [4.9, 4.95, 5.35, 5.3],
  road_481241664: [2.8, 3.2, 4.95],
  back_216916385: [4.9, 6.8], back_216916383: [6.95, 6.9, 6.8, 6.95, 7.2], back_216916382: [7, 7.05, 6.95, 6.85, 6.8],
  back_1223158575: [7.35, 7.15, 6.95, 6.95, 7.1, 7.4, 7.5],
  // Between 인경호 and 학생회관: level with the square before the hall, then evenly up to the back gate; the way round the other shores stays close to the water
  pond_walk: [3.35, 3.25, 3.15, 3.12, 3.2, 3.28, HALL_SQUARE, HALL_SQUARE, HALL_SQUARE, HALL_SQUARE], student_walk: [3.3, 3.3, 3.5, 3.8, 4.9, 6.2, 6.9, 7, 6.9], hall_lane: LANE_HEIGHTS,
  shore_walk: [2.75, 2.75, 2.85, 2.95, 2.85, 2.6, 2.4, 2.35, 2.3, 2.3, 2.3, 2.3, 2.3, 2.35, 2.65, 2.9, 2.85, 2.7, 2.55, 2.5, 2.6, 2.8, 3, 3.25, 3.45],
  tech_lane: [[0, 7], [.63, 4.75], [.9, 4.15], [1, 3.85]],
  // From the avenue above the stadium down to its car park, at both ends of it, and up to the drive before 5호관
  lot_drive: [1.45, 1.2, .98, .92], lot_ramp: [.92, 1.02, 1.18, 1.36, 1.5], first_opening: [[0, 1.55], [.12, 1.55], [1, 2.85]], west_lane: WEST_LANE.map(([, , height]) => height),
  // Beside C호관 down to the crossing before 학생회관, and the lanes of the college beyond it
  side_lane: LANE.map(([, , height]) => height), ...Object.fromEntries(Object.entries(COLLEGE_LANES).map(([id, line]) => [id, line.map(([, , height]) => height)])),
  anniversary_east_lane: [5.4, 7.15], anniversary_back_gate_link: [7.15, 7.2], anniversary_perimeter_join: [7, 7.2],
  // East side
  road_481241661: [.7, .85, 1.35, 2.2, 3.1], road_1098539002: [2.1, 2.2], road_1098489687: [.7, -.55],
  // The street outside the main gate
  sosung_ro_frontage: [-.9, -.6], main_gate_approach: [GATE, -.4], main_gate_pedestrian_exit: [-.5, -.5, -.65, -.8, GATE, GATE],
  dorm1_entry_path: -.5, main_gate_red_promenade: [-.4, -.4]
};

/**
 * The floor each house stands on. The ground may rise along its walls and hide
 * their foot, or fall below it; then the walls reach down to the ground.
 */
const HOUSES = {
  bldg_01: 2.5, bldg_jungseok: TERRACE.house, bldg_02_south: 5.65, bldg_02_north: 6.6, bldg_04: 5.85, bldg_05: 3.4, bldg_60th: 6.1,
  bldg_06: .75, bldg_09: .75, bldg_07: HALL_FLOOR, bldg_c: 6.4, bldg_hitech: 7.1, bldg_seoho: 3.5, bldg_nabille: 2.8,
  bldg_lawschool: .3, bldg_rotc: .1, bldg_continuing: .5, bldg_dream1: 3.6, bldg_hawaii: 2.8,
  bldg_dream2: 9.5, bldg_dream3: 9.3, bldg_dorm1: -.45, bldg_dorm2: 8.7
};
/** These have stairs, banks or walls of their own around them and need level ground there. */
const LEVEL_AROUND = { bldg_jungseok: 1.6, bldg_06: 1.6, bldg_09: 1.6, bldg_07: 1.8, bldg_dorm1: 1.8, bldg_lawschool: 3.4 };
/** Behind the library the ground lies lower than before it. */
const GROUND_BEHIND = { bldg_jungseok: .55 };
const AREAS = { fac_agora_courtyard: .75, fac_south_court: 0, fac_biryong_parking: .9 };      // 비룡주차장 is as high as the rim of the stadium
/** The school's yard is level (side-lane.js). The tennis lawn lies below the rim of the stadium, the caged pitches hardly above the courts beside them (north-stand.js); cars stand level beside the avenue. */
const COURTS = [[SCHOOL_FLAT.map(place => sideAt(...place)), SCHOOL_LEVEL], [TENNIS_LEVEL, .5], ...CAGES.map(cage => [cageRing(cage), CAGE]), [[[BAYS.from, BAYS.far], [BAYS.to, BAYS.far], [BAYS.to, BAYS.near], [BAYS.from, BAYS.near]].map(place => standAt(...place)), +avenueHeight((BAYS.from + BAYS.to) / 2).toFixed(2)]];
const POOL_DEPTH = .6, POND_SHORE = 2.3, SEAT = { height: 3, reach: 1.7 };      // the lawns west and north of 인경호 a step above the water, and the benches east of it
/** Loose ground, held near each point only: [x, z, height, reach]; with a reach of its own also where a road beside it would hold it. */
const OPEN_REACH = 3, OPEN = [
  // Where people of the campus stop for a while on the slopes round 인경호 and beside the stadium: a level place each
  [135.6, 48.9, 3, 2.4], [139.4, 45.9, 3.05, 1.1], [141.1, 46.4, 3.25, 1.1], [120.6, 33.9, 2.45, 1.7], [116.1, 40, 4.4, 1.3], [110.2, 21, 3.1, 1.3], [-10.7, 64.4, 2.55, 1.3],
  [backAt(31, 4), 1.7], [backAt(31, 14), 1.45], [backAt(37, 2), 1.6], [backAt(38, 16), 1.4],      // 우남호 stands in a hollow between three roads
  [backAt(-42.5, 7), 2.25],                                                    // a low mound west of 본관
  ...TABLES.map(([a, out]) => [...standAt(a, out), +avenueHeight(a).toFixed(2), 1]), [...standAt(...ROUND.at), 1.75, 1.75],      // tables and a round place in the park above the avenue
  ...COLLEGE_GROUND,
  [...northAt(-13, -14.6), 6.25, 2.6], [...northAt(-10.6, -13.6), 6.25, 1.6],                    // the yard at the corner of 2호관 lies below the lane
  // The lawns stay low until the bank under 본관's road.
  ...[-34, -26, -18].map(u => [hallPoint(u, 20.5), .3]), ...[14, 22, 30, 38].map(u => [hallPoint(u, 20.5), .45 + (u - 14) * .02])
].map(([a, b, ...more]) => typeof a === 'object' ? [a.x, a.z, b] : [a, b, ...more]);

// ------------------------------------------------------------- laying it out --

const heights = new Float64Array(columns * rows), weight = new Float64Array(columns * rows), level = new Uint8Array(columns * rows), planned = new Uint8Array(columns * rows);
const at = (i, j) => j * columns + i;
const eachPoint = visit => { for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) visit(at(i, j), i + minX, j + minZ); };
const box = (polygon, pad) => {
  const xs = polygon.map(p => p.x), zs = polygon.map(p => p.z);
  return { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad };
};
function toSegment(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, long = dx * dx + dz * dz;
  const t = long ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / long)) : 0;
  return { t, far: Math.hypot(x - a.x - dx * t, z - a.z - dz * t) };
}
function inside(x, z, polygon) {
  let odd = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd;
}
const outsideBy = (x, z, polygon) => inside(x, z, polygon) ? 0
  : Math.min(...polygon.map((a, i) => toSegment(x, z, a, polygon[(i + 1) % polygon.length]).far));

const at2 = (low, high, t) => low + (high - low) * t;
const steps = new Map();         // where level ground cuts into a road
function setLevel(polygon, height, pad) {
  const { x0, x1, z0, z1 } = box(polygon, pad);
  eachPoint((k, x, z) => {
    if (x < x0 || x > x1 || z < z0 || z > z1 || outsideBy(x, z, polygon) > pad) return;
    if (weight[k] && !level[k] && Math.abs(heights[k] - height) > .12) {
      const place = `${Math.round(x / 10) * 10},${Math.round(z / 10) * 10} → ${height}`;
      steps.set(place, Math.max(steps.get(place) ?? 0, +Math.abs(heights[k] - height).toFixed(2)));
    }
    heights[k] = height; weight[k] = 1; level[k] = 1;
  });
}

const siteLine = SITE_FEATURES.filter(f => f.kind === 'path').map(f => ({ id: f.id, width: 3.6, vertices: f.vertices }));
const lines = [
  ...siteLine, ...CAMPUS_ROADS,
  ...BACK_ROADS.map(r => ({ id: `back_${r.osmWayId}`, width: r.width, vertices: r.vertices })),
  { id: 'student_walk', width: STUDENT_BACK_GATE_WALK.width, pad: .9, vertices: STUDENT_BACK_GATE_WALK.points },
  { id: 'hall_lane', width: 2.3, pad: .45, vertices: HALL_LANE.map(([x, z]) => ({ x, z })) },
  { id: 'pond_walk', width: POND_WALK_WIDTH, vertices: POND_WALK.map(([x, z]) => ({ x, z })) }, { id: 'shore_walk', width: SHORE_WALK_WIDTH, pad: .9, vertices: SHORE_WALK.map(([x, z]) => ({ x, z })) },
  { id: 'tech_lane', width: TECH_LANE_WIDTH, pad: .9, vertices: TECH_LANE.map(([x, z]) => ({ x, z })) },
  { id: 'lot_drive', width: LOT_DRIVE_WIDTH, pad: .9, vertices: LOT_DRIVE.map(([x, z]) => ({ x, z })) }, { id: 'lot_ramp', width: 3.7, pad: .9, vertices: RAMP_LINE.map(([x, z]) => ({ x, z })) }, { id: 'first_opening', width: 4.4, pad: .9, vertices: [[15.2, 9], [16.7, 17.6]].map(place => standAt(...place)).map(([x, z]) => ({ x, z })) },
  { id: 'side_lane', width: LANE_WIDTH, pad: .9, vertices: LANE.map(([u, out]) => { const [x, z] = sideAt(u, out); return { x, z }; }) }, ...Object.entries(COLLEGE_LANES).map(([id, line]) => ({ id, width: 4.2, pad: .9, vertices: line.map(([x, z]) => ({ x, z })) })),
  { id: 'west_lane', width: 3.4, pad: .9, vertices: WEST_LANE.map(([u, out]) => WEST_FRONT.at(u, out)) },
  ...[...NORTH_LANES.slice(0, 1), ...ANNIVERSARY_BACK_GATE_LINKS].map(l => ({ id: l.id, width: l.width, vertices: [l.frame.at(0), l.frame.at(l.frame.length)] })),
  ...GATE_DORM_CORRIDORS
];

/** The height a table of [part of the way, height] gives at one place. */
function stationHeight(stations, part) {
  const k = Math.max(1, stations.findIndex(([where]) => where >= part - 1e-9)), [[a, low], [b, high]] = [stations[k - 1], stations[k]];
  return at2(low, high, Math.max(0, Math.min(1, (part - a) / (b - a))));
}

/** One road of the table: its line, how far its ground reaches, and for a place how far its middle lies and how high the road there. */
function roadOf(id) {
  const line = lines.find(l => l.id === id), table = ROADS[id];
  if (!line) throw Error(`No road ${id}`);
  const { vertices, width, pad = 1.42 } = line, values = Array.isArray(table) ? table : vertices.map(() => table);
  const stations = Array.isArray(values[0]) ? values : values.length === 2 ? [[0, values[0]], [1, values[1]]] : null;
  if (!stations && values.length !== vertices.length) throw Error(`${id} has ${vertices.length} points, the table ${values.length}`);
  const starts = [0];
  for (let i = 1; i < vertices.length; i++) starts.push(starts[i - 1] + Math.hypot(vertices[i].x - vertices[i - 1].x, vertices[i].z - vertices[i - 1].z));
  const total = starts[starts.length - 1];
  const heightAlong = (i, t) => stations ? stationHeight(stations, at2(starts[i - 1], starts[i], t) / total) : at2(values[i - 1], values[i], t);
  return {
    vertices, reach: width / 2 + pad,
    nearest(x, z) {
      let best = Infinity, value = 0;
      for (let i = 1; i < vertices.length; i++) {
        const { t, far } = toSegment(x, z, vertices[i - 1], vertices[i]);
        if (far < best) { best = far; value = heightAlong(i, t); }
      }
      return [best, value];
    }
  };
}

/** Roads are level from side to side; where several meet, the nearest counts most. */
function layRoads() {
  const sum = new Float64Array(columns * rows), share = new Float64Array(columns * rows);
  for (const id of Object.keys(ROADS)) {
    const { vertices, reach, nearest } = roadOf(id), { x0, x1, z0, z1 } = box(vertices, reach);
    eachPoint((k, x, z) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return;
      const [best, value] = nearest(x, z);
      if (best > reach) return;
      const w = 1 / (best + .15) ** 2;
      sum[k] += w * value; share[k] += w;
    });
  }
  share.forEach((w, k) => { if (w) { heights[k] = sum[k] / w; weight[k] = 1; } });
}

/** Holds the ground at a house's floor well inside its walls, and lets it find its own way outside. */
function holdInside(polygon, height) {
  const { x0, x1, z0, z1 } = box(polygon, 0);
  eachPoint((k, x, z) => {
    if (weight[k] || x < x0 || x > x1 || z < z0 || z > z1 || !inside(x, z, polygon)) return;
    if (polygon.some((a, i) => toSegment(x, z, a, polygon[(i + 1) % polygon.length]).far < 2)) return;
    heights[k] = height; weight[k] = 1;
  });
}

function layLevels() {
  const houses = [...PLACED.filter(f => f.kind === 'building').map(f => ({ id: f.id, polygon: f.rings[0] })), ...BUILDINGS.map(b => ({ id: b.id, polygon: b.id === 'bldg_jungseok' ? LIBRARY_RING : b.vertices }))];
  for (const { id, polygon } of houses) {
    if (HOUSES[id] === undefined) throw Error(`No floor for ${id}`);
    if (id === 'bldg_07') layStudentHall(polygon);
    else if (LEVEL_AROUND[id]) setLevel(polygon, GROUND_BEHIND[id] ?? HOUSES[id], LEVEL_AROUND[id]); else holdInside(polygon, HOUSES[id]);
  }
  layLibraryRear();
  layPond();
  for (const [id, height] of Object.entries(AREAS)) setLevel(placed(id).rings[0], height, 1.42);
  setLevel(SPORTS_CUT_RING, .9, .25);                                          // the kerb of the road beside it lies 1.6 away
  for (const [ring, height] of COURTS) setLevel(ring.map(([x, z]) => ({ x, z })), height, .3);
  setLevel(AGORA.ramp, .75, 1.4);
  for (const { owner, frame, u, width, landing, run } of NORTH_APPROACHES) {
    const half = width / 2 + .6, out = landing + run + .8;
    if (owner === 'bldg_05') layFiveFront(); else setLevel([frame.at(u - half, -1), frame.at(u + half, -1), frame.at(u + half, out), frame.at(u - half, out)], HOUSES[owner], .7);
  }
  // Before the gate, where the street, its crossings and the booth meet.
  setLevel([{ x: -14, z: -108 }, { x: 0, z: -116 }, { x: 8, z: -101 }, { x: -5, z: -93 }], GATE, 1);

  layHallFront(); layWestCourt(); layFiveEast();
  // Before 정석 and behind 본관: the hills that carry their terraces.
  eachPoint((k, x, z) => { const height = hillLift(x, z); if (height !== null) { heights[k] = height; weight[k] = 1; level[k] = 1; planned[k] = 1; } });
  // The blue rim of the canal and the asphalt beside it both have to run straight, and the bank between them is
  // hardly two cells wide. The cells that carry the rim reach .9 beyond it along the canal and 1.4 at its ends;
  // a wider floor would pull the edge of the road down with it.
  const { halfLength, halfWidth } = CANAL_FRAME;
  setLevel([[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => fromCanal(a * (halfLength + .5), b * halfWidth)), -POOL_DEPTH, 1.05);
}

/**
 * 학생회관: level ground around the house. Beyond its middle the ground climbs with the walk to the back gate, which passes
 * under the wing on its pillars; the closed part has no door there. Towards the lane in the east it lies level again. The
 * rooms of the game lie lower than all of it (student-front.js); behind them a bank rises to the lane.
 */
function layStudentHall(polygon) {
  const floor = HALL_SQUARE, from = 32.5, climb = [[from, floor], ...lines.find(l => l.id === 'student_walk').vertices.map(({ z }, i) => [z, ROADS.student_walk[i]])];
  eachPoint((k, x, z) => {
    if (behindRooms(x, z) || outsideBy(x, z, polygon) > LEVEL_AROUND.bldg_07) return;
    const rising = z > from;
    heights[k] = rising ? at2(stationHeight(climb, z), floor, Math.max(0, Math.min(1, (x - 154) / 10))) : floor; weight[k] = 1; level[k] = rising ? 0 : 1;
  });
}

/**
 * 인경호: level water. The road south of it and the lawns end in a bank that is as steep as the grid can draw without
 * teeth; the side of 학생회관 is left to find its own way down from the walk.
 */
function layPond() {
  const { dry, wet } = POND_BANK, HALL_SIDE = 1;
  eachPoint((k, x, z) => {
    const { out, edge } = toPond(x, z), t = Math.max(0, (out + wet) / (dry + wet));
    if (t > 1) return;
    if (!t) { heights[k] = POND_LEVEL; weight[k] = 1; level[k] = 1; }
    else if (weight[k] && !level[k]) heights[k] = at2(POND_LEVEL, heights[k], t);
    else if (!weight[k] && edge !== HALL_SIDE) { heights[k] = at2(POND_LEVEL, POND_SHORE, t); weight[k] = 1; }
  });
  // The benches round the trees on that side stand level, a little below the walk.
  for (const { center } of pondSeatTrees()) eachPoint((k, x, z) => { if (!weight[k] && Math.hypot(x - center.x, z - center.z) < SEAT.reach) { heights[k] = SEAT.height; weight[k] = 1; } });
}

/** 정석: behind it cars stand right at its wall, on ground as high as the road beside them. */
function layLibraryRear() {
  const { nearest } = roadOf('road_481241681');
  eachPoint((k, x, z) => {
    const [u, v] = frontOf(x, z);
    if (u < 8 || u > 46 || v > -25 || v < -32) return;
    heights[k] = nearest(x, z)[1]; weight[k] = 1; level[k] = 0;
  });
}

/** 5호관: before its doors the lane rises to them, so that the slabs, the crossing and their lines lie on one slope. */
function layFiveFront() {
  const share = v => Math.max(0, Math.min(1, v)), door = -2.1, far = LANE_KERB - .3;
  eachPoint((k, x, z) => {
    const [u, v] = fiveOf(x, z), beside = share((9.5 - Math.abs(u - FIVE_MIDDLE)) / 4.5);
    if (!weight[k] || v > .8 || v < far || !beside) return;
    heights[k] += (HOUSES.bldg_05 - heights[k]) * beside * share((v - far) / (door - far)); level[k] = 1;
  });
}

/** 본관: the ground of hall-front.js. Where today's game has stairs of its own, the ground gives way under them. */
function layHallFront() {
  const line = lines.find(l => l.id === 'site_481241692').vertices, stations = ROADS.site_481241692;
  const a = hallPoint(0, 0), b = hallPoint(1, 0), c = hallPoint(0, 1), [from, to] = line.map(p => (p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z));
  const road = u => stationHeight(stations, Math.max(0, Math.min(1, (u - from) / (to - from))));
  const eachIn = (u0, u1, out0, out1, set) => eachPoint((k, x, z) => {
    const u = (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z), out = (x - a.x) * (c.x - a.x) + (z - a.z) * (c.z - a.z);
    if (u >= u0 && u <= u1 && out >= out0 && out <= out1) { planned[k] = 1; set?.(k, u, out, x, z); }
  });
  const lay = (u0, u1, out0, out1, heightAt) => eachIn(u0, u1, out0, out1, (k, ...place) => { heights[k] = heightAt(...place); weight[k] = 1; level[k] = 1; });
  const { crown, toe, flights: [west, east] } = HALL_BANK, { half } = HALL_PORCH, reach = 6.6;
  lay(-29.5, -half, 1.4, reach, road); lay(half, 24, 1.4, reach, road); lay(24, 46, 4.9, reach, road); lay(-22, 18.5, reach, crown - .3, road);
  eachIn(-22, 18.5, reach, crown + 1.2);                                       // its kerb runs level
  lay(west[0] - 2.8, east[1] + 2.8, crown - .8, toe + 1.2, bankHeight);
  lay(-half, half, -.01, reach, (u, out, x, z) => porchHeight(out) - hallApproachHeight(x, z));
}

/** 서호관: the stones of its forecourt and the hall behind them lie at the height of its floor and fall a little towards the garden (house-annexes.js). */
function layWestCourt() {
  const places = ring => ring.map(([u, out]) => WEST_FRONT.at(u, out)), stones = places(WEST_STONES), hall = places(WEST_HALL.corners), a = WEST_FRONT.at(0, 0), b = WEST_FRONT.at(1, 0);
  eachPoint((k, x, z) => {
    if (Math.min(outsideBy(x, z, stones), outsideBy(x, z, hall)) > .8) return;
    const u = (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z), out = (x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x);
    heights[k] = HOUSES.bldg_seoho - westFall(u, out); weight[k] = 1; level[k] = 1;
  });
}

/** Between 5호관 and 60주년기념관: a level yard, a lawn at the foot of the wing, and the way above it, as high as the foot of the house on its other side (five-east.js). */
function layFiveEast() {
  eachPoint((k, x, z) => {
    const found = eastGround(...eastOf(x, z));
    if (found) { [heights[k], level[k]] = found; weight[k] = 1; }
  });
}

/**
 * Between everything that is fixed the ground follows the wide sheet. Where the
 * two differ, the difference is stretched out and fades with the distance.
 */
const FADE = 26;
function stretch() {
  const wide = new Float64Array(columns * rows);
  eachPoint((k, x, z) => { wide[k] = wideHeight(x, z); heights[k] = weight[k] ? heights[k] - wide[k] : 0; });
  for (let size = 32; size >= 1; size /= 2) {
    const across = Math.ceil(columns / size), tall = Math.ceil(rows / size), pull = 4 + (size / FADE) ** 2;
    const value = new Float64Array(across * tall), held = new Uint8Array(across * tall);
    for (let j = 0; j < tall; j++) for (let i = 0; i < across; i++) {
      let sum = 0, count = 0, guess = 0, all = 0;
      for (let b = j * size; b < Math.min(rows, (j + 1) * size); b++) for (let a = i * size; a < Math.min(columns, (i + 1) * size); a++) {
        const k = at(a, b); guess += heights[k]; all++;
        if (weight[k]) { sum += heights[k]; count++; }
      }
      value[j * across + i] = count ? sum / count : guess / all; held[j * across + i] = count ? 1 : 0;
    }
    for (let round = 0; round < 600; round++) {
      let moved = 0;
      for (let j = 0; j < tall; j++) for (let i = 0; i < across; i++) {
        const k = j * across + i;
        if (held[k]) continue;
        const next = (value[j * across + Math.max(0, i - 1)] + value[j * across + Math.min(across - 1, i + 1)]
          + value[Math.max(0, j - 1) * across + i] + value[Math.min(tall - 1, j + 1) * across + i]) / pull;
        const step = (next - value[k]) * 1.85;
        value[k] += step; moved = Math.max(moved, Math.abs(step));
      }
      if (moved < 1e-5) break;
    }
    eachPoint((k, x, z) => { if (!weight[k]) heights[k] = value[Math.floor((z - minZ) / size) * across + Math.floor((x - minX) / size)]; });
  }
  heights.forEach((h, k) => { heights[k] = h + wide[k]; });
}

/** Rounds the foot and the crown of banks on open ground; roads and level places stay. */
function soften(rounds) {
  for (let n = 0; n < rounds; n++) {
    const before = heights.slice();
    for (let j = 1; j < rows - 1; j++) for (let i = 1; i < columns - 1; i++) {
      const k = at(i, j);
      if (weight[k]) continue;
      heights[k] = .5 * before[k] + .125 * (before[k - 1] + before[k + 1] + before[k - columns] + before[k + columns]);
    }
  }
}

layRoads(); layLevels();
for (const [x, z, height, reach] of OPEN) eachPoint((k, a, b) => {
  if ((reach ? !level[k] : !weight[k]) && Math.hypot(a - x, b - z) < (reach ?? OPEN_REACH)) { heights[k] = height; weight[k] = 1; }
});
stretch(); soften(3);

/** The edges of all asphalt, all paving and all painted lines the look draws on the hills, in plan: today's roads and what the road plan lays over them. */
async function kerbs() {
  const load = name => import(`../src/${name}.js`), { CampusChunkRenderer } = await load('campus-chunk-renderer'), { RenderChunkRegistry } = await load('render-chunk-registry');
  const { collectGround, KIND } = await load('anime-canal/ground-tiles'), { layRoads } = await load('anime-canal/road-plan'), { asphaltEdges: outerEdges } = await load('anime-canal/campus-map');
  const campus = new pc.Entity('CampusCoordinateFrame');
  campus.setLocalScale(1, 1, -1);
  app.root.addChild(campus);
  const { faces, paints } = layRoads(collectGround(new CampusChunkRenderer(app, campus, new RenderChunkRegistry()).base), { westSosung: false, groundAt: () => 0 });
  return [[KIND.asphalt], [KIND.plaza, KIND.paving, KIND.brick, KIND.setts], [KIND.marking]].flatMap(kinds => joinEdges(outerEdges(faces, t => { const { kind, raised } = paints[faces.tags[t]]; return !raised && kinds.includes(kind); })));
}
// Level ground under houses and stairs stays, only its outermost points give way a little; the bank before 본관 and the hills under the terraces
// and gardens, where people walk at heights of their own, stay altogether.
const beside = [1, columns - 1, columns, columns + 1].flatMap(step => [step, -step]);
const evened = straighten(heights, await kerbs(), k => planned[k] ? Infinity : !level[k] ? 1 : beside.some(step => !level[k + step]) ? 8 : Infinity);

// Around the campus the heights come from a coarse model: larger faces lose nothing there and keep the ground light.
const inCore = k => within([k % columns + minX, Math.floor(k / columns) + minZ], CORE);
const { heights: flat, leaves } = simplifyLift(heights, k => level[k] ? (planned[k] ? .003 : 0) : evened.get(k) > (inCore(k) ? .03 : .06) ? .02 : (weight[k] ? .04 : .1) * (inCore(k) ? 1 : weight[k] ? 2 : 2.5));
const bytes = packLift(flat, leaves), back = createLiftField(unpackLift(bytes));
let worst = 0;
flat.forEach((h, k) => { worst = Math.max(worst, Math.abs(h - back.heights[k])); });
if (worst > .006) throw Error(`Packing moved a point by ${worst}`);

const text = `// Generated by scripts/bake-anime-lift.mjs. Measured in photographs and an open elevation model, not a survey.\n// The floor every house keeps while the ground rises and falls along its walls.\nexport const LIFT_HOUSES = ${JSON.stringify(HOUSES, (_, value) => typeof value === 'number' ? Math.round(value * 1000) / 1000 : value)};\nexport const LIFT_DATA = '${Buffer.from(bytes).toString('base64')}';\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('lift-data.js is out of date: run node scripts/bake-anime-lift.mjs'); process.exit(1); }
} else writeFileSync(OUT, text);
if (process.env.LIFT_DUMP) writeFileSync(process.env.LIFT_DUMP, Buffer.from(Float32Array.from(heights).buffer));
if (steps.size) console.log('Level ground meets a road at another height near', Object.fromEntries(steps));
console.log(JSON.stringify({ evened: `${[...evened.values()].filter(far => far > .03).length} points, ${Math.max(...evened.values()).toFixed(2)} at most`, leaves: leaves.length, bytes: bytes.length, lowest: +flat.reduce((a, b) => Math.min(a, b)).toFixed(2), highest: +flat.reduce((a, b) => Math.max(a, b)).toFixed(2), faces: back.faces, worst: +worst.toFixed(4) }));
