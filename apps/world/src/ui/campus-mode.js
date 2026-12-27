// The public hub and campus choose the same default at build time.
// An explicit mode stays in the URL, outside the player's account and save.
export const MODES = [['classic', '기존'], ['hud', '산책 HUD'], ['phone', '인하폰']];

export function campusUiMode(search, defaultMode) {
  const requested = new URLSearchParams(search).get('campusUi');
  if (MODES.some(([key]) => key === requested)) return requested;
  return defaultMode === 'phone' ? 'phone' : null;
}

// Keep the rollout independent from the selected screen. Classic can switch
// to the phone without reloading, and an explicit 0 survives the hub round trip.
export function campusWalkEnabled(requested, defaultWalk) {
  return requested === '1' || (requested !== '0' && defaultWalk === '1');
}

const walkOptions = ['campusExplore', 'campusFind', 'campusJournal'];

export function campusWalkSettings(params, defaultWalk) {
  const enabled = key => campusWalkEnabled(params.get(key), defaultWalk);
  const walk = enabled('campusWalk');
  return {
    walk,
    explore: walk && enabled('campusExplore'),
    find: walk && enabled('campusFind'),
    journal: walk && enabled('campusJournal')
  };
}

export function updateCampusEntry(doc, mode) {
  const { dataset } = doc.documentElement;
  const world = doc.getElementById('world-lobby');
  if (mode === 'classic') delete dataset.campusEntry;
  else dataset.campusEntry = world ? 'lobby' : 'home';

  const search = new URLSearchParams(doc.location?.search);
  const requested = search.get('campusWalk');
  if (mode !== 'classic' && campusWalkEnabled(requested, dataset.campusWalkDefault)) dataset.campusWalk = '1';
  else delete dataset.campusWalk;
  const params = new URLSearchParams();
  if (mode !== dataset.campusDefault || (requested === '1' && !world)) params.set('campusUi', mode);
  for (const key of ['campusWalk', ...walkOptions]) {
    const value = search.get(key);
    if (value === '0' || value === '1') params.set(key, value);
  }
  const query = params.size ? '?' + params : '';
  if (world) {
    for (const link of doc.querySelectorAll('.world-lobby-menu-link[href="/"],.world-lobby-menu-link[href^="/?campus"],.campus-topbar .return-home')) {
      link.href = '/' + query;
    }
  } else if (query) {
    for (const link of doc.querySelectorAll('a[href="/campus/"],a[href="/campus/?lobby=1"]')) {
      const url = new URL(link.href);
      for (const [key, value] of params) url.searchParams.set(key, value);
      link.href = url.pathname + url.search;
    }
  }
}
