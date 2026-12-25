// Rain, snow and thaw lay flat sheets on today's level ground and caps on today's
// roofs, lamps and benches. The look stands on hills, has moved or drawn anew some
// of what they lie on, and lets its own ground, roofs and leaves turn wet and
// white. Those sheets would hang in the air there, so they go with today's campus.
// What falls from the sky and the prints of feet stay.
const SHEETS = /^environment_(wet_roads$|rain_puddles_|snow_(ground|objects|depth|plow|slush|ice)_|meltwater_)/;

/** Whether an object of the game's weather lies on today's campus and not on the look's. */
export const isOldWeather = name => SHEETS.test(name);
