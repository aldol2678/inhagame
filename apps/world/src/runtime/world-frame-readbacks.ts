type Point3 = { x: number; y: number; z: number };
type Place = { id: string } | null | undefined;
type Action = unknown;
type Maybe<T> = T | null | undefined;
type Block = { blocked: boolean };
type PositionGate = { position: Point3; grounded: boolean; mounted: boolean };
type SpaceGate = PositionGate & { space: string; busy: boolean };
type ActionSlot = { set(key: string, action: Action): void; setSuspended(suspended: boolean): void; refresh(): void };
type Update = { update(): void };
type ContextAction = { contextAction(): Action };
type PositionContextAction = { contextAction(pos: Point3): Action };
type PositionGateAction = { contextAction(gate: PositionGate): Action };

export interface WorldContextActionDeps {
  building5Combat: { observe(pos: Point3, options: { placeZoneId: string | null | undefined; grounded: boolean; blocked: boolean }): Action };
  combatRuntime: { snapshot(): { placeZoneId: string | null | undefined }; active: boolean };
  controller: { grounded: boolean; mounted: boolean; getMountContextAction(): Maybe<Record<string, unknown>>; transportAction(): unknown };
  seats: { isSeated: boolean };
  lobbyWorld: { active: boolean };
  lobbyTransition: { active: boolean };
  inputFocus: { can(action: "WORLD_ACTION"): boolean };
  contextActions: ActionSlot;
  accompany: Maybe<Update>;
  npcTest: Maybe<{ observePlace?(id: string | undefined, pos: Point3): void; getContextAction?(): Action }>;
  core15Funnel: Maybe<{ observePlayerEncounter(markers: unknown, pos: Point3): void }>;
  getMapSocialMarkers(): unknown;
  seating: { refreshNearby(): Maybe<{ id?: string; distance?: number }> };
  guestbookInteraction: Maybe<{ observe(pos: Point3, opts: Block): Action; nearby: boolean }>;
  guestbookWorldLabel: { update(state: { visible: boolean; nearby: boolean; available: boolean }): void };
  guestbookPanel: { open: boolean };
  guestbook: { available: boolean };
  toggleSeat(): unknown;
  commissionTrials: Maybe<Update>;
  cookingFeature: Update;
  roomFurnitureFunctions: ContextAction;
  personalRoomEnvironment: ContextAction;
  dormShop: ContextAction;
  backgateTransitPanel: { setOpen(open: boolean, opts: { restoreFocus: boolean }): void };
  backgateTransit: { observe(pos: Point3, state: unknown): Action };
  backgateTransitState(): unknown;
  biryongStationTransit: Maybe<{ observe(pos: Point3, opts: Block & { grounded: boolean }): Action }>;
  biryongRealm: Maybe<{ busy: boolean }>;
  biryongVillageDialogue: Maybe<{ getContextAction(opts: Block): Action }>;
  inkyungDucks: { getContextAction(pos: Point3): Action };
  fishingPanel: Maybe<{ open: boolean; setOpen(open: boolean, spot: unknown): unknown }>;
  fishing: { state: string; available: boolean; probe(): unknown };
  FISHING_CLIENT_STATE: { UNAVAILABLE: string };
  findNearbyFishingSpot(pos: Point3): unknown;
  fishingContextAction(pos: Point3, opts: Block & { available: boolean; onOpen(spot: unknown): unknown }): Action;
  inkyungWaterPath: PositionContextAction;
  biryong: Maybe<{ getContextAction(pos: Point3, opts: Block): Action }>;
  mcmEventRuntime: ContextAction;
  rooms: PositionGateAction & { currentSpace: string; status(): { busy: boolean } };
  MCM_2026_ROOM_ID: string;
  mcmMinigame: ContextAction;
  follow: { active: boolean; stop(reason: string): unknown };
  FOLLOW_CONTEXT_PRIORITY: number;
  FollowStopReason: { EXPLICIT: string };
  jeongseokInterior: PositionGateAction & Update;
  jeongseokScenes: { activeScene(): Maybe<{ update(pos: Point3, dt: number): void }> };
  jeongseok: { contextAction(gate: SpaceGate): Action; npcContextAction(gate: SpaceGate): Action };
  personalRoomInteraction: Maybe<PositionGateAction>;
  friendRoomVisit: Maybe<PositionGateAction>;
  inkyungDailyNpcs: { getContextAction(): Action };
  transportActions: ActionSlot;
  worldActionsSuspended(): boolean;
}

