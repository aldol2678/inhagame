// INHA WORLD sound pack v1: 6 ambience loops and 40 effects (인하월드_환경음_효과음_최종_v1).
// Loop points are the measured values from that pack's 소리목록.json; do not reuse values from
// earlier candidate folders. `bytes` is the transfer size used for the staged download budget.
// overlap: "many" may layer, "single" restarts the previous voice, "loop" plays until stopped.
export const SOUND_PACK_ID = "inha-world-sounds-v1";
export const SOUND_PACK_BASE_URI = "/assets/audio/v1/";

const many = (bytes, gain) => Object.freeze({ bytes, gain, overlap: "many", loop: null });
const single = (bytes, gain) => Object.freeze({ bytes, gain, overlap: "single", loop: null });
const loop = (bytes, gain, startSeconds, endSeconds) =>
  Object.freeze({ bytes, gain, overlap: "loop", loop: Object.freeze({ startSeconds, endSeconds }) });

// Ambience sits behind the music. Footsteps and screen sounds are far quieter than the other
// effects because every file in the pack was levelled to a similar loudness.
const BED = 0.3, STEP = 0.2, SCREEN = 0.26, EFFECT = 0.5, RIDE = 0.2;

export const SOUND_PACK = Object.freeze({
  ambient_main_gate_road: loop(216289, BED, 0.736531, 29.736531),
  ambient_day_birds: loop(216289, BED, 0.621633, 29.621633),
  ambient_night_insects: loop(216289, BED, 0.366803, 29.366803),
  ambient_snow_wind: loop(216289, BED, 0.480317, 29.480317),
  ambient_indoor: loop(216289, BED * 0.8, 0.823447, 29.823447),
  ambient_back_gate_street: loop(216289, BED, 0.599093, 29.599093),

  sfx_footstep_hard_outdoor: many(11151, STEP),
  sfx_footstep_soft_outdoor: many(12404, STEP * 0.8),
  sfx_footstep_indoor_hard: many(11151, STEP * 0.9),
  sfx_footstep_indoor_soft: many(12404, STEP),
  sfx_footstep_snow: many(16480, STEP * 0.9),
  sfx_jump: single(10837, 0.28),
  sfx_land: single(8956, 0.3),
  sfx_sit: single(14912, 0.4),

  sfx_door_wood: single(21808, EFFECT),
  sfx_door_glass: single(24316, EFFECT),
  sfx_door_auto: single(22749, 0.4),
  sfx_room_knock: single(16166, EFFECT),
  sfx_student_id_tag: single(10837, 0.4),

  sfx_ui_button: many(8016, SCREEN * 0.9),
  sfx_ui_window_open: single(13972, SCREEN),
  sfx_ui_window_close: single(11464, SCREEN),
  sfx_ui_denied: single(15539, SCREEN * 1.2),
  sfx_phone_notify: single(17420, 0.42),
  sfx_camera_shutter: single(17420, 0.45),
  sfx_furniture_place: single(14285, 0.45),
  sfx_shop_purchase: single(16480, 0.45),
  sfx_reward: single(23062, EFFECT),
  sfx_level_up: single(27451, EFFECT),

  sfx_mount_call: single(18674, 0.42),
  // The bike source was quiet and was raised 23~29 dB, so keep its hiss low.
  sfx_bike_loop: loop(56290, RIDE * 0.8, 0.363741, 4.113741),
  sfx_electric_ride_loop: loop(56290, RIDE, 0.346145, 4.096145),
  sfx_duck_boat_loop: loop(56290, RIDE, 0.379138, 4.129138),
  sfx_annyong_wing: many(13345, 0.34),

  sfx_fishing_cast: single(19928, EFFECT),
  sfx_fishing_float_splash: single(20868, EFFECT),
  sfx_fishing_bite: single(13031, EFFECT),
  sfx_fishing_catch: single(19928, EFFECT),

  sfx_combat_swing: many(13031, 0.4),
  sfx_combat_hit: many(13658, 0.5),
  sfx_combat_dodge: single(12718, 0.42),
  sfx_combat_perfect: single(14599, 0.5),
  sfx_combat_player_hit: many(8329, 0.5),
  sfx_combat_break: single(18047, 0.55),

  // Cooking is switched off (COOKING_AVAILABLE = false); these two wait for it.
  sfx_grill_loop: loop(63500, RIDE, 0.70907, 4.45907),
  sfx_cook_done: single(14285, EFFECT)
});

// Download order from the pack guide. Nothing here is fetched as one bundle: each stage is
// requested at its own moment and every other sound waits for the feature that needs it.
export const SOUND_STAGES = Object.freeze({
  // 1. With the first screen: about 49 KB.
  firstScreen: Object.freeze(["sfx_ui_button", "sfx_ui_window_open", "sfx_ui_window_close", "sfx_ui_denied"]),
  // 3. Behind the campus once it is on screen (plus one music track and one ambience bed).
  campus: Object.freeze(["sfx_footstep_hard_outdoor", "sfx_footstep_soft_outdoor", "sfx_footstep_indoor_hard",
    "sfx_jump", "sfx_land"]),
  // 4. Afterwards, while the browser is idle: about 152 KB.
  idle: Object.freeze(["sfx_sit", "sfx_phone_notify", "sfx_door_auto", "sfx_door_wood", "sfx_door_glass",
    "sfx_reward", "sfx_level_up"]),
  snow: Object.freeze(["ambient_snow_wind", "sfx_footstep_snow"]),
  fishing: Object.freeze(["sfx_fishing_cast", "sfx_fishing_float_splash", "sfx_fishing_bite", "sfx_fishing_catch"]),
  combat: Object.freeze(["sfx_combat_swing", "sfx_combat_hit", "sfx_combat_dodge", "sfx_combat_perfect",
    "sfx_combat_player_hit", "sfx_combat_break"])
});

// Features that do not hold the audio runtime ask for a sound with a bubbling DOM event; the
// sound director listens on the document and nothing breaks when nobody does.
export const SOUND_REQUEST_EVENT = "inha:sound";
export function requestSound(target, id) {
  try {
    const Event = globalThis.CustomEvent;
    if (!Event || !target?.dispatchEvent) return false;
    target.dispatchEvent(new Event(SOUND_REQUEST_EVENT, { bubbles: true, detail: { id } }));
    return true;
  } catch { return false; }
}

export function soundUri(id, baseUri = SOUND_PACK_BASE_URI) {
  return Object.hasOwn(SOUND_PACK, id) ? `${baseUri}${id}.mp3` : null;
}
