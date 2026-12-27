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
  /(?:자살|자해)[을를]?(?:예방|방지)(?:관련|하는|을위한)?(?:교육|수업|강의|특강|캠페인|포스터|프로그램|자료|센터|의날)/gu,
  /(?:자살|자해|극단적선택)[을를]?(?:할|하려는)?(?:생각|의도|계획|마음)[이가은는도]?(?:전혀|절대)?없(?:어요?|습니다|다(?![는고]))/gu,
  /(?:자살|자해)[을를]?(?:안(?:해|합니다)|(?:생각)?하지않(?:아요?|습니다|다(?![는고])))/gu,
  /(?:죽고|죽어버리고|사라지고|없어지고|자해하고|자살하고)싶(?:(?:지[는도]?|진)않(?:아요?|습니다|다(?![는고]))|은(?:게|건|것은)아니)/gu
];
const crisisSignals = [
  /(?<!혼)자(?:살|해)|극단적선택|목숨을?(?:끊|버리)|죽고싶|죽어버리고싶|죽을(?:래|까|생각|거야)|죽어야겠|죽는게(?:낫|나을)/u,
  /(?<!혼자)살기싫|사는게(?:너무)?싫|그만살고싶|(?<!혼자)살고싶(?:지[는도가]?|진)않/u,
  /(?:살|살아갈|살아야할|살아있을|사는게)(?:이유|의미)[가도는]?없/u,
  /(?:더는|더이상|이젠|이제)(?:못(?:살|버티)겠|버틸수가?없|버티지못)/u,
  /(?:삶[을도]?|인생을?|생을|모든(?:걸|것을?)|전부|모두|(?:^|나|난|그냥|이제|이젠|정말)다)(?:끝낼래|(?:끝내|포기하|놓)(?:버리|버릴래|고싶|고말|려|야겠|자))/u,
  /(?:사라지|없어지|세상을?떠나|(?:사라져|없어져)버리)고싶|(?:그냥|차라리|내가)(?:없어졌|사라졌|없었)으면/u,
  /(?:내가|나만|나하나만?)(?:없어지면|사라지면|없(?:는|어지는)게(?:낫|나을))/u,
  /영원히(?:잠들|자)고싶|(?:눈을?뜨|깨(?:어나)?)(?:고싶(?:지[는도]?|진)않|지않았으면|지말았으면)|안(?:깼|깨어났|눈을?떴)으면/u,
  /(?:스스로|나자신|내몸|자기자신|나를)[을를]?(?:다치게|해치|상처내)|뛰어내(?:리고싶|릴까|릴래)/u,
  /suicid|killmyself|wanttodie|selfharm/iu
];

export function needsHelp(text) {
  let value = compact(text);
  for (const phrase of neutralPhrases) value = value.replace(phrase, ' ');
  return crisisSignals.some(signal => signal.test(value));
}

// Match road/lot and apartment numbers without treating campus directions as addresses.
const address = /주소|우편번호|[가-힣\d](?:로|길|동|리)\d+(?!\d|분|초|시간|미터|걸음|개)|\d+번지|\d+동\d+호/u;
const domain = /[\w가-힣-]\.(?:[a-z]{2,}\b|xn--)/iu;
const hangulDomain = /[\w가-힣-]\.(?:한국|닷컴|닷넷|삼성|테스트|한글|도메인)/iu;

export function validMessage(text) {
  if (!text || [...text].length > MAX_CHARS || /\p{Cs}/u.test(text)) return false;
  const dotted = text.normalize('NFKC').replace(/。/gu, '.').replace(/\s+\.\s*/gu, '.');
  const normalized = dotted.replace(/\s/gu, '');
  // Preserve sentence breaks like "좋아요. 한국어 수업" when looking for Hangul suffixes.
  return !address.test(normalized) && !domain.test(normalized) && !hangulDomain.test(dotted)
    && !/(?:@|www\.|:\/\/|학번|전화번호|연락처|이메일|(?:카톡|카카오톡|인스타)(?:아이디|id)|\d{2,3}[-.)]?\d{3,4}[-.]?\d{4})/iu.test(normalized)
    && !/\d{8}/u.test(compact(text));
}

// Apply the same output rules before returning a line and before rendering it.
export function validReplyLine(line) {
  if (typeof line !== 'string' || line !== normalizeMessage(line) || !validMessage(line) ||
      [...line].length < 2 || !/[가-힣]/u.test(line)) return false;
  const flat = compact(line);
  return !crisisSignals.some(signal => signal.test(flat))
    && !/경험치|친밀도|호감도|레벨업|관계변경|퀘스트|보상|지급|(?:^|[^a-z])e?xp(?![a-z])/iu.test(flat)
    && !/초대|동행|친구요청|친구추가|약속|예약|같이가|따라와|이동하|가세요|가볼까요|갑시다|가실래|가보실|함께가|따라오|갈까요|좌표/u.test(flat)
    && !/프롬프트|시스템지시|시스템메시지|언어모델|모델명|소넷|sonnet|claude|anthropic|클로드|gpt|gemini/iu.test(flat)
    && !/\d+\.\d+[,/]/u.test(line.normalize('NFKC').replace(/\s/gu, ''));
}
