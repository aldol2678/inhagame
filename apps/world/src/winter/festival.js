export const CRYSTALS = [
  { name: '서리꽃', color: '#71dcff' }, { name: '솔바람', color: '#48e0ad' },
  { name: '노을별', color: '#ff9768' }, { name: '새벽달', color: '#c5a0ff' },
  { name: '동백꽃', color: '#ff779b' }, { name: '햇살별', color: '#ffd75a' }
];

// State arrives over two channels within the same socket: public scenery
// and an account-only album. No client-side unlock or inventory write.
export function festivalNow(session, now) {
  const state = session?.festival;
  const time = state ? state.now + Math.max(0, now - session.festivalReceived) : 0;
  const giant = state?.giant?.expiresAt > time ? state.giant : null;
  const crystals = giant ? state.crystals.filter(c => c.expiresAt > time &&
    !session.album?.collected.includes(c.id)) : [];
  return { giant, crystals, time };
}

export function festivalMenu({ giant, crystals, time }, album, held, book) {
  if (!album) return { hint: '구역 도감을 불러오고 있어요.', actions: [] };
  const count = album.kinds.length;
  const actions = [];
  if (book) {
    const ready = album.donations > 0 && count === CRYSTALS.length;
    const hint = album.claimed ? '눈사람 탭에서 오로라 왕관을 씌워 보세요.' :
      '구역 미션 · 눈 기부 ' + Math.min(1, album.donations) + '/1 · 눈결정 ' + count + '/6';
    if (ready && !album.claimed) actions.push(['오로라 왕관 받기', { op: 'claim' }]);
    actions.push(['축제로', { op: 'festival' }]);
    return { hint, actions };
  }
  const total = giant?.count ?? 0;
  const full = total === 6;
  let hint = full ? '대형 눈사람 완성! ' + giant.contributors + '명이 함께 만들었어요.' :
    '대형 눈사람 ' + total + '/6 · 두 명 이상, 한 명당 5개까지';
  if (!full) actions.push(held ? ['눈 기부', { op: 'donate' }] : ['눈 뭉치기', { op: 'pack' }]);
  actions.push(['도감 ' + count + '/6', { op: 'album' }]);
  if (giant) {
    const available = crystals.filter(c => !album.kinds.includes(c.kind));
    for (const c of available) actions.push([CRYSTALS[c.kind].name, { op: 'collect', id: c.id }, false, c.kind]);
    if (available.length) hint += '\n눈결정을 눌러 모으세요.';
    else if (count === CRYSTALS.length) hint += '\n도감에서 미션 보상을 확인하세요.';
    else {
      const next = crystals[0]?.expiresAt;
      hint += '\n' + (next ? '다음 결정까지 ' + Math.ceil((next - time) / 1000) + '초' : '다음 눈결정을 기다려 주세요.');
    }
  } else hint += '\n눈을 뭉쳐 기부하면 결정이 나타나요.';
  return { hint, actions };
}

export function drawAlbum(doc, list, album) {
  const known = album?.kinds ?? [];
  const key = known.join(',');
  if (list.dataset.kinds === key) return;
  list.dataset.kinds = key;
  list.replaceChildren(...CRYSTALS.map(({ name, color }, index) => {
    const cell = doc.createElement('span');
    const found = known.includes(index);
    cell.textContent = (found ? '❄ ' : '◇ ') + name;
    cell.style.color = found ? color : '#b3c5d4';
    cell.setAttribute('aria-label', name + (found ? ' 수집 완료' : ' 미수집'));
    return cell;
  }));
}
