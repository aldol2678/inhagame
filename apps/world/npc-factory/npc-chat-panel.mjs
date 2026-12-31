import { CHAT_IDS, HELP, MAX_CHARS, classifyTopic, TOPIC_IDS, TOPIC_LABELS, resolveTopicReply } from './npc-chat-policy.mjs';

const endpoint = '/api/npc-ai';
const fallback = 'AI 답변을 받지 못했어요. 아래 이야기로 계속할 수 있어요.';
const limit = '이번 AI 화제 대화는 여기까지예요. 아래 이야기로 계속할 수 있어요.';
const errors = {
  PILOT_CALL_LIMIT: '잠시 쉬었다 다시 보내 주세요. 아래 이야기는 계속할 수 있어요.',
  PILOT_GLOBAL_DAILY_LIMIT: '오늘 준비한 AI 대화가 모두 끝났어요. 아래 이야기로 계속해요.',
  PILOT_USER_DAILY_LIMIT: '오늘의 AI 대화를 모두 사용했어요. 아래 이야기로 계속해요.',
  PILOT_AUTH_REQUIRED: '로그인을 다시 확인해 주세요. 아래 이야기는 계속할 수 있어요.',
  INVALID_INPUT: '주소, 연락처, 학번 등 개인정보나 링크를 빼고 다시 적어 주세요.'
};

