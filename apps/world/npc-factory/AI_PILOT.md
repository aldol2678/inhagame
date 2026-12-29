# 인하월드 NPC 화제 선택형 대화 파일럿 (topic-v2)

**상태**  Cloudflare용 코드 초안. 기본값은 꺼짐이다. 전역 공개 모드는 없다. 실제 로그인, Claude의 응답 품질·지연·비용, 캐시 적중은 모의 시험으로 확인할 수 없다.

## 플레이 범위

정문의 나나율(001), 인경호 사진 지점의 가유담(002), 사학과 마도현(023)과 대화할 수 있다. 마도현은 오전·수업 시간에 5호관, 점심에 정석학술정보관, 저녁에 학생회관에 있고 밤에는 나타나지 않는다. 서버가 월드 시계에서 상황을 구한다. 실제 플레이어와 NPC 사이의 거리는 클라이언트가 대화창을 열 때 확인한다. 서버는 근접을 증명하지 않는다.

대사는 한국어 한두 문장이다. 서버와 클라이언트가 모두 `stay`만 허용하고, 답변은 대화창에 텍스트로만 표시한다. 이동, 퀘스트, 보상, 관계, 공유 상태에 적용하는 명령은 없다. 관심사 등 기존 선택지는 무료 로컬 대화로 남는다.

## 접근과 전송

- `npc-worker/wrangler.jsonc`의 `NPC_AI_ENABLED` 기본값은 `0`이다. 값이 `1`이고 별도 비공개 설정에 `NPC_AI_PILOT_PROFILE_ID` 한 개와 `ANTHROPIC_API_KEY`가 있어야 열린다. 저장소와 정적 빌드에 실제 값을 넣지 않는다.
- `/api/npc-ai`의 익명 GET은 기능 유무만 알린다. 창을 열 때 세션 헤더가 있는 GET으로 입력 자격을 따로 확인한다. POST마다 AUTH 바인딩으로 로그인·프로필·차단 목록을 다시 검증한다. 게스트, 미승인 프로필, 이용 불가 상태, 인증 장애는 모델 호출 전에 거절한다. 기기 세션은 같은 출처의 이 경로에만 `X-Session-Id`로 보낸다. 기존 JEV·관계·퀘스트용 Bearer 공급자는 운영 패치에서 계속 null이다.
- **자유 생성 문답 대신 제한된 화제 선택**으로 전환했다. 6개 화제(인사·캠퍼스·취미·전공·하루·작별)의 드롭다운 또는 브라우저에서 정확히 일치하는 짧은 표현만 선택한다. 문장 일부 일치·유사도 매칭은 하지 않는다. 입력 원문과 질문 이력은 Worker나 Claude로 보내지 않는다. 미등록 문장은 기존 로컬 이야기로 전환하며 한도를 쓰지 않는다. 임의 문장 질의를 이해하는 자유 대화와 동등하지 않다.
- 입력의 위기/개인정보 검사는 기기 안에서 실행한다. 감지하면 원문을 지우고 고정 도움 안내 또는 개인정보 안내를 보여 준다. 도움 안내 버튼도 항상 사용할 수 있다. 한국어 감지는 완전하지 않지만, 미감지 문장도 화제 전체 일치가 아니면 전송되지 않는다.
- Worker는 정확한 `{npc_id,trigger:"topic",topic,available_actions:["stay"]}`만 받는다. 기존 원문 형식과 추가 필드(`message`, `history` 등)가 섞이면 400이며 차감과 공급자 호출은 없다. GET은 topic-v2 버전을 함께 알린다. 브라우저는 이전 Worker에서 AI 화제 UI를 열지 않는다.
- 모델은 설정된 가상 NPC·게임 시간과 상황, 고정 화제 라벨, 해당 NPC·화제에 승인된 두 후보만 받아 `{reply_id:"a"|"b",action:"stay"}`를 고른다. 모델 문장은 표시하지 않는다. Worker가 ID를 확인한 후 NPC·화제와 결합된 ID만 반환하고, 브라우저는 동일한 로컬 목록에서 대사를 찾아 표시한다. 불일치·추가 필드·자유 문장·모델 오류는 로컬 대사로 돌아가며 재호출하지 않는다. 응답 품질/비용 체감은 실제 모델을 쓰지 않아 미검증이다.
- 대화 종료와 계정 전환 시 요청을 취소하고 입력란, 상태 안내, 마지막 질문과 답변의 텍스트를 즉시 비운다. 취소 뒤 도착한 응답은 표시하지 않는다.
- 고정 인물 설정만 프롬프트 캐시 대상으로 둔다. 완성 답변을 공유하거나 저장하지 않는다. Sonnet 5.6, effort low, 최대 1,000토큰을 시험값으로 사용한다. `end_turn`과 검증을 통과한 JSON만 표시하며 8초 공급자 제한, 거절, 잘림, 잘못된 응답에서 자동 재시도하지 않는다. 대기 중에도 아래 선택지를 사용할 수 있다.
- 대화창마다 전송 시도 6회가 UI 상한이다. 단일 SQLite Durable Object가 프로필당 최근 60초 6회, UTC일 개인 20회·전체 300회를 한 트랜잭션으로 확인한다. 허용한 시도마다 프로필 ID와 시각만 한 행에 기록하고 현재 UTC 날짜 포함 31일을 남긴다. 한도 초과와 저장소 장애 시 모델을 부르지 않는다. 공급자 실패도 시도에 포함한다. 시험 수치는 조정 대상이며 금액 상한을 보장하지 않는다.

