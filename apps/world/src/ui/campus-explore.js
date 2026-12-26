import { landmark, distanceLabel } from './campus-places.js';
import { formatGuidanceDistance } from '../navigation/navigation-state.js';

// The order is editorial. Eligibility, names, markers and approach points
// are resolved from the current campus each time, never from saved positions.
const ideas = new Map([
  ['poi.building-5', '건물 산책'],
  ['poi.main-hall', '사진 한 장'],
  ['poi.main-gate', '정문으로']
]);

export function publicCampusPlace(poi) {
  return Boolean(poi?.poiId && poi.validPosition && poi.visible && Number.isFinite(poi.x) &&
    Number.isFinite(poi.z) && poi.presentation === 'NORMAL' && poi.surfaces?.includes('FULL_MAP'));
}

export function walkingPath(guide, position, target) {
  if (!target || target.mapSourceId !== 'campus' || !Number.isFinite(position?.x) ||
      !Number.isFinite(position.z) ||
      Math.hypot(position.x-target.approach.x,position.z-target.approach.z) <= target.arrivalRadius) return null;
  const path = guide.solver.solve(position, target.approach);
  return path?.ok && path.mode === 'NETWORK' && Number.isFinite(path.distance) && path.distance > 0 &&
    path.points?.length >= 2 && path.points.every(p=>Number.isFinite(p.x) && Number.isFinite(p.z)) ? path : null;
}

export function exploreChoices({ source, guide, position, current }) {
  const choices = [];
  if (!source || !guide || !Number.isFinite(position?.x) || !Number.isFinite(position.z)) return choices;
  for (const [id, theme] of ideas) {
    if (current?.poiId === id) continue;
    try {
      const poi = source.poiRegistry().get(id);
      if (poi?.poiId !== id || !publicCampusPlace(poi)) continue;
      const target = guide.poiTarget(poi, 'campus');
      if (target?.poiId !== id) continue;
      const path = walkingPath(guide,position,target);
      if (!path) continue;
      const place = landmark(id);
      if (!place?.image) continue;
      choices.push({id, theme, target, path, markerX: poi.x, markerZ: poi.z, image: place.image,
        name: poi.title + (id === 'poi.main-gate' ? '' : ' 앞'),
        direct: distanceLabel(poi, position), distance: formatGuidanceDistance(path.distance)});
    } catch { /* A missing landmark must not block the other choices or the phone. */ }
  }
  return choices;
}

// Memory only. Do not infer a completed walk from a proximity check, a quest
// stage, opening a postcard, or a navigation timer expiring.
export function createCampusExplore({ navigation, account, space, enabled, busy, position,
  source, guide, quests, signedIn, nextPending, shortcut }) {
  let finished = null;
  const clear = () => { finished = null; };
  function valid() {
    if (finished && account() !== finished.user) clear();
    if (!finished || !enabled() || space() !== 'campus' || busy() || nextPending()) return false;
    const q = quests.snapshot;
    if (!q || q.loading || signedIn() !== Boolean(q.signedIn) ||
        ['LOADING','RETRY','UNAVAILABLE'].includes(q.main2StatusState)) return false;
    const route = navigation.getSnapshot();
    if (route.status === 'ARRIVED' || (route.active && route.destination?.mapSourceId !== 'campus')) return false;
    return route.active || !shortcut();
  }
  function browse() {
    if (!valid()) return null;
    const current = navigation.destination, map = source(), provider = guide(), origin = position();
    const choices = exploreChoices({source: map, guide: provider, position: origin, current});
    return choices.length ? {current, map, provider, choices, x: origin.x, z: origin.z, session: finished} : null;
  }
  function matches(list) {
    if (!list || !valid() || finished !== list.session || navigation.destination !== list.current ||
        source() !== list.map || guide() !== list.provider) return false;
    const p = position();
    return Boolean(p) && Math.hypot(list.x - p.x, list.z - p.z) < 1;
  }
  function confirm(list, choice, replacing) {
    if (!matches(list) || !list.choices.includes(choice) || Boolean(list.current) !== replacing) return false;
    const next = browse()?.choices.find(c => c.id === choice.id);
    if (!next || !matches(list) || next.target.id !== choice.target.id ||
        next.target.approach.x !== choice.target.approach.x || next.target.approach.z !== choice.target.approach.z ||
        next.markerX !== choice.markerX || next.markerZ !== choice.markerZ ||
        next.name !== choice.name || next.distance !== choice.distance) return false;
    // Same event as the Full Map. No quest, reward or auto-move API here.
    const result = navigation.setDestination(next.target,
      {position: position(), spaceId: 'campus', requireNetwork: true});
    return result.status === 'GUIDING' && result.destination?.id === next.target.id &&
      result.destination !== list.current;
  }
  return {
    browse, confirm, matches, clear,
    finish() {
      if (enabled() && space() === 'campus' && !navigation.destination) finished = {user: account()};
    },
    watch(fn) {
      const notify = () => { if (finished) fn(); };
      const offRoute = navigation.onChange(notify), offQuest = quests.onChange(notify);
      return () => { offRoute(); offQuest(); };
    }
  };
}
