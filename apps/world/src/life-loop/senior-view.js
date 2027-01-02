// Talking to the senior of the living club: one errand at a time, accepted, reported and handed over by a
// deliberate press. Closing, walking off or changing the window leaves everything as it was.
import { journalName } from "../ui/campus-journal.js";
import { LIFE_GOAL, LIFE_ITEM, LIFE_ITEM_BY_ID } from "./life-loop-catalog.js";
import { isPending } from "./life-loop-ledger.js";
import { LIFE_SENIOR } from "./life-loop-places.js";
import { accountRefusal, keptWords } from "./life-loop-words.js";
import { gainWords } from "./life-rpg-growth.js";
import { DAILY_BY_ID, DAILY_QUESTS, dayKey, isExhibited, LIFE_QUEST, QUEST_STATUS, statusOf, TRACK_DAILY } from "./life-rpg-quests.js";
import { clockWords, errandOf, expiredWords, partsList, rewardWords } from "./quests-view.js";

const SETTLE_MS = 500; // the next offer stands where the last button was
const REFUSED = Object.freeze({
  NOT_DONE: "아직 남은 일이 있어요. 아래 목록을 확인해 주세요.", ALREADY_REPORTED: "이미 알린 의뢰예요.", ALREADY_ACCEPTED: "이미 받은 의뢰예요.", STALE_QUEST: "그 사이 의뢰가 바뀌었어요. 다시 확인해 주세요.",
  QUEST_LOCKED: "아직 열리지 않은 의뢰예요.", DAY_CHANGED: "날짜가 바뀌었어요. 오늘의 부탁을 다시 확인해 주세요.", UNKNOWN: "전하지 못했어요. 가방과 진행은 그대로예요."
});
const { OFFERED, ACTIVE, READY, REPORTED } = QUEST_STATUS;
const ORDER = [LIFE_QUEST.ROOM, LIFE_QUEST.CLUB, TRACK_DAILY];

