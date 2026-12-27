// What each flat colour of today's campus stands for, and the colour it takes in
// the look. The ground shader paints by kind; the colour comes with the vertex.

export const KIND = Object.freeze({
  grass: 0, paving: 1, asphalt: 2, rim: 3, stone: 4, brick: 5, plaza: 6, court: 7, soil: 8, marking: 9, setts: 10
});

// Grass has no colour of its own here: how sunny, how dry, and whether it is mown in bands.
const WILD = Object.freeze([.40, .42, 0]), LAWN = Object.freeze([.62, .55, 0]), TURF = Object.freeze([.50, .06, 1]);
export const GRASS_CARE = Object.freeze([WILD, LAWN, TURF]);

const TABLE = new Map();
const row = (kind, entries) => { for (const [from, paint] of Object.entries(entries)) TABLE.set(from, Object.freeze({ kind, paint })); };
row(KIND.grass, {
  '#8b9274': WILD, '#829b58': WILD, '#718458': WILD, '#84905e': WILD, '#7f884d': WILD,
  '#86995b': LAWN, '#829558': LAWN, '#78915a': LAWN, '#869b64': LAWN, '#607c48': TURF
});
row(KIND.asphalt, {
  '#747d7b': '#a3a29f', '#737b79': '#9da0a2', '#666f70': '#9a9c9d', '#758b89': '#a2a5a3', '#555c5d': '#878a8c', '#555f5d': '#878a8c'
});
row(KIND.plaza, {
  '#b4b4a8': '#dad4c5', '#d7d3c7': '#e6e0d1', '#aaa899': '#cdc7b7', '#e4e2d8': '#ece7da', '#d5d2c6': '#e3dccc', '#c1bfb1': '#d6cfbe',
  '#c7b596': '#e3cda0', '#a49f90': '#cfc9b8', '#cfcec1': '#e4dece', '#b9bdbb': '#d5d6cf', '#b9b4a6': '#d8cfbd', '#c5c4bc': '#dcd7ca',
  '#b5b2a4': '#d3ccb9', '#aaa99d': '#cbc4b2', '#c6c9c7': '#dfe1dd', '#b7bab8': '#cfd2ce', '#d8d9d7': '#eceeea', '#d6d1bf': '#e6ddc6',
  '#c7b29a': '#ead6b8', '#b8b9af': '#d6d3c6', '#c2bbaa': '#dcd1ba', '#b6b2a0': '#d3cbb4', '#aaa69e': '#cac3b7', '#a0a297': '#c2c0b2',
  '#aaa99e': '#cbc6b7', '#bcbbae': '#d7d2c1', '#b8b4a5': '#d6cdb8', '#bcb7aa': '#d7cebd', '#9aa69a': '#bcc6b8', '#92968e': '#b9b8ad',
  '#a79a81': '#d9ccb0', '#95967b': '#c6bf9f', '#9e987d': '#cfc5a6'
});
row(KIND.brick, {
  '#ac7965': '#d18a6e', '#ae806b': '#cf9074', '#a47e6d': '#cd957c', '#a76264': '#cf7b70', '#a37765': '#cb8c72', '#9c7864': '#c08f74',
  '#897b70': '#b39e8c', '#d6c6ad': '#ead8b6'
});
row(KIND.court, {
  '#6c9290': '#7cc49a', '#598f91': '#5fae86', '#b46e5d': '#da8267', '#659ab4': '#73b3d6', '#528b78': '#63b08e', '#bc9571': '#dea271'
});
row(KIND.soil, { '#b5a187': '#cfb182', '#8b7962': '#ab8d68' });
row(KIND.marking, {
  ...Object.fromEntries(['#e6e4d3', '#e8e3cf', '#eee9d8', '#eee9da', '#d8dcda', '#dedcd1', '#eeeadd', '#cbc8b8'].map(hex => [hex, '#f6f1e2'])),
  ...Object.fromEntries(['#d8b453', '#d6b65a', '#d0b04e', '#e0c982', '#d5bc65', '#d5b569', '#c2aa63', '#d2b762'].map(hex => [hex, '#f1c24b'])),
  '#929992': '#a9aeab', '#929997': '#a9aeab', '#938173': '#b59c87', '#a48a73': '#b59c87', '#bfb9a7': '#d9cfb8', '#96938c': '#b0aba2', '#9e998d': '#b0aba2'
});
row(KIND.rim, { '#397b9b': '#2e9be0', '#4b8397': '#2e9be0' });
row(KIND.stone, { '#9d998a': '#8d897a', '#817e71': '#8d897a' });

/** Benches, traffic lights, stands and houses share these colours but are no ground. */
const NO_GROUND = /furniture|signals|memorial|gazebo|biryong_tower|aircraft|helicopter|stadium_stands|editor_walls|booth|^bldg_/;
// The old paths lie on a wider pale band. The real lanes have none: lawn runs up to their kerb.
const BANDS = /^(site_\w+_sidewalk_|main_gate_campus_ground_links)/;
// Round 인경호 today's look lays flat pieces for the stones of its banks. In this look boulders are planted there, and grass reaches the water.
const SLAB = /^pond_surroundings_base_b8b4a5$/;
// The lanes behind 5호관 and the joints between the slabs of the walk beside them are one mesh of one colour. The joints lie a little higher.
const SEAMS = /^north_campus_roads_758b89$/, LANE_TOP = .024;
// The mounds of its bank and its promenade at the northern end are not drawn at all: a bank and the real way round the shore take their place (pond-plan.js). Its shrubs, in two greens, are plants of old.
const SHORE = /^(pond_surroundings_base_8c8a7c|inkyung_north_shore_(?!636e41|7f884d)[0-9a-f]{6})$/;
// Those paths are thick slabs; the others are thin sheets that meet and cross at one level.
const SLABS = Object.freeze([[/^site_\w+_sidewalk_/, .01], [/^site_\d+_\d+$/, .025]]);

/** Kind and paint for a material of today's campus, or null when it is not part of the ground. */
export function groundPaint(materialName, group = '') {
  const hex = /^campus-material-.*(#[0-9a-f]{6})$/i.exec(materialName ?? '')?.[1].toLowerCase(), found = TABLE.get(hex);
  if (!found || NO_GROUND.test(group)) return null;
  if (found.kind === KIND.plaza && BANDS.test(group)) return { kind: KIND.grass, paint: LAWN };
  // The same green lies on the sports field and in the park beside the library.
  return found.paint === TURF && !/stadium/.test(group) ? { ...found, paint: LAWN } : found;
}

/** Is this part of today's ground left out of the look? */
export const leftOut = (group = '') => SHORE.test(group);

/** What a single piece of a mesh stands for, if that depends on its place, given as x, z and height: `beside(x, z)` tells whether it lies at the water of 인경호. */
export const placePaint = (group = '', beside) => SLAB.test(group) ? (x, z) => beside(x, z) ? { kind: KIND.grass, paint: LAWN } : null
  : SEAMS.test(group) ? (x, z, y) => y > LANE_TOP ? { kind: KIND.marking, paint: '#b0aba2' } : null : null;

/** The level at which a slab of the old paths is drawn, or null where today's height stays. */
export const slabLevel = (group = '') => SLABS.find(([name]) => name.test(group))?.[1] ?? null;
