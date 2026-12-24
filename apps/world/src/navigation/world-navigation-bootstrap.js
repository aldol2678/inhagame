// Composition boundary: create the existing regional guide providers + HUD.
// No player movement, quest state, persistence, world registry mutation or listeners.
import { CAMPUS_NAV_SPACE, createCampusNavigation as makeCampusNavigation } from "./campus-navigation.js";
import { createNavigationState as makeNavigationState } from "./navigation-state.js";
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
  return {
    navigation, campusNavigation, biryongNavigation, navigationHud, navigationProviderFor,
    // A look of the campus may bring a guide who knows its streets. Destination, HUD and solver state stay as they are.
    setCampusNavigation: next => { campusNavigation = next; }
  };
}
