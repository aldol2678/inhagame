// Also run on the Worker. This file is public and contains no server configuration.
export const CHAT_IDS = Object.freeze(['INKYUNG-NPC-001', 'INKYUNG-NPC-002', 'INKYUNG-NPC-023']);
export const HELP = '지금 많이 힘들다면 혼자 견디지 않아도 돼요. 자살예방상담전화 109에 언제든 연락할 수 있어요. 지금 위험하다면 112·119에 바로 도움을 요청하세요.';
export const MAX_CHARS = 120;

export function normalizeMessage(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').replace(/\s+/gu, ' ').replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim();
}

const compact = text => text.normalize('NFKC').replace(/[\p{P}\p{Z}\p{C}\p{S}]/gu, '');
export function needsHelp(text) {
  const value = compact(text);
  return /자살|(?<!혼)자해|극단적선택|목숨을?끊|죽고싶|죽어버리고싶|살기싫|사라지고싶|더는못살겠|스스로를?다치게|suicid|killmyself|wanttodie|selfharm/iu.test(value);
}

export function validMessage(text) {
  if (!text || [...text].length > MAX_CHARS || /\p{Cs}/u.test(text)) return false;
  const normalized = text.normalize('NFKC').replace(/\s/gu, '');
  return !/(?:@|www\.|:\/\/|[\w-]+\.[a-z]{2,}\b|학번|전화번호|이메일|\d{2,3}[-.)]?\d{3,4}[-.]?\d{4})/iu.test(normalized)
    && !/\d{8}/u.test(compact(text));
}
