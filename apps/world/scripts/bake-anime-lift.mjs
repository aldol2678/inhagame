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
import { registerHooks } from 'node:module';

// The game's layout files name the engine; here only its math is needed.
registerHooks({ resolve: (name, context, next) => next(name === 'playcanvas'
  ? new URL('../vendor/playcanvas/2.22.4/playcanvas.min.mjs', import.meta.url).href : name, context) });

const { SITE_FEATURES, BUILDINGS } = await import('../src/basic-campus.js');
const { PLACED, placed } = await import('../src/anime-canal/placed-houses.js');
const { CAMPUS_ROADS } = await import('../src/campus-road-layout.js');
const { BACK_ROADS } = await import('../src/back-gate-layout.js');
const { STUDENT_BACK_GATE_WALK } = await import('../src/back-approach-layout.js');
const { NORTH_LANES, NORTH_APPROACHES, ANNIVERSARY_BACK_GATE_LINKS } = await import('../src/north-campus-layout.js');
const { GATE_DORM_CORRIDORS } = await import('../src/main-gate-road-layout.js');
const { SPORTS_CUT_RING } = await import('../src/stadium-stands-layout.js');
const { cageRing, CAGES, TENNIS_LEVEL } = await import('../src/anime-canal/sports-ground.js');
const { POND_RING, AGORA } = await import('../src/roadview-layout.js');
const { hallApproachHeight, hallPoint } = await import('../src/main-hall-approach.js');
const { HALL_BANK, HALL_PORCH, bankHeight, porchHeight } = await import('../src/anime-canal/hall-front.js');
const { TERRACE } = await import('../src/anime-canal/library-front.js');
const { FIVE_MIDDLE, fiveOf, LANE_KERB } = await import('../src/anime-canal/five-front.js');
const { backAt } = await import('../src/anime-canal/hall-back.js');
const { hillLift } = await import('../src/anime-canal/raised-ground.js');
const { CANAL_FRAME, fromCanal } = await import('../src/anime-canal/pool-frame.js');
const { wideHeight } = await import('../src/anime-canal/land-heights.js');
const { LIFT_GRID } = await import('../src/anime-canal/lift-shader.js');
const { createLiftField, packLift, unpackLift } = await import('../src/anime-canal/lift-field.js');
const { simplifyLift } = await import('./anime-lift-leaves.mjs');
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
  back_216916385: [4.9, 7.85], back_216916383: [8.25, 8.05, 7.85, 8, 7.2], back_216916382: [7, 7.2, 7.6, 7.75, 7.85],
  back_1223158575: [8.4, 8.45, 8.3, 8.25, 8, 7.85, 7.8], student_walk: [4.2, 4.5, 4.9, 5.1, 5.85, 6.55, 7.25, 7.6, 8.05],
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
  bldg_06: .75, bldg_09: .75, bldg_07: 3.3, bldg_c: 6.4, bldg_hitech: 7.1, bldg_seoho: 3.5, bldg_nabille: 2.8,
  bldg_lawschool: .3, bldg_rotc: .1, bldg_continuing: .5, bldg_dream1: 3.6, bldg_hawaii: 2.8,
  bldg_dream2: 9.5, bldg_dream3: 9.3, bldg_dorm1: -.45, bldg_dorm2: 8.7
};
/** These have stairs, banks or walls of their own around them and need level ground there. */
const LEVEL_AROUND = { bldg_jungseok: 1.6, bldg_06: 1.6, bldg_09: 1.6, bldg_07: 1.8, bldg_dorm1: 1.8, bldg_lawschool: 3.4 };
/** Behind the library the ground lies lower than before it. */
const GROUND_BEHIND = { bldg_jungseok: .55 };
const AREAS = { fac_agora_courtyard: .75, fac_south_court: 0, fac_biryong_parking: .25 };
/** The tennis lawn lies below the rim of the stadium, the caged pitches at its height. */
const COURTS = [[TENNIS_LEVEL, .5], [cageRing(CAGES[0]), .9], [cageRing(CAGES[1]), 1]];
const POOL_DEPTH = .6, POND_WATER = 2.1;
/** Loose ground, held near each point only: [x, z, height]. */
const OPEN_REACH = 3, OPEN = [
  [backAt(31, 4), 1.7], [backAt(31, 14), 1.45], [backAt(37, 2), 1.6], [backAt(38, 16), 1.4],      // 우남호 stands in a hollow between three roads
  [backAt(-42.5, 7), 2.25],                                                    // a low mound west of 본관
  // The lawns stay low until the bank under 본관's road.
  ...[-34, -26, -18].map(u => [hallPoint(u, 20.5), .3]), ...[14, 22, 30, 38].map(u => [hallPoint(u, 20.5), .45 + (u - 14) * .02])
].map(([a, b, c]) => c === undefined ? [a.x, a.z, b] : [a, b, c]);

// ------------------------------------------------------------- laying it out --

const heights = new Float64Array(columns * rows), weight = new Float64Array(columns * rows), level = new Uint8Array(columns * rows);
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
  { id: 'student_walk', width: STUDENT_BACK_GATE_WALK.width, vertices: STUDENT_BACK_GATE_WALK.points },
  ...[...NORTH_LANES.slice(0, 1), ...ANNIVERSARY_BACK_GATE_LINKS].map(l => ({ id: l.id, width: l.width, vertices: [l.frame.at(0), l.frame.at(l.frame.length)] })),
  ...GATE_DORM_CORRIDORS
];

