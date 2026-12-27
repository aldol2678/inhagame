import { worldToMeters } from '../world-scale.js';
import { bearing, distanceTo, REACH } from './exploration.js';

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
  return { giant, crystals, time, waveEnd: state?.crystals[0]?.expiresAt };
}

export function crystalGuide({ crystals, time, waveEnd }, album, local, forward) {
  const missing = crystals.filter(c => !album.kinds.includes(c.kind))
    .map(c => ({ c, distance: distanceTo(local, c) })).sort((a, b) => a.distance - b.distance);
  const seconds = Math.ceil((waveEnd - time) / 1000);
  const clock = seconds > 0 ? seconds + '초' : '';
  if (!missing.length) return { hint: album.kinds.length === 6 ? '도감에서 미션 보상을 확인하세요.' :
    clock ? '다음 결정까지 ' + clock : '다음 눈결정을 기다려 주세요.' };
  const { c, distance } = missing[0];
  const close = distance <= REACH;
  const direction = close ? '❄' : bearing(local, c, forward);
  const name = CRYSTALS[c.kind].name;
  const label = close ? '줍기' : Math.ceil(worldToMeters(distance)) + 'm';
  return { hint: [direction, name, label, clock && '· ' + clock].filter(Boolean).join(' '), c, close };
}

export function festivalMenu(festival, album, held, book, local, forward) {
  const { giant } = festival;
  if (!album) return { hint: '구역 도감을 불러오고 있어요.', actions: [] };
  const count = album.kinds.length;
  const actions = [];
  if (book) {
    const ready = album.donations > 0 && count === CRYSTALS.length;
    const hint = album.claimed ? '눈사람 탭에서 오로라 왕관을 씌워 보세요.' :
      '구역 미션 · 눈 기부 ' + Math.min(1, album.donations) + '/1 · 눈결정 ' + count + '/6';
    if (ready && !album.claimed) actions.push(['오로라 왕관 받기', { op: 'claim' }]);
    actions.push(['축제로', { op: 'festival' }]);
    return { hint: hint + (album.starlight ? '\n★ 공동 완성 · 별빛 모자 획득' : '\n함께 완성하면 별빛 모자를 받아요.'), actions };
  }
  const total = giant?.count ?? 0;
  const full = total === 6;
  let hint = full ? '대형 눈사람 완성! ' + giant.contributors + '명이 함께 만들었어요.' :
    '대형 눈사람 ' + total + '/6 · 두 명 이상, 한 명당 5개까지';
  if (!full) actions.push(held ? ['눈 기부', { op: 'donate' }] : ['눈 뭉치기', { op: 'pack' }]);
  actions.push(['도감 ' + count + '/6', { op: 'album' }]);
  if (giant) {
    const { hint: guide, c, close } = crystalGuide(festival, album, local, forward);
    hint += '\n' + (full && album.starlight ? '★ 별빛 모자 획득 · ' : '') + guide;
    if (close) actions.unshift([CRYSTALS[c.kind].name + ' 줍기', { op: 'collect', id: c.id }, false, c.kind]);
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
