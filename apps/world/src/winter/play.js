import { yawFromQuaternion } from '../online/pose-source.js';
import { craftingMenu } from './crafting.js';
import { createSnowModels } from './snow-models.js';

export function bindWinterPlay({ app, root, online, player, controller, doc, outside, available }) {
  if (!online?.switchChannel) return;
  let view, models, session, open = false, menuKey = '';
  function button(label, action) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', action);
    return b;
  }
  function mount() {
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('./play.css?v=1', import.meta.url).href;
    doc.head.append(css);
    const hud = doc.createElement('section');
    hud.id = 'winter-play';
    hud.setAttribute('aria-label', '겨울 놀이터');
    const toggle = button('❄ 눈놀이', () => { open = !open; });
    toggle.setAttribute('aria-controls', 'winter-panel');
    const panel = doc.createElement('div');
    panel.id = 'winter-panel';
    const hint = doc.createElement('div');
    hint.setAttribute('role', 'status');
    const actions = doc.createElement('div');
    actions.className = 'winter-actions';
    panel.append(hint, actions);
    hud.append(panel, toggle);
    for (const event of ['pointerdown', 'touchstart', 'click', 'wheel']) {
      hud.addEventListener(event, e => e.stopPropagation());
    }
    doc.body.append(hud);
    return { hud, toggle, panel, hint, actions, css };
  }

  function clear() {
    models?.destroy();
    models = null;
    open = false;
    menuKey = '';
    session = null;
    if (view) view.hud.hidden = true;
  }

  function update(dt) {
    if (online.channel !== 'winter' || !outside()) {
      if (session || view && !view.hud.hidden) clear();
      return;
    }
    const transport = online.transport;
    const next = transport?.winter ?? null;
    if (session !== next) {
      clear();
      session = next;
    }
    const pos = player.getLocalPosition();
    const local = { x: pos.x, y: pos.y, z: pos.z, yaw: yawFromQuaternion(player.getLocalRotation()), sid: session?.sid };
    const scene = session?.scene;
    const now = Date.now();
    const objects = scene ? scene.objects.filter(o => o.expiresAt > scene.now + (now - session.received)) : [];
    if (objects.length && !models) models = createSnowModels({ app, root });
    models?.update(objects, dt, local);

    view ??= mount();
    const show = available() && !controller.mounted;
    view.hud.hidden = !show;
    if (!show) return;
    view.panel.hidden = !open;
    view.toggle.setAttribute('aria-expanded', String(open));
    if (!open) return;
    const waiting = online.isGuest ? '로그인하면 눈놀이에 참여할 수 있어요.' :
      !scene ? '겨울 채널 연결을 기다리고 있어요.' :
      !controller.grounded ? '땅에 내려오면 눈을 뭉칠 수 있어요.' : '';
    const { hint, actions } = waiting ? { hint: waiting, actions: [] } : craftingMenu(objects, local);
    const denial = session?.denial;
    const text = denial && now - denial.at < 2200 ? denial.text : hint;
    if (view.hint.textContent !== text) view.hint.textContent = text;
    const key = JSON.stringify(actions);
    if (menuKey === key) return;
    menuKey = key;
    const target = session;
    view.actions.replaceChildren(...actions.map(([label, input, selected]) => {
      const b = button(label, () => {
        if (!open || !outside() || !available() || controller.mounted || !controller.grounded ||
            target !== online.transport?.winter || key !== menuKey) return;
        transport.sendWinter(target, input);
      });
      b.dataset.op = input.op;
      if (input.style) {
        b.dataset.style = input.style;
        b.setAttribute('aria-pressed', String(selected));
      }
      return b;
    }));
  }
  app.on('update', update);
  app.once('destroy', () => {
    app.off('update', update);
    clear();
    view?.hud.remove();
    view?.css.remove();
  });
}
