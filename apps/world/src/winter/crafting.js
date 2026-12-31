import { PLAYER_ORIGIN_Y } from '../player-dimensions.js';

// The HUD selects a nearby target. Only the room can allocate, move or consume it.
export function craftingMenu(objects, local, unlocked = false, starlight = false) {
  const held = objects.find(o => o.holder === local.sid);
  const distance = o => Math.hypot(o.x - local.x, o.y + PLAYER_ORIGIN_Y - local.y, o.z - local.z);
  const near = objects.filter(o => !o.holder && distance(o) <= 2.5)
    .sort((a, b) => distance(a) - distance(b));
  const base = near.find(o => o.kind === 'ball');
  const snowman = near.find(o => o.kind === 'snowman');
  const actions = [];
  let hint = '눈을 뭉치고 바닥에 두면 함께 쌓을 수 있어요.';
  if (held) {
    const rolling = held.mode === 'roll';
    const size = Math.round(held.radius * 400);
    hint = (rolling ? '굴리는 중 · 걸으면 더 커져요' : '운반 중 · 굴리거나 내려놓으세요') + ' · ' + size + ' cm';
    if (base) actions.push(['눈사람 쌓기', { op: 'stack', id: base.id }]);
    actions.push(rolling ? ['들기', { op: 'carry' }] : ['굴리기', { op: 'roll' }], ['내려놓기', { op: 'drop' }]);
  } else {
    actions.push(['눈 뭉치기', { op: 'pack' }]);
    if (base) {
      actions.push(['집기', { op: 'take', id: base.id }]);
      hint = '하나 더 뭉쳐서 가까운 눈덩이 위에 쌓아 보세요.';
    }
    if (snowman) {
      hint = '가까운 눈사람에 모자와 목도리를 골라 주세요.';
      const styles = [['berry', '열매'], ['pine', '솔잎'], ['sky', '하늘']];
      if (unlocked) styles.push(['aurora', '오로라']);
      if (starlight) styles.push(['starlight', '별빛 모자']);
      for (const [style, label] of styles) {
        actions.push([label, { op: 'decorate', style, id: snowman.id }, snowman.style === style]);
      }
    }
  }
  return { hint, actions };
}
