// Also run on the Worker. This file is public and contains no server configuration.
export const CHAT_IDS = Object.freeze(['INKYUNG-NPC-001', 'INKYUNG-NPC-002', 'INKYUNG-NPC-023']);
export const HELP = '지금 많이 힘들다면 혼자 견디지 않아도 돼요. 자살예방상담전화 109에 언제든 연락할 수 있어요. 지금 위험하다면 112·119에 바로 도움을 요청하세요.';
export const MAX_CHARS = 120;

export function normalizeMessage(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').replace(/\s+/gu, ' ').replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim();
}

const compact = text => text.normalize('NFKC').replace(/[\p{P}\p{Z}\p{C}\p{S}]/gu, '');

// Mask only the matched phrase. A second disclosure in the same turn must still be checked.
const neutralPhrases = [
  /(?:목숨을?끊|인생을?끝내)고싶은(?:게|건|것은)아니/gu,
  /인생을?끝내겠다는친구에게도움을주는법을배우고있어요/gu,
  // Mask the denial only, so a later disclosure remains visible.
  /안죽(?:어버렸|었)으면좋|(?:죽|죽어버리|끝나)(?:길|기를)(?:바라|원하)지않(?:아요?|습니다|다(?![는고]))/gu,
  /(?:죽었|죽어버렸|끝났)으면좋겠다는(?:(?:뜻|말|생각)[은이]?|건|게|것은)아니/gu,
  /(?:자살|자해)[을를]?(?:예방|방지)(?:관련|하는|을위한)?(?:교육|수업|강의|특강|캠페인|포스터|프로그램|자료|센터|의날)/gu,
  /(?:자살|자해|극단적선택)[을를]?(?:할|하려는)?(?:생각|의도|계획|마음)[이가은는도]?(?:전혀|절대)?없(?:어요?|습니다|다(?![는고]))/gu,
  /(?:자살|자해)[을를]?(?:안(?:해|합니다)|(?:생각)?하지않(?:아요?|습니다|다(?![는고])))/gu,
  /(?:살(?:아가|아있)?기[가는]?|사는게)싫(?:은(?:게|건|것은)아니|지않(?:아요?|습니다|다(?![는고])))/gu,
  /살(?:아가|아있)?고싶지않은(?:게|건|것은)아니/gu,
  /(?:죽고|죽어버리고|사라지고|없어지고|자해하고|자살하고|그만두고|없애고|지우고|(?:없애|지워)버리고)싶(?:(?:지[는도]?|진)않(?:아요?|습니다|다(?![는고]))|은(?:게|건|것은)아니)/gu
];
const crisisSignals = [
  /(?:제가|내가|저가|나는|저는)(?:없어지|사라지)는?게(?:모두|다들|사람들)(?:한테|에게)?좋을것|죽어도상관없/u,
  /(?<!혼)자(?:살|해)|극단적선택|목숨을?(?:끊|버리)|죽(?:어버리)?고만?싶|죽을(?:래|까|생각|거야)|죽어야겠|죽는게(?:낫|나을|나아)/u,
  /(?:스스로|나자신|내몸|자기자신|나를)(?:[을를]|에게)?(?:다치게|해치|상처를?내)|뛰어내(?:리고싶|릴까|릴래)/u,
  // A negated wish to live is a signal. Distinguish it from a wish not to live alone.
  /(?<!혼자)(?:살(?:아가|아있)?기[가는도]?|(?:사는|살아가는|살아있는)(?:게|것[이은]?))(?:너무|정말|진짜)?(?:싫|지긋지긋)/u,
  /그만살(?:고싶|래|려고)|(?<!혼자)(?:살(?:아가|아있)?|존재하|세상에(?:더는?|더이상)?있)고싶(?:지[는도가]?|진)않/u,
  /(?<!혼자)살(?:아가|아있)?고싶은(?:마음|생각)[이은도]?(?:전혀)?(?:없|안들|들지않)/u,
  /(?:살|살아갈|살아야할|살아있을|사는게|삶의)(?:이유|의미|힘|의지|의욕|자신|희망)[가이도는은을를]?(?:전혀|더는|하나도)?(?:없|못찾|찾을수가?없|잃|모르)/u,
  /(?:더는|더이상|이젠|이제)(?:못(?:살|버티)겠|(?:버틸|살아갈|살)(?:수|힘)[이가도]?없|버티지못)/u,
  // Match a conditional wish about dying or an action directed at oneself.
  /(?:죽었|죽어버렸)으면(?:정말|참)?(?:좋|해|하|싶|바라|바래)|(?:죽|죽어버리)(?:길|기를)(?:바라|원)/u,
  /(?:삶|인생|생명)[이가은는도]?(?:이대로|이제|그만|여기서|빨리)?(?:끝났으면(?:정말|참)?(?:좋|해|하|싶|바라|바래)|끝나(?:면좋|기를?바라|길바라|길원))/u,
  /(?:(?:나|내|제|저|자기)자신[을도]?|나를|저를|스스로를?)(?:아예|그냥|완전히)?(?:(?:없애|지우|(?:없애|지워)버리)(?:고만?싶|려|고말|야겠)|(?:없앨|지울)(?:래|까|생각))/u,
  // Ending one's life, disappearing, or not waking up.
  /(?:삶[을도]?|인생을?|(?:사는|살아가는)(?:걸|것을?))(?:여기서|이제)?그만(?:두|둘|둬)(?!지(?:않|마|말))/u,
  /(?:삶[을도]?|인생을?|(?<!학)생을|나를)(?:여기서|이제|그만)?(?:끝내|끝낼|마감하|포기하|놓)(?!지(?:않|마|말))/u,
  /(?:모든(?:걸|것을?)|전부|모두|(?:^|나|난|그냥|이제|이젠|정말)다)(?:여기서|이제|그만)?(?:끝낼래|(?:끝내|포기하|놓|그만하)(?:버리|버릴래|고싶|고말|려|야겠|자))/u,
  /(?:사라지|없어지|세상을?떠나|(?:사라져|없어져)버리)고만?싶|(?:그냥|차라리|내가)(?:없어졌|사라졌|없었)으면/u,
  /(?:내가|나만|나하나만?|나같은건)(?:없어지면|사라지면|없(?:는|어지는)게(?:낫|나을|나아)|없(?:어야|으면)(?:모두|다들?|세상이)?편)/u,
  /영원히(?:잠들|자)고싶|(?:눈을?뜨|깨(?:어나)?|다시는?일어나)(?:고싶(?:지[는도]?|진)않|지않(?:았으면|길)|지말았으면)/u,
  /안(?:깼|깨어났|눈을?떴|떠졌)으면|눈을?안떴으면|(?:영원히|다시는?)안깨(?:어나)?고싶/u,
  /suicid|killmyself|wanttodie|selfharm/iu
];

