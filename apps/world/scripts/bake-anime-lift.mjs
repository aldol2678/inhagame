// Bakes the ground heights of the anime look: node scripts/bake-anime-lift.mjs [--check]
//
// The game's campus is flat. This table says how much higher or lower the real
// ground lies, in campus units (1 unit = 2 m) above the lawns beside the canal.
// The numbers are ESTIMATES, not a survey: relations read from field and aerial
// photos (stairs counted, banks compared with people and floors), kept within
// what an open 30 m elevation model shows. See docs/implementation/anime-campus.md.
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// The game's layout files name the engine; here only its math is needed.
registerHooks({ resolve: (name, context, next) => next(name === 'playcanvas'
  ? new URL('../vendor/playcanvas/2.22.4/playcanvas.min.mjs', import.meta.url).href : name, context) });

const { SITE_FEATURES, BUILDINGS } = await import('../src/basic-campus.js');
const { FACILITIES } = await import('../src/campus-facilities.js');
const { CAMPUS_ROADS } = await import('../src/campus-road-layout.js');
const { BACK_ROADS } = await import('../src/back-gate-layout.js');
const { STUDENT_BACK_GATE_WALK } = await import('../src/back-approach-layout.js');
const { NORTH_LANES, NORTH_APPROACHES, ANNIVERSARY_BACK_GATE_LINKS } = await import('../src/north-campus-layout.js');
const { GATE_DORM_CORRIDORS } = await import('../src/main-gate-road-layout.js');
const { LIBRARY_GREENS } = await import('../src/library-garden-layout.js');
const { SPORTS_CUT_RING } = await import('../src/stadium-stands-layout.js');
const { POND_RING, AGORA } = await import('../src/roadview-layout.js');
const { MAIN_HALL_APPROACH, hallPoint } = await import('../src/main-hall-approach.js');
const { LIFT_GRID } = await import('../src/anime-canal/lift-shader.js');
const { createLiftField, packLift, unpackLift } = await import('../src/anime-canal/lift-field.js');
const { simplifyLift } = await import('./anime-lift-leaves.mjs');

const { minX, minZ, columns, rows } = LIFT_GRID;
const OUT = new URL('../src/anime-canal/lift-data.js', import.meta.url);

// ---------------------------------------------------------------- the table --

/**
 * Heights along every road: one per vertex of the game's own line, or the two
 * ends, or [part of the way, height] stations where a long line needs more.
 */
const HALL_BASE = .15, HALL_GROUND = 1.45;
const ROADS = {
  // Around the lawns
  site_481241658: [-.75, -.7, -.55, -.45, -.15, -.1, .05, .45, .5, .95],       // gate → east side → 비룡탑
  site_481241657: [-.4, -.3, 0, 0], site_258995842: [-.4, -.4, 0, 0],          // both canal roads
  site_481241659: [0, .05, .4], site_481241690: [.3, 0], site_481241689: [-.5, -.5],
  site_481241692: [[0, .4], [.32, HALL_BASE], [.72, HALL_BASE], [1, .5]],      // front of 본관
  site_481241696: [.9, .95, .95, 1, 1.4],                                   // rear of 본관 → 학생회관
  road_481241685: [1.3, .45, .45, .35, 0, -.15],                              // front of 정석
  road_481241683: [-.25, -.3, -.3, -.35, -.5, -.6, -.7],
  road_1098491075: [-.15, -.25], road_1098491076: [-.15, -.15, -.25, -.3],
  // North side: the lower road past the stadium and the upper one before 5호관
  road_481241662: [.9, .95, .95, 1.1, 1.25, 1.3, 1.3, 1.3, 1.3, 1.3, .9],
  road_481241675: [2.2, 2.3, 2.3, 2.3, 2.15, 1.7, 1.3], road_481241676: [2.3, 1.3],
  road_481241681: [1.25, 1, .85, -.2], road_1098491074: [-.2, -.2, -.25],
  // 2호관 stands on a bank above 본관; the way to the back gate climbs steadily
  road_481241665: [1.9, 1.3], road_216916384: [1.15, 1.15, 2.2, 1.9],
  road_481241664: [.95, .95, 1.15],
  back_216916385: [1.15, 4], back_216916383: [4, 4, 4, 3.7, 2.8], back_216916382: [3.7, 3.75, 3.9, 3.95, 4],
  back_1223158575: 4, student_walk: [1.05, 1.05, 1.05, 1.1, 1.55, 2.2, 3, 3.65, 4],
  anniversary_east_lane: [2.05, 2.7], anniversary_back_gate_link: [2.7, 2.8], anniversary_perimeter_join: [2.45, 2.8],
  // East side
  road_481241661: [-.2, -.1, .4, .85, 1], road_1098539002: [.5, .85], road_1098489687: [-.2, -.7],
  // The street outside the main gate
  sosung_ro_frontage: [-.7, -.7], main_gate_approach: [-.7, -.35], main_gate_pedestrian_exit: [-.45, -.45, -.55, -.65, -.7, -.7],
  dorm1_entry_path: -.7, main_gate_red_promenade: [-.35, -.35]
};

