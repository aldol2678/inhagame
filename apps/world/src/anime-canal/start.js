import { getWorldLoading } from '../lobby/lobby-loading.js';
import { ANIME_CANAL_TIER_POLICY, isCovered, startAnswer } from './policy.js';

const PICTURES = 3;                      // of the whole look, drawn before the loading screen goes
const LOADED = .1, MADE = .9;            // how much of the way is behind the look when it has its files, and when it is made

/** Tiers the look may run on: every tier, or the ones named in ?lookTiers=low,medium. */
export function animeCanalTiers(params) {
  const all = Object.keys(ANIME_CANAL_TIER_POLICY);
  const wanted = params?.get?.('lookTiers');
  return wanted ? all.filter(name => wanted.split(',').includes(name)) : all;
}

/**
 * Resolves with true once the look may start and is wanted, and with false when
 * the world failed or was left. `unwanted` hears when only the wish is missing.
 */
export function worldOpened({ app, loading, wanted = () => true, unwanted = () => {}, signal }) {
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
      else if (answer === 'go') { if (wanted()) end(true); else unwanted(); }
    }
    app.on('update', look);
    app.on('destroy', leave);
    signal?.addEventListener('abort', leave, { once: true });
    if (signal?.aborted) leave();
  });
}

/** Nothing is drawn in frames that are `hidden()`; that time goes into the look. Gives back what ends this. */
function skipPictures(app, hidden) {
  let kept = null;
  const skip = () => { if (hidden()) { kept = [app.autoRender, app.renderNextFrame]; app.autoRender = app.renderNextFrame = false; } };
  const putBack = () => { if (kept) [app.autoRender, app.renderNextFrame] = kept; kept = null; };
  app.on('framerender', skip);
  app.on('frameend', putBack);
  return () => { app.off('framerender', skip); app.off('frameend', putBack); putBack(); };
}

/** Resolves once what the visit begins with was drawn a few times, or once nobody waits for it any more. */
function drawn({ app, covered, ready }) {
  return new Promise(resolve => {
    let left = PICTURES;
    const end = () => { app.off('postrender', count); app.off('destroy', end); resolve(); };
    const count = () => { if (!covered() || (ready() && --left <= 0)) end(); };
    app.on('postrender', count);
    app.on('destroy', end);
  });
}

/**
 * Called by main.js only when the look is switched on. Until the world has its
 * first complete picture this waits and does nothing else; then the look is
 * downloaded and made. While the loading screen covers the campus and waits for
 * it, the look tells it by `advance` how far it is, and this resolves with the
 * look when it stands there whole; otherwise the look is made beside the running
 * world. Resolves with null when it never comes, also when the engine could not
 * be `prepared` for hills before its first picture.
 */
export async function startAnimeCanal({
  app, graphics, player, params, prepared = true, isOutdoors = () => true, retirePreparation = () => {}, loading = () => getWorldLoading()?.status(), advance = part => getWorldLoading()?.advance(part),
  signal = globalThis.__INHA_WORLD_BOOT_RECOVERY__?.signal, load = () => import('./runtime.js'), ...parts
}) {
  const tiers = animeCanalTiers(params), getGraphicsTier = () => graphics.tier, spent = {};
  let look = null, requested = true, stage = 'waiting for the world', drawAgain = () => {};
  const wanted = () => requested && tiers.includes(getGraphicsTier()), covered = () => isCovered(loading()), noNeedToWait = () => advance(1);
  // Whether the visit can begin with the picture there is now: the whole look, or today's campus where the look does not show.
  const ready = () => {
    if (!look) return false;
    const { running, failed, entered, entrances } = look.status();
    if (entrances) advance(MADE + (1 - MADE) * .9 * entered / entrances);
    return Boolean(running || failed) || !wanted() || !isOutdoors();
  };
  globalThis.__INHAGAME_ANIME_CANAL__ = Object.freeze({
    get lift() { return look?.lift ?? null; },
    setEnabled(value) { requested = value === true; look?.setEnabled(requested); return requested; },
    status() { const now = look?.status(); return Object.freeze({ requested, running: false, tier: getGraphicsTier(), ...now, stage: now?.failed ? 'failed' : stage, spent: { ...spent } }); }
  });
  try {
    if (!prepared) { stage = 'not prepared in time'; return null; }
    if (!await worldOpened({ app, loading, wanted, unwanted: noNeedToWait, signal })) { stage = 'not started'; retirePreparation(); return null; }
    if (!isOutdoors()) noNeedToWait();
    drawAgain = skipPictures(app, () => covered() && !ready());
    stage = 'loading';
    const { createAnimeCanal } = await load();
    advance(LOADED);
    stage = 'making';
    look = await createAnimeCanal({
      app, isOutdoors, ...parts, tiers, spent, getGraphicsTier, wanted, covered, tell: part => advance(LOADED + (MADE - LOADED) * part), getPlayerPosition: () => player.getLocalPosition(), setPlayerPosition: (...at) => player.setLocalPosition(...at)
    });
    stage = look ? 'made' : 'not started';
    look?.setEnabled(requested);
    if (!look) retirePreparation();
    else if (covered()) await drawn({ app, covered, ready });
    return look;
  } catch (error) { stage = 'failed'; retirePreparation(); throw error; } finally { drawAgain(); }
}
