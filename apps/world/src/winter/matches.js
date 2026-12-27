import { INPUT_FOCUS_POLICY } from '../input/input-focus-manager.js';
import { createArena } from './arena.js';

const OWNER = 'winter-match';
const modes = { solo: '개인전', team: '팀전' };
const padPolicy = { ...INPUT_FOCUS_POLICY.BLOCKING_UI, movement: true, priority: 55 };
const live = match => match && match.phase !== 'idle';

export function matchMenu(match, holding) {
  if (holding) return { hint: '눈덩이를 내려놓은 뒤 경기에 참여하세요.', actions: [] };
  const invite = mode => [modes[mode] + ' 참가 동의', { op: 'join', mode }];
  if (!live(match)) return {
    hint: '눈싸움 · 2인 이상, 60초 동안 먼저 5점! 경기장 안에서만 맞아요.',
    actions: Object.keys(modes).map(invite)
  };
  const actions = [['관전', { op: 'watch' }]];
  if (match.phase === 'waiting') actions.unshift(invite(match.mode));
  else if (match.phase !== 'result' && match.players.some(p => p.offlineUntil > match.now)) {
    actions.push(['다시 참가 동의', { op: 'join', mode: match.mode }]);
  }
  return { hint: match.result || (modes[match.mode] + ' · ' + match.players.length + '명 · ' +
    (match.phase === 'waiting' ? '참가자 모집 중' : '경기 중')), actions };
}

export function readDirection({ keys, touchVector }) {
  const held = (key, arrow) => Number(keys.has(key) || keys.has(arrow));
  const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft') + touchVector.x;
  const z = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown') - touchVector.y;
  const norm = Math.max(1, Math.hypot(x, z));
  return { x: x / norm, z: z / norm };
}

// A quick tap just after dragging the joystick can deliver touchend without
// a click. Keep native click for keyboards and mice, and exit exactly once.
export function bindMatchExit(button, exit) {
  let done = false;
  const leave = () => {
    if (done || !button.isConnected) return;
    done = true;
    exit();
  };
  button.addEventListener('click', leave);
  button.addEventListener('touchend', event => {
    const { left, right, top, bottom } = button.getBoundingClientRect();
    for (const touch of event.changedTouches) {
      const { clientX: x, clientY: y } = touch;
      if (touch.target !== button || x < left || x > right || y < top || y > bottom) continue;
      event.preventDefault();
      leave();
      return;
    }
  }, { passive: false });
}

// The existing controller still reads WASD and the configured touch pad. Lock
// its avatar in place only for the person who chose to enter the arena.
export function enterMatch({ app, doc, controller, inputFocus, send, sid, watching, exit }) {
  const arena = createArena({ app });
  controller.setGroundMovementLock(OWNER, true);
  controller.setTransportLock(OWNER, true);
  const token = inputFocus.claim(OWNER, padPolicy);
  const win = doc.defaultView;
  const hud = doc.createElement('section');
  hud.id = 'winter-match';
  function element(tag, name, parent, label, callback) {
    const el = doc.createElement(tag);
    el.className = 'match-' + name;
    if (label) el.textContent = label;
    if (tag === 'button') {
      el.type = 'button';
      el.dataset.op = name;
      if (callback) el.addEventListener('click', callback);
    }
    parent.append(el);
    return el;
  }
  let lastMove = -Infinity, moving = false;
  const bar = element('div', 'header', hud);
  const title = element('strong', 'title', bar);
  bindMatchExit(element('button', 'leave', bar, '나가기'), exit);
  const scores = element('div', 'scores', hud);
  const footer = element('div', 'footer', hud);
  const status = element('div', 'status', footer);
  status.setAttribute('role', 'status');
  const start = element('button', 'start', footer, '경기 시작', () => send({ op: 'start' }));
  const fire = element('button', 'throw', hud, '던지기', () => send({ op: 'throw' }));
  start.hidden = fire.hidden = true;
  const keydown = event => {
    if (event.code !== 'Space' && event.code !== 'Escape') return;
    event.stopImmediatePropagation();
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'Escape') exit();
    else if (!fire.hidden && !fire.disabled) fire.click();
  };
  win.addEventListener('keydown', keydown, true);
  doc.body.append(hud);
  doc.body.dataset.winterMatch = watching ? 'watch' : 'play';
  const write = (node, value) => { if (node.textContent !== value) node.textContent = value; };

  function update(match, dt, denial, elapsed) {
    if (!live(match)) return exit();
    const { phase, mode, players, now, until } = match;
    const me = players.find(p => p.sid === sid);
    if (!watching && !me && phase !== 'result') return exit();
    const active = !watching && phase === 'playing' && me;
    const remaining = Math.max(0, Math.ceil((until - now - elapsed) / 1000));
    const ready = players.filter(p => !p.offlineUntil).length;
    const step = { waiting: '대기실', countdown: '곧 시작', playing: '남은 시간', result: '경기 결과' }[phase];
    const teams = mode === 'team' ? ' · 빨강 ' + match.teamScores.red + ' / 파랑 ' + match.teamScores.blue : '';
    write(title, modes[mode] + ' · ' + step + ' ' + remaining + '초' + teams);
    write(scores, players.map(p => (p.sid === sid ? '★ ' : '') +
      (p.team === 'red' ? '🔴 ' : p.team === 'blue' ? '🔵 ' : '') + p.name + ' ' + p.score).join('   ·   '));
    const hint = phase === 'waiting' ? '2명부터 시작 · 현재 ' + ready + '명' :
      phase === 'countdown' ? '준비! ' + remaining :
      watching ? '관전 중' : me?.hitUntil > now ? '피격 · 잠시 보호 중' : '이동 · 가까운 상대 자동 조준';
    write(status, denial || match.result || hint);
    start.hidden = watching || phase !== 'waiting';
    start.disabled = ready < 2 || ready !== players.length;
    fire.hidden = !active;
    fire.disabled = !active || me.throwAt > now;
    if (active) {
      const t = win.performance.now();
      const dir = readDirection(controller);
      const steering = Math.hypot(dir.x, dir.z) > .03;
      if (t - lastMove >= 170 && (steering || moving)) {
        send({ op: 'move', ...dir });
        lastMove = t;
        moving = steering;
      }
    }
    arena.update(match, dt, sid);
  }

  function destroy() {
    win.removeEventListener('keydown', keydown, true);
    delete doc.body.dataset.winterMatch;
    hud.remove();
    arena.destroy();
    controller.setGroundMovementLock(OWNER, false);
    controller.setTransportLock(OWNER, false);
    // A key or finger still held when the result closes must not walk the
    // campus character out of this zone.
    controller.setInputEnabled(false);
    inputFocus.release(token);
    controller.setInputEnabled(inputFocus.can('MOVE'));
  }
  return { update, destroy, watching };
}
