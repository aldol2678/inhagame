// World-side room presentation and collision readback coordination only.
// The furniture client continues to own account/room/draft identity and transport.
export type FurniturePlacement = Readonly<{
  id: string; itemId: string; surface: string; x: number; z: number; yaw: number;
}>;
export type FurnitureSceneState = {
  objects: FurniturePlacement[]; editing: boolean;
  roomId: string | null; role: "owner" | "visitor" | null; revision: number | null;
  dirty: boolean; pending: boolean; reading: boolean; error: string | null; ready: boolean;
};
type Position = { x: number; y: number; z: number };
type Obstacle = { id?: string | null; minX: number; maxX: number; minZ: number; maxZ: number };
type PlacementNotice = { notice: string };
type RoomMap = { id: string; label: string; radiusWorld: number };
export interface WorldFurnitureSceneOptions {
  rooms(): { status(): { busy: boolean }; currentSpace: string };
  player: { getLocalPosition(): Position; setLocalPosition(x: number, y: number, z: number): unknown };
  controller: { velocityY: number };
  spawn: { position: Position };
  personalRoomScene: { ownedFurniture: {
    obstacles: readonly Obstacle[];
    placementNotices(): PlacementNotice[];
    setObjects(objects: FurniturePlacement[]): unknown;
  } };
  seating: { beforeController(): unknown };
  seats: { isSeated: boolean };
  roomFurniture(): { state(): FurnitureSceneState } | null | undefined;
  furnitureEditor(): { update(state: FurnitureSceneState): unknown } | null | undefined;
  minimap(): { setDataSource(data: RoomMap, options: { id: string; indoor: true; radiusWorld: number }): unknown } | null | undefined;
  fullMap(): { setDataSource(data: RoomMap, options: { id: string; label: string }): unknown } | null | undefined;
  createRoomMapDataSource(room: "ROOM_PERSONAL_BASIC"): RoomMap;
  setPersonalRoomMapFurniture(objects: FurniturePlacement[]): unknown;
  showWorldStatus(message: string): unknown;
  shopPanel: { render(): unknown };
  trophyDisplay(): { update(): unknown } | null | undefined;
  cookingFeature(): { update(): unknown } | null | undefined;
}

export function createWorldFurnitureSceneBindings(d: WorldFurnitureSceneOptions) {
  // Deliberately preserve strict inequalities, the 0.24 margin, the existing
  // personal fixture exclusions and zeroing vertical velocity before moving.
  const moveOutOfFurniture = () => {
    if (d.rooms().status().busy || d.rooms().currentSpace !== "ROOM_PERSONAL_BASIC") return;
    const pos = d.player.getLocalPosition();
    const blocked = d.personalRoomScene.ownedFurniture.obstacles.some(box => box.id && !box.id.startsWith("personal_") &&
      pos.x > box.minX - .24 && pos.x < box.maxX + .24 && pos.z > box.minZ - .24 && pos.z < box.maxZ + .24);
    if (blocked) {
      const spawn = d.spawn.position;
      d.controller.velocityY = 0; d.player.setLocalPosition(spawn.x,spawn.y,spawn.z);
    }
  };
  let furnitureSceneSignature = "";
  let furnitureCompatibilityNoticeKey = "";
  function announceFurnitureCompatibility() {
    const notices=d.personalRoomScene.ownedFurniture.placementNotices();
    const key=JSON.stringify(notices);
    if(!notices.length) { furnitureCompatibilityNoticeKey=""; return; }
    if(d.rooms().status().busy || d.rooms().currentSpace!=="ROOM_PERSONAL_BASIC" || key===furnitureCompatibilityNoticeKey)return;
    furnitureCompatibilityNoticeKey=key;
    d.showWorldStatus(notices[0].notice);
  }
  function onVisualChange() {
    // Parsing can finish during live editing. Correct an occupied changing
    // seat and overlap before the next frame.
    if(d.rooms().status().busy || d.rooms().currentSpace!=="ROOM_PERSONAL_BASIC")return;
    d.seating.beforeController();
    if(!d.seats.isSeated)moveOutOfFurniture();
    announceFurnitureCompatibility();
    if(d.roomFurniture())d.furnitureEditor()?.update(d.roomFurniture()!.state());
  }
  function onFurnitureChange(state: FurnitureSceneState) {
    const signature = JSON.stringify(state.objects);
    if (signature !== furnitureSceneSignature) {
      furnitureSceneSignature = signature;
      d.personalRoomScene.ownedFurniture.setObjects(state.objects);
      d.setPersonalRoomMapFurniture(state.objects);
      if (!d.rooms().status().busy && d.rooms().currentSpace === "ROOM_PERSONAL_BASIC") {
        const map = d.createRoomMapDataSource("ROOM_PERSONAL_BASIC");
        d.minimap()?.setDataSource(map,{ id:map.id,indoor:true,radiusWorld:map.radiusWorld });
        d.fullMap()?.setDataSource(map,{ id:map.id,label:map.label });
        // A refreshed saved layout may remove/move the chair a visitor is using.
        d.seating.beforeController();
        if (!state.editing && !d.seats.isSeated) moveOutOfFurniture();
      }
    }
    announceFurnitureCompatibility();
    d.furnitureEditor()?.update(state);
    d.shopPanel.render();
    d.trophyDisplay()?.update();
    d.cookingFeature()?.update();
  }
  return {moveOutOfFurniture, announceFurnitureCompatibility, onVisualChange, onFurnitureChange};
}
