# 인하월드 Cloudflare 정적 빌드

저장소 루트에서 Node.js 22.12 이상과 Git을 사용한다. 빌드는 네트워크·계정·DB 연결 없이 실행되며 출력 폴더는 새 경로여야 한다.

    node apps/world/scripts/build-cloudflare-live.mjs
    node apps/world/scripts/verify-cloudflare-live.mjs

기본 출력은 apps/world/dist-cloudflare-live다. Cloudflare Pages에서 작업 루트를 apps/world로 쓸 때의 빌드 명령은 node scripts/build-cloudflare-live.mjs이고 출력 경로는 dist-cloudflare-live다. 이 명령은 정적 파일만 만든다.

reference.json의 files는 공개 경로와 리뷰한 SHA-256을 담는다. 비교 기준은 캠퍼스 배포 558c0f20-fe11-4817-9506-fd71ffc3d8b1과 허브 배포 350ea3f7-d307-4a8c-a476-aacc4715acde다. 후자에서는 hub-account.js, hub-friends.js, hub-messages.js 세 경로를 사용했다. 실행 중인 서비스에서 파일을 받아오는 빌드 단계는 없다.

기본 입력은 apps/world의 동일 경로다. overrides에 열거된 경로만 이 폴더의 overrides에서 읽는다. 여기에는 기존 저장소의 Supabase 클라이언트와 별도로 운영돼 온 Cloudflare용 세션·허브 코드가 들어 있다. 공식 허브를 수정할 때는 overrides/hub-account.js, overrides/hub-friends.js, overrides/hub-messages.js가 진입점이다. campus.patch는 공유 src/main.js와 campus/index.html에 운영판의 연결 코드만 적용한다. 패치가 충돌하면 해당 변경을 소스와 대조한다. 부팅 파일과 스타일 버전은 최종 바이트에서 만든다. 인덕이는 저장소의 기존 비공개 원본에서 출력 디렉터리로 복원하며, 인덕이와 안뇽이는 고정 해시로 확인한다.

수정한 공개 파일은 빌드 후 실제 차이를 검토해 reference.json의 해당 해시를 갱신한다. 새 파일이 필요할 때만 공개 경로를 늘린다. verify는 두 번의 빌드, 허브 단독 변경, 캠퍼스 시작 코드 변경을 임시 폴더에서 시험한다. 출력물의 SNAPSHOT-MANIFEST.json은 이전 복원 당시 기록이다. 현재 인수 기준은 reference.json이다.

캠퍼스 운영판은 PlayCanvas 2.22.4의 npm 배포본과 MIT 라이선스를 vendor/playcanvas/2.22.4에서 제공한다. 빌드는 src의 정적 JSON import를 공개 목록에 있는 원본 JSON에서 동기식 모듈 상수로 변환한다. 지도와 로더의 수정 버전은 캠퍼스 HTML이 참조하는 URL에 반영된다.

## 시작 모듈을 한꺼번에 받기

캠퍼스는 모듈 660여 개로 시작한다. 브라우저는 import를 따라가며 다음 파일을 하나씩 알게 되고, 한 단계마다 서버를 한 번 더 오간다. 그래서 빌드가 시작 모듈의 목록을 캠퍼스 HTML에 적고, 페이지가 그 목록을 `modulepreload`로 한꺼번에 받는다(`scripts/campus-boot-assets.mjs`의 `campusModules`, `askForModules`).

- 목록은 빌드할 때 import에서 만들어진다. 손으로 적거나 고치지 않는다. 순서는 페이지가 실행하는 순서다. 로비가 쓰는 것이 먼저, 그다음 `main.js`, 나머지가 그 뒤다. 새 모습(`src/anime-canal`)은 첫 그림 뒤에 부르므로 목록에 없다.
- 로딩 화면의 그림 두 장이 먼저다. 그림이 온 다음에 모듈을 받고, 그림이 오지 않으면 3초 뒤에 받는다. 로딩 화면의 그림을 바꾸면 `tests/campus-modules-at-once.test.mjs`가 이 순서를 다시 확인하게 한다.
- 받아 두기만 한다. 무엇을 언제 실행할지는 전과 같이 import가 정하고, 실패했을 때 보이는 오류도 같다. `modulepreload`를 모르는 브라우저는 전처럼 import를 따라 받는다.
- Chrome 계열에서만 한다. Safari의 엔진은 미리 부른 모듈을 다음 화면에도 서버에 묻지 않고 그대로 준다. 그러면 오류 뒤에 새로고침하거나 “다시 시도”를 눌러도 고장 난 모듈을 다시 만난다. Safari와 Firefox는 전처럼 import를 따라 받는다.

## 방명록과 내 방의 회원 ID

