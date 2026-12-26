import { FacilityMeshBatch } from './facility-mesh-batch.js';

// How much of a part the new look draws itself: all of it, only these colours, or all but these.
const all = () => true, none = () => false;
const only = (...colors) => color => colors.includes(color), but = (...colors) => color => !colors.includes(color);

/**
 * The houses and plants of today's campus that the new look draws itself, zone by
 * zone, under the names their builders give them. A house or landmark is one part
 * in all its tiers. Whatever is not named here the look borrows: ground, walls,
 * facilities. `but` names the colours of a part that it still shows or reads as
 * ground. tests/campus-parts.test.mjs holds this list against what the look hides.
 */
export const REDRAWN_PARTS = Object.freeze({
  // Main hall, pond, canal and main gate
  center: {
    bldg_01: all, bldg_continuing: all, bldg_dorm1: all, lmk_woonam_aircraft_details: all, lmk_pond_gazebo_details: all, central_lawn_planting: all,
    lmk_biryong_tower_details: all, lmk_biryong_tower_NEAR: all, lmk_biryong_tower_DETAIL: all,
    lmk_heidegger_forest_details: only('#41694b', '#567f48', '#6c5942'), lmk_matching_tree_details: only('#5c8144', '#65894b'),
    main_gate_stone_paving_booth_detail: all, main_gate_names: all, main_gate_editor_walls: all, gate_roadview: but('#d5bc65'),
    pond_surroundings_base: only('#527745', '#64854a', '#66834c', '#6c5942'), inkyung_north_shore: only('#636e41', '#7f884d')
  },
  // Halls 2, 4 and 5, the 60th anniversary hall, the back gate and its streets
  north: {
    bldg_02_south: all, bldg_02_north: all, bldg_04: all, bldg_05: all, bldg_05_details: all, bldg_60th: all, bldg_60th_details: all, bldg_seoho: all, bldg_nabille: all,
    back_street_base: all, back_street_near: all, back_street_detail: all, back_alley_base: all, back_alley_near: all, back_alley_detail: all,
    back_west_base: but('#d6d1bf'), back_west_near: all, back_west_detail: all, back_market_base: all, back_market_near: all, back_market_detail: all,
    market_interior_base: but('#747d7b', '#92968e', '#aaa899', '#b6b2a0', '#c1bfb1', '#d6d1bf'), market_interior_near: all, market_interior_detail: all,
    culture_street_base: all, culture_street_near: all, culture_street_detail: all,
    back_gate_structure: all, back_street_signals: all, back_furniture: only('#527447', '#66866b'), back_roadside: only('#527447', '#66866b')
  },
  // Student center, high-tech center, dream centers, halls 6 and 9
  east: {
    bldg_07: all, bldg_hitech: all, bldg_dream1: all, bldg_dream2: all, bldg_dream3: all, bldg_06: all, bldg_09: all, bldg_c: all, bldg_hawaii: all, bldg_dorm2: all,
    fac_agora_courtyard_surface: all, fac_agora_courtyard_details: all, agora_photo_rails: all
  },
  // Jeongseok library, law school and the sports grounds
  west: {
    bldg_jungseok: all, library_gate_route: all, library_garden_base: all, library_garden_detail: all, bldg_lawschool: all, bldg_rotc: all,
    lmk_hawaii_park_details: but('#666d69', '#8c8b83', '#d7d3c7'), hawaii_junction: only('#617449', '#637449', '#71834d'),
    stadium_stands: all, campus_terrain_sports_sides: all, fac_basketball_details: all, fac_basketball_NEAR: all, fac_biryong_parking_details: all, fac_stadium_NEAR: all, fac_tennis_NEAR: all, fac_south_court_NEAR: all
  }
});
const REDRAWN = new Map(Object.values(REDRAWN_PARTS).flatMap(Object.entries));

/** A choice among the parts of the campus, which every builder asks. `rest` is what it leaves out. */
class CampusParts {
  #takes;
  constructor(takes, rest = null) { this.#takes = takes; this.rest = rest; }
  /** Whether anything of a part is built. */
  has(name) { return this.#takes(name) !== none; }
  /** Whether anything is built of a facility, which may have several parts. */
  touches(id) { return this !== REST || [...REDRAWN.keys()].some(name => name === id || name.startsWith(`${id}_`)); }
  /** A batch that keeps only the colours chosen. */
  batch(name) { const takes = this.#takes(name); return new FacilityMeshBatch(takes === all ? null : takes); }
  /** Builds what is chosen of one part. */
  add(root, name, fill, options) {
    if (!this.has(name)) return;
    const batch = this.batch(name);
    fill(batch);
    batch.finish(root, name, options);
  }
}

const REST = new CampusParts(name => REDRAWN.get(name) ?? none);
export const EVERY_PART = new CampusParts(() => all);
/** The campus for the new look, without what it draws itself. */
export const BORROWED_PARTS = new CampusParts(name => {
  const redrawn = REDRAWN.get(name);
  return !redrawn ? all : redrawn === all ? none : color => !redrawn(color);
}, REST);
