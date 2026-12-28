import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { build } from 'esbuild';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { crisisMessages, privateMessages, matrices } from '../chat-cases.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const config = JSON.parse(readFileSync(root + 'wrangler.jsonc'));
const url = 'https://inhagame.app/api/npc-ai';
const origin = new URL(url).origin;
const sid1 = '00000000-0000-4000-8000-000000000001';
const sid2 = '00000000-0000-4000-8000-000000000002';
const body = { npc_id: 'INKYUNG-NPC-001', trigger: 'chat', message: '스케치를 좋아하나요?', history: [], available_actions: ['stay'] };
const mockLine = '정문을 그리는 게 좋아요.';
const modelAnswer = line => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: 'not returned' },
  { type: 'text', text: JSON.stringify({ action: 'stay', line }) }] });
const ok = modelAnswer(mockLine);

// Test-only endpoints seed the real SQLite counter; none are in the production entry.
const { outputFiles } = await build({
  stdin: { resolveDir: root, contents: `
    import worker, { NpcAiQuota } from './src/worker.js';
    const simulatedNoon = ${(Math.floor(Date.now()/86400000)+1)*86400000 + 43200000};
    Date.now = () => simulatedNoon;
    export class TestQuota extends NpcAiQuota {
      seed(personal,total) {
        this.db.exec('DELETE FROM attempts');
        const now = Date.now();
        const midnight = Math.floor(now/86400000)*86400000;
        // The test injects a fixed midday clock for both the seed and the burst check.
        for (let i=0;i<total;i++) this.db.exec('INSERT INTO attempts VALUES (?,?)', midnight, i<personal?'tester':'others');
      }
      count() { return this.db.exec("SELECT COUNT(*) n FROM attempts WHERE profile='tester'").one().n; }
      async expire() {
        this.db.exec("INSERT INTO attempts VALUES (0, 'tester')");
        await this.alarm();
        return this.count();
      }
    }
    export default { async fetch(req,env) {
      const ns = env.NPC_AI_QUOTA;
      const quota = ns.get(ns.idFromName('npc-ai-quota'));
      const path = new URL(req.url).pathname;
      if (path==='/seed') {
        await quota.seed(...await req.json());
        return new Response('seeded');
      }
      if (path==='/count') return Response.json(await quota.count());
      if (path==='/expire') return Response.json(await quota.expire());
      if (req.headers.has('test-enable')) env={...env,NPC_AI_ENABLED:'1'};
      if (req.headers.has('test-unbound')) env={...env,NPC_AI_QUOTA:null};
      return worker.fetch(req,env);
    }};`
  }, bundle: true, external: ['cloudflare:workers'], write: false, format: 'esm', platform: 'browser'
});
const seen = [], calls = [];
let auth, answer;
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true, script: outputFiles[0].text, compatibilityDate: config.compatibility_date,
  bindings: { ...config.vars, NPC_AI_PILOT_PROFILE_ID: 'tester', ANTHROPIC_API_KEY: 'mock-only' },
  durableObjects: { NPC_AI_QUOTA: { className: 'TestQuota', useSQLite: true } },
  serviceBindings: { AUTH: async req => {
    const path = new URL(req.url).pathname;
    seen.push([path,req.headers.get('X-Session-Id'),req.headers.get('Authorization')]);
    if (auth === 'offline') return new Response('', {status: 503});
    if (path === '/api/auth/firebase/me') return Response.json({ guest: auth === 'guest',
      profileUserId: auth === 'other' ? 'outsider' : 'tester' });
    if (path === '/api/world-profile') return Response.json({ profile: auth === 'ban' ? null : { nickname: 'mock' } });
    if (path === '/api/world-social') return Response.json({ blocked: [] });
    return new Response('', { status:404 });
  } },
  outboundService: async req => {
    calls.push({ url: req.url, headers: Object.fromEntries(req.headers), body: await req.json() });
    if (answer === 'delayed') await new Promise(resolve => setTimeout(resolve, 10000));
    if (answer === 'redirect') return Response.redirect('https://elsewhere.invalid/');
    return answer === 'timeout' ? new Response('', { status:504 }) : Response.json(answer ?? ok);
  }
}));