방명록·내 방 API에는 기기 세션 ID를 `X-Session-Id`로 보낸다. 응답의 `userId`와 `ownerUserId`는 이 세션 ID가 아니라 서버에서 인증한 회원 프로필 UUID다. 운영 캠퍼스에서는 `online.identity.userId`만 소유권 비교와 방명록 계정 전환에 사용한다. 로그아웃 콜백 직후 이전 네트워크 세션이 잠깐 남아 있어도 회원 ID는 null이다. 소유권 비교와 다른 회원의 늦은 응답 거부는 유지한다. `tests/cloudflare-member-identity.test.mjs`는 배포용 빌드의 생성 코드와 실제 클라이언트를 서로 다른 합성 UUID로 검사한다.

## 실시간 접속과 근처 채팅

로그인한 사람은 `src/network/cloudflare-live-transport.js`로 실시간 Worker(`apps/world/live-worker`)에 연결한다. 게스트는 연결하지 않는다. Worker가 없거나 꺼져 있어도 캠퍼스는 혼자 하는 상태로 계속된다. 배포 순서와 끄는 방법은 `apps/world/live-worker/README.md`에 있다.

`src/network`, `src/online/chat-moderation.js`의 일부는 Worker도 함께 쓴다. 메시지 형식이나 금칙어, 구역 목록을 고치면 Worker를 먼저 배포하고 그다음 이 빌드를 공개한다.

## 애니메이션풍 새 모습

운영판의 기본 모습은 애니메이션풍 새 모습(`src/anime-canal`, `assets/anime-canal`)이다. campus.patch가 `src/main.js`의 스위치 두 줄을 바꿔, 주소에 `?look=today`가 없으면 켠다. 저장소 원본을 로컬에서 열면 꺼져 있고 `?look=anime`을 붙여야 켜진다. 그래서 저장소의 기존 화면 검사는 옛 모습을 그대로 검사한다.

새 모습은 로딩 화면 뒤에서 만들어진다. 월드는 그 뒤에서 첫 그림을 온전히 그린다. 60초 제한은 여기까지만 센다. 그다음 로딩 화면이 “캠퍼스 풍경을 그리고 있어요”(`SCENERY`)로 바뀌고, 새 모습을 내려받아 만든다. 새 모습이 모두 선 그림이 세 번 그려지면 접속 화면이 열린다. 그래서 옛 모습이 먼저 보이지 않는다.

새 모습이 늦거나 오지 않아도 월드는 열린다.

- 첫 그림보다 먼저 필요한 파일은 `lift-shader.js`(6KB) 하나다. 월드는 이 파일을 4초까지만 기다린다. 늦거나 오지 않으면 그 방문은 옛 모습으로 남는다.
- 로딩 화면은 새 모습이 10초 동안 조금도 나아가지 않거나 모두 30초가 지나면 옛 모습으로 연다. 화면을 보고 있는 시간만 센다. 새 모습은 게임이 열린 뒤에도 조금씩 만들어지고, 다 되면 바뀐다. 시간은 `src/lobby/lobby-loading.js`의 `waitForScenery`에 있다.
- 새 모습을 만들거나 보여 주다가 오류가 나면 일부만 남기지 않고 전체를 거둔다. 로딩 화면 뒤라면 옛 모습으로 바로 열고, 게임 중이라면 같은 프레임에 옛 모습으로 돌아간다. 까닭은 콘솔의 `__INHAGAME_ANIME_CANAL__.status()`에서 `stage`와 `failed`로 본다.

새 모습이 직접 그리는 옛 건물과 나무는 처음부터 짓지 않는다. 그 목록은 `src/campus-parts.js`에 구역별(중앙, 북쪽, 동쪽, 서쪽)로 있다. 땅, 외벽, 시설처럼 새 모습이 빌려 쓰는 부분은 목록에 없고 늘 짓는다.

- 새 모습 없이 열리는 방문은 빠진 건물과 나무를 그때 모두 지어 옛 캠퍼스를 온전히 채운다(`CampusChunkRenderer`의 `complete()`). 로딩 화면이 걷히기 전에 채우고, 게임 중에 새 모습이 꺼지거나 오류가 나면 같은 프레임에 채운다. `?look=today`는 처음부터 모두 짓는다.
- 그래서 옛 건물과 나무를 짓는 코드는 쓰이지 않는 것처럼 보여도 지우지 않는다. 지우면 새 모습이 늦거나 실패한 방문에 건물과 나무가 없는 캠퍼스가 보인다.
- 새 모습이 대신 그리는 건물이나 나무를 더하거나 빼면 이 목록도 고친다. 어긋난 이름은 `tests/campus-parts.test.mjs`가 알려 준다.

`src/lobby/lobby-loading.js`는 페이지의 태그와 import map이 같은 버전 주소로 불러야 한다. 주소가 다르면 로딩 화면이 두 번 실행된다. 빌드가 이를 확인한다.