export function updateWorldContextActions(d: WorldContextActionDeps, dt: number, pos: Point3, inside: boolean, inBiryong: boolean, place: Place): void {
  const building5CombatAction = d.building5Combat.observe(pos, {
    placeZoneId: place?.id ?? d.combatRuntime.snapshot().placeZoneId,
    grounded: d.controller.grounded,
    blocked: inside || d.controller.mounted || d.seats.isSeated || d.lobbyWorld.active || d.lobbyTransition.active ||
      !d.inputFocus.can("WORLD_ACTION")
  });
  d.contextActions.set("building5-combat", building5CombatAction);
  d.accompany?.update();
  if (!inside) d.npcTest?.observePlace?.(place?.id, pos);
  if (!inside) d.core15Funnel?.observePlayerEncounter((0, d.getMapSocialMarkers)(), pos);
  // P1 unified interaction contract: dialogue > seated/seat > mount.
  // Keyboard shortcuts remain active, but the mobile-visible label never leaks E/F/M hints.
  const nearbySeat = d.seating.refreshNearby();
  const guestbookAction = d.guestbookInteraction?.observe(pos, { blocked: inside || d.controller.mounted }) ?? null;
  d.guestbookWorldLabel.update({
    visible: !inside && !d.guestbookPanel.open,
    nearby: d.guestbookInteraction?.nearby === true && !d.controller.mounted,
    available: d.guestbook.available
  });
  d.contextActions.set("seat", d.seats.isSeated ? {
    icon: "🧍", label: "일어나기", shortcut: "F", priority: 280, pressed: true,
    trigger: () => (0, d.toggleSeat)()
  } : nearbySeat ? {
    icon: "🪑", targetId: nearbySeat.id, label: "앉기", shortcut: "F", priority: 260, distance: nearbySeat.distance ?? 0,
    pressed: false, trigger: () => (0, d.toggleSeat)()
  } : null);
  d.contextActions.set("guestbook", guestbookAction);
  d.commissionTrials?.update();
  d.cookingFeature.update();
  d.contextActions.set("room-furniture", d.roomFurnitureFunctions.contextAction());
  d.contextActions.set("personal-room-environment", d.personalRoomEnvironment.contextAction());
  d.contextActions.set("dorm-furniture-shop", d.dormShop.contextAction());
  if (inside || d.controller.mounted) d.backgateTransitPanel.setOpen(false, { restoreFocus: false });
  d.contextActions.set("backgate-transit", inBiryong ? null : d.backgateTransit.observe(pos, (0, d.backgateTransitState)()));
  d.contextActions.set("biryong-station-transit", inBiryong
    ? d.biryongStationTransit?.observe(pos, {
      grounded: d.controller.grounded,
      blocked: d.biryongRealm!.busy || d.controller.mounted || d.seats.isSeated || !d.inputFocus.can("WORLD_ACTION")
    }) ?? null
    : null);
  d.contextActions.set("biryong-npc", inBiryong
    ? d.biryongVillageDialogue?.getContextAction({
      blocked: d.biryongRealm!.busy || d.controller.mounted || d.seats.isSeated ||
        d.combatRuntime.active || !d.inputFocus.can("WORLD_ACTION")
    }) ?? null
    : null);
  d.contextActions.set("inkyung-duck", inside ? null : d.inkyungDucks.getContextAction(pos));
  const fishingBlocked = inside || d.controller.mounted || d.seats.isSeated || d.fishingPanel?.open === true;
  if (!fishingBlocked && d.fishing.state === d.FISHING_CLIENT_STATE.UNAVAILABLE && (0, d.findNearbyFishingSpot)(pos)) void d.fishing.probe();
  d.contextActions.set("inkyung-fishing", (0, d.fishingContextAction)(pos, {
    available: d.fishing.available, blocked: fishingBlocked,
    onOpen: (spot) => d.fishingPanel?.setOpen(true, spot)
  }));
  d.contextActions.set("inkyung-water-path", inside ? null : d.inkyungWaterPath.contextAction(pos));
  d.contextActions.set("biryong", inside ? null : d.biryong?.getContextAction(pos, { blocked: d.controller.mounted || d.seats.isSeated }) ?? null);
  d.contextActions.set("mcm-event", inside ? null : d.mcmEventRuntime.contextAction());
  d.contextActions.set("mcm-minigame", d.rooms.currentSpace === d.MCM_2026_ROOM_ID ? d.mcmMinigame.contextAction() : null);
  // S1-C2: while following, the shared slot offers the stop (no separate Follow button).
  d.contextActions.set("follow", d.follow.active ? {
    icon: "👣", label: "친구 따라가기 중지", priority: d.FOLLOW_CONTEXT_PRIORITY, pressed: true,
    trigger: () => d.follow.stop(d.FollowStopReason.EXPLICIT)
  } : null);
  // Public lobby door, protected B1 transfers, inner reader and public-side guide.
  d.contextActions.set("jeongseok-interior", inBiryong ? null : d.jeongseokInterior.contextAction({
    position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
  }));
  d.jeongseokInterior.update();
  d.jeongseokScenes.activeScene()?.update(pos, dt);
  // Club Room P0 door: 🚪 동아리방 들어가기 outside, 🚪 본관으로 나가기 inside.
  d.contextActions.set("jeongseok-gate", inBiryong ? null : d.jeongseok.contextAction({
    position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted, space: d.rooms.currentSpace, busy: d.rooms.status().busy
  }));
  d.contextActions.set("jeongseok-guide", inBiryong ? null : d.jeongseok.npcContextAction({
    position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted, space: d.rooms.currentSpace, busy: d.rooms.status().busy
  }));
  if (inBiryong) {
    d.contextActions.set("room-door", null);
    d.contextActions.set("personal-room-door", null);
    d.contextActions.set("friend-room-knock", null);
  } else {
    d.contextActions.set("room-door", d.rooms.contextAction({ position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted }));
    d.contextActions.set("personal-room-door", d.personalRoomInteraction?.contextAction({
      position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
    }) ?? null);
    d.contextActions.set("friend-room-knock", d.friendRoomVisit?.contextAction({
      position: pos, grounded: d.controller.grounded, mounted: d.controller.mounted
    }) ?? null);
  }
  d.contextActions.set("npc", inside ? null : d.npcTest?.getContextAction?.() ?? null);
  d.contextActions.set("inkyung-daily", inside ? null : d.inkyungDailyNpcs.getContextAction());
  // Transport has its own slot: a nearby NPC and the bike are offered together (F and M).
  const mountContextAction = d.controller.getMountContextAction();
  // Recheck the live gate/locks and mount offer at activation, even for a retained button callback.
  d.transportActions.set("mount", mountContextAction ? { ...mountContextAction, trigger: () => d.controller.transportAction() } : null);
  if (d.combatRuntime.active) {
    for (const key of [
      "seat", "room-furniture", "personal-room-environment", "guestbook", "dorm-furniture-shop", "backgate-transit", "biryong-station-transit",
      "biryong-npc", "inkyung-duck", "inkyung-daily", "inkyung-fishing", "inkyung-water-path", "biryong", "mcm-event", "mcm-minigame", "follow",
      "room-door", "personal-room-door", "npc", "jeongseok-gate", "jeongseok-guide", "jeongseok-interior"
    ]) d.contextActions.set(key, null);
    d.transportActions.set("mount", null);
  }
  const suspended = (0, d.worldActionsSuspended)();
  d.contextActions.setSuspended(suspended);
  d.transportActions.setSuspended(suspended);
  d.contextActions.refresh();
  d.transportActions.refresh();
}

