import { journalName } from './campus-journal.js';
import { paintPostcard } from './campus-postcard.js';

export function canDownload(canvas, doc, win) {
  return typeof canvas.toBlob === 'function' && typeof win.URL?.createObjectURL === 'function' &&
    typeof win.URL.revokeObjectURL === 'function' && 'download' in doc.createElement('a');
}

// An anchor can confirm only dispatch. A browser can silently cancel a download
// or fail to write the file after this point.
export async function requestCard({doc, win, visits, cover, valid}) {
  try {
    if (!valid()) return 'cancelled';
    const canvas = doc.createElement('canvas');
    if (!canDownload(canvas,doc,win)) return 'unsupported';
    if (!paintPostcard(canvas,visits,cover,true)) return 'failed';
    const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
    if (!valid()) return 'cancelled';
    if (!blob?.size || blob.type !== 'image/png') return 'failed';
    const a = doc.createElement('a');
    const url = win.URL.createObjectURL(blob);
    try {
      a.href = url;
      a.download = 'INHA-World-Walk.png';
      if (!valid()) return 'cancelled';
      a.click();
      return 'requested';
    } finally {
      win.setTimeout(() => win.URL.revokeObjectURL(url),60000);
    }
  } catch (error) {
    return error?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

const hints = {
  pending:'엽서를 만들고 있어요.',
  requested:'다운로드를 요청했어요. 기기의 다운로드 목록에서 확인해 주세요.',
  unsupported:'이 브라우저에서는 미리보기만 가능해요.',
  failed:'저장 요청에 실패했어요. 권한과 여유 공간을 확인하고 다시 시도해 주세요.',
  cancelled:'저장을 취소했어요.',
  ready:'PNG  ·  1080 × 1350   /   앨범에는 추가되지 않아요.'
};

export function createJournalView({doc,win,content,title,btn,el,shell,redraw,service}) {
  let session = null;
  const clear = () => { session = null; };
  const active = s => s && session===s && shell.state==='HOME' && service.read()===s.visits;
  function show(focus) {
    redraw();
    content.scrollTop = 0;
    if (focus) content.querySelector(focus)?.focus();
  }
  function addTile(grid) {
    const visits=service.read();
    if (!visits.length) return;
    const tile=btn('',()=>{
      if (!tile.isConnected || shell.state!=='HOME' || service.read()!==visits) return;
      session={visits,cover:visits[0],panel:visits.length===1?'preview':'choose',status:'ready'};
      show();
    },'이번 산책 · '+visits.length+'곳');
    tile.className='journal-tile';
    tile.append(el('b','',visits.length+'곳'),el('span','','이번 산책'));
    grid.append(tile);
  }
  function back() {
    const s=session;
    if (!s) return false;
    if (!active(s)) clear();
    else if (s.status==='pending') {
      s.job=null; s.status='cancelled';
    } else if (s.panel==='clear') {
      s.panel=s.previous;
    } else if (s.panel==='preview' && s.visits.length>1) {
      s.panel='choose'; s.status='ready';
    } else clear();
    show(!session?'.journal-tile':s.panel==='choose'?'[aria-pressed=true]':null);
    return true;
  }
  async function save(s) {
    if (!active(s) || s.status==='pending' || s.status==='requested') return;
    const job=s.job={};
    const valid=()=>active(s) && s.job===job && s.panel==='preview';
    s.status='pending';
    show();
    const result=await requestCard({doc,win,...s,valid});
    if (!valid()) return;
    s.job=null; s.status=result;
    show('.journal-save:not(:disabled)');
  }
  function render() {
    const s=session;
    if (!active(s)) { clear(); return false; }
    const {visits,cover,panel,status}=s;
    const region=el('section','journal-panel');
    region.dataset.journal=panel;
    const actions=el('div','journal-actions');
    function button(text,cls,action,label=text) {
      const b=btn(text,()=>{
        if (!b.isConnected || !active(s) || b.disabled) return;
        action();
      },label);
      b.className='journal-'+cls;
      return b;
    }
    title.textContent=panel==='preview'?'엽서 미리보기':'이번 산책';
    const card=el('div','journal-paper');
    const canvas=el('canvas');
    const label=journalName(cover)+' 풍경 · '+visits.map(journalName).join(' → ');
    let drawn=false;
    try { drawn=paintPostcard(canvas,visits,cover); } catch { /* text fallback */ }
    if (drawn) {
      canvas.setAttribute('role','img'); canvas.setAttribute('aria-label',label);
      card.append(canvas);
    } else card.append(el('p','',label));
    if (panel==='clear') {
      actions.append(el('h3','','이번 산책을 비울까요?'),
        el('p','','방문한 '+visits.length+'곳이 수첩에서 사라져요. 기기에 내려받은 엽서는 그대로 남아요.'),
        button('취소','cancel',back),
        button('기록 비우기','confirm',()=>{service.clear(); clear(); show();}));
    } else if (panel==='choose') {
      actions.append(el('h3','','어느 풍경을 담을까요?'));
      const choices=el('div','journal-choices');
      visits.forEach((id,index)=>{
        const b=button('','place',()=>{
          s.cover=id;
          show('.journal-place[aria-pressed=true]');
        },journalName(id)+' 풍경 선택');
        b.setAttribute('aria-pressed',String(id===cover));
        b.append(el('b','',String(index+1)),el('span','',journalName(id)));
        choices.append(b);
      });
      actions.append(choices,button('엽서 미리보기','preview',()=>{s.panel='preview';show();}));
    } else {
      const supported=drawn && canDownload(canvas,doc,win);
      const note=el('p','journal-status',hints[supported?status:'unsupported']);
      note.setAttribute('role','status');
      actions.append(el('h3','',journalName(cover)+' · '+visits.length+'곳의 기록'),note);
      if (supported) {
        const submit=button(status==='requested'?'다운로드 요청됨':status==='pending'?'만드는 중…':
          status==='failed'?'다시 시도':'기기에 저장','save',()=>save(s));
        submit.disabled=status==='pending' || status==='requested';
        actions.append(submit);
      }
      actions.append(button(status==='pending'?'저장 취소':status==='requested'?'돌아가기':'취소','cancel',back));
    }
    if (panel==='choose' || (panel==='preview' && visits.length===1 && status!=='pending')) {
      const info=el('div','journal-info');
      info.append(el('span','','새로고침이나 계정 전환 시 기록이 지워져요.'),
        button('비우기','empty',()=>{s.previous=panel;s.panel='clear';show('.journal-cancel');},'이번 산책 비우기'));
      actions.append(info);
    }
    region.append(card,actions); content.append(region);
    return true;
  }
  return {addTile,render,back,clear};
}