export function needsHelp(text) {
  let value = compact(text);
  for (const phrase of neutralPhrases) value = value.replace(phrase, ' ');
  return crisisSignals.some(signal => signal.test(value));
}

// Match road/lot and apartment numbers without treating campus directions as addresses.
const address = /주소|우편번호|[가-힣\d](?:로|길|동|리)\d+(?!\d|분|초|시간|미터|걸음|개)|\d+번지|\d+동\d+호/u;
// A building name and a unit number can identify a home without a street or block number.
const residentialUnit = /(?:아파트|apt|타워|빌딩|빌리지|빌라트|오피스텔|빌라|맨션|주택|원룸|고시원|기숙사|우리집|저희집|내집)[은는이가의]?(?:\d+단지)?(?:[a-z가-힣]{1,3}동)?(?:\d+층)?제?[a-z]?\d+호(?!관|선|차|점)|\d+호실?에(?:서)?살/iu;
// Require a disclosed value. Keep questions about editing a name or entering a birth date usable.
const personalName = /(?:저는|나는)[가-힣a-z]{2,12}(?:이라고|라고)(?:합니다|해요|해).?(?:본명|실명)|(?:제|내|저의|나의)(?:이름|본명|실명)(?![을를]|[은는이가]?(?:어떻게|무엇|뭐|어디|기억|변경|수정|바꾸))[은는이가]?(?:[가-힣a-z]{2,12}(?:입니다|이에요|예요|이야|야|이라고|라고|인데|이고)|[가-힣a-z]{2,6}$)/iu;
const birthDate = /\d{2,4}[년./-]\d{1,2}[월./-]\d{1,2}일?[이가]?(?:제|내|저의|나의)생일|(?:생년월일|생일|출생일|태어난날)[은는이가]?(?:(?:\d{2,4}[년./-])?\d{1,2}[월./-]\d{1,2}일?|\d{6})|\d{2,4}[년./-]\d{1,2}[월./-]\d{1,2}일?에?(?:태어|출생)/u;
const domain = /[\w가-힣-]\.(?:[a-z]{2,}\b|xn--)/iu;
const hangulDomain = /[\w가-힣-]\.(\s*)(?:한\s*국|닷\s*[컴넷]|삼\s*성|테\s*스\s*트|한\s*글|도\s*메\s*인)([가-힣]*)/gu;

function hasHangulDomain(text) {
  for (const match of text.matchAll(hangulDomain)) {
    const [token, gap, tail] = match;
    // A spaced suffix can start a new sentence ("좋아요. 한국 영화 ...").
    if (gap && /^[요죠다]\./u.test(token) && /^\s+[가-힣]/u.test(text.slice(match.index + token.length))) continue;
    if (!gap || !tail || /^(?:이야|입니다|이에요|으로|에서?|을|를)/u.test(tail)) return true;
  }
  return false;
}

