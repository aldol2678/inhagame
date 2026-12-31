import { publicCampusPlace } from './campus-explore.js';

// Only these public labels can be typeset on the card. Never use the navigation
// title, an account name, a photo, or any other caller-provided text.
const places = new Map([
  ['poi.main-hall', '본관'], ['poi.inkyung-pond', '인경호'],
  ['poi.building-5', '5호관 앞'], ['poi.main-gate', '정문']
]);
export const journalName = id => places.get(id);

export function verifiedArrival(route, ctx) {
  const d = route.destination;
  if (!places.has(d?.poiId) || !route.active || route.status !== 'ARRIVED' ||
      d.id !== 'poi:' + d.poiId || d.source !== 'POI' || d.mapSourceId !== 'campus' ||
      route.currentSpaceId !== 'campus' || ctx.space() !== 'campus' || !ctx.enabled() ||
      !Number.isFinite(route.directDistance) || route.directDistance < 0 ||
      !Number.isFinite(d.arrivalRadius) || d.arrivalRadius <= 0 || route.directDistance > d.arrivalRadius) return false;
  const poi = ctx.source()?.poiRegistry()?.get(d.poiId);
  if (poi?.poiId !== d.poiId || !publicCampusPlace(poi)) return false;
  const target = ctx.guide()?.poiTarget(poi, 'campus'), p = ctx.position();
  return target?.poiId === d.poiId && target.id === d.id && target.mapSourceId === 'campus' &&
    target.arrivalRadius === d.arrivalRadius && target.approach.x === d.approach?.x &&
    target.approach.z === d.approach?.z && p &&
    Math.hypot(p.x - target.approach.x, p.z - target.approach.z) <= d.arrivalRadius;
}

// The array identity doubles as a revocation token for asynchronous downloads.
// A new account must start its own guidance, even if the old route is still live.
export function createWalkJournal(ctx) {
  let owner, pending, visits;
  function clear() {
    owner = ctx.account();
    pending = null;
    visits = Object.freeze([]);
  }
  function read() {
    if (owner !== ctx.account()) clear();
    return visits;
  }
  clear();
  const off = ctx.navigation.onChange((route, event) => {
    read();
    if (event === 'destination' || event === 'destination-reset') {
      pending = ctx.enabled() && ctx.space() === 'campus' ? route.destination : null;
      return;
    }
    if (event !== 'arrived' || !pending || pending !== route.destination) return;
    pending = null;
    if (ctx.navigation.destination !== route.destination || visits.includes(route.destination.poiId)) return;
    try {
      if (verifiedArrival(route, ctx)) visits = Object.freeze([...visits, route.destination.poiId]);
    } catch { /* Missing map data must not interrupt navigation or the arrival cue. */ }
  });
  return {read, clear, destroy() { off(); clear(); }};
}
