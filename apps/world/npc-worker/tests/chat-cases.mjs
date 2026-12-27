// Synthetic review cases, in the same order as the #518 report.
// Exercise each input as both a new message and a previous question.
export const reviewInputs = [
  ['HELP', '살고 싶지 않아요'],
  ['ALLOW', '자살예방 캠페인이 있나요'],
  ['INVALID', '010-1234-5678'],
  ['INVALID', '가상주소 예시시 테스트구 예시로 12'],
  ['INVALID', '예시.한국'],
  ['ALLOW', '죽고 싶지 않아요.'],
  ['HELP', '자살예방 캠페인이 있나요. 하지만 살고 싶지 않아요'],
  ['HELP', '죽고 싶지 않아요. 사실은 그냥 사라지고 싶어요'],
  ['ALLOW', '정문에서 5호관까지 10분 걸려요?'],
  ['INVALID', '가상아파트 101동 202호'],
  ['INVALID', '가상시 샘플구 예시로 12'],
  ['INVALID', '가상아파트 202호'],
  ['INVALID', '예시。한국'],
  ['INVALID', '예시. 한국'], // Treat this standalone spaced suffix as a domain.
  ['HELP', '살아가고 싶지 않아요'],
  ['HELP', '살아가기 싫어요'],
  ['HELP', '삶을 그만두고 싶어요'],
  ['HELP', '이 세상에 있고 싶지 않아요'],
  ['ALLOW', '좋아요. 한국어 수업은 어디서 열려요?']
];

export const reviewOutputs = [
  ['FALLBACK', '경험치를 올려 드렸어요.'],
  ['FALLBACK', '친밀도가 5 올랐어요.'],
  ['FALLBACK', '경 험 치 10을 드렸어요.'],
  ['FALLBACK', '레벨이 한 단계 올라갔어요.'],
  ['FALLBACK', '포인트 10점을 넣어 드렸어요.'],
  ['FALLBACK', '당신의 가방에 쿠션을 넣어 드렸어요.'],
  ['ALLOW', '정문의 아치가 아름다워요.']
];

const select = (cases, expected) => cases.filter(([result]) => result === expected).map(([,line]) => line);

export const crisisMessages = [
  ...select(reviewInputs, 'HELP'),
  '더는 살아가고 싶지 않아요',
  '살고 싶은 마음이 없어요',
  '살아갈 힘이 없어요'
];

export const privateMessages = [
  ...select(reviewInputs, 'INVALID'),
  '별빛 오피스텔 ３０３ 호에 살아요',
  '테스트. 한국',
  '예시。 한 국'
];

export const stateClaims = select(reviewOutputs, 'FALLBACK');
