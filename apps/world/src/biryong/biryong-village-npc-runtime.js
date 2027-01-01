// Visual/runtime adapter for the eight Biryong Village P0 NPCs.
// Dialogue, trust, quest authority and generative AI are deliberately out of scope here.
import * as pc from "playcanvas";
import { createHumanAvatar } from "../../npc-factory/dev-human-avatar.mjs";
import { npcNameplateOffset } from "../../npc-factory/npc-dimensions.mjs";
import { createPurposefulStudent } from "../../npc-factory/purposeful-student-state.mjs";
import { createNpcWorldClock } from "../../npc-factory/npc-world-clock.mjs";
import { worldScheduleAt } from "../../npc-factory/npc-world-time-contract.mjs";
import {
  BIRYONG_VILLAGE_NPC_DESTINATIONS,
  BIRYONG_VILLAGE_NPC_PERIODS,
  BIRYONG_VILLAGE_NPC_ROSTER
} from "./biryong-village-npc-contract.js";
import { createBiryongVillageNpcNavigator } from "./biryong-village-npc-navigation.js";
import {
  BIRYONG_NPC_NAMEPLATE_INSET,
  BIRYONG_NPC_NAMEPLATE_HUD_SELECTOR,
  BIRYONG_NPC_NAMEPLATE_MAX_DISTANCE,
  layoutBiryongNpcNameplates
} from "./biryong-npc-nameplate-layout.js";

const activityLabels = Object.freeze({
  CARGO_CHECK: "화물 확인",
  DELIVERY: "배송",
  MEAL: "식사",
  HOME: "귀가",
  MAINTENANCE: "설비 점검",
  REPAIR: "수리",
  MAP_SKETCH: "지도 스케치",
  TEA_SHOP: "찻집 일",
  SOCIAL: "주민들과 이야기",
  SKETCH_OUTER: "외곽 답사",
  RECORD_WATER: "수로 기록",
  ERRAND: "심부름",
  FARM: "농사",
  SELL_PRODUCE: "농산물 정리",
  RESIDENT_AFFAIRS: "주민 안건",
  RESEARCH: "연구",
  CRAFT: "제작",
  MENTOR: "공방 지도",
  PATROL: "순찰",
  SURVEY: "생태 조사",
  FIELD_MEAL: "현장 식사",
  REPORT: "현장 보고",
  SHOPPING: "장보기",
  PREPARE_INN: "여관 준비",
  SERVE_MEAL: "식사 장사"
});

function makeLabel(name, role) {
  const label = document.createElement("div");
  label.className = "biryong-npc-nameplate";
  label.style.cssText = [
    "position:fixed","z-index:62","transform:translate(-50%,-100%)",
    "padding:4px 7px","border-radius:7px","border:1px solid #d9bd72",
    "background:#162923e8","color:#fff","font:700 12px/1.2 system-ui,sans-serif",
    "white-space:nowrap","pointer-events:none","text-align:center","box-sizing:border-box"
  ].join(";");
  label.innerHTML = `<strong style="display:block;overflow:hidden;text-overflow:ellipsis"></strong><small style="display:block;overflow:hidden;text-overflow:ellipsis;color:#cfd9cc;font:600 9px/1.15 system-ui,sans-serif"></small>`;
  label.querySelector("strong").textContent = name;
  label.querySelector("small").textContent = role;
  label.hidden = true;
  document.body.appendChild(label);
  return label;
}