/**
 * The floor each house stands on. The ground may rise along its walls and hide
 * their foot, or fall below it; then the walls reach down to the ground.
 */
const HOUSES = {
  bldg_01: HALL_BASE, bldg_jungseok: .5, bldg_02_south: 2.2, bldg_02_north: 2.6, bldg_04: 2.2, bldg_05: 2.35, bldg_60th: 2.2,
  bldg_06: .7, bldg_09: .7, bldg_07: 1.05, bldg_c: 1.5, bldg_hitech: 3.7, bldg_seoho: 2, bldg_nabille: 1.5,
  bldg_lawschool: -.25, bldg_rotc: 0, bldg_continuing: -.15, bldg_dream1: 1.3, bldg_hawaii: 1.4,
  bldg_dream2: 5, bldg_dream3: 5, bldg_dorm1: -.7, bldg_dorm2: 4.6
};
/** These have stairs, banks or walls of their own around them and need level ground there. */
const LEVEL_AROUND = { bldg_jungseok: 1.8, bldg_06: 1.6, bldg_09: 1.6, bldg_07: 1.8, bldg_dorm1: 1.8 };
const AREAS = { fac_agora_courtyard: .7, fac_tennis: .35, fac_south_court: -.2, fac_biryong_parking: .3 };
const POOL_DEPTH = .6, POND_WATER = .65;
/** Loose ground, held near each point only: [x, z, height]. */
const OPEN_REACH = 5, OPEN = [
  [94, -14, 2.05], [90, -8, 2.05], [97, -8, 1.95],                             // 우남호 stands on a raised lawn
  [215, 0, 6.4], [235, -20, 6.6], [225, 25, 5.8], [205, -50, 4.6], [250, 10, 6], [290, 5, 5.2],
  [190, -100, 1.6], [235, -130, 2.6], [300, -160, 2.8], [180, -160, 0], [120, -150, -.3],
  [-100, -110, -.6], [-160, -120, -.7], [-160, -20, -.4], [-165, 160, 1.4], [-100, 190, 2.4], [-20, 200, 3.4]
];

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
    const heightAlong = (i, t) => {
      if (!stations) return at2(values[i - 1], values[i], t);
      const part = at2(starts[i - 1], starts[i], t) / total, k = Math.max(1, stations.findIndex(([where]) => where >= part - 1e-9));
      const [[a, low], [b, high]] = [stations[k - 1], stations[k]];
      return at2(low, high, Math.max(0, Math.min(1, (part - a) / (b - a))));
    };
    const reach = width / 2 + 1.1, { x0, x1, z0, z1 } = box(vertices, reach);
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
  const houses = [...FACILITIES.filter(f => f.kind === 'building').map(f => ({ id: f.id, polygon: f.rings[0] })), ...BUILDINGS.map(b => ({ id: b.id, polygon: b.vertices }))];
  for (const { id, polygon } of houses) {
    if (HOUSES[id] === undefined) throw Error(`No floor for ${id}`);
    if (LEVEL_AROUND[id]) setLevel(polygon, HOUSES[id], LEVEL_AROUND[id]); else if (id !== 'bldg_01') holdInside(polygon, HOUSES[id]);
  }
  setLevel(POND_RING, POND_WATER, 1.5);
  for (const [id, height] of Object.entries(AREAS)) setLevel(FACILITIES.find(f => f.id === id).rings[0], height, 1);
  setLevel(SPORTS_CUT_RING, .85, 1.2);
  setLevel(LIBRARY_GREENS[0].polygon, .85, 1.2);
  setLevel(AGORA.ramp, .7, 1.4);
  for (const { owner, frame, u, width, landing, run } of NORTH_APPROACHES) {
    const half = width / 2 + .6, out = landing + run + .8;
    setLevel([frame.at(u - half, -1), frame.at(u + half, -1), frame.at(u + half, out), frame.at(u - half, out)], HOUSES[owner], .7);
  }
  // 정석's own stairs, banks and forecourt reach this far from its front.
  const front = BUILDINGS.find(b => b.id === 'bldg_jungseok').vertices;
  setLevel([front[4], front[5], front[9], front[10], front[11]], .5, 7.5);
  // Everything north of the back street stands on one terrace.
  setLevel([{ x: 16, z: 152 }, { x: 65, z: 130 }, { x: 118, z: 112 }, { x: 146, z: 104 }, { x: 209, z: 83 }, { x: 321, z: 45 }, { x: 321, z: 257 }, { x: 16, z: 257 }], 4, 0);
  // Before the gate, where the street, its crossings and the booth meet.
  setLevel([{ x: -14, z: -108 }, { x: 0, z: -116 }, { x: 8, z: -101 }, { x: -5, z: -93 }], -.7, 1);

  // 본관: the front stairs climb a bank that carries on around the whole house.
  const hall = BUILDINGS.find(b => b.id === 'bldg_01').vertices, reach = MAIN_HALL_APPROACH.landing + MAIN_HALL_APPROACH.run;
  setLevel(hall, HALL_GROUND, 1.4);
  setLevel([hallPoint(-13.4, -1.5), hallPoint(13.4, -1.5), hallPoint(13.4, reach + .4), hallPoint(-13.4, reach + .4)], HALL_BASE, .6);

  setLevel(SITE_FEATURES.find(f => f.kind === 'reflecting_pool').vertices.slice(0, 4), -POOL_DEPTH, .75);
}

