// The existing controllers remain authorities; these callbacks only coordinate presentation.
// Resolve mutable world/phone/story references at call time, including after await.
type Position = { x: number; y: number; z: number };
type Toggle = { setOpen(open: boolean): unknown };
type FocusToggle = { setOpen(open: boolean, options: { focus: false }): unknown };
type Focus = { can(action: "WORLD_ACTION" | "GAMEPLAY_SHORTCUT"): boolean; snapshot(): { topOwners: readonly string[] } };
type Room = { insideRoom: boolean; currentSpace: unknown; status(): { busy: boolean; insideRoom: boolean; roomId: string | null; roomName?: string | null } };
type Region = { inBiryong: boolean; busy: boolean };
type Active = { active: boolean };
type AutoMove<R> = { pause(reason: R): unknown };
type Story<Ticket, Record> = { ticket(): Ticket; captured(record: Record | null, ticket: Ticket | undefined): unknown; albumViewed(record: Record): unknown };
type CaptureContext<Ticket> = Record<string, unknown> & { roomStoryTicket?: Ticket };
type Phone<Result, Ticket, Saved, Album> = {
  captureContext(): Record<string, unknown>;
  capture(result: Result, context: CaptureContext<Ticket>): Promise<Saved | null>;
  latestPhoto(): Album;
  openAlbum(record: Saved): boolean;
};
export interface WorldPhotoBindingsOptions<Stop, Pause, Result, Ticket, Saved, Album, Obstacles> {
  orbit: { indoor: { obstacles: Obstacles } | null; outdoorObstacles: Obstacles; mouseSensitivity: number; invertMouseY: boolean };
  controller: { space?: { groundHeight?(x: number,z: number): number }; grounded: boolean; mounted: boolean };
  player: { parent: unknown; getLocalPosition(): Position };
  rooms(): Room | null;
  biryongRealm(): Region | null;
  lobbyWorld: Active;
  lobbyTransition: Active;
  combatRuntime: Active;
  cinematic: Active;
  pointerLock: { status(): { locked: boolean } };
  follow: { stop(reason: Stop): unknown };
  getAccountId(): string | null;
  playerAutoMove(): AutoMove<Pause> | null;
  emoteMenu: Toggle;
  emotes: { active?: { id: string } | null; cancel(reason: string): unknown };
  seats: { isSeated: boolean };
  requestEmote(id: "photo_pose"): unknown;
  inputFocus: Focus;
  stopReason: Stop;
  pauseReason: Pause;
  overPondWater(x: number,z: number): boolean;
  waterY: number;
  smartphone(): Phone<Result,Ticket,Saved,Album> | null;
  roomPhotoStory(): Story<Ticket,Saved> | null;
}
export function createWorldPhotoBindings<Stop, Pause, Result, Ticket, Saved, Album, Obstacles>(d: WorldPhotoBindingsOptions<Stop,Pause,Result,Ticket,Saved,Album,Obstacles>) {
  return {
    obstacles: () => d.orbit.indoor ? d.orbit.indoor.obstacles : d.orbit.outdoorObstacles,
    floorHeight(x: number, z: number) {
      const ground = d.controller.space?.groundHeight?.(x,z);
      // Preserve missing ground semantics on the water branch (Math.max returns NaN).
      return d.rooms()!.insideRoom || !d.overPondWater(x,z) ? ground : Math.max(ground as number,d.waterY);
    },
    getState: () => ({
      world: d.player.parent !== null && !d.lobbyWorld.active && !d.lobbyTransition.active,
      region: d.biryongRealm()?.inBiryong === true ? "biryong" : "campus",
      space: d.rooms()?.currentSpace ?? null,
      grounded: d.controller.grounded,
      mounted: d.controller.mounted, combat: d.combatRuntime.active, cinematic: d.cinematic.active === true,
      transitioning: d.rooms()?.status().busy === true || d.biryongRealm()?.busy === true,
      accountId: d.getAccountId()
    }),
    getPointerLocked: () => d.pointerLock.status().locked,
    beforeOpen() {
      d.follow.stop(d.stopReason);
      d.playerAutoMove()?.pause(d.pauseReason);
      d.emoteMenu.setOpen(false);
      d.emotes.cancel("photo-mode");
    },
    requestPose: () => d.seats.isSeated ? "seated" : d.requestEmote("photo_pose"),
    cancelPose() { if (d.emotes.active?.id === "photo_pose") d.emotes.cancel("photo-mode-close"); },
    canUseShortcut: () => d.inputFocus.can("GAMEPLAY_SHORTCUT"),
    getMouseLook: () => ({ sensitivity: d.orbit.mouseSensitivity, invertY: d.orbit.invertMouseY }),
    getCaptureContext: () => ({ ...d.smartphone()?.captureContext(), roomStoryTicket: d.roomPhotoStory()?.ticket() }),
    async onCaptured(result: Result, context: CaptureContext<Ticket>) {
      const stored = await d.smartphone()?.capture(result,context) ?? null;
      d.roomPhotoStory()?.captured(stored,context.roomStoryTicket);
      return stored;
    },
    getAlbumLatest: () => d.smartphone()?.latestPhoto() ?? null,
    onOpenAlbum: (record: Saved) => d.smartphone()?.openAlbum(record) === true,
    pageHide(event: { persisted: boolean }, mode: {close(reason: "lifecycle"): unknown;destroy(): unknown}, panel: {destroy(): unknown}, input: {destroy(): unknown}) {
      mode.close("lifecycle");
      if (!event.persisted) { panel.destroy(); input.destroy(); mode.destroy(); }
    }
  };
}