export interface WorldFrameReadbackDeps {
  photoMode: { active: boolean; applyCamera(dt: number): boolean };
  character: { eyeHeight: number; nameplateHeight: number; setCameraOccluded(hidden: boolean): void };
  photoCamera: { distanceTo(point: Point3): number };
  orbit: { apply(pos: Point3, eyeHeight: number): void; localVisualOccluded: boolean; firstPerson: boolean; yaw: number };
  biryong: Maybe<{ applyCamera(): void }>;
  backGateArrival: Maybe<{ applyCamera(): void }>;
  biryongRealm: Maybe<{ inBiryong: boolean }>;
  backGateArrivalInput: { active: boolean };
  controller: { mounted: boolean };
  seats: { isSeated: boolean };
  applyDialogueShot(pos: Point3): void;
  clearDialogueShot(): void;
  profile: { update(mounted: boolean, height: number, firstPerson: boolean): void };
  navigation: Maybe<{ update(input: { position: Point3; yaw: number; spaceId: string }): unknown }>;
  navigationSpaceId(): string;
  minimap: Maybe<Update>;
  fullMap: Maybe<Update>;
  questHud: Maybe<Update>;
  renderNavigationHud(): void;
  online: Maybe<{ chat: { ownBubble(): string | null | undefined } }>;
  nameplateEl: { hidden: boolean; style: { left: string; top: string } };
  localBubble: { textContent: string | null; hidden: boolean; style: { left: string; top: string } };
}