/** A sheet stretched between everything that is fixed, coarse first. */
function stretch() {
  for (let size = 32; size >= 1; size /= 2) {
    const wide = Math.ceil(columns / size), tall = Math.ceil(rows / size);
    const value = new Float64Array(wide * tall), held = new Uint8Array(wide * tall);
    for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
      let sum = 0, count = 0, guess = 0, all = 0;
      for (let b = j * size; b < Math.min(rows, (j + 1) * size); b++) for (let a = i * size; a < Math.min(columns, (i + 1) * size); a++) {
        const k = at(a, b); guess += heights[k]; all++;
        if (weight[k]) { sum += heights[k]; count++; }
      }
      value[j * wide + i] = count ? sum / count : guess / all; held[j * wide + i] = count ? 1 : 0;
    }
    for (let round = 0; round < 600; round++) {
      let moved = 0;
      for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) {
        const k = j * wide + i;
        if (held[k]) continue;
        const next = (value[j * wide + Math.max(0, i - 1)] + value[j * wide + Math.min(wide - 1, i + 1)]
          + value[Math.max(0, j - 1) * wide + i] + value[Math.min(tall - 1, j + 1) * wide + i]) / 4;
        const step = (next - value[k]) * 1.85;
        value[k] += step; moved = Math.max(moved, Math.abs(step));
      }
      if (moved < 1e-5) break;
    }
    eachPoint((k, x, z) => { if (!weight[k]) heights[k] = value[Math.floor((z - minZ) / size) * wide + Math.floor((x - minX) / size)]; });
  }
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

const { heights: flat, leaves } = simplifyLift(heights, k => level[k] ? 0 : weight[k] ? .04 : .1);
const bytes = packLift(flat, leaves), back = createLiftField(unpackLift(bytes));
let worst = 0;
flat.forEach((h, k) => { worst = Math.max(worst, Math.abs(h - back.heights[k])); });
if (worst > .006) throw Error(`Packing moved a point by ${worst}`);

const text = `// Generated by scripts/bake-anime-lift.mjs. Estimated heights, not a survey.\n// The floor every house keeps while the ground rises and falls along its walls.\nexport const LIFT_HOUSES = ${JSON.stringify(HOUSES)};\nexport const LIFT_DATA = '${Buffer.from(bytes).toString('base64')}';\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(OUT, 'utf8') !== text) { console.error('lift-data.js is out of date: run node scripts/bake-anime-lift.mjs'); process.exit(1); }
} else writeFileSync(OUT, text);
if (process.env.LIFT_DUMP) writeFileSync(process.env.LIFT_DUMP, Buffer.from(Float32Array.from(heights).buffer));
if (steps.size) console.log('Level ground meets a road at another height near', Object.fromEntries(steps));
console.log(JSON.stringify({ leaves: leaves.length, bytes: bytes.length, lowest: +flat.reduce((a, b) => Math.min(a, b)).toFixed(2), highest: +flat.reduce((a, b) => Math.max(a, b)).toFixed(2), faces: back.faces, worst: +worst.toFixed(4) }));
