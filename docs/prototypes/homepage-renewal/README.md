# 인하월드 홈페이지 리뉴얼 시안

RPG 게임 공식 홈페이지처럼 만든 새 첫 화면 시안이다. **공식 사이트가 아니다.** 이 폴더는 운영 빌드에 들어가지 않으며, 운영 반영은 따로 결정한 뒤 별도 PR로 한다.

`index.html`을 브라우저에서 바로 열면 된다. 외부 글꼴·CDN·이미지를 쓰지 않는다. 버튼은 실제 inhagame.app 주소로 이어진다.

## 1. 파일

- `index.html`, `styles.css`, `main.js`: 화면
- `assets/shots/`: 사진
- `_headers`: 미리보기 배포용 `noindex`. 운영에 옮길 때는 빼야 한다.
- `capture/`: 사진을 다시 찍는 스크립트와 촬영 위치, 가짜 응답

## 2. 구성

고정 바 → 히어로 → 세계관(낮/밤) → 장소 6곳 → 플레이 4가지 → 아케이드 4종 → 갤러리 6장 → 소식 → 하단 CTA와 푸터

## 3. 사진 기록

캠퍼스 사진은 모두 커밋 `cb95dee6`(새 그래픽이 기본이 된 PR #496)으로 만든 공식 빌드에서 찍었다. 위치와 카메라 값은 `capture/shots.json`에 있다. 풍경 사진에서는 걷는 사람과 셔틀을 숨겼다.

| 자리 | 파일 | 장소 | 시간대 |
| --- | --- | --- | --- |
| 히어로 | `hero-campus`, `hero-campus-mobile`(세로), `og-campus`(공유용 1200×630) | 본관 앞 중앙 수로 | 낮 |
| 세계관 | `world-day` / `world-night` | 중앙 수로에서 본 본관 | 낮 / 밤 |
| 장소 | `place-gate` | 정문 | 낮 |
| 장소 | `place-mainhall` | 본관 | 낮 |
| 장소 | `place-lake` | 인경호 | 낮 |
| 장소 | `place-canal` | 중앙 수로 | 낮 |
| 장소 | `place-bldg5` | 5호관 외관 | 낮 |
| 장소 | `place-biryong` | 비룡탑 | 낮 |
| 플레이 | `play-explore` | 중앙 수로 옆길 | 낮 |
| 플레이 | `play-quest` | 정문 시작 화면(게스트) | 낮 |
| 플레이 | `play-social` | 본관 앞에서 연 폰 메시지함 | 낮 |
| 플레이 | `play-room` | 제1생활관 내 방 | 실내 |
| 갤러리 | `gallery-01` | 인경호와 정자 | 노을 |
| 갤러리 | `gallery-02` | 본관 앞 | 밤 |
| 갤러리 | `gallery-03` | 정석학술정보관 | 낮 |
| 갤러리 | `gallery-04` | 정문 | 노을 |
| 갤러리 | `gallery-05` | 운동장 | 낮 |
| 갤러리 | `gallery-06` | 중앙 수로 | 밤 |

- 내 방은 회원만 열 수 있어서, 촬영용 서버의 가짜 회원과 상점에 있는 가구 6개로 찍었다. 실제 계정과 서버는 쓰지 않았다.
- 친구·채팅은 실제 게임의 폰 메시지함이다. 친구 이름과 쪽지는 `capture/social.json`에 적은 가짜 내용이고, 실제 계정끼리 주고받는 것은 확인하지 않았다.
- 아케이드 4장은 2026-12-24에 각 게임 화면을 찍은 것이다. 캠퍼스 그래픽과 관계없어 다시 찍지 않았다.

## 4. 운영 반영 전에 정할 것

**"실시간" 문구.** 친구와 1:1 쪽지는 공개 사이트에 있다(회원 전용). 반면 캠퍼스 안에서 다른 플레이어를 보고 채팅하는 기능은 화면만 있고, 공개 빌드가 `LocalOnlyTransport`를 써서 서로 이어지지 않는다. 그래서 세계관의 "실시간으로 만날 수 있습니다"와 친구·채팅 카드의 "실시간으로 대화합니다"는 지금 공개 빌드와 맞지 않는다.

## 5. 사진 다시 찍기

Node.js 22.12 이상과 Playwright가 필요하다. 저장소 루트에서:

    (cd apps/world/tests/browser && npm ci)
    node apps/world/scripts/build-cloudflare-live.mjs /tmp/inha-live
    node docs/prototypes/homepage-renewal/capture/capture.mjs /tmp/inha-live /tmp/inha-shots

뒤에 `campus-wide`, `campus-tall`, `campus-card`, `lobby`, `room`, `social` 가운데 필요한 묶음만 적을 수도 있다. 캠퍼스는 늘 옛 모습으로 먼저 열리므로, 스크립트는 새 모습이 실제로 떠 있을 때만 사진을 저장한다. 나온 PNG를 WebP로 바꿔 `assets/shots/`에 넣는다.