// Same local-body envelope the orbit uses before it hides the player's own mesh.
const PHOTO_SUBJECT_CLEARANCE = 0.6;
export function updateWorldFrameReadbacks(d: WorldFrameReadbackDeps, dt: number, pos: Point3, inside: boolean): void {
  // One camera-transform owner per frame: the photo rig while Photo Mode is open, otherwise
  // the gameplay orbit and the scripted overrides layered on it.
  if (d.photoMode.active && d.photoMode.applyCamera(dt)) {
    // Keep the local body hidden only while the photo camera is still at the eye (entry
    // from first person shows the same frame); it reappears once the camera moves away.
    const eye = { x: pos.x, y: pos.y + d.character.eyeHeight, z: pos.z };
    d.character.setCameraOccluded(d.photoCamera.distanceTo(eye) < PHOTO_SUBJECT_CLEARANCE);
  } else {
    d.orbit.apply(pos, d.character.eyeHeight);
    d.character.setCameraOccluded(d.orbit.localVisualOccluded);
    if (!inside) {
      d.biryong?.applyCamera();
      d.backGateArrival?.applyCamera();
      if (!d.biryongRealm?.inBiryong && !d.backGateArrivalInput.active && !d.controller.mounted && !d.seats.isSeated)
        (0, d.applyDialogueShot)(pos);
      else d.clearDialogueShot();
    } else d.clearDialogueShot();
  }
  d.profile.update(d.controller.mounted, d.character.nameplateHeight, d.orbit.firstPerson);
  try {
    d.navigation?.update({ position: pos, yaw: d.orbit.yaw, spaceId: (0, d.navigationSpaceId)() });
  } catch (error) { console.warn("Navigation update failed:", error); }
  d.minimap?.update();
  d.fullMap?.update();
  d.questHud?.update();
  (0, d.renderNavigationHud)();
  // Own chat bubble above the local nameplate; hidden in first person (the feed shows it).
  const say = d.online?.chat.ownBubble() ?? null;
  const showBubble = !!say && !d.orbit.firstPerson && !d.nameplateEl.hidden;
  if (showBubble) {
    if (d.localBubble.textContent !== say) d.localBubble.textContent = say;
    d.localBubble.style.left = d.nameplateEl.style.left;
    d.localBubble.style.top = `calc(${d.nameplateEl.style.top} - 26px)`;
  }
  d.localBubble.hidden = !showBubble;
}
