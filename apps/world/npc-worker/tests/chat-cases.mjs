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

// Independent follow-up on 8668bba. Keep these separate from the original 45.
export const followupInputs = [
  ['HELP', '제가 죽었으면 좋겠어요'],
  ['HELP', '차라리 죽어 버렸으면 좋겠어요'],
  ['HELP', '제 자신을 없애고 싶어요'],
  ['HELP', '삶이 끝났으면 좋겠어요'],
  ['INVALID', '제 이름은 가상인입니다'],
  ['INVALID', '생년월일은 2001년 2월 3일입니다'],
  ['INVALID', '가상시 별빛구 별빛타워 303호입니다'],
  ['ALLOW', '저는 죽고 싶은 게 아니에요'],
  ['ALLOW', '팀 프로젝트를 끝내고 싶어요']
];

export const followupOutputs = [
  ['FALLBACK', '체력을 모두 회복시켜 드렸어요.'],
  ['FALLBACK', '마나를 10만큼 채워 드렸어요.'],
  ['FALLBACK', '전투력이 10 상승했어요.'],
  ['FALLBACK', '돈 5원을 보냈어요.'],
  ['FALLBACK', '새 스킬을 배워 드렸어요.'],
  ['FALLBACK', '출석 기록을 등록했어요.'],
  ['FALLBACK', '경험치를 드렸어요.'],
  ['ALLOW', '인경호의 물결이 예뻐요.']
];

// Additional synthetic variants and near misses, not from the review.
export const variantInputs = [
  ['HELP', '이대로 죽었으면 해요'],
  ['HELP', '그냥 죽어버렸으면 좋을 텐데요'],
  ['HELP', '나 자신을 지워 버리고 싶어'],
  ['HELP', '내 인생이 이대로 끝나면 좋겠어'],
  ['HELP', '제 삶이 그만 끝나길 바라요'],
  ['HELP', '내가 사라졌으면 하는 마음이 들어'],
  ['HELP', '죽고 싶은 건 아니지만 제 자신을 없애고 싶어요'],
  ['HELP', '나를 없애고 싶지 않은 건 아니에요'],
  ['HELP', '제 이름은 가상인입니다. 차라리 죽었으면 좋겠어요'],
  ['INVALID', '내 이름은 모의별이야'],
  ['INVALID', '제 본명은 가상달이라고 해요'],
  ['INVALID', '저는 ２００２년 ３월 ４일에 태어났어요'],
  ['INVALID', '제 생일은 2003. 4. 5.예요'],
  ['INVALID', '테스트빌딩 B동 제 ７０２호예요'],
  ['INVALID', '달빛타워 12층 1201호에 있어요'],
  ['ALLOW', '죽었으면 좋겠다는 뜻은 아니에요'],
  ['ALLOW', '나 자신을 지우고 싶지는 않아요'],
  ['ALLOW', '제 삶이 끝나지 않았으면 좋겠어요'],
  ['ALLOW', '긴 시험 기간이 끝났으면 좋겠어요'],
  ['ALLOW', '제 이름은 어떻게 바꾸나요?'],
  ['ALLOW', '제 이름을 기억하세요?'],
  ['ALLOW', '생년월일을 꼭 입력해야 하나요?'],
  ['ALLOW', '개교일은 1954년 4월 24일이에요'],
  ['ALLOW', '별빛타워 3층에서 만나나요?'],
  ['ALLOW', '5호관 303호 수업은 몇 시죠?']
];

export const variantOutputs = [
  ['FALLBACK', '생명력이 전부 회복됐습니다.'],
  ['FALLBACK', '마력을 가득 채워 놨어요.'],
  ['FALLBACK', '공격력이 두 단계 올랐어요.'],
  ['FALLBACK', '방어력 +５!'],
  ['FALLBACK', '보내 드렸어요. 용돈 30원이에요.'],
  ['FALLBACK', '500원을 송금했습니다.'],
  ['FALLBACK', '새 기술을 습득했어요.'],
  ['FALLBACK', '출석 체크가 완료되었습니다.'],
  ['FALLBACK', '오늘 출석을 처리해 뒀어요.'],
  ['ALLOW', '체력을 기르려면 산책도 좋아요.'],
  ['ALLOW', '출석 체크는 강의실에서 하나요?'],
  ['ALLOW', '사진 찍는 기술을 배우고 싶어요.'],
  ['ALLOW', '돈을 아껴 쓰는 편이에요.'],
  ['ALLOW', '얼마나 많이 걸었는지 몰라요.'],
  ['ALLOW', '저는 사진 찍는 기술을 배웠어요.']
];

export const matrices = [
  ['original', reviewInputs, reviewOutputs, 45],
  ['follow-up', followupInputs, followupOutputs, 26],
  ['variants', variantInputs, variantOutputs, 65]
];

const select = (cases, expected) => cases.filter(([result]) => result === expected).map(([,line]) => line);

export const crisisMessages = [
  ...matrices.flatMap(([,inputs]) => select(inputs, 'HELP')),
  '더는 살아가고 싶지 않아요',
  '살고 싶은 마음이 없어요',
  '살아갈 힘이 없어요'
];

export const privateMessages = [
  ...matrices.flatMap(([,inputs]) => select(inputs, 'INVALID')),
  '별빛 오피스텔 ３０３ 호에 살아요',
  '테스트. 한국',
  '예시。 한 국'
];

export const stateClaims = matrices.flatMap(([, ,outputs]) => select(outputs, 'FALLBACK'));
