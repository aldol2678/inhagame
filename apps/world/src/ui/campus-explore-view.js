// Draw only the current map's public geometry and the candidate's solved path.
// This thumbnail never selects a POI, takes map focus, or starts navigation.
export function routeThumbnail(doc, map, path, magnification = 1, height = 304) {
  const canvas = doc.createElement('canvas');
  canvas.width = 640; canvas.height = height;
  canvas.setAttribute('aria-label', '파란 원은 출발지, 노란 핀은 도착 지점입니다.');
  canvas.setAttribute('role', 'img');
  const pen = canvas.getContext('2d');
  if (!pen) return null;
  const points = path.points;
  const to = points.at(-1);
  if (points.length === 1 || magnification > 1) canvas.setAttribute('aria-label','노란 핀은 선택한 도착 지점입니다.');
  const xs = points.map(p => p.x), zs = points.map(p => p.z);
  const l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...zs), t = Math.max(...zs);
  const scale = points.length === 1 ? 3 : Math.min(540 / (r-l), (height-112) / (t-b), 32);
  // Zoom into the destination. The pin stays inside the original safe margins.
  const zoom = scale * magnification;
  const x = p => 320 + (p.x-to.x)*zoom + (to.x-(l+r)/2)*scale/magnification;
  const y = p => height/2 - 4 - (p.z-to.z)*zoom - (to.z-(t+b)/2)*scale/magnification;
  const stroke = ps => {
    pen.moveTo(x(ps[0]),y(ps[0]));
    for (const p of ps.slice(1)) pen.lineTo(x(p),y(p));
  };
  const colors = {GROUND:'#e7e4db',GREEN:'#b6d8ab',WATER:'#75c1da',ROAD:'#fff',PATH:'#fffdf3',BUILDING:'#b4c7ce'};
  pen.fillStyle = '#e6eddb'; pen.fillRect(0,0,640,height);
  for (const feature of map.geometry()) {
    if (!colors[feature.kind] || !feature.rings?.length) continue;
    pen.fillStyle = colors[feature.kind];
    pen.beginPath();
    for (const ring of feature.rings) if (ring.length) { stroke(ring); pen.closePath(); }
    pen.fill('evenodd');
  }
  pen.lineJoin = 'round';
  pen.beginPath(); stroke(points);
  pen.lineWidth = 16; pen.strokeStyle = '#fff'; pen.stroke();
  pen.lineWidth = 8; pen.strokeStyle = '#006a60'; pen.setLineDash([14,5]); pen.stroke();
  pen.setLineDash([]); pen.lineWidth = 4; pen.strokeStyle = '#12344e';
  const from = points[0];
  if (points.length > 1) {
    pen.beginPath(); pen.arc(x(from),y(from),14,0,Math.PI*2);
    pen.fillStyle = '#38beff'; pen.fill(); pen.stroke();
  }
  pen.translate(x(to),y(to));
  pen.beginPath(); pen.moveTo(0,0); pen.lineTo(-15,-18);
  pen.arc(0,-28,18,Math.PI*.81,Math.PI*2.19); pen.closePath();
  pen.fillStyle = '#ffce62'; pen.fill(); pen.stroke();
  pen.beginPath(); pen.arc(0,-28,6,0,Math.PI*2); pen.fillStyle = '#12344e'; pen.fill();
  return canvas;
}