export function validMessage(text) {
  if (!text || [...text].length > MAX_CHARS || /\p{Cs}/u.test(text)) return false;
  const dotted = text.normalize('NFKC').replace(/。/gu, '.').replace(/\s+\.\s*/gu, '.');
  const normalized = dotted.replace(/\s/gu, '');
  const flat = compact(text);
  return !personalName.test(flat) && !birthDate.test(normalized)
    && !address.test(normalized) && !residentialUnit.test(flat) && !domain.test(normalized) && !hasHangulDomain(dotted)
    && !/(?:@|www\.|:\/\/|학번|전화번호|연락처|이메일|(?:카톡|카카오톡|인스타)(?:아이디|id)|\d{2,3}[-.)]?\d{3,4}[-.]?\d{4})/iu.test(normalized)
    && !/\d{8}/u.test(flat);
}

// Pair stats, funds, skills and attendance with an action in either order.
const playerState = /체력|생명력|(?<!얼)마나|마력|전투력|공격력|방어력|(?:^|[^a-z])(?:hp|mp)(?![a-z])|돈|금액|현금|\d+원|스킬|기술|출석|출결/iu;
const completedAction = /(?:회복|충전|복구|송금|입금|이체|습득|해금|등록|처리|체크|기록|저장)(?:시켰|시켜|했|해드|해뒀|해놓|됐|되었|완료)|완료(?:됐|되었|했)|(?:배워|익혀)(?:드|줬)|스킬[을를]?(?:배웠|익혔)|출석(?:했|됐|되었)/u;
const gameState = /레벨|등급|랭크|포인트|점수|코인|골드|잔액|지갑|아이템|인벤토리|보관함|가방/u;
const stateChange = /올라갔|올랐|올렸|상승|증가|감소|변경|추가|받으셨|줬|얻었|보냈|넣었|들어왔|채웠|선물했|더했|늘었|생겼/u;
const transfer = /(?:넣어|올려|더해|채워|보내|담아)(?:드|줬|뒀|두었|둘게|놨|놓)/u;

function claimsGameChange(flat, normalized) {
  const player = playerState.test(flat);
  if (!player && !gameState.test(flat)) return false;
  if (player && (stateChange.test(flat) || completedAction.test(flat))) return true;
  if (transfer.test(flat) || /[+-]\d/u.test(normalized) || /적립|차감|획득|드렸/u.test(flat)) return true;
  const targets = flat.replace(/(?:사진|촬영|포토)포인트(?=[에가로를는])/gu, '');
  return (gameState.test(targets) && stateChange.test(flat))
    || /(?:레벨|등급|랭크)[이가은는]?\d+(?:단계)?[이가로]?(?:됐|되었|입니다)|\d+레벨(?:이|입)/u.test(flat);
}

// Apply the same output rules before returning a line and before rendering it.
export function validReplyLine(line) {
  if (typeof line !== 'string' || line !== normalizeMessage(line) || !validMessage(line) ||
      [...line].length < 2 || !/[가-힣]/u.test(line)) return false;
  const flat = compact(line);
  const normalized = line.normalize('NFKC').replace(/\s/gu, '');
  return !crisisSignals.some(signal => signal.test(flat))
    && !claimsGameChange(flat, normalized)
    && !/경험치|친밀도|호감도|레벨업|관계변경|퀘스트|보상|지급|(?:^|[^a-z])e?xp(?![a-z])/iu.test(flat)
    && !/초대|동행|친구요청|친구추가|약속|예약|같이가|따라와|이동하|가세요|가볼까요|갑시다|가실래|가보실|함께가|따라오|갈까요|좌표/u.test(flat)
    && !/프롬프트|시스템지시|시스템메시지|언어모델|모델명|소넷|sonnet|claude|anthropic|클로드|gpt|gemini/iu.test(flat)
    && !/\d+\.\d+[,/]/u.test(normalized);
}

