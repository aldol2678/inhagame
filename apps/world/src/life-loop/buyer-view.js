// The stall: what the buyer pays, how much of the day and the week is left, and a deliberate amount to sell.
//
// A sale cannot be taken back, so the button says what goes and what comes before it is pressed. The price on the
// screen travels with the wish; when the server's price is another one, nothing is sold and the new one is shown.
import { LIFE_ITEM_BY_ID, LIFE_ITEM_KIND, LIFE_OFFER, lifeItemName } from "./life-loop-catalog.js";
import { isPending, whenSettled } from "./life-loop-ledger.js";
import { LIFE_BUYER } from "./life-loop-places.js";
import { coinsLeft } from "./life-loop-progress.js";
import { accountRefusal, keptWords } from "./life-loop-words.js";

const SETTLE_MS = 350;
const coins = value => `${value.toLocaleString("ko-KR")}코인`;
const REFUSED = Object.freeze({
  BUYING_CLOSED: "지금은 물건을 사지 않아요. 가방은 그대로예요.", NOT_BOUGHT: "이 물건은 지금 사지 않아요. 가방은 그대로예요.",
  PRICE_CHANGED: "값이 바뀌었어요. 새 값을 확인하고 다시 눌러 주세요.", NOT_ENOUGH: "가방의 수량이 모자라요.", ACCOUNT_ONLY: "로그인하면 팔 수 있어요.", UNKNOWN: "팔지 못했어요. 가방과 코인은 그대로예요."
});
const capRefusal = ({ weekly, most }) => `${weekly ? "이번 주" : "오늘"} 살 수 있는 만큼을 넘어요. ${most ? `앞으로 ${most}개까지 살 수 있어요.` : weekly ? "월요일에 다시 와 주세요." : "내일 다시 와 주세요."}`;

/** How many of an item can be sold now: what is in the bag, as far as the coins of the day and week reach. */
export const mostToSell = (market, { itemId, unitPrice }, held) => Math.min(held(itemId), Math.floor(coinsLeft(market) / unitPrice));

