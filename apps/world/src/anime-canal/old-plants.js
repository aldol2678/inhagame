// Today's low-poly plants that the look takes over: plant-data.js holds a new
// plant for each of them. Meshes that also draw trunks of street furniture,
// planters or benches stay.
const REPLACED = new Set([
  'back_furniture_527447', 'back_furniture_66866b', 'back_gate_structure_527447', 'back_gate_structure_6c5942', 'back_roadside_527447', 'back_roadside_66866b',
  'bldg_60th_details_657a47', 'hall_grand_stair_52683f', 'hall_grand_stair_5e7448', 'hall_grand_stair_6b7e4d', 'hall_grand_stair_746551', 'hawaii_junction_617449', 'hawaii_junction_637449', 'hawaii_junction_71834d', 'inkyung_north_shore_636e41', 'inkyung_north_shore_7f884d',
  'library_canonical_approaches_476446', 'library_canonical_approaches_5a704a', 'library_canonical_approaches_708057', 'library_garden_base_718458',
  'lmk_heidegger_forest_details_41694b', 'lmk_heidegger_forest_details_567f48', 'lmk_heidegger_forest_details_6c5942', 'lmk_matching_tree_details_5c8144', 'lmk_matching_tree_details_65894b', 'main_gate_stone_paving_booth_detail_496443',
  'pond_surroundings_base_527745', 'pond_surroundings_base_64854a', 'pond_surroundings_base_66834c', 'pond_surroundings_base_6c5942'
]);
export const OLD_PLANTS = Object.freeze([...REPLACED]);

/** Whether an entity of today's campus is a plant that the look draws itself. */
export const isOldPlant = name => REPLACED.has(name) || name.startsWith('central_lawn_planting');
