# 인하월드 실시간 Worker

캠퍼스에서 로그인한 사람끼리 서로 보이고, 가까이 있을 때 채팅하게 하는 Cloudflare Worker다. 이름은 `inha-world-live`, 주소는 `inhagame.app/api/world-live/*`이다. 기존 API Worker `inha-world-tier04`는 고치지 않는다. 비밀값은 없다.

## 어떻게 움직이나

1. 브라우저가 지금 구역의 주소 `/api/world-live/zones/<AREA_ID>`로 WebSocket을 연다. 기기 세션 ID는 URL이 아니라 WebSocket 하위 프로토콜로 보낸다.
2. Worker가 `AUTH` 서비스 바인딩으로 기존 API에 묻는다: `/api/auth/firebase/me`(로그인), `/api/world-profile`(닉네임, 이용 정지), `/api/world-social`(차단 목록). 하나라도 분명하지 않으면 들이지 않는다. 확인 결과는 메모리에 60초만 둔다.
3. 구역마다 Durable Object 방이 하나씩 있다. 방이 접속 번호, 사용자 ID, 닉네임을 정한다. 브라우저가 보낸 이름과 ID는 읽지 않는다.
4. 방은 WebSocket Hibernation을 쓴다. 저장소에는 10분마다 끊긴 연결을 치우는 알람만 있다. 채팅 내용은 저장하지도, 로그에 남기지도 않는다. 같은 말 반복을 막으려고 최근 10초의 채팅만 메모리에 둔다.

| 서버가 확인하는 것 | 값 |
| --- | --- |
| 채팅 길이 | 120자 |
| 채팅 속도 | 계정마다 5초에 3번, 같은 말은 10초에 2번 (탭을 여러 개 열어도 합산) |
| 금칙어 | 화면과 같은 목록 (`src/online/chat-moderation.js`) |
| 채팅 거리 | 서버가 받은 두 사람의 위치가 30m 안일 때만 전달, 화면에는 15m 안의 말만 표시. 어느 한쪽이라도 아직 위치를 보내지 않았으면 전달하지 않음 |
| 전체 메시지 | 연결마다 10초에 200개, 넘으면 끊음 |
| 인원 | 방마다 연결 80개, 계정마다 방 하나에 탭 4개 |
| 연결 시간 | 30분마다 다시 연결하며 로그인과 차단을 다시 확인 |

**차단**: 둘 중 한 명이라도 차단했으면 채팅과 감정 표현을 서로에게 전달하지 않는다. 게임에서 차단하면 바로 적용된다. 모습은 지금 규칙대로 계속 보인다. 차단 해제는 다시 연결할 때(구역 이동 또는 최대 30분) 적용된다. 한 계정에서 차단 250명까지 반영한다.

## 시험

```
node --test apps/world/tests/online-live.test.mjs    # 설치 없이. 일반 CI에도 들어 있다
cd apps/world/live-worker && npm ci
npm run test:runtime                                 # 실제 Worker 런타임(workerd)
npm run test:browsers                                # 브라우저 두 개, 합성 계정 두 개 (1~2분)
```

`test:browsers`에는 Playwright가 필요하다(`apps/world/tests/browser`에서 `npm ci`). 모두 이 컴퓨터 안에서만 돌고 실제 계정이나 외부 서버를 쓰지 않는다.

## 배포 순서

Worker를 먼저, 사이트를 나중에 올린다. 거꾸로 하면 그사이 접속한 사람은 혼자 플레이하는 상태가 된다.

1. `cd apps/world/live-worker && npm ci && npm run check`
2. `npx wrangler deploy` (Cloudflare 로그인 필요). 처음 배포할 때 Durable Object 클래스와 경로가 함께 만들어진다.
3. 확인: `curl -i https://inhagame.app/api/world-live/zones/AREA_MAIN_GATE`가 **426**이어야 한다. 404 같은 다른 값이면 요청이 기존 Worker로 가고 있는 것이니 멈추고 경로를 본다. `https://inhagame.app/api/auth/firebase/me`가 전과 같이 답하는지도 본다.
4. 사이트 PR을 main에 합친다. 합치면 곧 정식 공개다.
5. 실제 계정 두 개로 서로 보이는지, 채팅이 오가는지 확인한다.

구역 목록, 금칙어, 메시지 형식(`src/network`)을 고칠 때도 Worker를 먼저 배포한다.

