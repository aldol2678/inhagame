import { getWorldLoading } from '../lobby/lobby-loading.js';
import { ANIME_CANAL_TIER_POLICY, startAnswer } from './policy.js';

/** Tiers the look may run on: every tier, or the ones named in ?lookTiers=low,medium. */
export function animeCanalTiers(params) {
  const all = Object.keys(ANIME_CANAL_TIER_POLICY);
  const wanted = params?.get?.('lookTiers');
  return wanted ? all.filter(name => wanted.split(',').includes(name)) : all;
}

/** Resolves with true once the world is open and the look is wanted, and with false when the world failed or was left. */
export function worldOpened({ app, loading, wanted = () => true, signal }) {
  return new Promise(resolve => {
    const end = answer => {
      app.off('update', look);
      app.off('destroy', leave);
      signal?.removeEventListener('abort', leave);
      resolve(answer);
    };
    const leave = () => end(false);
    function look() {
      const answer = startAnswer(loading());
      if (answer === 'never') end(false);
      else if (answer === 'go' && wanted()) end(true);
    }
    app.on('update', look);
    app.on('destroy', leave);
    signal?.addEventListener('abort', leave, { once: true });
    if (signal?.aborted) leave();
  });
}

/**
 * Called by main.js only when the look is switched on. Until the world is open
 * this waits and does nothing else; then the look is downloaded and made beside
 * the running world. Resolves with null when that never happens, also when the
 * engine could not be `prepared` for hills before its first picture.
 */
export async function startAnimeCanal({
  app, graphics, player, params, prepared = true, retirePreparation = () => {}, loading = () => getWorldLoading()?.status(), signal = globalThis.__INHA_WORLD_BOOT_RECOVERY__?.signal, load = () => import('./runtime.js'), ...parts
}) {
  const tiers = animeCanalTiers(params), getGraphicsTier = () => graphics.tier, spent = {};
  let look = null, requested = true, stage = 'waiting for the world';
  const wanted = () => requested && tiers.includes(getGraphicsTier());
  globalThis.__INHAGAME_ANIME_CANAL__ = Object.freeze({
    get lift() { return look?.lift ?? null; },
    setEnabled(value) { requested = value === true; look?.setEnabled(requested); return requested; },
    status() { const now = look?.status(); return Object.freeze({ requested, running: false, tier: getGraphicsTier(), ...now, stage: now?.failed ? 'failed' : stage, spent: { ...spent } }); }
  });
  try {
    if (!prepared) { stage = 'not prepared in time'; return null; }
    if (!await worldOpened({ app, loading, wanted, signal })) { stage = 'not started'; retirePreparation(); return null; }
    stage = 'loading';
    const { createAnimeCanal } = await load();
    stage = 'making';
    look = await createAnimeCanal({ app, ...parts, tiers, spent, getGraphicsTier, wanted, getPlayerPosition: () => player.getLocalPosition() });
    stage = look ? 'made' : 'not started';
    look?.setEnabled(requested);
    if (!look) retirePreparation();
    return look;
  } catch (error) { stage = 'failed'; retirePreparation(); throw error; }
}