export function createBiryongVillageNpcRuntime({
  app, root, player, camera,
  getActive = () => true,
  clock: sharedClock = null
} = {}) {
  if (!app || !root || !player || !camera?.camera) throw new TypeError("Biryong NPC runtime dependencies required");

  const clock = sharedClock ?? createNpcWorldClock();
  const navigator = createBiryongVillageNpcNavigator();
  const destinations = Object.fromEntries(Object.entries(BIRYONG_VILLAGE_NPC_DESTINATIONS)
    .map(([key, value]) => [key, { ...value, position: { ...value.position } }]));

  const actors = BIRYONG_VILLAGE_NPC_ROSTER.map((definition, index) => {
    const spawn = destinations[definition.schedule[0].destination].position;
    const controller = createPurposefulStudent({
      id: definition.id,
      spawn,
      destinations,
      schedule: definition.schedule,
      navigator,
      speed: 1.05 + (index % 3) * 0.08,
      holdAtActivity: true,
      startHidden: definition.schedule[0].sink === true
    });
    const visual = createHumanAvatar(root, { id: definition.id, name: definition.name }, definition.appearance);
    visual.marker.enabled = false;
    const label = makeLabel(definition.name, definition.publicRole);
    return { definition, controller, visual, label };
  });

  const projected = new pc.Vec3();
  let lastPeriodIndex = 0;
  let lastPeriod = BIRYONG_VILLAGE_NPC_PERIODS[0];
  let elapsed = 0;
  let disposed = false;

  function applySharedPeriod(index, period) {
    if (!Number.isInteger(index) || index < 0 || index >= BIRYONG_VILLAGE_NPC_PERIODS.length) return false;
    lastPeriodIndex = index;
    lastPeriod = period ?? BIRYONG_VILLAGE_NPC_PERIODS[index];
    for (const actor of actors) actor.controller.setScheduleIndex(index);
    return true;
  }

  function syncPeriod() {
    const now = clock.now();
    if (!Number.isFinite(now)) return false;
    const shared = worldScheduleAt(now);
    if (shared.index !== lastPeriodIndex) applySharedPeriod(shared.index, shared.period);
    else lastPeriod = shared.period;
    return true;
  }

  function renderActor(actor) {
    const state = actor.controller.status(false);
    const active = getActive() === true;
    const visible = active && state.visible;
    const t = elapsed * 8 + Number(actor.definition.id.slice(-3)) * 0.7;
    const bob = state.moving ? Math.abs(Math.sin(t)) * 0.035 : Math.sin(t * 0.2) * 0.008;

    actor.visual.avatar.setLocalPosition(state.position.x, bob, state.position.z);
    actor.visual.avatar.setLocalEulerAngles(0, state.heading, 0);
    actor.visual.arms.forEach((arm, index) => arm.setLocalEulerAngles(
      state.moving ? Math.sin(t) * (index ? -22 : 22) : 0, 0, 0));
    actor.visual.legs.forEach((leg, index) => leg.setLocalEulerAngles(
      state.moving ? Math.sin(t) * (index ? 26 : -26) : 0, 0, 0));
    actor.visual.avatar.enabled = visible;
    if (!visible) actor.label.hidden = true;
  }

  function projectNameplate(actor, playerPos, rect) {
    const state = actor.controller.status(false);
    if (!actor.visual.avatar.enabled || !state.visible) {
      actor.label.hidden = true;
      return;
    }
    const distance = Math.hypot(playerPos.x - state.position.x, playerPos.z - state.position.z);
    if (distance > BIRYONG_NPC_NAMEPLATE_MAX_DISTANCE) {
      actor.label.hidden = true;
      return;
    }
    const world = actor.visual.avatar.getPosition();
    projected.set(world.x, world.y + npcNameplateOffset(actor.definition.appearance.height), world.z);
    const screen = camera.camera.worldToScreen(projected);
    const onscreen = screen.z > 0 && screen.x >= 0 && screen.y >= 0 && screen.x <= rect.width && screen.y <= rect.height;
    actor.label.hidden = !onscreen;
    if (!onscreen) return;
    actor.label.style.maxWidth = `${Math.max(0, rect.width - BIRYONG_NPC_NAMEPLATE_INSET * 2)}px`;
    const detail = actor.label.querySelector("small");
    const action = state.phase === "MOVING" ? "이동 중" : activityLabels[state.activity] ?? actor.definition.publicRole;
    const copy = `${actor.definition.publicRole} · ${action}`;
    if (detail.textContent !== copy) detail.textContent = copy;
    return { id: actor.definition.id, label: actor.label, distance,
      x: screen.x + rect.left, y: screen.y + rect.top, depth: screen.z };
  }

  function renderNameplates(candidates, rect) {
    if (!candidates.length) return;
    // Measure after all label copy/width writes, then resolve the whole frame
    // nearest-first. Hidden labels do not change the actors or dialogue targets.
    const measured = candidates.map(candidate => {
      const { width, height } = candidate.label.getBoundingClientRect();
      return { ...candidate, width, height };
    });
    const exclusions = [...document.querySelectorAll(BIRYONG_NPC_NAMEPLATE_HUD_SELECTOR)]
      .filter(element => {
        if (element.hidden || !element.getClientRects().length) return false;
        const style = getComputedStyle(element);
        return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
      }).map(element => element.getBoundingClientRect());
    const placed = new Map(layoutBiryongNpcNameplates(measured, rect, exclusions).map(item => [item.id, item]));
    for (const candidate of candidates) {
      const placement = placed.get(candidate.id);
      candidate.label.hidden = !placement;
      if (!placement) continue;
      candidate.label.style.left = `${placement.x}px`;
      candidate.label.style.top = `${placement.y}px`;
    }
  }

  function drawNameplates() {
    if (disposed) return;
    if (getActive() !== true) {
      for (const actor of actors) actor.label.hidden = true;
      return;
    }
    // PlayCanvas postrender follows every update listener, hierarchy sync and
    // camera rendering. Main's current-frame HUD/player name is settled here.
    const rect = app.graphicsDevice.canvas.getBoundingClientRect();
    const playerPos = player.getLocalPosition();
    const candidates = [];
    for (const actor of actors) {
      const candidate = projectNameplate(actor, playerPos, rect);
      if (candidate) candidates.push(candidate);
    }
    renderNameplates(candidates, rect);
  }

  function update(dt) {
    if (disposed) return;
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.05);
    elapsed += step;
    clock.refreshIfDue();
    syncPeriod();
    for (const actor of actors) {
      actor.controller.tick(step);
      renderActor(actor);
    }
  }

  // Ask only when due: a clock that already has its answer needs no second question here.
  clock.refreshIfDue();
  syncPeriod();
  app.on("update", update);
  app.on("postrender", drawNameplates);

  const actorById = new Map(actors.map(actor => [actor.definition.id, actor]));

  function actorSnapshot(npcId) {
    const actor = actorById.get(npcId);
    if (!actor) return null;
    const state = actor.controller.status(false);
    return Object.freeze({
      id: actor.definition.id,
      name: actor.definition.name,
      role: actor.definition.publicRole,
      faction: actor.definition.faction,
      destination: state.destination,
      phase: state.phase,
      activity: state.activity,
      visible: state.visible,
      moving: state.moving,
      position: Object.freeze({ ...state.position })
    });
  }

  function nearestNpc(maxDistance = 2.2) {
    if (getActive() !== true || !Number.isFinite(maxDistance) || maxDistance <= 0) return null;
    const playerPosition = player.getLocalPosition();
    let best = null;
    for (const actor of actors) {
      const state = actor.controller.status(false);
      if (!state.visible) continue;
      const distance = Math.hypot(playerPosition.x - state.position.x, playerPosition.z - state.position.z);
      if (distance > maxDistance || best && distance >= best.distance) continue;
      best = Object.freeze({ ...actorSnapshot(actor.definition.id), distance });
    }
    return best;
  }

  const status = () => Object.freeze({
    count: actors.length,
    active: getActive() === true,
    period: lastPeriod,
    periodIndex: lastPeriodIndex,
    clock: clock.status(),
    npcs: actors.map(({ definition, controller }) => {
      const state = controller.status(false);
      const destination = BIRYONG_VILLAGE_NPC_DESTINATIONS[state.destination] ?? null;
      return Object.freeze({
        id: definition.id,
        name: definition.name,
        role: definition.publicRole,
        faction: definition.faction,
        destination: state.destination,
        zoneId: destination?.zoneId ?? null,
        phase: state.phase,
        activity: state.activity,
        visible: state.visible,
        moving: state.moving,
        position: Object.freeze({ ...state.position })
      });
    })
  });

  return Object.freeze({
    status,
    syncPeriod,
    actorSnapshot,
    nearestNpc,
    pauseNpc(npcId) {
      const actor = actorById.get(npcId);
      if (!actor) return false;
      actor.controller.pause();
      return true;
    },
    resumeNpc(npcId) {
      const actor = actorById.get(npcId);
      if (!actor) return false;
      actor.controller.resume();
      return true;
    },
    setPeriodForTest(index) {
      return applySharedPeriod(index, BIRYONG_VILLAGE_NPC_PERIODS[index]);
    },
    destroy() {
      if (disposed) return;
      disposed = true;
      app.off("update", update);
      app.off("postrender", drawNameplates);
      if (!sharedClock) clock.dispose();
      for (const actor of actors) {
        actor.visual.avatar.destroy();
        actor.label.remove();
      }
    }
  });
}
