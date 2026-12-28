// Only an isolated relay supplies dates. No default deadline, browser setting,
// or user-provided timestamp changes a room's admission or reward policy.
export const SCHEDULE_PATH = '/api/world-live/winter-schedule';

export function winterSchedule(value) {
  if (typeof value !== 'string' || !/^\d+,\d+,\d+$/.test(value)) return null;
  const [announce, cutoff, end] = value.split(',').map(Number);
  if (!(announce > 0 && announce < cutoff && cutoff < end && end <= 8.64e15)) return null;
  return { announce, cutoff, end };
}

export function winterPhase(schedule, now) {
  if (!schedule || now < schedule.announce) return 'open';
  if (now < schedule.cutoff) return 'notice';
  return now < schedule.end ? 'closed' : 'ended';
}

export function winterNotice(schedule, phase) {
  if (!schedule || phase === 'open') return '';
  if (phase === 'ended') return '겨울 놀이터 예행 종료 · 일반 채널로 돌아갑니다. 받은 장식은 유지돼요.';
  const clock = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  const admission = phase === 'closed' ? '신규 입장 마감' : clock.format(schedule.cutoff) + ' 입장 마감';
  return '겨울 예행 · ' + admission + ' · ' + clock.format(schedule.end) +
    ' 종료(KST)\n진행 중인 경기는 종료 시 취소돼요. 인하폰 → 캠퍼스 → 일반 채널로 돌아갈 수 있어요.';
}
