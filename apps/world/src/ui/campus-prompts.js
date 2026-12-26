// Short-lived prompts belong to the panel that opened them. Closing the parent,
// changing account or replacing the initiating control invalidates the decision.
export function campusPrompt({ owner, trigger, kind, caption, title, description, art,
  facts = [], accept, cancel = '취소', current, onAccept }) {
  const doc = owner.ownerDocument;
  if (!owner.contains(trigger) || owner.hidden || trigger.disabled || owner.querySelector('.campus-prompt')) return;
  const add = (tag, cls, value) => {
    const node = doc.createElement(tag);
    node.className = cls;
    if (value) node.textContent = value;
    return node;
  };
  const dialog = add('dialog','campus-prompt');
  dialog.dataset.kind = kind;
  const header = add('header','campus-prompt-header');
  const heading = add('h3','campus-prompt-title',title);
  heading.id = 'campus-prompt-' + kind;
  dialog.setAttribute('aria-labelledby',heading.id);
  const copy = add('div','campus-prompt-name');
  copy.append(add('span','',caption),heading);
  header.append(art || add('span','campus-prompt-icon'),copy);
  dialog.append(header);
  if (description) dialog.append(add('p','campus-prompt-description',description));
  const fields = add('dl','campus-prompt-facts');
  for (const [label,value] of facts) {
    if (value != null && value !== '') fields.append(add('dt','',label),add('dd','',String(value)));
  }
  if (fields.childElementCount) dialog.append(fields);
  const footer = add('footer','campus-prompt-actions');
  const back = add('button','campus-dismiss',accept ? cancel : '닫기');
  back.type = 'button';
  back.autofocus = true;
  footer.append(back);
  dialog.append(footer);
  let settled = false;
  function finish(approved = false) {
    if (settled) return;
    settled = true;
    const valid = approved && dialog.open && dialog.isConnected && !owner.hidden &&
      owner.contains(trigger) && !trigger.disabled && current();
    guard.disconnect();
    dialog.close();
    dialog.remove();
    if (owner.contains(trigger) && !owner.hidden) trigger.focus({preventScroll:true});
    if (valid) onAccept();
  }
  const guard = new doc.defaultView.MutationObserver(() => {
    if (!dialog.isConnected || !owner.contains(trigger) || owner.hidden || trigger.disabled) finish();
  });
  back.addEventListener('click',()=>finish());
  dialog.addEventListener('cancel',event=>{ event.preventDefault(); finish(); });
  dialog.addEventListener('keydown',event=>{
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); finish(); }
  });
  dialog.addEventListener('pointerdown',event=>event.stopPropagation());
  if (accept) {
    const commit = add('button','campus-accept',accept);
    commit.type = 'button';
    commit.addEventListener('click',()=>finish(true));
    footer.append(commit);
  }
  owner.append(dialog);
  guard.observe(owner,{attributes:true,attributeFilter:['hidden','disabled'],childList:true,subtree:true});
  dialog.showModal();
}

export function askFirstWalk({owner, trigger, speaker, current, onAccept}) {
  campusPrompt({
    owner, trigger, kind:'quest', caption:speaker+'의 부탁',
    title:'첫 캠퍼스 탐방', description:'본관과 인경호를 둘러보고 정문으로 돌아오는 탐방이에요.',
    facts:[['첫 목적지','본관 앞'],['다음 목적지','인경호'],['돌아올 곳','정문']],
    accept:'탐방 시작', cancel:'나중에',
    current, onAccept
  });
}

export function matchesOffer(left, right) {
  return left?.purchasable === true && right?.purchasable === true &&
    ['listingId','itemId','price','quantity','currencyId','requiredLevel','purchaseLimit','status','startAt','endAt']
      .every(key => left[key] === right[key]);
}

// A preview, recovery read, skipped grant or duplicate response cannot fire the effect.
export function freshGrant(rewards) {
  return Array.isArray(rewards) && rewards.some(reward => reward?.replayed === false &&
    ['SUCCESS','PARTIAL_SUCCESS'].includes(reward.status) &&
    Array.isArray(reward.entries) && reward.entries.some(entry => entry?.status === 'GRANTED' && Number.isSafeInteger(entry.granted) && entry.granted > 0));
}

export function celebrateGrant(panel, rewards) {
  if (!panel.ownerDocument?.body?.dataset?.campusUi || panel.hidden || !freshGrant(rewards)) return;
  const surface = panel.querySelector('.attendance-summary,.daily-quiz-passed');
  if (!surface) return;
  const burst = panel.ownerDocument.createElement('span');
  burst.className = 'campus-grant-burst';
  burst.setAttribute('aria-hidden','true');
  for (let i=0;i<9;i++) {
    const spark = panel.ownerDocument.createElement('i');
    spark.style.setProperty('--ray', (i*40)+'deg');
    burst.append(spark);
  }
  surface.append(burst);
  burst.addEventListener('animationend',event=>{ if(event.target===burst) burst.remove(); });
  panel.ownerDocument.defaultView.setTimeout(()=>burst.remove(),1800);
}