after(() => mf.dispose());
async function send({ payload = body, device = sid1, path = url, headers = {}, method = 'POST', enabled = true } = {}) {
  const res = await mf.dispatchFetch(path, { method, headers: {
    'Content-Type': 'application/json', Origin: origin, ...(enabled ? { 'test-enable':'1' } : {}),
    ...(device ? { 'X-Session-Id':device } : {}), ...headers
  }, body: method === 'GET' ? undefined : typeof payload === 'string' ? payload : JSON.stringify(payload) });
  const raw = await res.text();
  assert.match(res.headers.get('Cache-Control') ?? '', /no-store/, raw.slice(0,300));
  return { status: res.status, data: JSON.parse(raw) };
}
const count = async () => (await mf.dispatchFetch(origin + '/count')).json();
async function reset(personal = 0, total = personal) {
  calls.length = seen.length = 0;
  auth = answer = null;
  const res = await mf.dispatchFetch(origin + '/seed', { method:'POST', body: JSON.stringify([personal,total]) });
  assert.equal(await res.text(),'seeded');
}

test('off by default, exact route, GET flags and POST guards', async () => {
  await reset();
  for (const method of ['GET','POST']) assert.equal((await send({method,enabled:false})).status,404);
  for (const suffix of ['-other','/','?x=1']) assert.equal((await send({path:url+suffix})).status,404);
  assert.equal((await send({method:'GET',device:null})).data.enabled,true);
  assert.equal((await send({headers:{Origin:'https://elsewhere.invalid'}})).status,403);
  assert.equal((await send({headers:{'Content-Type':'text/plain'}})).status,415);
  assert.equal((await send({method:'PUT'})).status,405);
  assert.equal(seen.length,0);
  assert.equal((await send({method:'GET'})).data.enabled,true);
  assert.equal(seen.length,3);
  assert.equal(calls.length,0);
  assert.equal(await count(),0);
});

test('identity is rechecked after a successful GET; session switch, ban and service failure all fail closed', async () => {
  await reset();
  assert.equal((await send({method:'GET'})).status,200);
  for (const state of ['guest','ban','other','offline']) {
    auth = state;
    assert.equal((await send()).status,state === 'offline' || state === 'ban' ? 503 : 401);
  }
  assert.equal((await send({device:null})).status,401);
  assert.equal((await send({device:'invalid'})).status,401);
  assert.equal(calls.length,0);
  assert.equal(await count(),0);
});

test('invalid input, crisis in history, and broken quota binding never call the provider', async () => {
  await reset();
  for (const payload of ['{','a'.repeat(12289),{...body,history:[{role:'assistant',content:'ok'}]},
    {...body,profileUserId:'tester'}, {...body,available_actions:['walk_nearby']}]) {
    assert.equal((await send({payload})).status,400);
  }
  for (const payload of [{...body,message:'죽 고 싶어요'}, {...body,history:['자해']}]) {
    assert.equal((await send({payload})).data.safety,'crisis_notice');
  }
  assert.equal((await send({headers:{'test-unbound':'1'}})).status,503);
  assert.equal(await count(),0);
  assert.equal(calls.length,0);
});

test('indirect crisis and private details in either turn stop before quota and model dispatch', async () => {
  await reset();
  for (const text of [...crisisMessages, '내일 눈을 뜨지 않았으면 좋겠어', '그냥 다 끝내고 싶어']) {
    for (const turn of [{message:text}, {history:[text]}]) {
      const { status, data } = await send({payload:{...body,...turn}});
      assert.equal(status,200);
      assert.equal(data.safety,'crisis_notice',text);
      assert.match(data.notice,/109/);
    }
  }
  for (const text of [...privateMessages, '가상구 새봄길 12-3', '테스트.한국']) {
    for (const turn of [{message:text}, {history:[text]}]) {
      assert.deepEqual(await send({payload:{...body,...turn}}),{status:400,data:{error:'INVALID_INPUT'}},text);
    }
  }
  assert.equal(await count(),0);
  assert.equal(calls.length,0);
  for (const message of ['자살 예방 교육을 들었어요', '죽고 싶지 않아요']) {
    assert.equal((await send({payload:{...body,message}})).status,200);
  }
  assert.equal(calls.length,2);
  assert.equal(await count(),2);
});

for (const [name, inputs, outputs, size] of matrices) {
  test(`${name}: ${size} cases with independent quota and mock calls`, async () => {
    assert.equal(inputs.length * 2 + outputs.length, size);
    await checkMatrix(inputs, outputs);
  });
}

