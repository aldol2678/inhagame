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

// The pilot area. Inside `inner` the look is complete; past `outer` the light
// and sky are today's again, so no other district changes.
export const ANIME_CANAL_ZONE = Object.freeze({
  center: Object.freeze({ x: 26, z: -42 }), inner: 78, outer: 118,
  map: Object.freeze({ minX: -44, minZ: -104, size: 136 })
});

const clamp01 = value => Math.min(1, Math.max(0, value));

/** 1 in the canal area, 0 outside it, eased between the two circles. */
export function animeCanalWeight(position, zone = ANIME_CANAL_ZONE) {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return 0;
  const distance = Math.hypot(position.x - zone.center.x, position.z - zone.center.z);
  const t = clamp01((zone.outer - distance) / (zone.outer - zone.inner));
  return t * t * (3 - 2 * t);
}
