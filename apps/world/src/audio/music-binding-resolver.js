// Scene targets are not places: the first screen, a fight, an event venue and the campus-wide
// default for each time of day. They share the binding table with place, zone and room targets.
export const MUSIC_SCENE = Object.freeze({
  TITLE: "SCENE_TITLE",
  BATTLE: "SCENE_BATTLE",
  EVENT: "SCENE_EVENT",
  CAMPUS_DAY: "SCENE_CAMPUS_DAY",
  CAMPUS_NIGHT: "SCENE_CAMPUS_NIGHT"
});
const STATE_SCENES = Object.freeze({ battle: MUSIC_SCENE.BATTLE, event: MUSIC_SCENE.EVENT });

export function normalizeMusicState(state = {}) {
  const space = typeof state.space === "string" && state.space ? state.space : "campus";
  const normalized = {
    space,
    placeZoneId: space === "campus" && typeof state.placeZoneId === "string" ? state.placeZoneId : null
  };
  if (space === "campus" && typeof state.placeId === "string" && state.placeId) {
    normalized.placeId = state.placeId;
  }
  if (state.phase === "night") normalized.phase = "night";
  if (Object.hasOwn(STATE_SCENES, state.scene)) normalized.scene = state.scene;
  return Object.freeze(normalized);
}

function bestBinding(bindings, targetType, targetId) {
  if (!targetId) return null;
  return bindings
    .filter(item => item?.enabled === true && item.targetType === targetType && item.targetId === targetId)
    .sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0) || String(a.id).localeCompare(String(b.id)))[0] ?? null;
}

// Most specific first: a fight or an event overrides everything, then the first screen, then a
// place, its zone, and last the campus-wide default for the time of day. Rooms use their own
// binding and stay silent without one.
function candidatesFor(desired) {
  const candidates = [];
  if (desired.scene) candidates.push({ targetType: "scene", targetId: STATE_SCENES[desired.scene] });
  if (desired.space === "lobby") candidates.push({ targetType: "scene", targetId: MUSIC_SCENE.TITLE });
  else if (desired.space === "campus") {
    if (desired.placeId) candidates.push({ targetType: "place", targetId: desired.placeId });
    if (desired.placeZoneId) candidates.push({ targetType: "placeZone", targetId: desired.placeZoneId });
    candidates.push({
      targetType: "scene",
      targetId: desired.phase === "night" ? MUSIC_SCENE.CAMPUS_NIGHT : MUSIC_SCENE.CAMPUS_DAY
    });
  } else candidates.push({ targetType: "room", targetId: desired.space });
  return candidates;
}

export function resolveMusicBinding(project, state = {}) {
  const desired = normalizeMusicState(state);
  const bindings = Array.isArray(project?.bindings) ? project.bindings : [];
  const cues = Array.isArray(project?.cues) ? project.cues : [];
  const assets = Array.isArray(project?.assets) ? project.assets : [];

  const candidates = candidatesFor(desired);
  // Without a match, report the place-level target the state asked for (not a scene fallback).
  const primary = candidates.find(item => item.targetType !== "scene") ?? {
    targetType: desired.space === "campus" ? "placeZone" : "room",
    targetId: desired.space === "campus" ? null : desired.space
  };

  let selected = primary;
  let binding = null;
  for (const candidate of candidates) {
    const match = bestBinding(bindings, candidate.targetType, candidate.targetId);
    if (!match) continue;
    selected = candidate;
    binding = match;
    break;
  }

  if (!binding) {
    return Object.freeze({
      state: desired,
      targetType: primary.targetType,
      targetId: primary.targetId,
      binding: null,
      cue: null,
      asset: null
    });
  }

  const cue = cues.find(item => item?.id === binding.cueId) ?? null;
  const asset = cue ? assets.find(item => item?.id === cue.assetId) ?? null : null;
  return Object.freeze({
    state: desired,
    targetType: selected.targetType,
    targetId: selected.targetId,
    binding,
    cue,
    asset
  });
}
