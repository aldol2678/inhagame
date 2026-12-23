import { ANIME_CANAL_TIER_POLICY } from './policy.js';
import { createAnimeCanal } from './runtime.js';

/** Tiers the look may run on: every tier, or the ones named in ?lookTiers=low,medium. */
export function animeCanalTiers(params) {
  const all = Object.keys(ANIME_CANAL_TIER_POLICY);
  const wanted = params?.get?.('lookTiers');
  return wanted ? all.filter(name => wanted.split(',').includes(name)) : all;
}

/** Called by main.js only when the preview switch is on. */
export async function startAnimeCanal({ graphics, player, params, ...parts }) {
  const look = await createAnimeCanal({
    ...parts,
    tiers: animeCanalTiers(params),
    getGraphicsTier: () => graphics.tier,
    getPlayerPosition: () => player.getLocalPosition()
  });
  window.__INHAGAME_ANIME_CANAL__ = look;
  return look;
}
