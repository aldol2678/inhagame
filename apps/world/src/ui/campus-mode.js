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

export function updateCampusEntry(doc, mode) {
  const { dataset } = doc.documentElement;
  const world = doc.getElementById('world-lobby');
  if (mode === 'classic') delete dataset.campusEntry;
  else dataset.campusEntry = world ? 'lobby' : 'home';

  const requested = new URLSearchParams(doc.location?.search).get('campusWalk');
  if (mode !== 'classic' && campusWalkEnabled(requested, dataset.campusWalkDefault)) dataset.campusWalk = '1';
  else delete dataset.campusWalk;
  const params = new URLSearchParams();
  if (mode !== dataset.campusDefault || (requested === '1' && !world)) params.set('campusUi', mode);
  if (requested === '0' || requested === '1') params.set('campusWalk', requested);
  const query = params.size ? '?' + params : '';
  if (world) {
    for (const link of doc.querySelectorAll('.world-lobby-menu-link[href="/"],.world-lobby-menu-link[href^="/?campusUi="],.world-lobby-menu-link[href^="/?campusWalk="],.campus-topbar .return-home')) {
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
