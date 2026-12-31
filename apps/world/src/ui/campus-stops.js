// An arrival is a navigation event. Passing a landmark or opening a map is never enough.
import { landmark } from './campus-places.js';
import { INPUT_FOCUS_POLICY } from '../input/input-focus-manager.js';

const HALL = 'poi.main-hall', LAKE = 'poi.inkyung-pond';
const OWNER = 'campus-postcard';
export function arrivalPlace(route) {
  const d = route?.destination;
  if (route?.status !== 'ARRIVED' || !route.active || route.currentSpaceId !== 'campus' ||
      d?.mapSourceId !== 'campus' || ![HALL, LAKE].includes(d.poiId) || d.id !== 'poi:' + d.poiId ||
      !(d.arrivalRadius > 0) || !Number.isFinite(route.directDistance) || route.directDistance < 0 ||
      route.directDistance > d.arrivalRadius) return null;
  return { ...landmark(d.poiId), next: d.poiId === HALL ? LAKE : null };
}

// Never replay a saved route. Compare the original destination object, even on a reset to the same POI.
export function returnGuard({ navigation, account, space, enabled }) {
  const target = navigation?.destination, user = account(), where = space();
  return () => enabled() && account() === user && where === space() && target === navigation?.destination;
}

export function bindWalkFocus({ doc, inputFocus, enabled, pause }) {
  // InputFocusRuntime releases both movement and camera input. Only the movement
  // controller may resume, through a new explicit action on the current destination.
  return inputFocus.subscribe(state => {
    const covered = enabled() && !state.worldAction;
    doc.documentElement.toggleAttribute('data-walk-covered', covered);
    if (covered && state.topOwners.some(id => id === 'photo-mode' || id === 'chat' ||
        id === OWNER || id.endsWith('-dialogue'))) pause();
  }, { emitCurrent: true });
}

