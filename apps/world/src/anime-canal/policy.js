// What the anime look spends on each graphics tier. AUTO picks `low` on phones,
// so `low` is the reference design and higher tiers only add density.

const tier = values => Object.freeze(values);

export const ANIME_CANAL_TIER_POLICY = Object.freeze({
  very_low: tier({ leafCards: 11, coreRings: 2, treeFar: 14, plantDensity: .55, grassTufts: 0, sway: false, lite: true, paintedBuildingShadows: true }),
  low: tier({ leafCards: 17, coreRings: 2, treeFar: 20, plantDensity: .7, grassTufts: 900, sway: true, lite: true, paintedBuildingShadows: true }),
  medium: tier({ leafCards: 27, coreRings: 3, treeFar: 28, plantDensity: .85, grassTufts: 2200, sway: true, lite: false, paintedBuildingShadows: false }),
  high: tier({ leafCards: 36, coreRings: 3, treeFar: 40, plantDensity: 1, grassTufts: 3600, sway: true, lite: false, paintedBuildingShadows: false }),
  ultra: tier({ leafCards: 42, coreRings: 3, treeFar: 60, plantDensity: 1, grassTufts: 4600, sway: true, lite: false, paintedBuildingShadows: false })
});

export function animeCanalTierPolicy(name) {
  return ANIME_CANAL_TIER_POLICY[name] ?? ANIME_CANAL_TIER_POLICY.medium;
}

/** Whether the world has its first complete picture and the loading screen still covers it, waiting for the look. */
export const isCovered = loading => loading?.phase === 'SCENERY' && !loading.finished && !loading.failed && !loading.cancelled;

/**
 * What the loading screen lets the look do now: 'go', 'wait' or 'never'. The
 * world gives up when its first complete picture takes a minute, and nothing the
 * look costs may ever count towards that minute. So the look downloads and makes
 * nothing before that picture is there and the loading screen waits for the look
 * alone, or before the world has opened; and nothing at all when the world failed
 * or was left.
 */
export function startAnswer(loading) {
  if (!loading || loading.finished || isCovered(loading)) return 'go';
  return loading.failed || loading.cancelled ? 'never' : 'wait';
}