// A new conversation, even with the same NPC, gets a new identity and no transcript.
export function mountNpcChat({ conversation, getSessionId, getLocalLine, fetcher = fetch }) {
  const form = document.createElement('form');
  form.id = 'npc-chat';
  form.hidden = true;
  form.autocomplete = 'off';
  form.innerHTML = `
    <label for="npc-chat-input">화제 고르기 <span>AI 대화 보조</span></label>
    <div class="npc-chat-compose">
      <input id="npc-chat-input" aria-describedby="npc-chat-notice" placeholder="아래 화제 또는 짧은 인사" enterkeyhint="send" maxlength="${MAX_CHARS}" />
      <button type="submit">보내기</button>
    </div>
    <select aria-label="대화 화제" id="npc-chat-topic"><option value="">화제 선택…</option>${TOPIC_IDS.map(id=>'<option value="'+id+'">'+TOPIC_LABELS[id]+'</option>').join('')}</select>
    <small id="npc-chat-notice">AI가 준비된 대사 중 하나를 골라요. 입력 원문·질문 이력은 전송하지 않고, 선택한 화제와 게임 속 NPC 정보만 Claude(Anthropic)에 보내요. 그 밖의 말은 외부에 보내지 않고 기존 이야기로 이어가요.</small>
    <button type="button" id="npc-chat-help">마음이 힘들 때 도움 안내</button>
    <div role="status" aria-live="polite"></div>`;
  const input = form.querySelector('input');
  const send = form.querySelector('button[type=submit]');
  const select = form.querySelector('select');
  const status = form.querySelector('[role=status]');
  const playerLine = conversation.querySelector('#npc-test-player-line');
  const npcLine = conversation.querySelector('#npc-test-line');
  const options = conversation.querySelector('.campus-dialogue-options');
  options.before(form);
  let session = null;
  function showTurn(question, reply) {
    playerLine.textContent = question;
    playerLine.hidden = !question;
    npcLine.textContent = reply;
  }
  function showFallback() {
    input.value = select.value = '';
    showTurn('', getLocalLine() ?? '아래에서 이야기를 골라 주세요.');
    status.textContent = fallback;
  }
  function controls(busy = false) {
    input.readOnly = busy;
    select.disabled = busy || session?.attempts >= 6;
    send.disabled = busy || session?.attempts >= 6 || !input.value.trim();
    send.textContent = busy ? '대기 중' : '보내기';
  }
  function suspend() {
    session?.controller?.abort();
    if (session) session.controller = null;
    form.hidden = true;
    input.value = select.value = status.textContent = '';
    controls();
  }
  function close() {
    suspend();
    // home() also calls close before the first session. Keep the local greeting then.
    if (session) {
      showTurn('', '');
    }
    session = null;
  }
  function current(s, controller) {
    return session === s && s.controller === controller && s.sid === getSessionId();
  }
  function request(s, controller, body) {
    return fetcher(endpoint, {
      method: body ? 'POST' : 'GET', signal: controller.signal, mode: 'same-origin',
      cache: 'no-store', credentials: 'omit', redirect: 'error',
      headers: { 'X-Session-Id': s.sid, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  }
  async function home(id) {
    if (!CHAT_IDS.includes(id)) return close();
    const sid = getSessionId();
    if (!sid) return close();
    if (session?.id !== id || session.sid !== sid) {
      close();
      session = { id, sid, attempts: 0, eligible: false };
    }
    const s = session;
    if (s.eligible) {
      form.hidden = false;
      controls();
      if (s.attempts >= 6) status.textContent = limit;
      return;
    }
    if (s.controller && !s.controller.signal.aborted) return;
    const controller = s.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await request(s, controller);
      const data = response.ok ? await response.json() : null;
      if (data?.enabled === true && data.protocol === 'topic-v2' && current(s, controller) && !controller.signal.aborted) {
        s.eligible = true;
        form.hidden = false;
        controls();
      }
    } catch { /* Existing choices stay usable if eligibility cannot be established. */ }
    finally { clearTimeout(timer); }
  }
  input.addEventListener('input', () => { select.value=''; controls(input.readOnly); });
  select.addEventListener('change', () => { input.value=TOPIC_LABELS[select.value] ?? ''; controls(); });
  form.querySelector('#npc-chat-help').addEventListener('click', () => {
    if (input.readOnly) return;
    input.value=select.value=''; showTurn('',getLocalLine() ?? ''); status.textContent=HELP; controls();
  });
  input.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' && !event.isComposing) input.blur();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const s = session;
    if (form.hidden || !s?.eligible || input.readOnly || s.attempts >= 6) return;
    if (s.sid !== getSessionId()) return close();
    const intent = classifyTopic(input.value);
    if (intent.kind !== 'topic') {
      input.value = select.value = '';
      showTurn('',getLocalLine() ?? '');
      status.textContent = intent.kind==='help' ? HELP : intent.kind==='invalid' ? errors.INVALID_INPUT :
        '이 화제는 AI에 보내지 않았어요. 아래 이야기나 준비된 화제를 골라 주세요.';
      controls();
      return;
    }
    const { topic } = intent;
    const controller = s.controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    s.attempts++;
    controls(true);
    status.textContent = '답변을 기다리고 있어요…';
    try {
      const response = await request(s, controller, {
        npc_id:s.id, trigger:'topic', topic, available_actions:['stay']
      });
      const data = await response.json();
      if (!current(s, controller) || controller.signal.aborted) return;
      if (!response.ok) {
        if (Object.hasOwn(errors, data?.error)) status.textContent = errors[data.error];
        else showFallback();
        return;
      }
      const line = data?.npc_id===s.id && data.topic===topic && data.action==='stay' &&
        Object.keys(data).length===4 ? resolveTopicReply(s.id,topic,data.reply_id) : null;
      if (!line) return showFallback();
      input.value = select.value = '';
      status.textContent = s.attempts >= 6 ? limit : '';
      showTurn(TOPIC_LABELS[topic],line);
      const turns = conversation.querySelector('.campus-dialogue-turns');
      turns.scrollTop = turns.scrollHeight;
    } catch {
      if (current(s, controller) && !controller.signal.aborted) showFallback();
    } finally {
      clearTimeout(timer);
      if (session === s && s.controller === controller) {
        if (s.sid !== getSessionId()) close();
        else if (!form.hidden) {
          if (controller.signal.aborted) showFallback();
          controls();
        }
      }
    }
  });
  return { home, suspend, close };
}
