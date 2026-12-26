// Only the comparison links participate. No cookie, storage or account changes.
const mode = new URLSearchParams(location.search).get('campusUi');
if (mode === 'hud' || mode === 'phone') {
  const world = document.getElementById('world-lobby');
  document.documentElement.dataset.campusEntry = world ? 'lobby' : 'home';
  const sheet = document.createElement('link');
  sheet.rel = 'stylesheet';
  sheet.href = '/src/ui/campus-entry.css?v=15';
  document.head.append(sheet);
  if (world) {
    for (const a of document.querySelectorAll('.world-lobby-menu-link[href="/"],.campus-topbar .return-home')) {
      a.href = '/?campusUi=' + mode;
    }
  } else {
    for (const a of document.querySelectorAll('a[href="/campus/"],a[href="/campus/?lobby=1"]')) {
      a.href = '/campus/?campusUi=' + mode + '&lobby=1';
    }
  }
}
