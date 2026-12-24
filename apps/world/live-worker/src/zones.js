// Rooms that may exist: the campus Place Zones (apps/world/src/place-zone-registry.js).
// The registry pulls in map geometry, so the ids are listed here and a test keeps both equal.
// A new campus zone needs this Worker deployed before the site that uses it.
export const LIVE_ZONES = Object.freeze([
  "AREA_CULTURE_STREET", "AREA_BACK_MARKET_67", "AREA_BACK_MARKET_91", "AREA_BACK_MARKET_WEST",
  "AREA_BACK_MARKET_NORTH", "AREA_BACK_GATE", "AREA_MAIN_GATE", "AREA_MAIN_HALL", "AREA_CENTRAL_LAWN",
  "AREA_JUNGSEOK_WOONAM", "AREA_SPORTS", "AREA_BUILDING_5_WEST", "AREA_BUILDING_2_4",
  "AREA_INKYUNG_STUDENT_CENTER", "AREA_AGORA_6_9", "AREA_HITECH", "AREA_EAST_SUPPORT", "AREA_EAST_ANNEX",
  "AREA_LAWSCHOOL", "AREA_DORM_SOUTH", "AREA_DORM_EAST"
]);
const ZONES = new Set(LIVE_ZONES);
export const isLiveZone = (id) => ZONES.has(id);