export function createCampusStops({ doc, navigation, inputFocus, enabled, account, space, position,
  busy, primary, findTarget, guide, camera, warn, lakeWalk, onLakeFinish, clock = () => performance.now() }) {
  if (!navigation) return null;
  const make = (tag, cls, text) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (tag === 'button') el.type = 'button';
    if (text) el.textContent = text;
    return el;
  };
  const cue = make('section', 'walk-arrival');
  cue.id = 'campus-arrival';
  cue.hidden = true;
  const reveal = make('button', 'walk-reveal');
  const thumb = make('img', 'walk-thumb');
  thumb.alt = '';
  const caption = make('span', 'walk-caption');
  reveal.append(thumb, caption);
  const dismiss = make('button', 'walk-dismiss', '×');
  dismiss.setAttribute('aria-label', '도착 안내 닫기');
  cue.append(reveal, dismiss);
  doc.body.append(cue);
  let offer = null, modal = null, claim = null, previous = null, pressed = null;

  function clear() {
    const dialog = modal, token = claim;
    offer = modal = claim = pressed = null;
    cue.hidden = true;
    if (dialog) {
      dialog.close();
      dialog.remove();
    }
    if (token) inputFocus.release(token);
  }
  function current() {
    if (!offer || !enabled() || space() !== 'campus' || busy() || offer.account !== account()) return false;
    // The original guidance auto-dismisses after four seconds. A new route always supersedes it.
    const dest = navigation.destination;
    if (dest && dest !== offer.target) return false;
    const p = position(), {approach: a, arrivalRadius} = offer.target;
    return Math.hypot(p.x - a.x, p.z - a.z) <= arrivalRadius + 4;
  }
  function sync() {
    if (!offer) return;
    if (!current() || (!modal && clock() >= offer.until)) { clear(); return; }
    if (modal) {
      const owners = inputFocus.snapshot().topOwners;
      if (owners.length !== 1 || owners[0] !== OWNER) clear();
      return;
    }
    const hidden = !inputFocus.can('WORLD_ACTION') || (clock() < offer.after && primary());
    if (cue.hidden !== hidden) cue.hidden = hidden;
    if (hidden) pressed = null;
  }
  function changed(route, event) {
    if (event === 'arrived-dismiss') return;
    if (event !== 'arrived') {
      if (offer && route.destination !== offer.target) clear();
      return;
    }
    if (previous === route.destination || !enabled()) return;
    previous = route.destination;
    clear();
    const place = arrivalPlace(route);
    if (!place || !findTarget(route.destination.poiId)) return;
    const now = clock();
    offer = { target: route.destination, account: account(), place, after: now + 1800, until: now + 20000 };
    thumb.src = place.image;
    caption.replaceChildren(make('strong', '', place.name + ' 도착'), make('small', '', lakeWalk?.ready(route.destination) ? '공강 한 컷 →' : '엽서 보기 →'));
    sync();
  }
  function show() {
    if (!current() || modal || cue.hidden || !inputFocus.can('WORLD_ACTION')) return;
    if (lakeWalk?.ready(offer.target)) {
      clear();
      lakeWalk.start();
      return;
    }
    const { place } = offer;
    const dialog = modal = make('dialog', 'walk-postcard');
    dialog.setAttribute('aria-labelledby', 'walk-place-name');
    const title = make('h2', '', place.name);
    title.id = 'walk-place-name';
    const image = make('img', 'walk-scene');
    image.src = place.image;
    image.alt = place.name + ' 전경';
    const copy = make('div', 'walk-copy');
    const close = make('button', 'walk-dismiss', '×');
    close.setAttribute('aria-label', '엽서 닫기');
    close.autofocus = true;
    const actions = make('div', 'walk-options');
    const photo = make('button', 'walk-camera', '사진 찍기');
    const next = make('button', 'walk-next', place.next ? '인경호 길 안내' : '산책 마치기');
    actions.append(photo);
    if (!place.next || findTarget(place.next)) actions.append(next);
    copy.append(make('span', 'walk-stamp', '인하월드  /  캠퍼스 산책'), title, make('p', '', place.note), actions);
    dialog.append(image, copy, close);
    const finish = action => {
      if (modal !== dialog) return;
      const valid = dialog.open && current() && inputFocus.snapshot().topOwners.length === 1 &&
        inputFocus.snapshot().topOwners[0] === OWNER;
      const pending = offer;
      clear();
      if (!valid || !inputFocus.can('WORLD_ACTION') || space() !== 'campus' ||
          account() !== pending.account || busy() || !enabled()) return;
      if (navigation.destination && navigation.destination !== pending.target) return;
      if (action === 'camera') {
        if (!camera()) warn('지금은 사진을 찍을 수 없어요. 잠시 뒤 카메라를 열어 주세요.');
      } else if (action === 'next' && place.next) {
        const target = findTarget(place.next);
        if (!target || !guide(target)) warn('인경호 길을 찾지 못했어요. 지도에서 다시 확인해 주세요.');
      } else if (action === 'next' && pending.target.poiId === LAKE) {
        // The four-second navigation banner may already have expired while the
        // player was reading. Only the explicit Finish button unlocks the list.
        if (navigation.destination === pending.target) navigation.clearDestination('walk-finish');
        if (!navigation.destination && account() === pending.account) onLakeFinish?.();
      }
    };
    dialog.addEventListener('cancel', e => { e.preventDefault(); finish(); });
    dialog.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); finish(); }
    });
    close.addEventListener('click', () => finish());
    photo.addEventListener('click', () => finish('camera'));
    next.addEventListener('click', () => finish('next'));
    doc.body.append(dialog);
    cue.hidden = true;
    claim = inputFocus.claim(OWNER, INPUT_FOCUS_POLICY.BLOCKING_UI);
    try { dialog.showModal(); } catch { clear(); }
  }
  for (const button of [reveal, dismiss]) {
    // Only fall back to mouse events when no pointer sequence was seen.
    let pointer = false;
    button.addEventListener('pointerdown', e => { e.stopPropagation(); pointer = true; pressed = offer; });
    button.addEventListener('mousedown', e => {
      if (e.button === 0 && !pointer) pressed = offer;
    });
    button.addEventListener('pointercancel', () => { pressed = null; });
    button.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
    });
    button.addEventListener('click', e => {
      e.stopPropagation();
      pointer = false;
      const valid = !e.detail || pressed === offer;
      pressed = null;
      if (!valid || cue.hidden) return;
      if (button === reveal) show();
      else clear();
    });
  }
  const unsubscribe = navigation.onChange(changed);
  doc.defaultView.addEventListener('pagehide', clear);
  return { sync, destroy() {
    unsubscribe();
    doc.defaultView.removeEventListener('pagehide', clear);
    clear();
    cue.remove();
  } };
}
