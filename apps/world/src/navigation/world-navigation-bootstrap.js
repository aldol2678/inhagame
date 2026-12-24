// Composition boundary: create the existing regional guide providers + HUD.
// No player movement, quest state, persistence, world registry mutation or listeners.
import { CAMPUS_MAP_POINT_MAX_SNAP, CAMPUS_NAV_SPACE, createCampusNavigation as makeCampusNavigation } from "./campus-navigation.js";
import { NAV_DESTINATION_SOURCE, NAV_STATUS, createNavigationState as makeNavigationState } from "./navigation-state.js";
import { createNavigationHud as makeNavigationHud } from "./navigation-hud.js";
import { createBiryongNavigation as makeBiryongNavigation } from "../biryong/biryong-navigation.js";
import { WORLD_REGION_ID } from "../regions/world-region-registry.js";

export function createWorldNavigation({
  navigationSpaceId,
  getElement,
  createCampusNavigation = makeCampusNavigation,
  createBiryongNavigation = makeBiryongNavigation,
  createNavigationState = makeNavigationState,
  createNavigationHud = makeNavigationHud,
  warn = (...args) => console.warn(...args)
}) {
  let navigation = null;
  let campusNavigation = null;
  let biryongNavigation = null;
  let navigationHud = null;
  const navigationProviderFor = spaceId => spaceId === CAMPUS_NAV_SPACE ? campusNavigation
    : spaceId === WORLD_REGION_ID.BIRYONG_REALM ? biryongNavigation : null;
  try {
    campusNavigation = createCampusNavigation();
    try { biryongNavigation = createBiryongNavigation(); }
    catch (error) { warn("Biryong guidance unavailable; Campus navigation retained:", error); }
    navigation = createNavigationState({
      solver: {
        solve: (from, to) => navigationProviderFor(navigationSpaceId())?.solver.solve(from, to)
          ?? { ok: false, reason: "SPACE_UNAVAILABLE", points: [] },
        segmentSafe: (from, to) => navigationProviderFor(navigationSpaceId())?.segmentSafe?.(from, to) ?? true
      },
      guidanceSpaceId: CAMPUS_NAV_SPACE
    });
    navigationHud = createNavigationHud({
      root: getElement("nav-guidance"),
      arrow: getElement("nav-guidance-arrow"),
      title: getElement("nav-guidance-title"),
      detail: getElement("nav-guidance-detail"),
      cancelButton: getElement("nav-guidance-cancel"),
      announcer: getElement("nav-guidance-announcer"),
      onCancel: () => navigation?.clearDestination("cancel")
    });
  } catch (error) {
    warn("INHAGAME Campus navigation unavailable; maps continue without routes:", error);
    navigation = null;
    navigationHud = null;
  }
  // Where a goal lies for the guide of the campus now. A place of the maps that stands elsewhere takes the goal along.
  // A spot picked on the map may have got a house on it: then the way ends on the street beside.
  function goalNow(goal, mapBefore, mapNow) {
    if (!campusNavigation) return null;
    if (goal.source === NAV_DESTINATION_SOURCE.MAP_POINT) {
      const { target } = campusNavigation.mapPointTarget(goal, CAMPUS_NAV_SPACE);
      if (target) return target;
      const street = campusNavigation.graph.nearestEdgePoint(goal, { maxDistance: CAMPUS_MAP_POINT_MAX_SNAP });
      // A nearest edge alone may not be a supported target in the new look.
      const safe = street && campusNavigation.mapPointTarget(street, CAMPUS_NAV_SPACE).target;
      return safe ? { approach: safe.approach } : null;
    }
    const [was, is] = [mapBefore, mapNow].map(map => map?.poiRegistry().get(goal.poiId));
    return campusNavigation.poiTarget(is && was?.x === goal.x && was.z === goal.z ? is : goal, CAMPUS_NAV_SPACE);
  }
  return {
    navigation, campusNavigation, biryongNavigation, navigationHud, navigationProviderFor,
    // A look of the campus may bring a guide who knows its streets, and maps with places that stand elsewhere in it.
    // Whoever is on the way is led on to the same goal, where it lies now; HUD and auto-move go on with it.
    setCampusNavigation(next, mapBefore = null, mapNow = null) {
      campusNavigation = next;
      const goal = navigation?.destination;
      if (goal?.mapSourceId !== CAMPUS_NAV_SPACE || navigation.status === NAV_STATUS.ARRIVED) return;
      let nextGoal;
      try { nextGoal = goalNow(goal, mapBefore, mapNow); }
      catch (error) { warn("Campus look destination unavailable:", error); }
      // Clear even a paused route when the new guide cannot accept the target.
      // Normal navigation observers cancel active/paused auto-move on clearance.
      if (!nextGoal) { navigation.clearDestination("look-destination-unavailable"); return; }
      navigation.setDestination({ ...goal, ...nextGoal, id: goal.id, title: goal.title }, { spaceId: navigationSpaceId() });
    }
  };
}