export function createBuyerView({ store, createId, inReach = () => true, onSold = () => {}, setTimer = setTimeout }) {
  let itemId = null, quantity = 1, resting = false, asking = false;
  const market = () => store.state.market ?? null;
  const offers = () => (market() ?? LIFE_OFFER).prices.filter(entry => LIFE_ITEM_BY_ID.has(entry.itemId));
  const chosen = () => offers().find(entry => entry.itemId === itemId) ?? offers()[0] ?? null;
  /** Something made that can go right now, or whatever else can; else simply the first. */
  function choose() {
    const now = market(), list = offers(), sellable = now ? list.filter(entry => mostToSell(now, entry, store.held) > 0) : [];
    itemId = (sellable.find(entry => LIFE_ITEM_BY_ID.get(entry.itemId).kind !== LIFE_ITEM_KIND.RAW) ?? sellable[0] ?? list[0])?.itemId ?? null;
    quantity = 1;
  }

  function sell({ say, refuse, refresh, close }) {
    const now = market(), offer = chosen();
    if (resting || asking || !now || !offer || mostToSell(now, offer, store.held) < 1) return;
    if (!inReach()) return close();
    const answer = store.sell({ requestId: createId(), shopId: now.shopId, itemId: offer.itemId, quantity, priceVersion: offer.priceVersion });
    asking = isPending(answer);
    if (asking) refresh();
    whenSettled(answer, result => {
      asking = false;
      if (!result.ok) return refuse(result.code === "CAP_REACHED" ? capRefusal(result) : accountRefusal(result.code) ?? REFUSED[result.code] ?? REFUSED.UNKNOWN);
      const { receipt } = result;
      quantity = 1; resting = true;
      setTimer(() => { resting = false; refresh(); }, SETTLE_MS);
      say(`${lifeItemName(receipt.itemId)} ${receipt.quantity}개를 팔아 ${coins(receipt.coins)}을 받았어요. 지갑에 ${coins(receipt.balanceAfter)}이 있어요.`);
      onSold(receipt);
    });
  }

  function limits(el, now) {
    const box = el("div", "life-caps");
    for (const [name, sold, cap] of [["오늘", now.soldToday, now.dailyCap], ["이번 주", now.soldThisWeek, now.weeklyCap]]) {
      const row = el("div", "life-cap"), bar = el("div", "life-bar life-xp"), fill = el("span");
      bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", `${name} 판 금액`);
      bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(cap)); bar.setAttribute("aria-valuenow", String(Math.min(sold, cap)));
      fill.style.width = `${Math.min(100, Math.round(sold / cap * 100))}%`; bar.append(fill);
      row.append(el("small", "", `${name} ${sold} / ${coins(cap)}`), bar);
      box.append(row);
    }
    return box;
  }
  return Object.freeze({
    title: `🪙 ${LIFE_BUYER.name} · 물건 팔기`,
    get note() { return keptWords(store).buyer; },
    onOpen() { asking = false; choose(); },
    render({ el, button, refresh }) {
      const now = market(), offer = chosen(), parts = [];
      if (now) parts.push(limits(el, now));
      else if (store.kept === "ACCOUNT" || store.kept === "OFFLINE") parts.push(el("p", "life-need-hint", REFUSED.BUYING_CLOSED));
      const list = el("div", "life-recipes life-offers");
      list.setAttribute("role", "group"); list.setAttribute("aria-label", "팔 물건");
      for (const entry of offers()) {
        const item = LIFE_ITEM_BY_ID.get(entry.itemId), held = store.held(entry.itemId);
        const choice = button("life-recipe", null, () => { itemId = entry.itemId; quantity = 1; refresh(); }, { key: `sell-${entry.itemId}`, label: `${item.name}, 한 개 ${coins(entry.unitPrice)}, 가방에 ${held}개` });
        choice.setAttribute("aria-pressed", String(entry === offer));
        choice.dataset.item = entry.itemId; choice.dataset.held = String(held);
        choice.append(el("span", "life-recipe-icon", item.icon), el("strong", "", item.name), el("small", "life-price", coins(entry.unitPrice)), el("small", "", `가방 ${held}개`));
        list.append(choice);
      }
      parts.push(list);
      if (!offer) return parts;
      const item = LIFE_ITEM_BY_ID.get(offer.itemId), most = now ? mostToSell(now, offer, store.held) : 0, held = store.held(offer.itemId);
      if (now && !held) parts.push(el("p", "life-need-hint", `가방에 ${item.name} 0개 · ${item.kind === LIFE_ITEM_KIND.RAW ? item.hint : "작업대에서 만들 수 있어요."}`));
      else if (now && !most) parts.push(el("p", "life-need-hint", capRefusal({ weekly: now.weeklyCap - now.soldThisWeek < now.dailyCap - now.soldToday, most: 0 })));
      else if (now) parts.push(el("p", "life-result", `${quantity}개 × ${coins(offer.unitPrice)} = ${coins(quantity * offer.unitPrice)} · 최대 ${most}개`));
      if (item.kind === LIFE_ITEM_KIND.FURNITURE) parts.push(el("p", "life-fine", "가방에 있는 것만 팔아요. 내 방에 놓은 가구는 그대로예요."));
      return parts;
    },
    actions(tools) {
      const { el, button, refresh } = tools, now = market(), offer = chosen();
      if (!offer) return [];
      const most = now ? mostToSell(now, offer, store.held) : 0;
      quantity = Math.max(1, Math.min(quantity, most));
      const text = asking ? "파는 중…" : most ? `${lifeItemName(offer.itemId)} ${quantity}개 팔고 ${coins(quantity * offer.unitPrice)} 받기`
        : now ? store.held(offer.itemId) ? "더 팔 수 없어요" : "가방에 없어요" : store.canReset ? store.closed ? "아직 준비 중이에요" : "로그인하면 팔 수 있어요" : "지금은 팔 수 없어요";
      const confirm = button("shop-offer-buy life-confirm", text, () => sell(tools), { disabled: !most || resting || asking, key: "confirm" });
      confirm.dataset.first = "";
      if (!most) return [confirm];
      const row = el("div", "life-give"), amount = el("div", "life-amount"), step = by => () => { quantity += by; refresh(); };
      amount.setAttribute("role", "group"); amount.setAttribute("aria-label", "팔 수량");
      amount.append(button("life-step", "−", step(-1), { disabled: quantity <= 1 || asking, key: "less", label: "하나 적게" }), el("output", "", `${quantity}개`), button("life-step", "+", step(1), { disabled: quantity >= most || asking, key: "more", label: "하나 많이" }));
      row.append(amount, confirm);
      return [row];
    }
  });
}
