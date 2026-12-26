import { JEONGSEOK_ROOMS, JEONGSEOK_LOBBY_ROOM_ID } from '../jeongseok/interior-rooms.js';

// Geometric bearing in the same local X/Z space as the player and the room exit.
// This is a direction cue, never a path or an authorization to change rooms.
export function exitCue(space, point, yaw) {
  const room = JEONGSEOK_ROOMS[space];
  if (!room?.exit?.position || !Number.isFinite(yaw)) return null;
  const dx = room.exit.position.x - point.x;
  const dz = room.exit.position.z - point.z;
  const range = Math.hypot(dx, dz);
  if (!Number.isFinite(range)) return null;
  const octant = Math.round((Math.atan2(dx, dz) + yaw) * 4 / Math.PI);
  const bearing = ['↑','↗','→','↘','↓','↙','←','↖'][(octant + 8) & 7];
  const destination = space === JEONGSEOK_LOBBY_ROOM_ID ? '캠퍼스 출구' : '1층 로비';
  return destination + (range <= room.exit.radius ? ' · 도착' : ' ' + bearing + ' ' + Math.ceil(range) + 'm');
}

export function roomCue(space, point, yaw, action, policy) {
  if (!space && action?.id === 'jeongseok-door' && policy?.allowsLobby()) {
    return '정석학술정보관 · 1층\n공개 로비 입장 가능';
  }
  const direction = exitCue(space, point, yaw);
  if (!direction) return null;
  const lobby = space === JEONGSEOK_LOBBY_ROOM_ID;
  const name = lobby ? '정석 · 1층 공개 로비' : JEONGSEOK_ROOMS[space].label;
  const expired = !lobby && policy && !policy.allowsProtectedRoom();
  return name + (expired ? ' · 출입 재확인' : '') + '\n' +
    (direction.endsWith('도착') ? direction : '직선 · ' + direction);
}

export function createExitCue(doc) {
  let sign = null, previous = '';
  return (space, point, yaw, blocked, action, policy) => {
    const walk = doc.documentElement?.dataset?.campusWalk === '1';
    const label = !blocked && doc.body.dataset.campusUi &&
      (walk ? roomCue(space, point, yaw, action, policy) : space && exitCue(space, point, yaw));
    if (!label) {
      if (sign && !sign.hidden) sign.hidden = true;
      return;
    }
    if (!sign) {
      sign = doc.createElement('div');
      sign.id = 'campus-exit';
      doc.body.append(sign);
    }
    if (sign.hidden) sign.hidden = false;
    if (previous !== label) {
      previous = label;
      sign.textContent = label;
    }
  };
}