export function createExploreView({ doc, win, root, content, title, btn, el, shell, redraw, service, remember }) {
  let list = null, entry = null, confirming = false, pending = false;
  const phoneHome = () => shell.state === 'HOME' && root.classList.contains('campus-launcher');
  const clear = () => { list = null; entry = null; confirming = false; };
  function update(focus) {
    redraw();
    content.scrollTop = 0;
    content.querySelector(focus)?.focus({preventScroll:true});
  }
  function stale() {
    clear(); redraw();
    const message = el('p','explore-notice','지금 가능한 장소가 바뀌었어요. 다시 확인해 주세요.');
    message.setAttribute('role','status');
    message.tabIndex = -1;
    content.prepend(message);
    content.scrollTop = 0;
    message.focus({preventScroll:true});
  }
  // Refuse a stale press even after returning to the same POI or account.
  function action(text, callback, label = text) {
    const button = btn(text, () => {
      if (!button.isConnected || !phoneHome() || pending || !service.matches(list)) {
        if (button.isConnected && phoneHome() && !pending) stale();
        return;
      }
      callback();
    }, label);
    return button;
  }
  function back() {
    if (!list) return false;
    let focus = '[data-explore-open]';
    if (confirming) { confirming = false; focus = '.explore-guide'; }
    else if (entry) { focus = '[data-explore-place="' + entry.id + '"]'; entry = null; }
    else clear();
    update(focus);
    return true;
  }
  function open(button) {
    if (!phoneHome() || !button.isConnected) return;
    list = service.browse();
    if (!list || Boolean(list.current) !== (button.dataset.exploreOpen === 'alternate')) return stale();
    update('[data-explore-place]');
  }
  function shortcut(alternate) {
    if (!service.browse()) return null;
    const name = alternate ? '다른 장소 미리보기' : '캠퍼스 더 보기';
    const button = btn('', () => open(button), name);
    button.dataset.exploreOpen = alternate ? 'alternate' : 'next';
    button.className = 'campus-walk-link explore-open';
    const icon = el('img');
    icon.src = new URL('../../assets/ui-icons/campus-apps/compass.svg', import.meta.url).href;
    icon.alt = '';
    const text = el('span');
    text.append(el('small','',alternate ? '현재 길 안내 유지' : '인경호 산책을 마쳤어요'),el('strong','',name));
    button.append(icon,text,el('span','','›'));
    return button;
  }
  function drawList(panel) {
    panel.append(el('small','explore-label',list.current ? '길 안내 중 · ' + list.current.title : '다음 산책'),
      el('h3','','어디로 갈까요?'));
    const cards = el('div','explore-cards');
    for (const item of list.choices) {
      const card = action('', () => {
        entry = item;
        update('.explore-guide');
      }, item.name+' · '+item.theme+' · 경로 '+item.distance+' 미리보기');
      card.dataset.explorePlace = item.id;
      const image = el('img'); image.src = item.image; image.alt = ''; image.draggable = false;
      const copy = el('span');
      copy.append(el('small','explore-label',item.theme),el('strong','',item.name),
        el('small','','안내 경로 '+item.distance));
      card.append(image,copy,el('span','','›'));
      cards.append(card);
    }
    panel.append(cards,el('p','explore-tip','장소를 눌러 경로를 먼저 확인하세요. 바로 이동하지 않아요.'));
  }
  function commit() {
    pending = true;
    try {
      if (!service.confirm(list,entry,confirming)) return stale();
      remember?.();
      clear(); shell.close();
    } finally { pending = false; }
  }
  function detail(panel) {
    const pick = entry;
    const info = el('div','explore-info');
    info.append(el('small','explore-label',pick.theme),el('h3','',pick.name));
    const distance = el('div','explore-metric');
    distance.append(el('span','',pick.direct),el('strong','','안내 경로 '+pick.distance));
    const visual = el('div','explore-map');
    try {
      const canvas = routeThumbnail(doc,list.map,pick.path);
      if (canvas) visual.append(canvas,el('small','','© OpenStreetMap contributors'));
    } catch { /* The text directions remain usable if the thumbnail cannot draw. */ }
    if (!visual.firstChild) {
      const image = el('img'); image.src = pick.image; image.alt = pick.name+' 전경';
      visual.append(image);
    }
    const actions = el('div','explore-actions');
    const start = action(list.current ? '목적지 변경 확인' : '길 안내', () => {
      if (!list.current) return commit();
      confirming = true; update('.explore-keep');
    });
    start.className = 'explore-guide';
    actions.append(start,action('목록으로',back));
    info.append(distance,el('p','explore-tip','직선은 지도 표식까지, 안내 경로는 걸어갈 수 있는 도착 지점까지의 거리예요.'));
    panel.append(visual,info,actions);
  }
  function change(panel) {
    const image = el('img','explore-photo'); image.src = entry.image; image.alt = '';
    const copy = el('div','explore-info');
    copy.append(el('small','explore-label','목적지를 바꿀까요?'),
      el('h3','', list.current.title+' → '+entry.name),
      el('p','explore-tip','안내만 바뀌어요. 이동하려면 캠퍼스에서 자동이동을 눌러 주세요.'));
    const keep = action('기존 안내 유지', () => { clear(); shell.close(); });
    keep.className = 'explore-keep';
    const apply = action(entry.name+' 안내로 변경',commit);
    apply.className = 'explore-guide';
    const actions = el('div','explore-actions');
    actions.append(apply,keep);
    panel.append(image,copy,actions);
  }
  function render() {
    if (!list) return false;
    if (!service.matches(list)) { clear(); return false; }
    title.textContent = confirming ? '목적지 변경' : entry ? '장소 미리보기' : '캠퍼스 더 보기';
    const panel = el('section','explore-panel');
    panel.dataset.explore = confirming ? 'confirm' : entry ? 'detail' : 'list';
    if (confirming) change(panel);
    else if (entry) detail(panel);
    else drawList(panel);
    content.append(panel);
    return true;
  }
  const unwatch = service.watch(() => {
    if (!pending && phoneHome()) win.queueMicrotask(() => {
      if (!phoneHome() || pending) return;
      if (list && !service.matches(list)) stale();
      else if (!list) redraw();
    });
  });
  return { shortcut, back, render, clear, destroy: unwatch };
}
