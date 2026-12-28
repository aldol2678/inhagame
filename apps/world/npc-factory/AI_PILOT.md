# 인하월드 NPC 자유 대화 파일럿

**상태**  Cloudflare용 코드 초안. 기본값은 꺼짐이다. 전역 공개 모드는 없다. 실제 로그인, Claude의 응답 품질·지연·비용, 캐시 적중은 모의 시험으로 확인할 수 없다.

## 플레이 범위

정문의 나나율(001), 인경호 사진 지점의 가유담(002), 사학과 마도현(023)과 대화할 수 있다. 마도현은 오전·수업 시간에 5호관, 점심에 정석학술정보관, 저녁에 학생회관에 있고 밤에는 나타나지 않는다. 서버가 월드 시계에서 상황을 구한다. 실제 플레이어와 NPC 사이의 거리는 클라이언트가 대화창을 열 때 확인한다. 서버는 근접을 증명하지 않는다.

대사는 한국어 한두 문장이다. 서버와 클라이언트가 모두 `stay`만 허용하고, 답변은 대화창에 텍스트로만 표시한다. 이동, 퀘스트, 보상, 관계, 공유 상태에 적용하는 명령은 없다. 관심사 등 기존 선택지는 무료 로컬 대화로 남는다.

## 접근과 전송

- `npc-worker/wrangler.jsonc`의 `NPC_AI_ENABLED` 기본값은 `0`이다. 값이 `1`이고 별도 비공개 설정에 `NPC_AI_PILOT_PROFILE_ID` 한 개와 `ANTHROPIC_API_KEY`가 있어야 열린다. 저장소와 정적 빌드에 실제 값을 넣지 않는다.
- `/api/npc-ai`의 익명 GET은 기능 유무만 알린다. 창을 열 때 세션 헤더가 있는 GET으로 입력 자격을 따로 확인한다. POST마다 AUTH 바인딩으로 로그인·프로필·차단 목록을 다시 검증한다. 게스트, 미승인 프로필, 이용 불가 상태, 인증 장애는 모델 호출 전에 거절한다. 기기 세션은 같은 출처의 이 경로에만 `X-Session-Id`로 보낸다. 기존 JEV·관계·퀘스트용 Bearer 공급자는 운영 패치에서 계속 null이다.
- 플레이어가 **보내기**를 누르면 이번 글과 같은 대화에서 답을 받은 최근 질문 4개 이내를 Claude(Anthropic)에 보낸다. 각 120자 이내, 전체 요청 12,288바이트 이내다. 기록은 창을 닫거나 계정을 바꾸면 폐기한다. 클라이언트가 준 assistant 역할·원시 좌표·ID 필드를 받지 않는다. 세션·프로필·닉네임은 모델에 전달하지 않는다.
- 브라우저는 보내기 전에 입력을 검사하고 Worker는 이번 글과 이전 질문을 각각 다시 검사한다. 살아갈 의욕을 잃었거나 자기 자신이 사라지길 바라는 등 간접적인 위기 표현을 감지하면 고정 도움 안내를 우선한다. 예방 교육이나 명확한 부정은 해당 구절만 제외해 다른 위기 표현을 가리지 않는다.
- 직접 밝힌 이름·생년월일, 연락처·학번·도로명·지번 외에 동 번호 없이 주거용 건물명과 호수만 쓴 주소, 공백이 섞인 한글 도메인도 검사한다. 강의실 번호와 문장 끝 마침표 뒤의 일반 문구를 구분한다. 위기 안내나 개인정보 차단 시 모델 호출과 서버 한도 차감은 없다. 문맥이나 우회 표현을 완벽히 판별할 수 없으므로 활성화 전 한국어 오탐·미탐을 검토한다.
- Worker와 브라우저가 모두 응답을 검사한다. 경험치·친밀도 언급과 레벨 상승, 포인트 적립, 가방에 물건 추가, 체력 회복, 송금, 스킬 습득, 출석 처리 등 게임 상태를 바꿨다는 대사를 차단한다. 사진 포인트나 가방을 소재로 한 일상 대화는 허용한다. 차단 시 해당 NPC의 로컬 대사와 기존 선택지를 보여 주고 이번 질문을 기록에 넣지 않는다. 이미 시도한 호출은 한도에 포함한다.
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

`npc-worker/tests/chat-cases.mjs`의 합성 문장을 단위·Worker·브라우저 검사에서 함께 사용한다. Worker 시험은 workerd와 로컬 SQLite에서 인증·공급자 응답을 대체한다. 합성 표본은 기존 45건(입력 19종·응답 7종), 추가 검수 26건(입력 9종·응답 8종), 별도 표현과 대조군 65건(입력 25종·응답 15종)이다. 입력은 이번 질문과 이전 질문에 각각 넣는다. 매번 한도를 초기화한 뒤 HTTP 상태, 응답 내용, 호출 수와 차감 수를 확인한다. 단독으로 쓴 ‘예시. 한국’은 도메인으로 간주해 차단하고 ‘좋아요. 한국어 수업은 어디서 열려요?’는 허용한다.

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
