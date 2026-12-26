// The browse grid only reads public catalog definitions. Never merge examples into
// the owned inventory or call the equip client from a fitting-room control.
import { ITEM_CATALOG } from '../collection/item-catalog.js';
import { createItemIcon, resolveItemIcon } from '../collection/item-icon.js';

const layers = new Map([
  ['head.inha_cap', 'blue'], ['head.induck_cap', 'mint'],
  ['top.inha_basic', 'shirt'], ['back.freshman_bag', 'bag']
]);
const rarity = {COMMON:'일반', UNCOMMON:'고급', RARE:'희귀', SPECIAL:'특별'};
const categories = {WEARABLE:'착용 아이템', MATERIAL:'재료', BADGE:'배지'};
export function browseItems(catalog = ITEM_CATALOG) {
  return catalog.filter(item => item.status === 'ACTIVE' && resolveItemIcon(item));
}
export function toggleFitting(picks, item) {
  if (!layers.has(item.itemId)) return picks;
  const next = new Map(picks);
  if (next.get(item.equipSlot) === item.itemId) next.delete(item.equipSlot);
  else next.set(item.equipSlot, item.itemId);
  return next;
}

export function collectionPreview(doc, fitting = false) {
  const items = browseItems().filter(item => !fitting || layers.has(item.itemId));
  if (!items.length) return null;
  function node(tag, css, text) {
    const el = doc.createElement(tag);
    el.className = css;
    if (text) el.textContent = text;
    return el;
  }
  const root = node('section','campus-collection');
  const header = node('div','browse-header');
  header.append(node('h3','',fitting ? '입어보기' : '아이템 둘러보기'),
    node('span','browse-label',fitting ? '미리보기 전용' : '공개 도감'));
  const display = node('div','browse-display');
  const visual = node('div','browse-visual');
  const detail = node('div','browse-info');
  detail.setAttribute('aria-live','polite');
  const slots = node('div','browse-slots');
  slots.setAttribute('role','group');
  slots.setAttribute('aria-label', fitting ? '입어볼 아이템' : '도감 아이템');
  display.append(visual,detail);
  root.append(header,display,slots);
  let selected = items[0], picks = new Map();
  const buttons = new Map();
  const layer = key => {
    const img = node('img','browse-layer');
    img.alt = '';
    img.src = new URL('../../assets/ui-icons/campus-apps/fit-' + key + '.svg',import.meta.url).href;
    return img;
  };
  const redraw = () => {
    if (fitting) {
      const active = items.filter(item => picks.get(item.equipSlot) === item.itemId);
      visual.replaceChildren(layer('duck'));
      for (const slot of ['TOP','BACK','HEAD']) {
        const art = layers.get(picks.get(slot));
        if (art) visual.append(layer(art));
      }
      const reset = node('button','browse-reset','모두 벗기');
      reset.type = 'button';
      reset.disabled = !active.length;
      reset.addEventListener('click', () => {
        picks.clear(); redraw(); buttons.get(selected)?.focus({preventScroll:true});
      });
      detail.replaceChildren(node('small','','인덕이 코디 · ' + active.length + '개'),
        node('strong','',active.map(i => i.displayName).join(' · ') || '기본 모습'),
        node('p','','옷을 눌러 입고 벗어 봐. 실제 장착 정보는 그대로야.'), reset);
    } else {
      visual.replaceChildren(createItemIcon({doc,definition:selected}));
      detail.replaceChildren(node('small','', [categories[selected.category],rarity[selected.rarity]].filter(Boolean).join(' · ')),
        node('strong','',selected.displayName),node('p','',selected.description));
    }
    for (const [item,button] of buttons) {
      const on = fitting ? picks.get(item.equipSlot) === item.itemId : selected === item;
      button.setAttribute('aria-pressed',String(on));
    }
  };
  for (const item of items) {
    const btn = node('button','browse-slot');
    btn.type = 'button';
    btn.dataset.previewItem = item.itemId;
    btn.dataset.rarity = item.rarity;
    btn.setAttribute('aria-label',[item.displayName,rarity[item.rarity]].filter(Boolean).join(' · '));
    btn.append(createItemIcon({doc,definition:item}),node('span','browse-name',item.displayName));
    btn.addEventListener('click', () => {
      selected = item;
      if (fitting) picks = toggleFitting(picks,item);
      redraw();
    });
    buttons.set(item,btn); slots.append(btn);
  }
  redraw();
  return root;
}