/** The height a table of [part of the way, height] gives at one place. */
function stationHeight(stations, part) {
  const k = Math.max(1, stations.findIndex(([where]) => where >= part - 1e-9)), [[a, low], [b, high]] = [stations[k - 1], stations[k]];
  return at2(low, high, Math.max(0, Math.min(1, (part - a) / (b - a))));
}

/** Roads are level from side to side; where several meet, the nearest counts most. */
function layRoads() {
  const sum = new Float64Array(columns * rows), share = new Float64Array(columns * rows);
  for (const [id, table] of Object.entries(ROADS)) {
    const line = lines.find(l => l.id === id);
    if (!line) throw Error(`No road ${id}`);
    const { vertices, width } = line, values = Array.isArray(table) ? table : vertices.map(() => table);
    const stations = Array.isArray(values[0]) ? values : values.length === 2 ? [[0, values[0]], [1, values[1]]] : null;
    if (!stations && values.length !== vertices.length) throw Error(`${id} has ${vertices.length} points, the table ${values.length}`);
    const starts = [0];
    for (let i = 1; i < vertices.length; i++) starts.push(starts[i - 1] + Math.hypot(vertices[i].x - vertices[i - 1].x, vertices[i].z - vertices[i - 1].z));
    const total = starts[starts.length - 1];
    const heightAlong = (i, t) => stations ? stationHeight(stations, at2(starts[i - 1], starts[i], t) / total) : at2(values[i - 1], values[i], t);
    const reach = width / 2 + 1.42, { x0, x1, z0, z1 } = box(vertices, reach);
    eachPoint((k, x, z) => {
      if (x < x0 || x > x1 || z < z0 || z > z1) return;
      let best = Infinity, value = 0;
      for (let i = 1; i < vertices.length; i++) {
        const { t, far } = toSegment(x, z, vertices[i - 1], vertices[i]);
        if (far < best) { best = far; value = heightAlong(i, t); }
      }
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
  const houses = [...PLACED.filter(f => f.kind === 'building').map(f => ({ id: f.id, polygon: f.rings[0] })), ...BUILDINGS.map(b => ({ id: b.id, polygon: b.vertices }))];
  for (const { id, polygon } of houses) {
    if (HOUSES[id] === undefined) throw Error(`No floor for ${id}`);
    if (LEVEL_AROUND[id]) setLevel(polygon, GROUND_BEHIND[id] ?? HOUSES[id], LEVEL_AROUND[id]); else holdInside(polygon, HOUSES[id]);
  }
  setLevel(POND_RING, POND_WATER, 1.5);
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

  layHallFront();
  // Before 정석 and behind 본관: the hills that carry their terraces.
  eachPoint((k, x, z) => { const height = hillLift(x, z); if (height !== null) { heights[k] = height; weight[k] = 1; level[k] = 1; } });
  // The blue rim of the canal and the asphalt beside it both have to run straight, and the bank between them is
  // hardly two cells wide. The cells that carry the rim reach .9 beyond it along the canal and 1.4 at its ends;
  // a wider floor would pull the edge of the road down with it.
  const { halfLength, halfWidth } = CANAL_FRAME;
  setLevel([[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b]) => fromCanal(a * (halfLength + .5), b * halfWidth)), -POOL_DEPTH, 1.05);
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
  const lay = (u0, u1, out0, out1, heightAt) => eachPoint((k, x, z) => {
    const u = (x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z), out = (x - a.x) * (c.x - a.x) + (z - a.z) * (c.z - a.z);
    if (u < u0 || u > u1 || out < out0 || out > out1) return;
    heights[k] = heightAt(u, out, x, z); weight[k] = 1; level[k] = 1;
  });
  const { crown, toe, flights: [west, east] } = HALL_BANK, { half } = HALL_PORCH, reach = 6.6;
  lay(-29.5, -half, 1.4, reach, road); lay(half, 24, 1.4, reach, road); lay(24, 46, 4.9, reach, road); lay(-22, 18.5, reach, crown - .3, road);
  lay(west[0] - 2.8, east[1] + 2.8, crown - .8, toe + 1.2, bankHeight);
  lay(-half, half, -.01, reach, (u, out, x, z) => porchHeight(out) - hallApproachHeight(x, z));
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
for (const [x, z, height] of OPEN) eachPoint((k, a, b) => {
  if (!weight[k] && Math.hypot(a - x, b - z) < OPEN_REACH) { heights[k] = height; weight[k] = 1; }
});
stretch(); soften(3);

// Around the campus the heights come from a coarse model: larger faces lose nothing there and keep the ground light.
const inCore = k => within([k % columns + minX, Math.floor(k / columns) + minZ], CORE);
const { heights: flat, leaves } = simplifyLift(heights, k => level[k] ? 0 : (weight[k] ? .04 : .1) * (inCore(k) ? 1 : weight[k] ? 2 : 2.5));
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
console.log(JSON.stringify({ leaves: leaves.length, bytes: bytes.length, lowest: +flat.reduce((a, b) => Math.min(a, b)).toFixed(2), highest: +flat.reduce((a, b) => Math.max(a, b)).toFixed(2), faces: back.faces, worst: +worst.toFixed(4) }));
