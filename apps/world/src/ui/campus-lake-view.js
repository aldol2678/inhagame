import { INPUT_FOCUS_POLICY } from '../input/input-focus-manager.js';
import { landmark } from './campus-places.js';

const owner = 'campus-lake-dialogue';
export function createLakeView({doc, inputFocus, canvas}) {
  let dialog, token, url, photo;
  const el = (tag, cls, text) => {
    const node = doc.createElement(tag);
    node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  function valid() {
    if (!dialog) return true;
    const owners = inputFocus.snapshot().topOwners;
    return dialog.open && owners.length === 1 && owners[0] === owner;
  }
  function close() {
    if (!dialog) return;
    dialog.close();
    dialog.remove();
    dialog = null;
    if (url) URL.revokeObjectURL(url);
    url = photo = null;
    inputFocus.release(token);
    if (inputFocus.can('WORLD_ACTION')) canvas.focus({preventScroll:true});
  }
  function show({title, text, status, actions, cancel, blob}) {
    // Keep the same focus owner through a save retry or a return to the
    // topic list. Releasing input between panels can wake up the world.
    const updating = Boolean(dialog);
    if (updating ? !valid() : !inputFocus.can('WORLD_ACTION')) return false;
    const card = dialog ??= el('dialog','walk-postcard lake-card');
    card.setAttribute('aria-labelledby','lake-heading');
    card.classList.toggle('lake-result', Boolean(blob));
    const scene = el('img','walk-scene');
    if (photo !== blob) {
      if (url) URL.revokeObjectURL(url);
      photo = blob;
      url = blob ? URL.createObjectURL(blob) : null;
    }
    if (blob) {
      scene.src = url;
      scene.alt = '이번에 찍은 인경호 사진';
    } else {
      scene.src = landmark('poi.inkyung-pond').image;
      scene.alt = '인경호 전경';
    }
    const copy = el('div','walk-copy');
    const heading = el('h2','',title);
    heading.id = 'lake-heading';
    copy.append(el('span','walk-stamp',blob ? '공강 한 컷  /  가유담의 답장' : '공강 한 컷  /  인경호'),
      heading, el('p','',text));
    if (status) {
      const hint = el('p','lake-status',status);
      hint.setAttribute('role','status');
      copy.append(hint);
    }
    const options = el('div','walk-options');
    for (const [id,label,action] of actions) {
      const button = el('button','',label);
      button.type = 'button';
      button.dataset.lake = id;
      button.addEventListener('click',e => {
        e.stopPropagation();
        if (card === dialog && button.isConnected && valid()) action();
      });
      options.append(button);
    }
    copy.append(options);
    card.replaceChildren(scene,copy);
    if (updating) {
      options.firstChild.focus({preventScroll:true});
      return true;
    }
    card.addEventListener('cancel',e => { e.preventDefault(); if (card === dialog) cancel(); });
    card.addEventListener('keydown',e => e.stopPropagation());
    card.addEventListener('pointerdown',e => e.stopPropagation());
    doc.body.append(card);
    token = inputFocus.claim(owner, INPUT_FOCUS_POLICY.BLOCKING_UI);
    try { card.showModal(); return true; } catch { close(); return false; }
  }
  // Safari can keep a native download prompt over the next shot. Let the
  // player request the file explicitly while the result still owns its URL.
  const agent = doc.defaultView?.navigator;
  const manualDownload = /iPhone|iPad|iPod/.test(agent?.userAgent ?? '') ||
    (agent?.platform === 'MacIntel' && agent.maxTouchPoints > 1);
  function download() {
    if (!url || !valid()) return;
    const link = el('a', '');
    link.href = url;
    link.download = 'inha-world-' + new Date().toISOString().replace(/[:.]/g, '-') + '.png';
    link.hidden = true;
    dialog.append(link);
    try { link.click(); } finally { link.remove(); }
  }
  return {show, close, valid, manualDownload, download};
}