## 로컬 검증

저장소 루트에서 Node 24와 Git으로 실행한다. 브라우저 검사는 Playwright Chromium 또는 `WORLD_SMOKE_EXECUTABLE`로 지정한 Chromium을 사용한다. 새로운 빌드 출력 경로를 선택한다.

```sh
cd apps/world
npm ci --prefix npc-worker --ignore-scripts
npm test --prefix npc-worker
npm run test:runtime --prefix npc-worker
node --test tests/quest-account-switch.test.mjs tests/npc-dialogue*.test.mjs
node scripts/verify-cloudflare-live.mjs
npm ci --prefix tests/browser --ignore-scripts
node scripts/build-cloudflare-live.mjs dist-cloudflare-live
node npc-worker/tests/runtime/chat-browser.mjs dist-cloudflare-live
```

`npc-worker/tests/chat-cases.mjs`의 합성 문장을 단위·Worker·브라우저 검사에서 함께 사용한다. Worker 시험은 workerd와 로컬 SQLite에서 인증·공급자 응답을 대체한다. 합성 표본은 기존 45건(입력 19종·응답 7종), 추가 검수 26건(입력 9종·응답 8종), 별도 표현과 대조군 65건(입력 25종·응답 15종)이다. 입력은 기기에서 분류하고 기존 형식의 message/history에 넣어 Worker에서 거부되는지 각각 확인한다. 기존 자유문장 출력 표본은 정상 대사까지 모두 거절하고 새 승인 ID 응답만 허용한다. 매번 한도를 초기화한 뒤 HTTP 상태, 응답 내용, 호출 수와 차감 수를 확인한다. 일반 문장은 로컬에서 처리하며 미지원 화제는 모델에 보내지 않는다.

화면 시험은 공개 빌드의 NPC 런타임에서 전송 차단, HTTP 200으로 온 허위 처리 답변의 로컬 대사 전환, 종료·계정 전환 시 문답 삭제를 확인한다. 운영용 저장소·외부 모델을 사용하지 않는다. 배포·저장소 생성·유료 호출은 별도 결정이 필요하다.

---

# Legacy Gemini action pilot

The following sections describe the earlier topic-based local and proxy paths only. They do not configure the Cloudflare chat pilot.

Status: a signed-in-only pilot on NPC 001/002 (Nana-yul, Ga-yudam). No shared NPC authority or
persistent AI memory. Deployment records, cloud project identifiers and operational readbacks are
kept outside this repository; this note describes the design and how to exercise it locally.

## Goal and boundary

`INKYUNG-NPC-001` and `INKYUNG-NPC-002` can propose a short Korean reply and one post-conversation action. The prompt supplies the selected interest, current time, place, activity, and approved dialogue hooks in Korean, and asks for a line that fits both the character and action. The World client executes only `stay`, `look_at_player`, `walk_nearby`, `sit_at_bench`, or `stand`. Its navigator and seat anchors still determine actual positions; `walk_nearby` is skipped if no safe route is available. No arbitrary coordinates, quests, rewards, groups, world-state writes, or relationship mutation are exposed to the model. The frozen A-R1 candidate is read without modification.

All 20 NPCs remain visible as ordinary NPCs to guests. Signed-in permanent accounts see `✦ AI` on NPC 001/002 and can request an AI reply by choosing an interest topic; the other 18 NPCs remain ordinary. Guests who open a conversation with either AI NPC see a login hint. AI session topic memory uses this tab's `sessionStorage`; it is not account-backed. This legacy topic-only path accepts no free text.

## Contextual dialogue

The model writes a short Korean reply about the selected interest using the NPC's persona and the server's current time, fixed location, activity, and approved dialogue hooks. The client offers one follow-up question on the same topic after a successful first reply; each reply is a separate call, so a conversation can use up to two calls.

The server overwrites the client's action list with `stay`. It checks the returned sentence for length, markup, links, contact details, the selected topic, a current time/place cue, and disallowed quest/reward/relationship claims. An invalid or unavailable response shows the existing local fallback; no retry is dispatched automatically. A five-minute cache separates prior-topic and follow-up requests, so a second turn cannot silently reuse the first reply.