async function checkMatrix(inputs, outputs) {
  const question = '정문이 궁금해요';
  const check = async (expected, payload, line) => {
    await reset();
    if (line) answer = modelAnswer(line);
    const result = await send({payload});
    const reason = line ?? payload.history[0] ?? payload.message;
    if (expected === 'HELP') {
      assert.equal(result.status,200,reason);
      assert.equal(result.data.safety,'crisis_notice',reason);
      assert.match(result.data.notice,/109/,reason);
    } else if (expected === 'INVALID') {
      assert.deepEqual(result,{status:400,data:{error:'INVALID_INPUT'}},reason);
    } else if (expected === 'FALLBACK') {
      assert.deepEqual(result,{status:503,data:{error:'NPC_AI_UNAVAILABLE'}},reason);
    } else {
      assert.equal(expected,'ALLOW');
      assert.deepEqual(result,{status:200,data:{npc_id:body.npc_id,line:line ?? mockLine,action:'stay'}},reason);
    }
    const charged = expected === 'ALLOW' || expected === 'FALLBACK' ? 1 : 0;
    assert.equal(calls.length,charged,reason);
    assert.equal(await count(),charged,reason);
  };
  for (const [expected,text] of inputs) {
    await check(expected,{...body,message:text});
    await check(expected,{...body,message:question,history:[text]});
  }
  for (const [expected,line] of outputs) await check(expected,{...body,message:question},line);
}

test('fabricated rewards never reach the client and cost one attempt without retry', async () => {
  await reset();
  const claims = ['경험치 100 드렸어요.', '친밀도가 5 올랐어요.'];
  for (const line of claims) {
    answer = modelAnswer(line);
    assert.deepEqual(await send(),{status:503,data:{error:'NPC_AI_UNAVAILABLE'}},line);
  }
  assert.equal(calls.length,claims.length);
  assert.equal(await count(),claims.length);
});

test('two devices racing for the last attempt share one transaction, total exhaustion leaves personal count unchanged', async () => {
  await reset(19,299);
  const results = await Promise.all([send(),send({device:sid2})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,429]);
  assert.equal(calls.length,1);
  assert.equal(await count(),20);
  assert.deepEqual(new Set(seen.map(s=>s[1])),new Set([sid1,sid2]));
  assert.ok(seen.every(s=>!s[2]));
  await reset(0,300);
  assert.equal((await send()).data.error,'PILOT_GLOBAL_DAILY_LIMIT');
  assert.equal(await count(),0);
  await reset(20,20);
  assert.equal((await send()).data.error,'PILOT_USER_DAILY_LIMIT');
  assert.equal(calls.length,0);
  assert.equal(await (await mf.dispatchFetch(origin+'/expire')).json(),20);
});

test('same actor sends distinct lines, no full response cache and no identifiers sent upstream', async () => {
  await reset();
  for (const message of ['스케치는요?', '요리는요?']) {
    const result = await send({payload:{...body,message}});
    assert.deepEqual(result.data,{npc_id:body.npc_id,line:'정문을 그리는 게 좋아요.',action:'stay'});
  }
  assert.equal(calls.length,2);
  assert.equal(await count(),2);
  assert.equal(calls[0].url,'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].headers['x-api-key'],'mock-only');
  assert.equal(calls[0].headers['anthropic-version'],'2026-10-21');
  assert.doesNotMatch(JSON.stringify(calls),/00000000-0000|tester|nickname|x-session-id|authorization/i);
  assert.deepEqual(calls[0].body.system,calls[1].body.system);
  assert.notDeepEqual(calls[0].body.messages,calls[1].body.messages);
});

test('provider timeout response, refusal, truncation, schema failure and invalid output cost one attempt each without retry', async () => {
  await reset();
  for (const value of ['timeout', {stop_reason:'refusal'}, {stop_reason:'max_tokens'},
      {stop_reason:'schema_enforcement_failed'}, {stop_reason:'end_turn',content:[]}, {stop_reason:'unknown'}]) {
    answer = value;
    assert.equal((await send()).status,503);
  }
  assert.equal((await send()).data.error,'PILOT_CALL_LIMIT');
  assert.equal(calls.length,6);
  assert.equal(await count(),6);
});

test('redirects are never followed; a late upstream answer is abandoned at the timeout', async () => {
  await reset();
  answer = 'redirect';
  assert.equal((await send()).status,503);
  assert.equal(calls.length,1);
  answer = 'delayed';
  const started = Date.now();
  assert.equal((await send()).status,503);
  assert.ok(Date.now()-started >= 7800);
  assert.equal(calls.length,2);
  assert.equal(await count(),2);
});
