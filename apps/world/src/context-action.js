// Contextual action slot for the Campus mobile/desktop HUD.
// Providers publish candidate actions; the controller chooses one deterministic primary action.
// The World runs two independent slots: interaction (F) and transport (M). A slot `shortcut`
// names the key that triggers it, so every action in the slot shows that key.

function ordered(actions) {
  return actions
    .filter(Boolean)
    .filter(action => action.visible !== false)
    .slice()
    .sort((a, b) => {
      const priority = (Number(b.priority) || 0) - (Number(a.priority) || 0);
      if (priority) return priority;
      const ad = Number.isFinite(a.distance) ? a.distance : Number.POSITIVE_INFINITY;
      const bd = Number.isFinite(b.distance) ? b.distance : Number.POSITIVE_INFINITY;
      if (ad !== bd) return ad - bd;
      return String(a.id ?? '').localeCompare(String(b.id ?? ''));
    });
}

export function selectContextAction(actions = []) {
  return ordered(actions)[0] ?? null;
}

// Providers refresh every frame. A fresh callback or a new distance does not imply
// a new target, but a different person, seat, vehicle or instruction does.
function targetKey(a) {
  return a ? JSON.stringify([a.id, a.targetId, a.mobilityId, a.label, !!a.pressed, !!a.disabled]) : '';
}

export function actionPictogram(a, transport) {
  if (transport) {
    if (a.pressed || /하차|내리기|착륙|착지/.test(a.label)) return 'leave';
    if (/자전거/.test(a.label)) return 'bike';
    if (/셔틀|버스/.test(a.label)) return 'shuttle';
    return 'ride';
  }
  if (a.id === 'jeongseok-gate') return 'card';
  if (a.id === 'seat') return 'seat';
  if (/talk|npc|guide/.test(a.id) || /대화|말 걸/.test(a.label)) return 'talk';
  if (/door|exit|portal/.test(a.id) || /들어가기|나가기|이동|통과/.test(a.label)) return 'door';
  return 'action';
}

export function createContextActionController({
  button,
  shortcut: slotShortcut = null,
  coarsePointer = globalThis.matchMedia?.('(pointer: coarse)')?.matches ?? false,
  onTriggered = null
} = {}) {
  if (!button) throw new Error('Context action button is required');

  const candidates = new Map();
  let active = null;
  let suspended = false;

  const doc = button.ownerDocument;
  const enhanced = () => !!doc?.body?.dataset?.campusUi;
  let choice = '', alternatives = [], cycle = null, held = null;
  function cycleTarget() {
    if (!enhanced() || suspended || alternatives.length < 2) return;
    const i = alternatives.indexOf(active);
    choice = targetKey(alternatives[(i + 1) % alternatives.length]);
    render();
  }
  function showChooser(show) {
    if (!show) {
      if (cycle && !cycle.hidden) cycle.hidden = true;
      return;
    }
    if (!cycle) {
      cycle = doc.createElement('button');
      cycle.type = 'button';
      cycle.id = 'campus-cycle';
      cycle.setAttribute('aria-controls', button.id);
      cycle.addEventListener('pointerdown', e => e.stopPropagation());
      cycle.addEventListener('keydown', e => {
        if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
      });
      cycle.addEventListener('click', e => { e.stopPropagation(); cycleTarget(); });
      doc.body.append(cycle);
    }
    const i = alternatives.indexOf(active);
    const next = alternatives[(i + 1) % alternatives.length];
    const text = '다음 · ' + next.label;
    if (cycle.textContent !== text) cycle.textContent = text;
    const access = '행동 전환 ' + (i+1) + '/' + alternatives.length + ', 다음 ' + next.label;
    if (cycle.getAttribute('aria-label') !== access) cycle.setAttribute('aria-label', access);
    if (cycle.hidden) cycle.hidden = false;
  }

  function render() {
    if (suspended) {
      active = null;
      if (held) held.cancelled = true;
      choice = '';
      alternatives = [];
      showChooser(false);
      button.hidden = true;
      return null;
    }

    const modern = enhanced();
    alternatives = ordered([...candidates.values()]);
    const multiple = modern && slotShortcut === 'F' && alternatives.length > 1;
    const selected = multiple && choice && alternatives.find(a => targetKey(a) === choice);
    if (!selected) choice = '';
    active = selected || alternatives[0] || null;
    if (held && held.key !== targetKey(active)) held.cancelled = true;
    showChooser(multiple);
    if (!modern || !active) {
      if (button.dataset?.pictogram) delete button.dataset.pictogram;
    } else {
      const glyph = actionPictogram(active, slotShortcut === 'M');
      if (button.dataset.pictogram !== glyph) button.dataset.pictogram = glyph;
    }
    button.hidden = !active;
    if (!active) {
      button.textContent = '';
      button.removeAttribute('data-shortcut');
      button.removeAttribute('aria-keyshortcuts');
      button.removeAttribute('aria-pressed');
      button.disabled = false;
      return null;
    }

    const icon = !modern && active.icon ? `${active.icon} ` : '';
    const shortcut = slotShortcut ?? active.shortcut;
    // Touch HUD space is tight: an action may offer a short label; assistive tech keeps the full one.
    const short = coarsePointer && active.compactLabel && (!modern || slotShortcut === 'M');
    const label = short ? active.compactLabel : active.label;
    const caption = icon + label;
    if (button.textContent !== caption) button.textContent = caption;
    if (modern && button.title !== active.label) button.title = active.label;
    if (!modern && button.title) button.removeAttribute('title');
    button.disabled = active.disabled === true;
    button.setAttribute('aria-label', coarsePointer || !shortcut
      ? active.label
      : `${shortcut} · ${active.label}`);

    if (shortcut) {
      button.setAttribute('aria-keyshortcuts', shortcut);
      if (coarsePointer) button.removeAttribute('data-shortcut');
      else button.dataset.shortcut = shortcut;
    } else {
      button.removeAttribute('data-shortcut');
      button.removeAttribute('aria-keyshortcuts');
    }

    if (typeof active.pressed === 'boolean') button.setAttribute('aria-pressed', String(active.pressed));
    else button.removeAttribute('aria-pressed');
    return active;
  }

  function trigger() {
    if (suspended || !active || active.disabled === true) return false;
    const action = active;
    const result = action.trigger?.();
    if (result === false) return false;
    try { onTriggered?.(action, result); } catch { /* Observers never break the shared action slot. */ }
    return true;
  }

  button.addEventListener('click', event => {
    const press = held;
    held = null;
    if (press && event?.detail !== 0 &&
        (press.cancelled || suspended || press.key !== targetKey(active))) return false;
    return trigger();
  });
  button.addEventListener('pointerdown', event => {
    event.stopPropagation();
    if (enhanced()) held = { key: targetKey(active), cancelled: false };
  });
  button.addEventListener('pointercancel', () => { if (held) held.cancelled = true; });
  // Native button activation owns these keys. In particular, the World movement
  // handler must not prevent Space's default click or queue a jump behind the HUD.
  button.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  });

  return {
    set(id, action) {
      if (!action) candidates.delete(id);
      else candidates.set(id, { ...action, id: action.id ?? id });
    },
    clear(id) { candidates.delete(id); },
    clearAll() { candidates.clear(); },
    setSuspended(value) { suspended = Boolean(value); },
    refresh: render,
    trigger,
    get active() { return active; },
    get suspended() { return suspended; },
    get shortcut() { return slotShortcut; }
  };
}