export function createSeniorView({ store, createId, inReach = () => true, onDone = () => {}, otherGuidance = () => false, setTimer = setTimeout }) {
  // `asked` is one question on the screen: its key and what it was about. Pressing it twice is one answer.
  let asked = null, confirming = false, picked = null, resting = null, accepted = null;

  const topic = () => ORDER.find(id => statusOf(store.state, id, store.now()) !== REPORTED) ?? TRACK_DAILY;
  const frames = state => state.placements.filter(piece => piece.itemId === LIFE_ITEM.FRAME);
  function cancelHandover() { asked = null; confirming = false; resting = null; }
  function forget() { cancelHandover(); picked = null; accepted = null; }
  /** The same question keeps its key as long as it stands there; another one gets a new key. */
  function question(kind, about) {
    const print = JSON.stringify([kind, about]);
    if (asked?.print !== print) asked = { print, request: Object.freeze({ requestId: createId(), ...about }) };
    return asked.request;
  }
  function rest(refresh) {
    // Cancel, blur or closing and reopening can leave an older timer in flight.
    const token = {};
    resting = token;
    setTimer(() => {
      if (resting !== token) return;
      resting = null;
      refresh();
    }, SETTLE_MS);
  }
  /** Runs one confirmed press: here, now, and only if it still is the question on the screen. */
  function answer(run, request, button, tools, done) {
    if (resting || !button.isConnected || asked?.request !== request) return;
    if (!inReach()) return tools.close();
    const result = run(request);
    asked = null; confirming = false;
    if (isPending(result)) {
      // Nothing more can be pressed until the answer is there, also after closing and opening again.
      const token = resting = {};
      tools.refresh();
      result.then(given => { if (resting === token) resting = null; finish(given, tools, done); });
    } else finish(result, tools, done);
  }
  function finish(result, tools, done) {
    if (!result.ok) {
      picked = null;
      store.observeDay();
      return tools.refuse(accountRefusal(result.code) ?? REFUSED[result.code] ?? (result.code === "CLOCK_BACK" ? clockWords(result.day) : REFUSED.UNKNOWN));
    }
    rest(tools.refresh);
    done(result);
  }
  const accept = (id, request, button, tools) => answer(id === TRACK_DAILY ? store.acceptDaily : store.acceptQuest, request, button, tools, ({ receipt, replayed }) => {
    accepted = id; picked = null;
    tools.say("");
    if (!replayed) onDone({ type: "ACCEPT", receipt });
  });
  const report = (id, request, button, tools) => answer(id === TRACK_DAILY ? store.reportDaily : store.reportQuest, request, button, tools, ({ receipt, replayed }) => {
    const { stamp } = id === TRACK_DAILY ? {} : errandOf(store.state, id, store.now()), words = replayed ? "" : gainWords(receipt.xp, store.state.rpg.xp);
    accepted = null;
    tools.say([receipt.handed ? "액자 1개를 건넸어요" : id === TRACK_DAILY ? "오늘의 부탁을 알렸어요" : "첫 전시를 알렸어요", stamp && `‘${stamp}’ 도장`, words].filter(Boolean).join(" · "));
    if (!replayed) onDone({ type: "REPORT", receipt });
  });

  function speech(id, status) {
    const { state } = store;
    if (id === LIFE_QUEST.ROOM) {
      if (status === OFFERED) return isExhibited(state) && state.milestones.firstPlacedAt ? "방에 벌써 네 작품을 걸었다며? 어떤 풍경인지 나한테도 들려줄래?" : "방에 처음 놓을 물건은 뭘로 할래? 네가 만든 액자에 학교 풍경 한 장 걸어 보면 어때?";
      if (status === READY) return "정말 네 방에 풍경을 걸었구나! 직접 만든 액자라 더 좋다.";
      return state.milestones.firstPlacedAt ? "쿠션은 놓았네! 이제 가방에서 ‘탁상 액자 만들기’를 골라 봐. 그림은 네 장 중에 아무거나 좋아." : "서두를 것 없어. 폭신한 쿠션부터 하나 놓고, 액자는 그다음이야.";
    }
    if (id === LIFE_QUEST.CLUB) {
      if (status === OFFERED) return "네 방 이야기 듣고 나니 동아리방 벽이 허전하네. 액자를 하나만 더 만들어 줄래? 그림 없는 빈 액자면 돼.";
      if (status === READY) return confirming ? "가방의 빈 액자 1개를 건넬까요? 내 방의 액자는 그대로 남아요." : "새 액자 가져왔구나! 동아리방 창가에 놓을게.";
      if (state.rpg.quests.Q2.madeAt && !store.held(LIFE_ITEM.FRAME) && frames(state).length > 1) return "네 방 액자는 다 마음에 들어? 나한테 줄 하나를 골라 가방에 넣어 와 주면 돼.";
      return state.rpg.quests.Q2.madeAt ? "새 액자를 하나 만들었구나. 네 것까지 두 개가 되면 하나만 나눠 줘." : "통나무랑 철광석은 잔디광장 실습장에 있어. 네가 걸어 둔 액자는 그대로 두고!";
    }
    if (status === OFFERED) return "동아리방에 네 액자가 걸렸어! 오늘은 셋 중에 뭘 도와줄래?";
    if (status === READY) return "벌써 다 했어? 덕분에 오늘 할 일이 끝났어!";
    if (status === ACTIVE) return "천천히 해도 돼. 오늘 자정 전에만 알려 줘.";
    if (status === REPORTED) return "오늘은 정말 고마웠어. 내일 또 다른 부탁을 준비해 둘게!";
    return "어, 날짜가 이상한데? 시계를 한번 확인해 볼래?";
  }

  return Object.freeze({
    title: `💬 ${LIFE_SENIOR.name}`,
    get note() { return keptWords(store).senior; },
    onOpen() { forget(); store.observeDay(); },
    onClose: forget,
    /** Another window came in front: nothing half confirmed waits behind it. */
    interrupt() {
      if (!confirming && !asked) return false;
      if (confirming) cancelHandover();
      else asked = null;
      return true;
    },
    back(say) {
      if (!confirming) return false;
      cancelHandover();
      say("");
      return true;
    },
    render({ el, button, refresh }) {
      const { state } = store, at = store.now(), id = topic(), errand = errandOf(state, id, at), { status } = errand;
      // A refresh at midnight must not turn yesterday's choice into a new request.
      if (picked && picked.day !== dayKey(at)) { picked = null; asked = null; }
      const line = el("p", "life-speech", accepted === id && status === ACTIVE ? "고마워! 다 되면 여기로 와서 알려 줘." : speech(id, status)), parts = [line];
      line.setAttribute("aria-live", "polite");
      if (status === "CLOCK_BACK") return [...parts, el("p", "life-need-hint", clockWords(state.rpg.daily.day))];
      if (id === TRACK_DAILY && status === OFFERED) {
        if (state.rpg.daily.expired) parts.push(el("p", "life-need-hint", expiredWords(state.rpg.daily.expired)));
        const list = el("div", "life-dailies");
        list.setAttribute("role", "group"); list.setAttribute("aria-label", "오늘의 부탁");
        for (const quest of DAILY_QUESTS) {
          const card = button("life-recipe life-daily", null, () => {
            if (!card.isConnected) return;
            picked = { questId: quest.questId, day: dayKey(at) };
            refresh();
          }, { key: `daily-${quest.questId}` }), words = el("span", "life-daily-words");
          card.setAttribute("aria-pressed", String(picked?.questId === quest.questId));
          card.dataset.daily = quest.questId;
          words.append(el("strong", "", quest.name), el("small", "", quest.brief), el("small", "life-points", rewardWords(quest)));
          card.append(el("span", "life-recipe-icon", quest.icon), words);
          list.append(card);
        }
        return [...parts, list, el("p", "life-fine", "받기 전에는 마음껏 바꿔 고를 수 있고, 하루에 하나만 받아요. 받은 뒤에 한 일부터 세요.")];
      }
      const box = el("div", "life-errand");
      box.dataset.errand = id; box.dataset.state = status.toLowerCase();
      box.append(el("strong", "", `${errand.icon} ${errand.name}`));
      if (status !== REPORTED) box.append(el("p", "life-technique-text", errand.brief), partsList(el, errand.parts));
      if (id === LIFE_QUEST.ROOM && status === READY) {
        const card = Object.values(state.postcardByPlacementId)[0];
        if (card) box.append(el("p", "life-fine", `지금 걸린 풍경 · ${journalName(card)}`));
      }
      if (id === LIFE_QUEST.CLUB && status !== OFFERED) box.append(el("p", "life-fine", `가방의 빈 액자 ${store.held(LIFE_ITEM.FRAME)}개 · 내 방의 액자 ${frames(state).length}개`));
      box.append(el("p", "life-result", status === REPORTED ? "오늘의 부탁을 마쳤어요." : `보고하면 ${rewardWords(errand)}`));
      parts.push(box);
      if (!store.persistent) parts.push(el("p", "life-need-hint", "이 브라우저에 저장할 수 없어서 새로고침하면 사라져요."));
      return parts;
    },
    actions(tools) {
      const { el, button, close, say } = tools, { state } = store, at = store.now(), id = topic(), status = statusOf(state, id, at), row = el("div", "life-senior-actions");
      const main = (text, onPress, key, disabled = false) => {
        const press = button("shop-offer-buy life-confirm", text, () => { if (press.isConnected) onPress(press); }, { key, disabled: disabled || Boolean(resting) });
        press.dataset.first = "";
        return press;
      };
      const later = (text = "나중에 할게요") => button("life-take-back life-later", text, close, { key: "later" });
      const follow = (text, before = () => {}) => main(text, () => {
        before(); store.track(id); close();
        onDone({ type: "TRACK", text: otherGuidance() ? "지금 켜진 길 안내가 끝나면 의뢰 화살표가 나와요." : "왼쪽 위 목표가 이 의뢰를 따라가요." });
      }, "follow");
      if (status === OFFERED) {
        const about = id === TRACK_DAILY ? picked : { questId: id };
        if (!about) row.append(main("하나를 골라 주세요", () => {}, "accept", true), later());
        else {
          const request = question("ACCEPT", about);
          row.append(main(id === TRACK_DAILY ? `‘${DAILY_BY_ID.get(about.questId).name}’ 받기` : "의뢰 받기", press => accept(id, request, press, tools), "accept"), later());
        }
      } else if (status === READY && id === LIFE_QUEST.CLUB && !confirming) {
        row.append(main(`${LIFE_ITEM_BY_ID.get(LIFE_ITEM.FRAME).name} 건네기`, () => {
          confirming = true;
          asked = null;
          rest(tools.refresh);
          say("");
        }, "hand"), later());
      } else if (status === READY) {
        const about = id === TRACK_DAILY ? { questId: state.rpg.daily.questId, day: state.rpg.daily.day } : { questId: id, acceptedAt: state.rpg.quests[id].acceptedAt }, request = question("REPORT", about);
        row.append(main(id === LIFE_QUEST.CLUB ? "네, 1개를 건넬게요" : id === LIFE_QUEST.ROOM ? "첫 전시 알리기" : "오늘의 부탁 알리기", press => report(id, request, press, tools), "report"),
          id === LIFE_QUEST.CLUB ? button("life-take-back life-later", "취소", () => { cancelHandover(); say("", "hand"); }, { key: "cancel" }) : later());
      } else if (status === ACTIVE && state.rpg.tracking !== id) {
        const making = id === LIFE_QUEST.CLUB && !state.rpg.quests.Q2.madeAt;
        row.append(making ? follow("액자 더 만들기 · 추적", () => store.chooseGoal(LIFE_GOAL.FRAME)) : follow("이 의뢰 추적하기"), later());
      } else row.append(main("다녀올게요", close, "leave"));
      return [row];
    }
  });
}
