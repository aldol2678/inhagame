import { describePlace, findResults, normalizeFind, samePlace, startFindRoute } from './campus-find.js';
import { routeThumbnail } from './campus-explore-view.js';
import { isMapCompositionEvent } from '../minimap/full-map-search.js';

const icons = {maps:'map',album:'album',camera:'camera',settings:'settings',attendance:'attendance',
  'daily-quiz':'quiz',learning:'profile','student-id':'student-id','induck-store':'shop',messages:'messages',notifications:'notification'};
const sections = [['all','전체'],['favorites','즐겨찾기'],['recent','최근 목적지']];
const empty = {all:'검색 결과가 없어요.',favorites:'장소 상세에서 별을 눌러 추가해 보세요.',recent:'길 안내를 시작한 장소가 여기에 남아요.'};

export function createCampusFind({doc,win,root,content,title,el,btn,registry,hiddenApps,history,ctx,launch,shell,redraw}) {
  const header = root.querySelector('.smartphone-header');
  const trigger = btn('',open,'앱과 장소 검색');
  trigger.className='find-trigger';
  trigger.hidden=true;
  header.lastElementChild.before(trigger);
  let session=null, detail=null, composing=false, interval=null, selected=null, panel=null;
  let resize=null, refresh=null;
  const home=()=>shell.state==='HOME' && root.classList.contains('campus-launcher');
  const valid=()=>session && ctx.enabled() && ctx.account()===session.user && ctx.space()===session.space;
  const results=()=>findResults({registry,hidden:hiddenApps(),source:ctx.source(),history:history.snapshot(),
    query:session.query,section:session.section});
  const current=()=>results().places.find(item=>item.id===detail?.item.id);
  function clear() {
    if (interval!==null) win.clearInterval(interval);
    resize?.disconnect(); resize=null; refresh=null;
    interval=null; session=null; detail=null; selected=null; panel=null; composing=false;
    root.classList.remove('finding');
    root.style.removeProperty('--find-lift');
    root.style.removeProperty('--find-height');
  }
  function watch() {
    if (!session) return;
    if (!valid()) {
      clear();
      if (home()) redraw();
    } else if (home() && detail && !samePlace(detail.item,current())) stale();
    else if (home() && !detail && !composing) refresh?.();
  }
  function open() {
    if (!home() || trigger.hidden || session || !ctx.enabled()) return;
    session={user:ctx.account(),space:ctx.space(),query:'',section:'all',offset:0,focus:null};
    interval=win.setInterval(watch,500);
    show('.find-tabs [aria-pressed=true]');
  }
  function updateSize() {
    if (!home() || !session) return;
    const viewport=win.visualViewport;
    const typing=viewport && viewport.scale===1 && viewport.height < win.innerHeight-70;
    root.style.setProperty('--find-lift',typing ? Math.max(0,win.innerHeight-viewport.height-viewport.offsetTop)+'px' : '0px');
    if (typing) root.style.setProperty('--find-height',Math.max(150,viewport.height-10)+'px');
    else root.style.removeProperty('--find-height');
  }
  win.visualViewport?.addEventListener('resize',updateSize);
  function show(focus) {
    redraw();
    const node=focus ? root.querySelector(focus) : selected;
    node?.focus({preventScroll:true});
  }
  function stale() {
    if (!valid()) { clear(); redraw(); return; }
    detail=null; session.focus=null;
    session.notice='장소나 경로가 바뀌었어요. 다시 골라 주세요.';
    show('.find-notice');
  }
  function action(label,fn,aria=label) {
    const saved=session;
    const node=btn(label,()=>{
      if (!node.isConnected || !home() || saved!==session || composing) return;
      if (!valid()) return watch();
      fn(node);
    },aria);
    return node;
  }
  function back() {
    if (!home() || !session) return false;
    if (composing) return true;
    if (!valid()) { clear(); redraw(); return true; }
    if (detail?.confirm) { detail.confirm=false; show('.find-guide'); }
    else if (detail?.expanded) { detail.expanded=false; show('.find-more'); }
    else if (detail) { detail=null; show(); }
    else { clear(); show('.find-trigger'); }
    return true;
  }
  function activate(item,node) {
    const group=item.kind==='app' ? results().apps : results().places;
    const now=group.find(x=>x.id===item.id && x.name===item.name);
    if (!now || (item.kind==='place' && !samePlace(item,now))) return stale();
    session.focus=node.dataset.findItem;
    session.offset=panel.scrollTop;
    if (item.kind==='app') {
      launch(item.id);
      return;
    }
    detail={...describePlace(ctx,now),expanded:false,confirm:false,zoom:1};
    show('.find-more');
  }
  function search() {
    let last='';
    const fingerprint=result=>JSON.stringify([result.apps.map(a=>a.id),result.places.map(p=>[p.id,p.name])]);
    title.textContent='앱과 장소 검색';
    const field=el('div','find-field');
    const input=el('input');
    input.type='text'; input.inputMode='search'; input.enterKeyHint='search';
    input.autocomplete='off'; input.spellcheck=false; input.maxLength=64;
    input.value=session.query; input.placeholder='앱 또는 장소 이름';
    input.setAttribute('aria-label','앱 또는 장소 이름');
    const erase=action('×',()=>{input.value='';change();input.focus();},'검색어 지우기');
    field.append(input,erase);
    const tabs=el('div','find-tabs');
    for (const [key,label] of sections) {
      const tab=action(label,()=>{
        session.section=key; session.offset=0; session.focus=null; session.notice='';
        show('.find-tabs [aria-pressed=true]');
      });
      tab.dataset.findSection=key;
      tab.setAttribute('aria-pressed',String(session.section===key));
      tabs.append(tab);
    }
    panel=el('div','find-list');
    const status=el('p','find-status');
    status.setAttribute('role','status');
    content.append(field,tabs,panel,status);
    function draw() {
      selected=null; panel.replaceChildren();
      erase.hidden=!input.value;
      const result=results();
      last=fingerprint(result);
      const term=normalizeFind(session.query);
      if (session.notice) {
        const notice=el('p','find-notice',session.notice);
        notice.setAttribute('role','status'); notice.tabIndex=-1; panel.append(notice);
      }
      if (!term && session.section==='all') {
        const samples=el('div','find-samples');
        for (const word of ['사진','정석','5호관']) {
          const allowed=word==='사진' ? result.apps.some(a=>['camera','album'].includes(a.id))
            : result.places.some(p=>p.name.includes(word));
          if (allowed) samples.append(action(word,()=>{input.value=word;change();}));
        }
        panel.append(samples);
      }
      for (const [heading,items] of [['앱',result.apps],['장소',result.places]]) {
        if (!items.length) continue;
        const group=el('section','find-group');
        group.append(el('h3','',heading));
        for (const item of items) {
          const key=item.kind+':'+item.id;
          const favorite=item.kind==='place' && history.has(item.poi,'campus');
          const row=action('',node=>activate(item,node),item.name+(favorite?' · 즐겨찾기':''));
          row.dataset.findItem=key;
          const icon=el('img');
          icon.src=new URL('../../assets/ui-icons/campus-apps/'+(item.kind==='app'?icons[item.id]||'apps':'map')+'.svg',import.meta.url).href;
          icon.alt='';
          row.append(icon,el('span','',item.name),el('span','',favorite?'★':'›'));
          if (session.focus===key) { selected=row; row.dataset.picked='true'; }
          group.append(row);
        }
        panel.append(group);
      }
      const count=result.apps.length+result.places.length;
      status.textContent=count ? '' : term ? empty.all : empty[session.section];
      status.hidden=!!count;
      panel.scrollTop=session.offset;
    }
    function change() {
      if (!input.isConnected || !valid() || !home()) return;
      session.query=input.value; session.offset=0; session.focus=null; session.notice='';
      draw();
    }
    input.addEventListener('compositionstart',()=>{composing=true;});
    input.addEventListener('compositionend',()=>{composing=false;change();});
    input.addEventListener('input',e=>{if (!composing && !isMapCompositionEvent(e)) change();});
    input.addEventListener('keydown',e=>{
      if (composing || isMapCompositionEvent(e)) return;
      if (e.key==='Enter' || e.code==='NumpadEnter') { e.preventDefault(); input.blur(); }
      if (e.key==='ArrowDown') { e.preventDefault(); panel.querySelector('[data-find-item]')?.focus(); }
    });
    const list=panel;
    list.addEventListener('scroll',()=>{if (session && list===panel && list.isConnected) session.offset=list.scrollTop;});
    refresh=()=>{if (list.isConnected && last!==fingerprint(results())) draw();};
    draw();
  }
  function mapView() {
    const graphic=el('div','find-graphic');
    const picture=el('div','find-picture');
    const tools=el('div','find-zoom');
    const zoom=(amount)=>{
      detail.zoom=Math.max(1,Math.min(4,detail.zoom+amount)); renderGeometry();
    };
    const out=action('−',()=>zoom(-1),'지도 축소'), plus=action('+',()=>zoom(1),'지도 확대');
    const scale=el('span'); scale.setAttribute('aria-live','polite');
    tools.append(out,scale,plus);
    function paint() {
      out.disabled=detail.zoom===1; plus.disabled=detail.zoom===4;
      scale.textContent=detail.zoom+'×';
      const path=detail.path || {points:[detail.item.poi]};
      const h=picture.clientWidth ? Math.round(640*picture.clientHeight/picture.clientWidth) : 304;
      const canvas=routeThumbnail(doc,detail.source,path,detail.zoom,Math.max(160,Math.min(1440,h)));
      if (!canvas) throw Error('No canvas');
      picture.replaceChildren(canvas);
    }
    function renderGeometry() {
      try { paint(); }
      catch {
        resize?.disconnect();
        graphic.replaceChildren(el('p','','지도 그림을 표시할 수 없어요.'));
      }
    }
    graphic.append(picture,tools,el('small','','© OpenStreetMap contributors'));
    if (win.ResizeObserver) {
      resize=new win.ResizeObserver(()=>{if (detail && picture.isConnected) renderGeometry();});
      resize.observe(picture);
    } else renderGeometry();
    return graphic;
  }
  function place() {
    title.textContent=detail.confirm ? '목적지 변경' : '장소 상세';
    const box=el('section','find-place');
    const body=el('div','find-info');
    const {item,expanded,current:route}=detail;
    const name=el('h3','',item.name);
    const meta=el('p','find-metric',[detail.direct,detail.route].filter(Boolean).join('  ·  '));
    const more=action(expanded?'접기':'상세',()=>{
      detail.expanded=!detail.expanded;
      show('.find-more');
    },expanded?'상세 접기':'상세 펼치기');
    more.className='find-more'; more.setAttribute('aria-expanded',String(expanded));
    const heading=el('div','find-heading');
    heading.append(name,more);
    body.append(heading,meta);
    if (expanded) {
      const saved=history.has(item.poi,'campus');
      const favorite=action(saved?'★ 즐겨찾기 해제':'☆ 즐겨찾기 추가',()=>{
        const live=current();
        if (!samePlace(item,live)) return stale();
        history.toggle(live.poi,'campus');
        if (session.section==='favorites' && saved) {detail=null;session.focus=null;show('.find-tabs [aria-pressed=true]');return;}
        show('.find-star');
      });
      favorite.className='find-star'; favorite.setAttribute('aria-pressed',String(saved));
      body.append(el('p','find-note',detail.note),favorite);
    }
    const choices=el('div','find-choices');
    if (detail.confirm) {
      const keep=action('기존 안내 유지',()=>{detail.confirm=false;show('.find-guide');});
      keep.className='find-keep';
      choices.append(el('strong','',route.title+' → '+item.name),keep);
    }
    if (detail.path && ctx.navigation) {
      const same=route?.id===detail.target.id;
      const guide=action(same?'안내 중':detail.confirm?'변경 확정':route?'목적지 변경':'길 안내',()=>{
        if (!samePlace(item,current()) || route!==ctx.navigation.destination) return stale();
        if (route && !detail.confirm) {detail.confirm=true;show('.find-keep');return;}
        const dest=startFindRoute(ctx,detail,current(),detail.confirm);
        if (!dest) return stale();
        history.remember(item.poi,'campus');
        shell.close();
      });
      guide.className='find-guide';guide.disabled=same;choices.append(guide);
    }
    const map=mapView();
    body.append(choices); box.append(map,body); content.append(box);
  }
  function prepare(direct,state,available) {
    resize?.disconnect(); resize=null; refresh=null;
    if (state==='CLOSED' || (session && !valid())) clear();
    trigger.hidden=!direct || !available || Boolean(session);
    const visible=direct && Boolean(session);
    root.classList.toggle('finding',visible);
    if (!visible) { root.style.removeProperty('--find-height'); return false; }
    header.firstElementChild.setAttribute('aria-label','뒤로');
    composing=false; selected=null; panel=null;
    if (detail && !samePlace(detail.item,current())) detail=null;
    if (detail) place(); else search();
    updateSize();
    // Smartphone restores its own focus after rendering an app. Restore the
    // original scroll offset last so focus() cannot reposition the result list.
    const saved=session, list=panel;
    win.queueMicrotask(()=>{
      if (list && list.isConnected && session===saved && home()) {
        selected?.focus({preventScroll:true}); list.scrollTop=saved.offset;
      }
    });
    return true;
  }
  return {prepare,clear,back,
    composing:e=>Boolean(home() && session && (composing || isMapCompositionEvent(e))),
    get active(){return Boolean(session);},
    destroy(){clear();trigger.remove();win.visualViewport?.removeEventListener('resize',updateSize);}
  };
}
