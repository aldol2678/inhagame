// The notice board of the community build, as a rehearsal: how far it is, what it still takes, what the
// player holds, and a deliberate amount to give. Never everything by itself, never more than is needed.
import { LIFE_ITEM_BY_ID, LIFE_PROJECT, lifeItemName, lifeItemSubject, projectStage } from "./life-loop-catalog.js";
import { isPending, whenSettled } from "./life-loop-ledger.js";
import { projectProgress } from "./life-loop-progress.js";
import { accountRefusal, keptWords } from "./life-loop-words.js";
import { buildXp, gainWords } from "./life-rpg-growth.js";

const SETTLE_MS = 350, percentOf = project => Math.round(projectProgress(project) * 100);
const REFUSED = Object.freeze({ NOT_ENOUGH: "가방의 수량이 모자라요.", NOT_NEEDED: "이 재료는 이미 다 모였어요.", PROJECT_FINISHED: "모의 건설은 이미 끝났어요.", UNKNOWN: "보태지 못했어요. 재료는 그대로예요." });

/** What of the current stage can be given now: { itemId, held, remaining, most } for every open requirement. */
export function openRequirements({ bag, project }) {
  if (project.finishedAt) return [];
  return projectStage(project.stage).requirements.map(({ itemId, quantity }) => {
    const remaining = quantity - (project.received[itemId] ?? 0), held = bag[itemId] ?? 0;
    return { itemId, held, remaining, most: Math.min(held, remaining) };
  }).filter(entry => entry.remaining > 0);
}

export function createProjectView({ store, createId, onContributed = () => {}, setTimer = setTimeout }) {
  let quantity = 1, resting = false, asking = false;
  const target = () => openRequirements(store.state).find(entry => entry.most > 0) ?? openRequirements(store.state)[0] ?? null;

  function give({ say, refuse, refresh }) {
    const wanted = target();
    if (resting || asking || !wanted?.most) return;
    const answer = store.contribute({ requestId: createId(), itemId: wanted.itemId, quantity });
    asking = isPending(answer);
    if (asking) refresh();
    whenSettled(answer, result => { asking = false; given(result, { say, refuse, refresh }); });
  }
  function given(result, { say, refuse, refresh }) {
    if (!result.ok) { refuse(result.code === "OVER_NEED" ? `앞으로 ${result.remaining}개만 필요해요. 수량을 줄여 주세요.` : accountRefusal(result.code) ?? REFUSED[result.code] ?? REFUSED.UNKNOWN); return; }
    const { receipt } = result, name = lifeItemName(receipt.itemId), left = target();
    quantity = 1; resting = true;
    setTimer(() => { resting = false; refresh(); }, SETTLE_MS);
    const words = receipt.projectFinished ? "모의 건설이 끝났어요! 옆의 모형에 불이 켜졌어요."
      : receipt.stageFinished ? `${name} ${receipt.quantity}개를 보태 한 단계가 끝났어요.` : `${name} ${receipt.quantity}개를 보탰어요. 앞으로 ${left?.remaining ?? 0}개 남았어요.`;
    say([words, gainWords(receipt.xp, store.state.rpg.xp)].filter(Boolean).join("\n"));
    onContributed(receipt);
  }
  return Object.freeze({
    title: "🏗️ 행복기숙사 공동 건설 (모의)",
    get note() { return keptWords(store).project; },
    onOpen() { quantity = 1; },
    render({ el }) {
      const { project, bag } = store.state, finished = Boolean(project.finishedAt), stage = projectStage(project.stage);
      const stages = el("ol", "life-stages");
      for (const entry of LIFE_PROJECT.stages) {
        const done = finished || entry.number < project.stage, row = el("li");
        row.dataset.state = done ? "done" : entry.number === project.stage ? "now" : "later";
        row.append(el("strong", "", `${entry.number}. ${entry.name}`), el("small", "", done ? "완료" : row.dataset.state === "now" ? "진행 중" : "다음"));
        stages.append(row);
      }
      const percent = percentOf(project), bar = el("div", "life-bar"), fill = el("span");
      bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "모의 건설 전체 진행"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100"); bar.setAttribute("aria-valuenow", String(percent));
      fill.style.width = `${percent}%`; bar.append(fill);
      const parts = [stages, bar, el("p", "life-fine", `전체 ${percent}% · 내가 보탠 재료 ${project.contributed}개. 처음 ${percentOf(LIFE_PROJECT.start)}%는 체험용으로 미리 채워 둔 값이에요.`)];
      if (finished) return [...parts, el("p", "life-result", "🎉 모의 건설이 공용 라운지까지 모두 끝났어요. 완공은 한 번만 기록돼요.")];
      const needs = el("ul", "life-needs");
      for (const { itemId, quantity: wanted } of stage.requirements) {
        const item = LIFE_ITEM_BY_ID.get(itemId), received = project.received[itemId] ?? 0, row = el("li");
        row.dataset.enough = String(received >= wanted);
        row.append(el("span", "", `${item.icon} ${item.name}`), el("strong", "", `${received} / ${wanted}`));
        needs.append(row);
      }
      parts.push(el("h3", "", `${stage.name}: ${stage.change}`), needs);
      const wanted = target();
      if (!wanted) return parts;
      const item = LIFE_ITEM_BY_ID.get(wanted.itemId);
      return [...parts, wanted.most ? el("p", "life-result", `가방: ${item.icon} ${item.name} ${bag[wanted.itemId]}개 · 1개 보탤 때마다 제작 XP +${buildXp(wanted.itemId, 1)}`)
        : el("p", "life-need-hint", `가방에 ${lifeItemSubject(item.itemId)} 없어요. ${item.hint}`)];
    },
    // The amount stands beside the button, not in the part that scrolls: a small screen would hide it there.
    actions(tools) {
      const { el, button, refresh } = tools, wanted = target();
      if (!wanted) return [];
      quantity = Math.max(1, Math.min(quantity, wanted.most));
      const confirm = button("shop-offer-buy life-confirm", asking ? "보태는 중…" : wanted.most ? `${lifeItemName(wanted.itemId)} ${quantity}개 보태기` : `${lifeItemSubject(wanted.itemId)} 필요해요`, () => give(tools), { disabled: !wanted.most || resting || asking, key: "confirm" });
      confirm.dataset.first = "";
      if (!wanted.most) return [confirm];
      const row = el("div", "life-give"), amount = el("div", "life-amount"), step = by => () => { quantity += by; refresh(); };
      amount.setAttribute("role", "group"); amount.setAttribute("aria-label", "보탤 수량");
      amount.append(button("life-step", "−", step(-1), { disabled: quantity <= 1 || asking, key: "less", label: "하나 적게" }), el("output", "", `${quantity}개`), button("life-step", "+", step(1), { disabled: quantity >= wanted.most || asking, key: "more", label: "하나 많이" }));
      row.append(amount, confirm);
      return [row];
    }
  });
}
