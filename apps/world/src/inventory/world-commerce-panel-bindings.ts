// UI-only modal coordination: preserve call order and lazily resolve peers created later.
type Panel = { setOpen(open: boolean): unknown };
type Focus = { acquire(): unknown; release(): unknown };
type Button = Pick<HTMLElement, "setAttribute"> | null;
type Poi = { visible?: boolean; validPosition?: boolean; discoveryState: string; gateState: string };
type MobilityDefinition = { primaryAction: string; mountId: string; mobilityId: string; emoji: string; displayName: string; summonUX?: string };
type Placement = { mountId: string; distance: number; mode: string; label?: string | null };
export interface WorldCommercePanelOptions<P extends Poi, R> {
  rooms(): { insideRoom: boolean } | null | undefined;
  biryongRealm(): { inBiryong: boolean } | null | undefined;
  lobbyWorld: { active: boolean };
  lobbyTransition: { active: boolean };
  campusMapDataSource(): { poiRegistry?(): { list(options: { surface: "FULL_MAP" }): P[]; get(id: string): P | null | undefined } } | null | undefined;
  fullMap(): { open(): unknown; selectPoi(poi: P): unknown; centerOnPoint(poi: P): unknown } | null | undefined;
  inventoryPanel(): Panel & { open: boolean };
  shopPanel(): Panel;
  wardrobePanel(): Panel;
  mobilityBook(): Panel;
  questJournal(): Panel | null | undefined;
  dailyQuizPanel(): Panel;
  attendancePanel(): Panel;
  lifeSkillBookPanel(): Panel | null | undefined;
  fishingPanel(): Panel | null | undefined;
  emoteMenu(): Panel;
  chatPanel(): { setOpen(open: boolean, options: { focus: false }): unknown };
  playerCard(): { close(): unknown };
  guestbookPanel(): Panel;
  inventoryInput: Focus;
  shopInput: Focus;
  wardrobeInput: Focus;
  mobilityBookInput: Focus;
  dormShopDialogueInput: Focus;
  shop: { accountId: string | null; mode: string; capabilityChecking: boolean; shopId: string | null };
  inventoryAcquisition: {
    setScope(scope: { accountId: string | null; capabilityMode: string; capabilityChecking: boolean }): boolean;
    refresh(): unknown;
  };
  inventory: { refresh(reason: "purchase" | "wardrobe"): R };
  loadout: { refresh(reason: "purchase"): unknown };
  clearActiveShopAccess(): void;
  controller: { mounted: boolean; lastSummonPlacement: Placement | null | undefined; summonKickboardInstant(): boolean; summonCampusRide(mountId: string): boolean;
    summonKartNearby(): boolean; summonDuckBoat(): boolean; summonBalloonNearPlayer(): boolean; summonHelicopterWithPadFallback(): boolean };
  CAMPUS_KICKBOARD_ID: string;
  CAMPUS_KART_ID: string;
  DUCK_BOAT_ID: string;
  CAMPUS_BALLOON_ID: string;
  worldToMeters(distance: number): number;
  showWorldStatus(message: string): unknown;
  refreshDormShopAction(): unknown;
}
export function createWorldCommercePanelBindings<P extends Poi, R>(d: WorldCommercePanelOptions<P, R>) {
  return {
    knownPois() { return d.rooms()?.insideRoom || d.biryongRealm()?.inBiryong || d.lobbyWorld.active || d.lobbyTransition.active
      ? [] : d.campusMapDataSource()?.poiRegistry?.().list({ surface: "FULL_MAP" }) ?? []; },
    acquisitionLocation({ poiId }: { poiId: string }) {
      // Revalidate discovery at click time. Only show the existing campus map: no teleport,
      // purchase or automatic movement. Other regions retain their current map provider.
      const poi = d.campusMapDataSource()?.poiRegistry?.().get(poiId);
      if (!d.fullMap() || d.rooms()?.insideRoom || d.biryongRealm()?.inBiryong || d.lobbyWorld.active || d.lobbyTransition.active ||
          !poi?.visible || !poi.validPosition || poi.discoveryState !== "DISCOVERED" ||
          !["AVAILABLE", "NEW"].includes(poi.gateState)) {
        d.showWorldStatus("캠퍼스에서 발견한 판매처의 지도 위치를 확인할 수 있어요.");
        return false;
      }
      d.inventoryPanel().setOpen(false);
      d.fullMap()!.open();
      d.fullMap()!.selectPoi(poi);
      d.fullMap()!.centerOnPoint(poi);
      return true;
    },
    inventoryOpen(button: Button, open: boolean) {
      button?.setAttribute("aria-expanded", String(open));
      if (open) {
        d.inventoryInput.acquire();
        d.questJournal()?.setOpen(false);
        d.shopPanel().setOpen(false);
        d.mobilityBook().setOpen(false);
        d.wardrobePanel().setOpen(false);
        d.dailyQuizPanel().setOpen(false);
        d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        return;
      }
      d.inventoryInput.release();
    },
    shopChange() {
    const changed = d.inventoryAcquisition.setScope({ accountId: d.shop.accountId,
      capabilityMode: d.shop.mode, capabilityChecking: d.shop.capabilityChecking });
    if (changed && d.inventoryPanel().open) void d.inventoryAcquisition.refresh();
  },
    purchase() {
      const inventoryRead = d.inventory.refresh("purchase");
      void d.loadout.refresh("purchase");
      return inventoryRead;
    },
    shopOpen(open: boolean) {
      if (open) {
        d.shopInput.acquire();
        d.questJournal()?.setOpen(false);
        d.inventoryPanel().setOpen(false);
        d.mobilityBook().setOpen(false);
        d.wardrobePanel().setOpen(false);
        d.dailyQuizPanel().setOpen(false);
        d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        return;
      }
      d.clearActiveShopAccess();
      d.shopInput.release();
      if (d.shop.shopId === "shop.dorm_furniture") d.refreshDormShopAction();
    },
    dormDialogueOpen(open: boolean) {
      if (open) d.dormShopDialogueInput.acquire();
      else {
        d.dormShopDialogueInput.release();
        // The shared HUD slot was hidden while dialogue owned input. Revalidate it synchronously
        // before the greeting/shop restore focus, rather than focusing a hidden previous trigger.
        d.refreshDormShopAction();
      }
    },
    wardrobeChange(result: { outcome: string }) { if (result.outcome === "REFUSED") void d.inventory.refresh("wardrobe"); },
    wardrobeOpen(button: Button, open: boolean) {
      button?.setAttribute("aria-expanded", String(open));
      if (open) {
        d.wardrobeInput.acquire();
        d.questJournal()?.setOpen(false);
        d.shopPanel().setOpen(false);
        d.inventoryPanel().setOpen(false);
        d.mobilityBook().setOpen(false);
        d.dailyQuizPanel().setOpen(false);
        d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        return;
      }
      d.wardrobeInput.release();
    },
    mobilitySummon(definition: MobilityDefinition) {
      if (d.rooms()?.insideRoom || d.lobbyWorld.active || d.lobbyTransition.active || d.controller.mounted) {
        d.showWorldStatus("지금은 탈것을 소환할 수 없어요");
        return false;
      }
      if (definition.primaryAction !== "SUMMON_TEST") return false;
      d.mobilityBook().setOpen(false); // Release the blocking UI owner before the controller checks input.
      const summonActions: Record<string, () => boolean> = {
        [d.CAMPUS_KICKBOARD_ID]: () => d.controller.summonKickboardInstant(),
        [d.CAMPUS_KART_ID]: () => d.controller.summonKartNearby(),
        [d.DUCK_BOAT_ID]: () => d.controller.summonDuckBoat(),
        [d.CAMPUS_BALLOON_ID]: () => d.controller.summonBalloonNearPlayer(),
        "mount.campus_helicopter.prototype": () => d.controller.summonHelicopterWithPadFallback()
      };
      // The campus rides have no name of their own here: the registry says whether they are ridden at once or called nearby.
      const instantRide = definition.summonUX === "INSTANT" && definition.mountId !== d.CAMPUS_KICKBOARD_ID;
      const calledRide = definition.summonUX === "NEARBY" && definition.mountId !== d.CAMPUS_KART_ID;
      const summoned = summonActions[definition.mountId]?.()
        ?? (instantRide || calledRide ? d.controller.summonCampusRide(definition.mountId) : false);
      const placement = d.controller.lastSummonPlacement;
      const meters = placement?.mountId === definition.mountId && Number.isFinite(placement.distance)
        ? Math.max(1, Math.round(d.worldToMeters(placement.distance))) : null;
      let successMessage = `${definition.emoji} 주변 안전한 곳에 ${definition.displayName} 소환 완료`;
      if (instantRide) successMessage = `${definition.emoji} ${definition.displayName}를 꺼내 바로 탑승했어요.`;
      if (calledRide) successMessage = meters
        ? `${definition.emoji} ${definition.displayName}를 호출했어요. 약 ${meters}m 거리에 배치했습니다.`
        : `${definition.emoji} ${definition.displayName}를 가까운 안전 지점에 배치했어요.`;
      if (definition.mountId === d.CAMPUS_KICKBOARD_ID) successMessage = "🛴 전동 킥보드를 꺼내 바로 탑승했어요.";
      else if (definition.mountId === d.CAMPUS_KART_ID) successMessage = meters
        ? `🛺 캠퍼스 카트를 호출했어요. 약 ${meters}m 거리에 배치했습니다.`
        : "🛺 캠퍼스 카트를 가까운 안전 지점에 배치했어요.";
      else if (definition.mountId === "mount.campus_helicopter.prototype") successMessage = placement?.mode === "PAD"
        ? `🚁 주변 착륙 공간이 부족해 ${placement.label ?? "안전 패드"}에 배치했어요${meters ? ` · 약 ${meters}m` : ""}.`
        : `🚁 가까운 착륙 가능 지점에 헬리콥터를 배치했어요${meters ? ` · 약 ${meters}m` : ""}.`;
      let failureMessage = "주변에 탈것을 놓을 안전한 공간이 없어요";
      if (instantRide) failureMessage = `${definition.emoji} 실외의 마른 지상에 서 있을 때 바로 탈 수 있어요.`;
      if (calledRide) failureMessage = `${definition.emoji} 주변 약 50m 안에서 ${definition.displayName}를 놓을 수 있는 평탄한 공간을 찾지 못했어요.`;
      if (definition.mountId === d.CAMPUS_KICKBOARD_ID) failureMessage = "🛴 실외의 마른 지상에 서 있을 때 바로 탈 수 있어요.";
      else if (definition.mountId === d.CAMPUS_KART_ID) failureMessage = "🛺 주변 약 50m 안에서 카트를 놓을 수 있는 평탄한 공간을 찾지 못했어요.";
      else if (definition.mountId === "mount.campus_helicopter.prototype") failureMessage = "🚁 주변 착륙지와 대운동장 안전 패드를 모두 사용할 수 없어요.";
      else if (definition.mountId === d.DUCK_BOAT_ID) failureMessage = "인경호 남쪽 선착장 가까이에서 이용해 주세요.";
      d.showWorldStatus(summoned ? successMessage : failureMessage);
      return summoned;
    },
    mobilityLocate(definition: MobilityDefinition) {
      if(definition.mobilityId==="transit.campus_shuttle"){d.showWorldStatus("🚌 정문 승강장의 파란 표식에서 셔틀을 기다려 주세요. 정차 중에 탑승할 수 있어요.");return true;}
      if (definition.primaryAction !== "LOCATE_TEST") return false;
      d.showWorldStatus("🚲 자전거는 현재 정문 실험 위치에서 테스트할 수 있어요");
      return true;
    },
    mobilityOpen(button: Button, open: boolean) {
      button?.setAttribute("aria-expanded", String(open));
      if (open) {
        d.mobilityBookInput.acquire();
        d.questJournal()?.setOpen(false);
        d.shopPanel().setOpen(false);
        d.inventoryPanel().setOpen(false);
        d.wardrobePanel().setOpen(false);
        d.dailyQuizPanel().setOpen(false);
        d.attendancePanel().setOpen(false); d.lifeSkillBookPanel()?.setOpen(false); d.fishingPanel()?.setOpen(false);
        d.emoteMenu().setOpen(false);
        d.chatPanel().setOpen(false, { focus: false });
        d.playerCard().close();
        void d.guestbookPanel().setOpen(false);
        return;
      }
      d.mobilityBookInput.release();
    },
  };
}