캠퍼스를 걷는 사람들(NPC)은 새 모습이 떠 있는 동안 새 건물, 담, 화단을 돌아간다. 우회로는 `src/anime-canal/people-ways.js`에 있다. 사람들의 원본 데이터와 시간표, 출발하고 도착하는 시각은 그대로다. 길에 걸리는 주차 차량과 나무는 굽는 스크립트가 빼거나 비켜 놓는다. 건물이나 우회로를 고치면 `scripts/bake-anime-{plants,atlas,cars}.mjs`를 이 순서로 다시 돌린다. 부딪히는 곳은 `tests/anime-canal-people.test.mjs`가 알려 준다.

`src/anime-canal`이나 `assets/anime-canal`의 파일을 고치면 reference.json의 해시를 갱신한다. 새 모듈은 files와 versionedModules에 함께 넣는다. 브라우저가 모듈을 네 시간 보관하므로, 버전 주소가 없으면 옛 파일과 새 파일이 섞인다.

옛 모습으로 되돌리는 방법은 두 가지다.

- 한 사람만: 캠퍼스 주소에 `?look=today`를 붙인다.
- 모두: `campus.patch`에서 새 모습을 켜는 두 줄 `if (startupParams.get('look') !== 'today') {`를 `if (startupParams.get('look') === 'anime') {`로 바꿔 main에 합친다. 그러면 `?look=anime`을 붙인 사람만 새 모습을 본다. `reference.json`에서는 `src/main.js`와 `campus/index.html`의 해시가 바뀌고, 새 값은 `scripts/verify-cloudflare-live.mjs`가 알려 준다. `tests/anime-canal-switch.test.mjs`에서 공개 빌드의 기본 모습을 확인하는 줄도 함께 바꾼다. PR #496을 통째로 되돌리는 방법은 그 뒤에 합친 변경(#497, #501)과 충돌하므로 쓰지 않는다.

## 아이패드 캠퍼스 입장 회귀 검사

2026년 11월 25일 수정판에서 사용자가 아이패드 Chrome 입장을 확인했다. 재현 당시 화면에는 `BOOT_ENTRY_DELAY_AFTER_REJECTION`이 표시됐다. 이 코드는 시작 지연을 나타내며 최초 예외의 원인은 특정되지 않았다.

- 운영 빌드는 엔진의 동일 출처 주소와 해시, 시작 스크립트·지도 모듈의 버전 URL을 검사한다. 초기 지도 모듈과 의존성이 동기적으로 초기화돼야 출력 폴더가 만들어진다.
- `iPad campus entry / webkit`은 PR의 운영 빌드에서 외부 요청과 원본 지도 JSON 요청을 차단한 채 실패 이벤트를 발생시킨다. 첫 렌더와 로비 해제 뒤 ‘정문에서 시작’을 터치해 입장하고, 별도의 모듈 실패에서는 원래 오류가 보이고 다시 시도 버튼으로 입장되는지 검사한다. 아이패드 실기기 제보는 별도로 확인한다.
- `production-delivery`는 main 반영 후 공식 주소의 캠퍼스 HTML과 시작 파일을 배포 명세의 SHA-256과 비교한다. 같은 검사는 `node apps/world/scripts/check-campus-delivery.mjs`로 실행할 수 있다. 불일치하면 출력에 표시된 URL의 Pages 응답과 공식 도메인 응답을 비교하고 해당 URL에 매칭되는 Worker 경로부터 확인한다.

## 소리 묶음 v1

환경음 6개와 효과음 40개는 `assets/audio/v1`에 있고, 목록·받는 순서는 `src/audio/sound-pack.js`가 갖고 있다. 첫 화면에서는 화면 소리 4개(49KB)만 받고, 나머지는 캠퍼스에 들어간 뒤, 한가할 때, 필요할 때(눈·낚시·전투·탈것·기능별) 받는다. 파일을 받지 못하면 그 소리는 코드로 만든 기존 소리로 난다. 파일을 바꾸면 `sound-pack.js`의 크기와 reference.json의 해시를 함께 고친다(`tests/world-sound-pack.test.mjs`가 어긋남을 알려 준다).

배경음악 10곡(`assets/audio/v1/bgm_*.mp3`)은 `data/music/music.json`의 Binding으로 연결한다. 대상 종류 `scene`(`SCENE_TITLE`, `SCENE_BATTLE`, `SCENE_EVENT`, `SCENE_CAMPUS_DAY`, `SCENE_CAMPUS_NIGHT`)이 첫 화면·전투·행사와 캠퍼스 낮밤 기본곡을 가리킨다. 우선순위는 전투·행사, 장소(place), 구역(placeZone), 캠퍼스 기본곡 순이다.