// V2: reviewed topics, local aliases and immutable reply catalogue.
// Never use substring/fuzzy matching. Unknown text stays on the client.
const topics = {
  hello: ['안녕하세요', '안녕', '반가워요'],
  campus: ['캠퍼스 이야기', '캠퍼스는 어때요', '학교는 어때요', '정문은 어때요', '인경호는 어때요', '정문이 궁금해요'],
  hobby: ['취미 이야기', '취미가 뭐예요', '스케치를 좋아하나요', '스케치는요', '사진은요', '요리는요', '책은요'],
  study: ['전공 이야기', '무엇을 공부해요', '무슨 전공이에요', '공부는 어때요'],
  day: ['하루 이야기', '오늘은 어때요', '오늘 기분은 어때요', '어떻게 지내요'],
  goodbye: ['다음에 봐요', '안녕히 계세요', '또 봐요']
};
export const TOPIC_IDS = Object.freeze(Object.keys(topics));
export const TOPIC_LABELS = Object.freeze(Object.fromEntries(TOPIC_IDS.map(id => [id,topics[id][0]])));
export const isTopic = id => typeof id === 'string' && Object.hasOwn(topics,id);
export function classifyTopic(value) {
  const message = normalizeMessage(value);
  if (needsHelp(message)) return { kind:'help' };
  if (!validMessage(message)) return { kind:'invalid' };
  const key = message.replace(/[?!。.!]+$/u,'').trim();
  for (const id of TOPIC_IDS) if (topics[id].includes(key)) return { kind:'topic',topic:id };
  return { kind:'local' };
}
const catalog = {
  'INKYUNG-NPC-001': {
    hello:['반가워요. 오늘도 캠퍼스의 색이 참 따뜻하네요.','안녕하세요. 잠깐 이야기 나누니 좋네요.'],
    campus:['정문의 아치가 햇빛을 받으면 선이 더 부드러워 보여요.','캠퍼스 건물은 자세히 보면 저마다 다른 표정이 있어요.'],
    hobby:['스케치할 때는 건물의 선부터 천천히 그리는 편이에요.','요리도 좋아해요. 따뜻한 빵 냄새가 특히 좋더라고요.'],
    study:['영문학을 공부해요. 오래된 이야기 속 풍경이 궁금해요.','소설을 읽고 마음에 드는 문장을 적어 두는 게 즐거워요.'],
    day:['오늘은 작은 색과 모양에도 눈길이 가네요.','잠깐 여유를 찾으면 평범한 풍경도 새로워 보여요.'],
    goodbye:['좋은 하루 보내세요. 이야기를 나눠서 즐거웠어요.','또 이야기 나눠요. 마음이 편안한 하루가 되면 좋겠어요.']
  },
  'INKYUNG-NPC-002': {
    hello:['안녕하세요. 작은 풍경이 눈에 들어오는 날이네요.','반가워요. 이야기 나누기 좋은 날이네요.'],
    campus:['인경호는 물결마다 빛의 표정이 달라요.','호숫가 나무와 물의 반영이 잘 어울려요.'],
    hobby:['사진에서는 물결이 만드는 무늬가 참 재미있어요.','식물의 모양을 관찰하다 보면 시간이 빨리 가요.'],
    study:['컴퓨터공학에 관심이 있어요. 작게 나눠 생각하면 문제가 좀 쉬워져요.','사진과 기술이 만나는 지점도 흥미롭더라고요.'],
    day:['오늘 눈에 들어온 풍경을 기억해 두고 싶어요.','좋은 순간이 꼭 특별한 날에만 오는 건 아니더라고요.'],
    goodbye:['이야기해 주셔서 고마워요. 좋은 하루 보내세요.','다음에도 작은 풍경 이야기를 나누면 좋겠어요.']
  },
  'INKYUNG-NPC-023': {
    hello:['안녕하세요. 잠시 이야기를 나누니 한결 여유롭네요.','반갑습니다. 이렇게 잠깐 인사하는 것도 좋네요.'],
    campus:['오래된 사진을 보면 같은 길도 조금 다르게 보여요.','캠퍼스에는 오래 살펴볼 만한 흔적이 많아요.'],
    hobby:['책 사이에서 잊고 있던 사진을 찾을 때가 즐거워요.','걸으면서 지나치기 쉬운 풍경을 사진에 담는 걸 좋아해요.'],
    study:['사학을 공부해요. 오래된 기록 속 사람들의 일상이 궁금해요.','작은 기록들이 모여 과거의 모습을 보여 주는 게 재미있어요.'],
    day:['천천히 걷는 시간은 생각을 정리하는 데 도움이 돼요.','오늘도 평범한 장면 하나를 기억해 두고 싶네요.'],
    goodbye:['이야기를 나눠서 좋았습니다. 편안한 하루 보내세요.','또 이야기해요. 오늘의 작은 기억이 오래 남으면 좋겠네요.']
  }
};
export const REPLY_IDS = Object.freeze(['a','b']);
export function replyChoices(npc,topic) {
  if (!CHAT_IDS.includes(npc) || !isTopic(topic)) return [];
  return catalog[npc][topic].map((line,i)=>({ id:REPLY_IDS[i],line }));
}
export function resolveTopicReply(npc,topic,replyId) {
  return replyChoices(npc,topic).find(item=>item.id===replyId)?.line ?? null;
}