export interface WorldPhonePresentationOptions<Pause, Saved, Destination, Period, Time, Weather> {
  smartphone(): {close(): unknown; navigationStarted(destination: Destination): unknown; destroy(): unknown} | null;
  roomPhotoStory(): { albumViewed(record: Saved): unknown } | null;
  player: { getLocalPosition(): Position };
  places: { getCurrentPlaceZone(): { id: string; displayName: string } | null | undefined };
  rooms(): Room | null;
  navigationSpaceId(): string;
  environmentWorldTime: { status(): { period: Period; environmentTime: Time; clock: {serverNowMs: number} } };
  environment: { status(): { targetWeather: Weather } };
  lobbyWorld: Active;
  lobbyTransition: Active;
  biryongRealm(): Region | null;
  inputFocus: Focus;
  playerAutoMove(): AutoMove<Pause> | null;
  pauseReason: Pause;
  hudMenu: FocusToggle;
  chatPanel: FocusToggle;
  emoteMenu: Toggle;
  social: { available: boolean };
  friendPanel: Toggle & {open: boolean};
  navigation(): { getSnapshot(): { status: string; destination: Destination } | null } | null;
}
export function createWorldPhonePresentationBindings<Pause,Saved,Destination,Period,Time,Weather>(d: WorldPhonePresentationOptions<Pause,Saved,Destination,Period,Time,Weather>) {
  return {
    learningReturn: () => d.smartphone()?.close(),
    albumViewed: (record: Saved) => d.roomPhotoStory()?.albumViewed(record),
    getCaptureContext() {
      const p = d.player.getLocalPosition(), place = d.places.getCurrentPlaceZone();
      const room = d.rooms()?.status();
      return { position: { x: p.x, y: p.y, z: p.z }, mapSourceId: d.navigationSpaceId(),
        locationId: room?.insideRoom ? room.roomId : place?.id ?? null,
        locationName: room?.insideRoom ? (room.roomName || "실내") : place?.displayName || "캠퍼스",
        capturedAtWorld: { period: d.environmentWorldTime.status().period, environmentTime: d.environmentWorldTime.status().environmentTime,
          serverNowMs: d.environmentWorldTime.status().clock.serverNowMs }, weatherId: d.environment.status().targetWeather };
    },
    canOpen: () => !d.lobbyWorld.active && !d.lobbyTransition.active && !d.rooms()?.status().busy && !d.biryongRealm()?.busy &&
      (d.inputFocus.can("WORLD_ACTION") || d.inputFocus.snapshot().topOwners.every(id => id === "hud-menu")),
    beforeOpen() {
      d.playerAutoMove()?.pause(d.pauseReason);
      d.hudMenu.setOpen(false, {focus:false}); d.chatPanel.setOpen(false, {focus:false}); d.emoteMenu.setOpen(false);
    },
    openFriends() {
      if (!d.social.available) return false;
      void d.friendPanel.setOpen(true);
      return d.friendPanel.open;
    },
    destinationClick() {
      const snapshot = d.navigation()?.getSnapshot();
      if (snapshot?.status === "GUIDING") d.smartphone()?.navigationStarted(snapshot.destination);
    },
    pageHide(event: {persisted: boolean}) { if (!event.persisted) d.smartphone()?.destroy(); }
  };
}
