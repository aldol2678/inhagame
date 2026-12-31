// The walk preview borrows the existing route, quest, and movement controllers.
// Its buttons carry no quest progress, saved location, or movement intent.
export function walkShortcut({ route, move, quests, signedIn, atGate, firstTour, findPlace }) {
  if (route?.active) {
    const target = route.destination;
    if (target?.mapSourceId !== 'campus' || route.status === 'ARRIVED') return null;
    const paused = move?.status === 'PAUSED' && move.destinationId === target.id;
    return { kind:'return', id:target.id, name:target.title,
      label:paused ? '자동이동 일시정지 중' : '길 안내 중' };
  }
  if (!quests || quests.loading) return null;
  if (quests.signedIn) {
    const tracked = quests.quests.find(q => q.questId === quests.trackedQuestId);
    if (!tracked || !['ACTIVE','AVAILABLE'].includes(tracked.state)) return null;
    const id = tracked.currentObjective?.navigationTarget;
    const place = id && findPlace(id);
    return place?.validPosition ? { kind:'quest', id, name:place.title, label:'추적 중인 퀘스트' } : null;
  }
  if (signedIn || !firstTour || !atGate) return null;
  const hall = findPlace('poi.main-hall');
  return hall?.validPosition ? { kind:'tour', id:'poi.main-hall', name:hall.title, label:'첫 캠퍼스 산책' } : null;
}

export function walkAction(route, move, allowed) {
  if (!route?.active || route.destination?.mapSourceId !== 'campus' ||
      route.currentSpaceId !== 'campus' || !route.destination.id) return '';
  const moving = move?.active, paused = move?.status === 'PAUSED';
  if ((moving || paused) && move.destinationId !== route.destination.id) return '';
  if (route.status === 'PAUSED' && route.pauseReason === 'ROUTE_UNAVAILABLE') return 'retry';
  if (route.status !== 'GUIDING' || !move) return '';
  if (moving) return 'pause';
  if (!allowed || !route.nextWaypoint) return '';
  return paused ? 'resume' : 'start';
}

const actions = {
  start:['자동이동', '자동이동 시작'],
  pause:['일시정지', '자동이동 일시정지'],
  resume:['재개', '자동이동 재개'],
  retry:['다시 찾기', '현재 위치에서 경로 다시 찾기']
};

export function createWalkHud({ doc, navigation, autoMove, canMove, canAct, start, retry }) {
  const root = doc.getElementById('nav-guidance');
  const old = doc.getElementById('auto-move-hud');
  const stop = doc.getElementById('nav-guidance-cancel');
  if (!root || !old || !stop || !navigation || !autoMove) return null;
  const move = doc.createElement('button');
  move.type = 'button';
  move.id = 'campus-walk-action';
  move.hidden = true;
  stop.before(move);
  let visible = '', targetId = null, held = null;
  const current = route => doc.documentElement.dataset.campusWalk === '1' && !root.hidden
    ? walkAction(route, autoMove.snapshot(), canMove()) : '';

  function sync() {
    const route = navigation.getSnapshot();
    const action = current(route);
    const id = route.destination?.id;
    if (held && (held.id !== id || held.action !== action)) held.cancelled = true;
    if (visible === action && targetId === id) return;
    targetId = id;
    visible = action;
    move.hidden = !action;
    // Leave the independent HUD intact on a different destination or in classic mode.
    old.toggleAttribute('data-walk-joined', Boolean(action));
    if (!action) {
      delete root.dataset.walkAction;
      return;
    }
    root.dataset.walkAction = action;
    move.textContent = actions[action][0];
    move.setAttribute('aria-label',actions[action][1]);
    move.title = route.destination.title + ' · ' + actions[action][1];
  }

  move.addEventListener('pointerdown', () => { held = { id:targetId, action:visible }; });
  // Mouse-only activation (including iOS WebDriver) may omit pointerdown.
  // A compatibility mousedown must never replace an earlier pointer snapshot.
  move.addEventListener('mousedown', e => {
    if (e.button === 0 && !held) held = { id:targetId, action:visible };
  });
  move.addEventListener('pointercancel', () => { if (held) held.cancelled = true; });
  move.addEventListener('click', event => {
    event.stopPropagation();
    const press = held;
    held = null;
    const route = navigation.getSnapshot();
    if (!canAct() || !visible || visible !== current(route) || targetId !== route.destination?.id ||
        (event.detail && (!press || press.cancelled))) { sync(); return; }
    // Pause and resume stay on the existing path, including recomputation and eligibility checks.
    if (visible === 'pause') doc.getElementById('auto-move-cancel').click();
    else if (visible === 'resume') doc.getElementById('auto-move-resume').click();
    else if (visible === 'retry') retry(route.destination);
    else start(route);
    sync();
  });
  return { sync };
}
