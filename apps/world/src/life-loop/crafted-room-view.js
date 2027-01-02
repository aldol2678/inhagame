// Reuse the workbench's blocking panel, so a touch on a postcard cannot also move
// the camera. All mutations address a placement ID, never an index in the list.
import { goalButtons } from "./bag-view.js";
import { journalName } from "../ui/campus-journal.js";
import { whenSettled } from "./life-loop-ledger.js";
import { accountRefusal } from "./life-loop-words.js";
import { LIFE_ITEM, LIFE_ITEM_BY_ID, LIFE_POSTCARD_IDS, lifeItemName } from "./life-loop-catalog.js";

export function createCraftedRoomView({ store, layer, createId, choices, inMyRoom, closeRoom, start, toBag }) {
  let selected = null, enjoying = false, changing = false;
  const keyOf = choice => choice.id ?? choice.itemId;
  const current = () => choices().find(choice => keyOf(choice) === selected);
  const currentCard = piece => store.state.postcardByPlacementId[piece.id];

  function takeBack() {
    const piece = current();
    if (enjoying || !piece?.id || !inMyRoom()) return;
    closeRoom(); toBag(piece);
  }

  const view = Object.freeze({
    get title() { return enjoying ? "내 방 · 작품 감상" : "내 방 · 직접 만든 가구"; },
    get note() { return enjoying ? "직접 만든 탁상 액자" : "가방에서 꺼내거나 가까이 있는 가구를 골라 보세요."; },
    back(say) {
      if (!enjoying) return false;
      enjoying = false;
      say("", "enjoy");
      return true;
    },
    onOpen() { const [nearest] = choices(); selected = nearest ? keyOf(nearest) : null; },
    onClose() { selected = null; enjoying = false; },
    render({ el, button, say, refuse }) {
      const piece = current(), list = el("div", "life-room-list");
      if (enjoying) {
        const card = piece?.id && currentCard(piece), canvas = card && layer.canvas(card);
        if (!canvas) return [el("p", "life-fine", "지금은 감상할 엽서가 없어요.")];
        const figure = el("figure", "life-exhibit"), print = el("div", "life-print");
        canvas.setAttribute("aria-label", journalName(card));
        print.append(canvas);
        figure.append(print, el("figcaption", "", journalName(card)));
        if (!store.state.awaitingGoal) return [figure];
        const goals = goalButtons(store, { el, button }, closeRoom);
        if (!goals?.querySelector("button:not(:disabled)")) return [figure, el("p", "life-fine", "가구를 가방에 넣으면 새 목표를 고를 수 있어요.")];
        return [figure, el("h3", "", "다음엔 무엇을 해 볼까요?"), goals];
      }
      for (const choice of choices()) {
        const { id, itemId } = choice, item = LIFE_ITEM_BY_ID.get(itemId), key = keyOf(choice);
        const option = button("life-recipe", null, () => {
          if (!option.isConnected || !inMyRoom()) return;
          selected = key; say("");
        }, { key });
        const same = store.state.placements.filter(p => p.itemId === itemId);
        const title = id && same.length > 1 ? `${item.name} ${same.indexOf(choice) + 1}` : item.name;
        const where = !id ? `가방 · ${store.held(itemId)}개`
          : itemId === LIFE_ITEM.FRAME ? journalName(currentCard(choice)) ?? "빈 액자" : choice.surface === "bed" ? "침대" : "바닥";
        option.dataset[id ? "placement" : "item"] = key;
        option.setAttribute("aria-pressed", String(selected === key));
        if (selected === key) option.dataset.first = "";
        option.append(el("strong", "", `${item.icon} ${title}`), el("small", "", where));
        list.append(option);
      }
      if (!piece) return [list, el("p", "life-fine", "다시 가까이 가서 가구를 선택해 주세요.")];
      if (!piece.id || piece.itemId !== LIFE_ITEM.FRAME) return [list, el("p", "life-fine",
        piece.itemId === LIFE_ITEM.FRAME ? "오른쪽 책상 앞으로 가세요. 액자를 놓으면 엽서를 끼울 수 있어요." : "바닥이나 침대 위에 놓을 수 있어요.")];

      const card = currentCard(piece), print = el("div", "life-print"), gallery = el("div", "life-gallery");
      const canvas = card && layer.canvas(card);
      if (canvas) {
        canvas.setAttribute("aria-label", journalName(card));
        print.append(canvas);
      } else print.textContent = card ? "다시 그림을 골라 보세요." : "빈 액자";
      const edit = id => {
        if (changing || !gallery.isConnected || !inMyRoom() || selected !== piece.id) return;
        if (id && !layer.canvas(id)) return refuse("그림을 불러오지 못했어요. 다시 눌러 보세요.");
        if (id === card) return say("");
        changing = true;
        whenSettled(store.setPostcard({ requestId: createId(), placementId: piece.id, postcardId: id }), result => {
          changing = false;
          if (!result.ok) return refuse(accountRefusal(result.code) ?? "엽서를 바꾸지 못했어요. 액자를 다시 선택해 주세요.");
          if (result.receipt.firstExhibit && !result.replayed) {
            say(`✦ 첫 작품 완성! 책상에 ‘${journalName(id)}’ 엽서를 전시했어요.`, "enjoy");
          } else say("");
        });
      };
      for (const id of LIFE_POSTCARD_IDS) {
        const choice = button("life-postcard", journalName(id), () => edit(id), { key: id });
        choice.dataset.postcard = id;
        choice.setAttribute("aria-pressed", String(id === card));
        gallery.append(choice);
      }
      const controls = el("div", "life-picture-tools");
      controls.append(el("h3", "", card ? `${journalName(card)} · 엽서 바꾸기` : "엽서 끼우기"));
      if (canvas) {
        const enjoy = button("life-enjoy", "크게 감상", () => {
          if (!enjoy.isConnected || !inMyRoom() || selected !== piece.id || currentCard(piece) !== card) return;
          enjoying = true;
          say("", "back");
        }, { key: "enjoy", label: `${journalName(card)} 엽서 크게 감상` });
        controls.append(enjoy);
      }
      if (card) controls.append(button("life-link life-clear-postcard", "엽서 빼기", () => edit(null), { key: "clear" }));
      return [list, controls, print, el("p", "life-fine", "캠퍼스 기본 엽서"), gallery];
    },
    actions({ el, button, close, say }) {
      if (enjoying) {
        const back = button("shop-offer-buy life-confirm", "액자로 돌아가기", () => {
          if (back.isConnected) view.back(say);
        }, { key: "back" });
        return [back];
      }
      const piece = current();
      if (!piece) return [];
      const label = `${lifeItemName(piece.itemId)} ${piece.id ? "옮기기" : "놓기"}`;
      const confirm = button("shop-offer-buy life-confirm", label, () => {
        if (!confirm.isConnected || !inMyRoom()) return;
        close(); start(piece.itemId, piece.id ? piece : null);
      }, { key: "place" });
      if (!piece.id) return [confirm];
      const take = button("life-take-back", "가방에 넣기", () => { if (take.isConnected) takeBack(); }, { key: "bag" });
      const actions = el("div", "life-room-actions");
      actions.append(confirm, take);
      return [actions];
    }
  });
  return { view, takeBack, get hasPiece() { return Boolean(!enjoying && selected && current()?.id); } };
}
