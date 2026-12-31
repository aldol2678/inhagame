import { winterAdmissionClosed, winterPlayEnded } from '../ui/world-channels.js';
import { campusCollisionLook } from '../world-collision.js';
import { yawFromQuaternion } from '../online/pose-source.js';
import { COOLDOWN_MS } from './campus-ballistics.js';
import { cameraAim } from './campus-aim.js';
import { createCampusSnow } from './campus-snow.js';

const PACK_MS = 250;
const editing = e => e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);

export function bindCampusPlay({ doc, online, app, root, orbit, controller, player, outside,
  available, conflict, menuOpen, closeMenu, busy }) {
  const win = doc.defaultView, listeners = new AbortController();
  const desktop = win.matchMedia?.('(pointer: fine)').matches;
  const hud = doc.createElement('section');
  hud.id = 'winter-free';
  hud.hidden = true;
  hud.setAttribute('aria-label', '캠퍼스 눈놀이');
  const add = (name, text, tag = 'button') => {
    const el = doc.createElement(tag);
    el.dataset.op = 'campus-' + name;
    el.textContent = text;
    if (tag === 'button') el.type = 'button';
    hud.append(el);
    return el;
  };
  const aim = add('aim', '눈 뭉치기');
  const brake = add('brake', '제동');
  const dismount = add('dismount', '내리기');
  const cancel = add('cancel', '취소');
  const sight = add('sight', '', 'span');
  const status = add('status', '', 'div');
  status.setAttribute('role', 'status');
  const meter = add('meter', '', 'div');
  meter.setAttribute('aria-label', '썰매 속도');
  aim.setAttribute('aria-label', '눈 뭉치기 · 길게 누르고 끌어 조준한 뒤 놓아 던지기');
  for (const event of ['pointerdown', 'touchstart', 'click', 'wheel']) hud.addEventListener(event, e => e.stopPropagation());
  doc.body.append(hud);

  let session, owner, snow, sequence = 0, pending, expectedRoom, handoff = false;
  let aimInput, throwing, brakeId, readyAt = 0, notice = '', until = 0;
  const connected = () => session && online.channel === 'winter' && session === online.transport?.winter &&
    session.scene?.campus === 1 && outside() && !winterPlayEnded(doc);
  const enabled = () => session?.consent?.enabled === true && pending?.enabled !== false;
  const carrying = () => session?.scene?.objects.some(o =>
    o.holder === session.sid && o.expiresAt > session.scene.now + Date.now() - session.received);
  const permitted = () => connected() && available() && !busy() && !conflict() && !doc.hidden;
  const canAim = () => enabled() && permitted() && !menuOpen() && !controller.mounted &&
    controller.grounded && !carrying();
  const say = (text, duration = 2100) => { notice = text; until = Date.now() + duration; };
  const send = input => connected() && online.transport.sendWinter(session, { ...input, seq: ++sequence });
  function consent(value) {
    if (value && winterAdmissionClosed(doc)) return;
    const extra = value && session?.scene?.campusLook === 1 ? { look: campusCollisionLook() } : {};
    if (send({ op: 'campus-join', enabled: value, ...extra })) {
      pending = { seq: sequence, enabled: value };
      if (value && Date.now() - online.network?.publisher.lastSentAt > 3500) online.network.publisher.forceSnapshot();
      if (!value) resetInput();
    }
  }
  function stopFight() {
    if (enabled() || pending?.enabled) consent(false);
    resetInput();
  }
  function resetInput() {
    if (brakeId != null) controller.setSledBrake(false);
    aimInput = throwing = brakeId = null;
  }
  function start(id, e) {
    if (aimInput || throwing || !canAim() || Date.now() < readyAt) return;
    aimInput = { id, start: Date.now(), x: e.clientX, y: e.clientY };
    e.preventDefault();
  }
  function release(id) {
    if (aimInput?.id !== id) return;
    const { start, dragged } = aimInput;
    aimInput = null;
    if (!canAim()) return;
    if (Date.now() - start < PACK_MS) return say('조금 더 길게 눌러 눈을 뭉쳐 주세요.');
    const p = player.getLocalPosition();
    const publisher = online.network.publisher;
    const now = Date.now();
    if (!publisher.last || publisher.last.mount || controller.moving || now - publisher.lastSentAt > 3500 ||
        Math.hypot(publisher.last.x - p.x, publisher.last.z - p.z) > .1) publisher.forceSnapshot();
    // A static throw does not depend on the next GPU frame. A fresh pose or
    // touch drag needs one update. Never resubmit an accepted command.
    if (publisher.forced || dragged) throwing = { at: now };
    else dispatch({ x: p.x, y: p.y, z: p.z, yaw: yawFromQuaternion(player.getLocalRotation()) }, now);
  }
  function dispatch(local, now) {
    const dir = cameraAim(orbit, local, online.network.sampleRemotes());
    if (send({ op: 'campus-throw', dir })) readyAt = now + COOLDOWN_MS;
    else say('연결을 확인한 뒤 다시 던져 주세요.');
  }
  function disembark() {
    if (!controller.onSled) return;
    resetInput();
    if (!controller.dismountSled()) say('주변 공간을 확인한 뒤 다시 내려 주세요.');
    else closeMenu();
  }
  const listen = (target, name, callback) => target.addEventListener(name, callback, { signal: listeners.signal });
  listen(win, 'keydown', e => {
    if (e.code === 'Escape' && aimInput) { resetInput(); e.preventDefault(); }
    if (e.code !== 'KeyR' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || editing(e)) return;
    start('keyboard', e);
  });
  listen(win, 'keyup', e => {
    if (e.code !== 'KeyR') return;
    if (editing(e)) resetInput();
    else release('keyboard');
  });
  listen(orbit.canvas, 'pointerdown', e => {
    if (orbit.pointerLockActive && e.button === 0) start(e.pointerId, e);
  });
  listen(orbit.canvas, 'pointerup', e => { if (e.button === 0) release(e.pointerId); });
  listen(doc, 'pointerlockchange', resetInput);
  listen(win, 'blur', resetInput);
  listen(win, 'pagehide', resetInput);
  listen(doc, 'visibilitychange', resetInput);
  listen(cancel, 'click', resetInput);
  listen(dismount, 'click', disembark);
  listen(brake, 'pointerdown', e => {
    if (!controller.onSled || brakeId != null || e.button !== 0) return;
    try { brake.setPointerCapture(e.pointerId); } catch { return; }
    brakeId = e.pointerId;
    controller.setSledBrake(true);
    e.preventDefault();
  });
  listen(aim, 'pointerdown', e => {
    if (e.button !== 0) return;
    start(e.pointerId, e);
    if (aimInput?.id !== e.pointerId) return;
    try { aim.setPointerCapture(e.pointerId); } catch { resetInput(); }
  });
  listen(aim, 'pointermove', e => {
    if (aimInput?.id !== e.pointerId) return;
    orbit.dragLook(e.clientX - aimInput.x, e.clientY - aimInput.y, e.pointerType === 'mouse');
    aimInput.dragged = true;
    aimInput.x = e.clientX;
    aimInput.y = e.clientY;
  });
  listen(aim, 'pointerup', e => {
    if (aimInput?.id !== e.pointerId) return;
    const box = cancel.getBoundingClientRect();
    if (e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom) resetInput();
    else release(e.pointerId);
  });
  listen(brake, 'pointerup', e => { if (brakeId === e.pointerId) resetInput(); });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    listen(win, event, e => {
      if (aimInput?.id === e.pointerId || brakeId === e.pointerId) resetInput();
    });
  }

  function clear(keepRide = false) {
    resetInput();
    if (!keepRide && controller.onSled) controller.dismountSled({ force: true });
    if (!keepRide) { handoff = false; expectedRoom = null; owner = null; }
    snow?.destroy();
    snow = session = pending = null;
    sequence = readyAt = until = 0;
    hud.hidden = true;
  }
  function transition(next) {
    const room = online.transport?.room;
    // A normal boundary change opens the next socket in the same update.
    // Only preserve the ride through that particular handshake.
    if (session && room?.channel === 'winter' && room.placeZoneId !== session.zone &&
        owner === room.userId && (controller.onSled || enabled())) {
      expectedRoom = room;
      handoff = enabled();
      clear(true);
    } else if (session || (expectedRoom && expectedRoom !== room)) clear();
    session = next;
    owner = room?.userId;
  }

  function update(next, local, now) {
    if (next !== session || (expectedRoom && online.transport?.room !== expectedRoom)) transition(next);
    if (expectedRoom && session?.scene) {
      if (!connected()) clear();
      else if (handoff) consent(true);
      expectedRoom = null;
      handoff = false;
    }
    if (pending && session?.consent?.seq >= pending.seq) {
      say(enabled() ? (desktop ? '눈싸움 켜짐 · R을 길게 눌러 조준하고 놓아 던져요.' :
        '눈싸움 켜짐 · 눈을 길게 눌러 끌고 놓아 던져요.') : '눈싸움을 껐어요.');
      pending = null;
    }
    const denial = session?.denial;
    if (pending && denial?.seq === pending.seq) pending = null;
    if ((enabled() || pending?.enabled) && (conflict() || busy() || carrying() || (controller.mounted && !controller.onSled))) stopFight();
    if (controller.onSled && conflict()) controller.dismountSled({ force: true });
    const publisher = online.network?.publisher;
    if (enabled() && session.consent.look && session.consent.look !== campusCollisionLook()) {
      stopFight();
      say('풍경이 바뀌어 눈싸움을 껐어요. 다시 켜 주세요.');
    }
    if (enabled() && publisher && now - publisher.lastSentAt > 3500) publisher.forceSnapshot();
    const riding = Boolean(controller.onSled), aiming = canAim();
    if (throwing) {
      if (!aiming) throwing = null;
      else if (now - throwing.at >= 3500) {
        throwing = null;
        say('연결이 지연됐어요. 다시 던져 주세요.');
      } else if (!publisher.forced) {
        throwing = null;
        dispatch(local, now);
      }
    }
    if ((aimInput && !aiming) || (brakeId != null && (!riding || !available() || menuOpen()))) resetInput();
    const charge = aimInput ? Math.max(.01, Math.min(1, (now - aimInput.start) / PACK_MS)) : 0;
    if (charge || session?.events?.length) snow ??= createCampusSnow({ app, root, react(impact) {
      if (impact.hit === session.sid && enabled()) say('❄ 눈에 맞았어요!', 1000);
      else if (impact.sid === session.sid) say('❄ 명중!', 1000);
    } });
    if (snow && (charge || snow.active() || session?.events?.length)) snow.update(session?.events, now, charge, local);
    const error = denial?.op?.startsWith('campus-') && now - denial.at < 2200 ? denial.text : '';
    const message = error || (now < until ? notice : '');
    const hide = (!riding && !aiming && !message) || busy() || !available() || menuOpen();
    if (hud.hidden !== hide) hud.hidden = hide;
    if (hud.hidden) return;
    aim.hidden = !aiming;
    brake.hidden = dismount.hidden = !riding;
    sight.hidden = cancel.hidden = !charge;
    const label = charge ? charge === 1 ? '놓아 던지기' : '뭉치는 중' : now < readyAt ? '잠시만요' : '눈 뭉치기';
    if (aim.textContent !== label) aim.textContent = label;
    const hint = charge ? (desktop ? '놓아 던지기 · Esc 취소' : '끌어 조준 · 놓아 던지기') : message;
    if (status.textContent !== hint) status.textContent = hint;
    status.hidden = !hint;
    meter.hidden = !riding;
    if (riding) {
      const speed = Math.round(Math.abs(controller.groundMotion.speed) * 7.2);
      const text = (enabled() ? '❄ ' : '') + speed + ' km/h';
      if (meter.textContent !== text) meter.textContent = text;
    }
  }
  function actions() {
    if (!connected()) return [];
    const result = [];
    if (controller.onSled) result.push(['썰매 내리기', { op: 'campus-dismount' }]);
    else if (!winterAdmissionClosed(doc)) result.push(['썰매 타기', { op: 'campus-ride' }]);
    if (!pending && (enabled() || !winterAdmissionClosed(doc))) {
      result.push([enabled() ? '눈싸움 끄기' : '눈싸움 켜기', { op: 'campus-join', enabled: !enabled() }]);
    }
    return result;
  }
  function act(input) {
    if (input.op === 'campus-dismount') return disembark();
    if (!permitted() || carrying() || !controller.grounded || (controller.mounted && !controller.onSled)) return;
    if (input.op === 'campus-join') {
      if (!pending && enabled() !== input.enabled) consent(input.enabled);
    } else if (input.op === 'campus-ride' && !winterAdmissionClosed(doc)) {
      if (!controller.boardSled()) say('장애물과 물가에서 조금 떨어져 다시 타세요.');
      else say(desktop ? '이동키로 밀고 조향 · Space 제동 · M 내리기' : '이동으로 밀고 조향 · 제동은 길게 누르세요.');
    }
    closeMenu();
  }
  return { update, clear, actions, act, stopFight, resetInput,
    destroy() { clear(); listeners.abort(); hud.remove(); } };
}
