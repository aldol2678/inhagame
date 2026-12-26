// Presentation only. Data, input ownership and persistence stay with the existing panels.
import { CHAT_MAX_LENGTH, normalizeChatText } from '../network/protocol.js';
import { LOCAL_CHAT_RADIUS_M } from '../online/local-chat.js';
import { STUDENT_AVATARS } from '../phone/student-id.js';

export function draftStatus(value) {
  const result = normalizeChatText(value);
  if (result.reason === 'too_long') return { text: CHAT_MAX_LENGTH + '자 초과', over: true };
  return { text: Array.from(result.text || '').length + ' / ' + CHAT_MAX_LENGTH, over: false };
}

export function portraitFor(avatar) {
  const key = Object.keys(STUDENT_AVATARS).find(key => STUDENT_AVATARS[key] === avatar);
  return ({classic:'profile', scholar:'scholar', explorer:'compass', star:'star'})[key] || 'profile';
}

function artwork(name) {
  return new URL('../../assets/ui-icons/campus-apps/' + name + '.svg', import.meta.url).href;
}

export function connectCommunity({doc, win, el, btn, listen}) {
  const byId = id => doc.getElementById(id);
  const sheet = el('link');
  sheet.rel = 'stylesheet';
  sheet.href = new URL('./campus-community.css?v=11', import.meta.url).href;
  doc.head.append(sheet);
  const extra = [sheet];
  const cleanup = [];
  const active = () => !!doc.body.dataset.campusUi;

  function watch(node, attribute, update) {
    const observer = new win.MutationObserver(update);
    observer.observe(node, {attributes:true, attributeFilter:[attribute]});
    cleanup.push(() => observer.disconnect());
  }
  const form = byId('chat-form'), input = byId('chat-input'), toggle = byId('chat-toggle');
  if (form && input && toggle) {
    const line = el('div','campus-chat-tools');
    const count = el('span','campus-chat-count');
    const close = btn('닫기', () => {
      if (!form.hidden) toggle.click();
      if (form.hidden && toggle.getClientRects().length) toggle.focus({preventScroll:true});
    }, '근처 채팅 닫기');
    line.append(el('strong','','근처 ' + LOCAL_CHAT_RADIUS_M + 'm'),count,close);
    form.prepend(line);
    extra.push(line);
    const update = () => {
      const status = draftStatus(input.value);
      count.textContent = status.text;
      count.dataset.over = String(status.over);
    };
    listen(input,'input',update);
    watch(form,'hidden',update);
    update();
  }
  // Reflect the current control values, including preset resets, without replicating preferences.
  const settings = byId('view-settings');
  const values = { graphics:['graphics-quality','graphics-frame-limit'], audio:['audio-volume'],
    controls:['mouse-sensitivity'] };
  const summaries = [];
  for (const category of settings?.querySelectorAll('[data-settings-target]') || []) {
    const key = category.dataset.settingsTarget;
    if (!values[key]) continue;
    const copy = category.querySelector('strong')?.parentElement;
    if (!copy) continue;
    const note = el('span','campus-setting-summary');
    copy.append(note); extra.push(note);
    summaries.push(() => {
      const touch = win.matchMedia('(pointer:coarse)').matches;
      const labels = values[key].map(id => byId(id)?.selectedOptions?.[0]?.textContent.trim()).filter(Boolean);
      if (key === 'controls' && touch) note.textContent = '터치 조작';
      else {
        const names = {graphics:['화질','프레임'], audio:['음량'], controls:['마우스 감도']};
        note.textContent = labels.map((value, index) => names[key][index] + ' ' + value).join(' · ');
      }
    });
  }
  if (settings) {
    const sync = () => { if (active() && !settings.hidden) summaries.forEach(refresh => refresh()); };
    watch(settings,'hidden',sync);
    listen(settings,'change',sync);
    listen(settings,'click',() => win.queueMicrotask(sync));
    listen(win,'resize',sync);
  }
  function studentCard(card, p, flip, games) {
    if (!active()) return;
    const host = card.parentElement;
    const heading = card.querySelector('.smartphone-eyebrow');
    heading.textContent = 'INHA WORLD';
    heading.append(el('span','campus-pass-state',p.state === 'GUEST' ? '게스트' :
      p.state === 'READY' ? '게임 학생증' : '내 프로필'));
    const portrait = card.querySelector('.smartphone-student-avatar');
    if (portrait) {
      const img = el('img');
      img.alt = ''; img.src = artwork(portraitFor(p.avatar));
      portrait.replaceChildren(img);
      const profile = el('div','campus-pass-profile');
      const name = card.querySelector('h3');
      const details = el('div','campus-pass-name');
      details.append(name, name.nextElementSibling);
      profile.append(portrait,details);
      heading.after(profile);
      const level = card.querySelector('strong');
      const title = level.nextElementSibling;
      const stats = el('div','campus-pass-stats');
      for (const [label, value] of [['캠퍼스 레벨',level],['칭호',title]]) {
        const field = el('div');
        if (value === level && !p.progression) value.textContent = p.state === 'GUEST' ? '로그인 후 표시' : '확인 전';
        field.append(el('span','',label),value);
        stats.append(field);
      }
      profile.after(stats);
      const mail = card.querySelector('.smartphone-student-mail');
      if (mail && p.inhaMailVerified === true) mail.textContent = '인하대 이메일 인증됨';
    } else {
      const badges = card.querySelector('.smartphone-badges');
      for (const badge of badges.children) badge.textContent = badge.textContent.replace(/^🏅 /,'');
      if (p.badgeState === 'READY' && !badges.children.length) badges.append(el('p','','아직 획득한 배지가 없어요.'));
      if (p.badgeState === 'LOADING') badges.append(el('p','','배지를 확인하는 중이에요.'));
      if (games) { games.className = 'campus-pass-games'; card.append(games); }
    }
    flip.classList.add('campus-pass-flip');
    flip.addEventListener('click', () => host.querySelector('.campus-pass-flip')?.focus({preventScroll:true}));
  }
  return {studentCard, destroy() { cleanup.forEach(fn => fn()); extra.forEach(node => node.remove()); }};
}