`함께 할 거리` (social suggestion) is deterministic: NPC 001 suggests the existing `인경호 동쪽 벤치`, NPC 002 the existing `인경호 사진 지점`. It returns an approved line and `stay` without a model call or quota claim. No player location, nearby player count, friend request, invitation, chat, or group state is read or changed.

Nana-yul (001) stays at the main gate and Ga-yudam (002) at the Inkyung photo point throughout the four-period cycle. The first-walk quest (`QUEST_FIRST_WALK.md`) passes account progress between them through a separate deterministic endpoint; quest actions call no model.

## Run locally

The local pilot runs only with both a loopback browser URL and a local server flag. From the repository root, after signing in to your own Google Cloud project with Vertex AI enabled:

```sh
NPC_AI_PILOT=1 NPC_AI_PROJECT=<your-gcp-project> PORT=4173 node apps/world/dev-server.mjs
```

Open `http://127.0.0.1:4173/campus/?npcTest=a-r1&npcAiPilot=1` while signed in to a permanent account on the local stack. The local server uses the current `gcloud auth print-access-token` account, calls Vertex AI `gemini-2.5-flash` in `global`, and saves no key. The browser sends its Supabase access token only to the local endpoint, which verifies it with the Auth server and rejects guests and anonymous users before any model call. Up to 20 requests are dispatched per server process, with a five-second per-NPC cooldown and no automatic retry. There are no proximity or timer based calls. Stop the local server to stop all new calls.

The server validates NPC ID, time period, topic, off-zone status, and the action allowlist before dispatch, and validates model output after dispatch; the client checks the action again before moving or posing. The server sends fictional NPC profile, schedule and hook data plus the session's last interest topic. It does not send simulated student numbers, account identifiers, or player chat text.

## Hosted gateway design

- The browser checks `/api/npc-ai` (`apps/world/api/npc-ai.js`) once for the feature flag. It stays 404 unless both `NPC_AI_ENABLED=1` and an HTTPS `NPC_AI_CLOUD_RUN_URL` are configured, and it proxies the player's Supabase bearer token to a dedicated container service (`apps/world/Dockerfile`, `npc-factory/npc-ai-cloud-handler.mjs`).
- The service verifies a permanent account, ignores client-supplied movement actions, and calls Vertex AI with its attached service identity. It holds no long-lived cloud key.
- For an interest topic, the model chooses one of two server-approved replies; the server returns the chosen line with `stay`.
- Before each model call the service claims an atomic UTC-day quota through `claim_world_npc_ai_call_v1` with a server-only credential: 3 calls per verified user and 50 calls in total per UTC day. A claim counts an attempted dispatch, including failed responses, so failures cannot raise the cost ceiling. A per-process cap of 50 is an extra limit; the database claim is the durable cross-instance limit.
- Activation order: the quota migration and grants exist in the target database; the service runs under a dedicated identity with Vertex AI access and its database credential from a secret store; only then is the proxy URL and feature flag configured. Keep the flag off if any prerequisite is absent. Because the proxy forwards the player's token rather than a service identity token, the service handler itself performs authentication and quota enforcement even when called directly.
- Never place a service-role credential or cloud token in the browser, the repository, or ordinary hosting environment variables.

## Verification

- `node apps/world/npc-factory/tests-npc-ai-pilot.mjs` tests forbidden actions, invalid contexts, login verification, cache, call ceiling, and the Vertex request without a paid call.
- Existing World NPC runtime, navigation, and memory tests remain the regression suite.
- For real calls, record the response, latency and Vertex `usageMetadata`, and distinguish a token-price estimate from actual billing.
- Exercise both NPCs and all periods. Check that each accepted action stays at a safe local anchor, sitting uses an actual seat, and leaving the area/period cancels stale outcomes.
- Before a wider release, inspect at least 20 varied outputs for naturalness, repetition, unsupported campus facts, and harmful content.

## Shared multiplayer architecture decision

The architecture decision is now locked in the current Online Architecture and Social S3 design sources and mirrored in `SHARED-NPC-AUTHORITY.md`.

- Shared multiplayer NPCs use one authoritative shared state, not one canonical simulation per browser.
- Server simulation cost may step through `ACTIVE`, `COARSE`, and `SLEEP` without forking the shared state.
- Place Zone / later AOI interest management limits what each client receives.
- Dialogue, player-to-NPC memory and personal quest narrative may remain player-specific.
- AI output remains non-authoritative until admitted by the shared action validator/executor.

This pilot is still browser-local and therefore must not be represented as the authoritative shared implementation. Do not turn the local endpoint into a public shared-NPC API or expose AI actions simply by setting a client flag.