## 끄기와 되돌리기

| 상황 | 방법 | 결과 |
| --- | --- | --- |
| 급히 끄기 | `npx wrangler deploy --var LIVE_ENABLED:0` | 새 접속을 거절하고, 방이 깨어날 때(움직임이 있으면 바로, 없으면 10분 안) 남은 연결도 끊는다. 모두 혼자 플레이를 계속한다 |
| 다시 켜기 | `npx wrangler deploy` | 꺼져 있는 동안 접속해 있던 사람은 새로고침해야 다시 연결된다 |
| 이전 Worker로 | `npx wrangler rollback` | 직전 배포로 돌아간다 |
| 사이트만 되돌리기 | 사이트 PR을 Revert해 main에 합친다 | 캠퍼스가 전처럼 연결 없이 움직인다. Worker는 남아도 쓰이지 않는다 |

## 비용

받은 WebSocket 메시지 20개가 요청 1건이다. 아래는 20분을 모의로 걸은 값이다(절반쯤 움직임, 옆에 사람이 있을 때). `node tools/pose-rate-report.mjs`로 다시 잴 수 있다.

| 위치 전송 | 한 사람이 한 시간에 쓰는 요청 | 100만 요청으로 되는 시간 | 그려진 위치 오차(중간값 / 95%) |
| --- | --- | --- | --- |
| 초당 4번 (전) | 372 | 2,691시간 | 0.31m / 1.00m |
| 초당 3번 | 296 | 3,384시간 | 0.33m / 1.02m |
| **초당 2번 (지금)** | **203** | **4,931시간** | **0.45m / 1.29m** |
| 초당 1번 | 115 | 8,669시간 | 1.88m / 31.2m |

초당 2번이면 요청이 45% 줄고, 다른 사람이 전보다 0.4초 늦게 그려진다. 방에 혼자 있으면 위치를 보내지 않는다. 요청 100만 건은 같은 계정의 다른 Durable Object와 함께 쓰는 양이다. 실제 사용량은 Cloudflare 대시보드의 Durable Objects에서 본다.

## 일반·겨울 채널 (WC1–WC3)

- 일반 채널은 기존 경로와 방 이름을 유지한다. 겨울은 `/api/world-live/channels/winter/zones/<AREA_ID>`로 접속하고 Worker가 같은 구역의 `winter:<AREA_ID>` 방으로 분리한다. 구역 목록, 인증, 차단, v1 패킷은 공통이다. 기존 탭·정원·메시지 제한은 각 방 단위다.
- Cloudflare 캠퍼스에서 로비 또는 인하폰의 캠퍼스 탭, 기존 월드 메뉴로 바꾼다. 별도 페이지 이동 없이 먼저 기존 방을 떠나고 현재 구역으로 다시 입장한다. 친구·메시지·계정·전체 접속 수 집계는 공통이며 근처 채팅, 위치, 감정표현, NPC 대화 표시는 방 단위다. 동행 중이거나 캠퍼스 밖이면 먼저 돌아와야 한다. 게스트는 두 채널 모두 혼자 탐험한다.
- `/campus/?lobby=1&channel=winter`는 겨울로 시작한다. 현재 탭의 주소에만 선택을 반영해서 새로고침과 연결 복구 때 유지한다. 채널이 없는 새 주소는 일반이다. 구형 Supabase 개발 빌드에는 채널 선택을 노출하지 않는다.
- 서버 시각 기준 매 15분 동안 약설 5분, 보통눈 5분, 폭설 2분, 보통눈 3분이 이어진다. 첫 시각 응답이 없으면 보통눈으로 시작하고 동기화 뒤 현재 단계에 합류한다. 겨울 적설은 즉시 100%이며 일반으로 돌아오면 일반 적설을 복원한다. 발자국은 전환 시 지운다.
- `node --test apps/world/tests/world-channels.test.mjs apps/world/tests/online-live.test.mjs`와 위의 workerd 검사를 함께 실행한다. 프리뷰에서 두 브라우저로 같은 구역의 채팅과 아바타, 채널 분리, 재합류, 연결 복구와 새로고침을 확인한다. 출고할 때 기존과 같이 Worker를 먼저 올리고 두 경로를 모두 확인한다. 되돌릴 때는 사이트를 먼저 되돌린다. 구형 Worker에서는 겨울 접속이 실패하고 일반 방으로 합류하지 않는다.
