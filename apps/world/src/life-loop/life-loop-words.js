// What the panels say about where a ledger is kept, and why an account's ledger did not do something.
const DEVICE = Object.freeze({
  label: "기기 저장", saved: true,
  bag: "시험 재료예요. 계정 가방과 따로이고 이 기기에만 남아요.",
  quests: "이 기기의 생활 실습이에요. 계정 퀘스트나 재화와는 따로예요.",
  workbench: "시험 재료로 만들어요. 계정의 재화나 가방은 쓰지 않아요.",
  project: "모의 진행이에요. 실제 공사나 다른 이용자의 기여가 아니고, 이 기기에만 남아요.",
  senior: "생활 실습 의뢰예요. 진행과 보상은 이 기기에만 남아요.",
  growth: "이 기기의 생활 실습 기록이에요. 게임 레벨이나 낚시 기술과는 따로예요.",
  buyer: "체험 중에는 값만 볼 수 있어요. 로그인하면 모은 물건을 팔 수 있어요."
});
const ACCOUNT = Object.freeze({
  label: "계정 저장", saved: true,
  bag: "내 계정의 생활 재료예요. 다른 기기에서도 이어져요.",
  quests: "내 계정의 생활 의뢰예요. 게임의 메인 퀘스트와는 따로예요.",
  workbench: "내 계정의 재료로 만들어요. 만들면 재료가 바로 줄어요.",
  project: "내 계정의 모의 건설이에요. 실제 공사나 다른 이용자의 기여는 아니에요.",
  senior: "생활 실습 의뢰예요. 진행과 보상은 내 계정에 남아요.",
  growth: "내 계정의 생활 성장이에요. 게임 레벨이나 낚시 기술과는 따로예요.",
  buyer: "판 물건은 되돌릴 수 없어요. 코인은 내 지갑에 바로 들어와요."
});
const WORDS = Object.freeze({
  DEVICE, MEMORY: Object.freeze({ ...DEVICE, label: "저장 불가", saved: false }),
  ACCOUNT, OFFLINE: Object.freeze({ ...ACCOUNT, label: "연결 끊김", saved: false }), LOADING: Object.freeze({ ...ACCOUNT, label: "불러오는 중", saved: false })
});
/** The words for the ledger as it is kept now. A bare ledger of this device has no `kept`. */
export const keptWords = ({ kept, persistent }) => WORDS[kept] ?? (persistent ? WORDS.DEVICE : WORDS.MEMORY);

const REFUSED = Object.freeze({
  NO_ANSWER: "서버의 답을 받지 못했어요. 다시 누르면 같은 요청으로 확인해서 두 번 처리되지 않아요.",
  LOADING: "내 생활 기록을 불러오는 중이에요. 잠시 뒤 다시 해 주세요.",
  CLOSED: "생활 기록 저장이 잠시 멈췄어요. 지금까지의 기록은 그대로예요.",
  ACCOUNT_CHANGED: "계정이 바뀌어서 멈췄어요.",
  ACCOUNT_UNAVAILABLE: "지금 이 계정으로는 할 수 없어요.", PERMANENT_ACCOUNT_REQUIRED: "정식 계정으로 로그인해 주세요.",
  UNAVAILABLE: "서버가 요청을 처리하지 못했어요. 가방과 기록은 그대로예요."
});
/** Why the server side said no, or undefined when the reason is one of the rules themselves. */
export const accountRefusal = code => REFUSED[code];
