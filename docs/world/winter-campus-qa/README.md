# 겨울 캠퍼스에서 함께 타고 던지기

> **[병합 전 재검증 결과와 최신 플레이 화면](review/README.md)**
>
> 이 페이지는 최초 제출 시점의 기록이다. 활주 동기화, 엄폐, 이름표, 후문 검색, 비룡 저장과 구버전 브라우저 검사는 위 링크에서 갱신했다.

[기반 #543](https://github.com/aldol2678/inhagame/pull/543) · [개발 지시서 #545](https://github.com/aldol2678/inhagame/pull/545) · [검수 원문](https://github.com/aldol2678/inhagame/blob/b066bef17715cead2580ff04ab493e7448d1234e/docs/world/winter-campus/QA.md)

**중앙 잔디광장**에서 투척자 B가 던진 눈이 641ms 뒤 이동 중인 썰매 탑승자 A에게 맞았다. 산책자 C는 메뉴를 열지 않은 채 두 사람과 날아가는 눈을 봤다. 셋 모두 같은 발사와 착탄을 받았고 각각 눈 이펙트를 한 번 표시했다. A는 제동 후 그 자리에서 내려 계속 걸었다.

| 산책자 C가 본 비행 | 투척자 B가 본 착탄 | 탑승자 A가 본 피격 |
| --- | --- | --- |
| [![산책자 시점](abc/06-downhill-C-flight.png)](abc/06-downhill-C-flight.png) | [![투척자 시점](abc/06-downhill-B-impact.png)](abc/06-downhill-B-impact.png) | [![탑승자 시점](abc/06-downhill-A-impact.png)](abc/06-downhill-A-impact.png) |

[탑승 전](abc/03-before-C.png) → [탑승](abc/04-mounted-C.png) → [활주](abc/06-downhill-C-flight.png) → [제동](abc/07-braked-C.png) → [하차](abc/10-off-C.png) → [다시 걷기](abc/11-walk-C.png) · [세 클라이언트의 위치와 사건 기록](abc/observations.json)

## 실행 조건

- 기반 커밋은 `a581cd890133d8e25aab76094dd28cbaf1a4a053`, 아래 모든 판정의 제품 코드는 [`c5675bfbc6cda55f48538557748fb0c09a8a289f`](https://github.com/aldol2678/inhagame/commit/c5675bfbc6cda55f48538557748fb0c09a8a289f)이다.
- 모든 시각은 테스트 호스트의 2026-12-31 UTC다. Debian 13, Node 24.22.3, Playwright의 Chromium 156.0.8078.79와 SwiftShader를 사용했다. 제품용 정적 빌드의 `/campus/`와 로컬 workerd, 메모리 내 합성 계정으로 실행했다. 3인 검사는 브라우저 하나와 독립 컨텍스트 세 개, 별도 저장소·세션·소켓 세 개를 사용했다. 데스크톱 캡처는 960×540, 터치는 390×844다.
- 장면마다 처음 위치와 시야를 배치했다. 이후 메뉴 클릭, 키 입력, 마우스 드래그, 터치로 플레이했다. 각 장면의 결과는 실제 플레이어와 원격 아바타의 위치, 메시지, 화면의 눈과 착탄 객체에서 읽었다. 소프트웨어 GPU에서 시연할 때는 캡처 프레임만 렌더링했다. 물리·입력·네트워크 시계는 실시간으로 유지했다. 예외적으로 경사 비교는 동일 시간 간격으로 컨트롤러를 실행했고, 프레임 비교는 연속 렌더링을 켰다.
- `today` 외형은 초록 잔디에 눈이 내리며 `anime` 외형은 눈으로 덮여 있다. [눈 쌓인 경사](slopes/anime-down.png)와 [터치 탑승 화면](controls/anime-riding.png)에서 두 번째 외형을 볼 수 있다.

## 조작

[눈놀이 메뉴](controls/today-menu.png)에서 **썰매 타기**와 **눈싸움 켜기**를 각각 고른다. 서로 독립된 선택이다. 썰매만 탄 사람은 맞지 않는다. 투척은 보행 중에만 가능하다. 탑승 중에는 눈싸움 참여 상태를 유지할 수 있다.

| 동작 | PC | 터치 |
| --- | --- | --- |
| 밀기와 조향 | 이동키로 방향을 잡는다. Shift를 누르면 더 힘차게 민다. | 조이스틱과 가속 버튼을 쓴다. |
| 제동과 하차 | Space를 누르고 멈춘 뒤 M 또는 내리기를 누른다. | 제동을 길게 누른 뒤 내리기를 누른다. |
| 뭉치기와 투척 | R 또는 포인터 고정 중 마우스 왼쪽을 0.25초 이상 누른다. 기존 카메라로 조준하고 놓는다. | 이동하면서 반대쪽 손가락으로 눈 뭉치기를 누른다. 끌어 조준하고 놓는다. |
| 취소와 참여 종료 | Esc로 취소한다. 눈놀이에서 눈싸움 끄기를 누른다. | 취소 위로 끌어 놓는다. 눈놀이에서 눈싸움 끄기를 누른다. |

기존 카메라 감도와 탈것 키를 유지했다. 뭉치는 동안만 조준점을 표시하고 짧은 탭은 던지지 않는다. 제작용 눈과 구분하기 위해 기존 제작 버튼을 ‘눈사람용 눈 뭉치기’로, 경기장으로 연결되는 혼자 타기는 ‘썰매 경주 연습’으로 표시했다.

## W01–W09 판정

시각과 실행 조건은 위의 공통 환경을 따른다. 통과는 표에 적은 검사 범위에 한정한다.

| ID · 시각 | 조작과 기대 | 관측과 근거 | 판정 |
| --- | --- | --- | --- |
| W01 · 07:50 | 정문에서 한 명이 타고 내려 던진 뒤 잔디광장에 셋이 모인다. 한 캐릭터로 이동하고 구경꾼에게 같은 동작이 보여야 한다. | 정문 (-14, -76)에서 [활주](abc/01-solo-ride-A.png) 후 z=-78.431에 내렸다. 혼자 던진 눈이 [바닥에 닿았다](abc/02-solo-throw-A-impact.png). 광장에서는 세 화면에 탑승자 한 명씩 보였고 하차 후 사라졌다. 별도 경기 진입 없음. | 통과 |
| W02 · 07:52–07:53 | 두 외형에서 같은 초기 속도 2.5로 1초간 입력 없이 활주하고 평지에서 5초까지 관측한다. | 내리막 > 평지 > 오르막, 내리막 가속과 평지 정지를 두 시간 간격에서 확인했다. [속도와 위치](slopes/slopes.json) | 통과 |
| W03 · 07:52–07:53 | 실제 컨트롤러에 10Hz와 60Hz 간격을 넣어 경사·장애물·제동·하차를 비교한다. | today에서 [건물 모서리](slopes/today-building.png)는 벽을 따라 감속했고 나무·물가·계단에서 멈췄다. 두 외형 모두 제동 후 위치 유지, 하차 후 보행, 원격 썰매 해제를 확인했다. 기기 FPS 측정은 별도다. | 통과 |
| W04 · 07:50–07:51 | 땅, 빗맞힘, 이동 중 명중, 정문 벽, 벽 옆 손, 얇은 나무에서 첫 접촉 한 번만 허용한다. | 아래 7발의 수신 화면 19개 모두 이펙트 1회. 움직이던 A만 한 번 맞았다. [투척 기록](abc/observations.json) | 통과 |
| W05 · 07:49–07:51 | 비참여, 동의 철회, 양방향 차단, 같은 계정 두 탭, 다른 구역·일반 채널에서 피격과 보상 누출이 없어야 한다. | [C를 통과한 눈](abc/09-spectator-C-impact.png)은 피격 없이 땅에 닿았다. C의 조작과 카메라가 유지됐다. 철회·차단·중복 탭·다른 방은 [서버 검사](../../../apps/world/live-worker/tests/campus-snow.test.mjs), 3소켓 동일 결과와 무보상은 [workerd](../../../apps/world/live-worker/tests/runtime/worker.test.mjs)에서 확인했다. | 통과 · 일부 서버 검사 |
| W06 · 07:54–07:55 | 늦은 접속, 새로고침, 구역 경계, 소켓 교체, 순서 오류와 운영 종료 후 중복과 잠금이 없어야 한다. | [기록](rejoin/rejoin.json)에서 [늦은 입장](rejoin/late.png)·새로고침 후 각각 한 명, 정문 이동 중 탑승과 동의 유지, 연결 중단 후 하차, 재접속 후 재참여, [종료 후](rejoin/normal.png) 같은 위치(z=-63.796)에서 일반 채널 보행(z=-64.379)을 확인했다. 중복과 역순은 [클라이언트 검사](../../../apps/world/tests/winter-campus-play.test.mjs)로 확인했다. | 통과 |
| W07 · 07:49–07:50 | 포인터 잠금과 해제, 채팅, 취소, 모바일 양손과 백그라운드 복귀에서 입력당 한 동작을 기대한다. | [PC](controls/today-locked.png)에서 Esc와 채팅은 0발. [터치](controls/anime-moving-aim.png)에서 이동 중 조준 방향이 바뀌었고 1발만 던졌다. 취소와 동결 후 복귀에서 추가 발사 없음. 조향 중 제동·하차 성공. [입력과 메시지 수](controls/controls.json) | 통과 · 에뮬레이션 |
| W08 · 07:51–07:52 | 제작·축제·기존 경기·탈것·일반 복귀·후문 길찾기·인경호 사진 저장까지 실행한다. | [눈사람](regression/snowman.png) 굴리기·운반·쌓기·장식, [축제](regression/festival.png) 기부와 도감, [표적 연습](regression/target-practice.png) 5/5, 기존 탈것 탑승·하차, 일반 복귀를 확인했다. 지도 좌표로 [후문 도착](regression/back-gate.png) 후 인경호 안내를 따라 촬영하고 [PNG와 앨범 저장](regression/lake-saved.png)을 확인했다. | 통과 · 잠긴 후문 이름 검색은 미확인 |
| W09 · 07:49–07:56 | 외형 두 가지, 구버전, 연사, 반복 메뉴, 채널 전환 뒤 표시와 자원 수를 확인한다. | [이전 수신기](legacy.json)의 보행·탑승·이동·늦은 입장 등 8건에서 용으로 바뀌지 않았다. PC 5발에 발사 5건과 착탄 5건, 잔여 이펙트 없음. PC·터치 각각 메뉴 4회, 채널 2왕복 후 HUD 1개, 동의 해제, 페이지 예외 0건. [프레임 비교](#프레임과-메시지) | 통과 · 구버전은 객체 검사 |

## 잔디광장과 정문의 위치 기록

잔디광장 `AREA_CENTRAL_LAWN`에서 A는 (6, -24), B는 (7, -36), C는 (12, -30)에서 시작했다. 아래 값은 각 클라이언트가 표시한 **A의 z 좌표**다. 활주 중의 한 표본에서 C와 A가 0.848만큼 벌어졌다. 원격 아바타는 받은 위치 사이를 보간한다. 아래 표는 한 시점의 관측이며 최대 오차를 보장하지 않는다.

| 순간 | A 본체 | B가 본 A | C가 본 A | A 속도 |
| --- | ---: | ---: | ---: | ---: |
| 탑승 전 | -24.000 | -24.000 | -24.000 | 0 |
| 활주 | -26.222 | -25.475 | -25.374 | 3.998 |
| 제동 | -30.770 | -30.818 | -30.817 | 0 |
| 하차 | -30.770 | -30.770 | -30.770 | 0 |
| 보행 | -31.820 | -31.820 | -31.820 | 썰매 해제 |

각 투척의 발사와 착탄에서 사건 ID가 같은지, 각 수신자가 받은 두 메시지의 내용이 전부 일치하는지 검사했다. 기록에는 세션과 사건 ID를 남기지 않았다.

| 장면 | 비행 시간 | 최초 접촉 (x, y, z) | 결과 |
| --- | ---: | --- | --- |
| 정문 단독 | 92ms | (-13.974, 0.100, -79.786) | 지면 |
| [의도한 빗맞힘](abc/05-miss-B-impact.png) | 513ms | (3.338, 0.126, -29.610) | 지면 |
| 움직이는 썰매 | 641ms | (6.096, 0.949, -27.208) | A 1회 |
| 비참여자 C 방향 | 678ms | (12.968, 0.334, -28.870) | C를 통과한 뒤 지면 |
| [정문 벽](abc/13-cover-B-impact.png) | 140ms | (-14.009, 1.071, -82.954) | B(-14, -85)와 A(-14, -79) 사이 벽에서 종료 |
| [벽에 붙은 손](abc/15-near-cover-B-impact.png) | 0ms | (-13.921, 0.620, -83.004) | 카메라가 벽 위를 봐도 가슴과 손 사이에서 종료 |
| [인경호 나무](abc/17-tree-cover-B-impact.png) | 193ms | (141.369, 0.927, 35.158) | B(138.6, 35.15)와 A(144.6, 35.15) 사이의 가는 줄기에서 종료 |

## 경사와 정지 거리

검수 원문의 지형 조회를 기준 코드와 변경 코드에서 반복했다. 두 외형 모두 x=6에서 57개 지점이 통과했다. z=-24, -27, -30, -38의 높이는 각각 0.3857, 0.2124, 0, 0이었다. 실제 썰매는 지지면과 외형의 높이 보정을 추가로 고려한다. 아래 수치는 두 실행 간격 0.1초와 1/60초에서 일치했다. 단위는 초당 월드 좌표다.

| 외형 | 내리막 1초 | 평지 1초 | 오르막 1초 | 평지 5초의 z와 속도 |
| --- | ---: | ---: | ---: | --- |
| today | 3.2687 | 1.7514 | 0 | -35.2826, 정지 |
| anime | 3.5968 | 1.8842 | 0 | -36.0261, 정지 |

건물·나무·물가·계단 비교는 today에 초기 속도 13을 줬다. 건물 모서리에서 0.7초 뒤 5.8077로 감속했고 나머지 세 곳에서는 0으로 멈췄다. 평지 밀기와 제동은 두 외형에서 모두 키 입력으로 확인했다.

## 프레임과 메시지

[기준 표본](before.json) · [변경 표본](after.json). 같은 컴퓨터에서 다른 검사용 브라우저를 종료하고 순차 실행했다. 640×360, very_low, today, 겨울 채널의 잔디광장에서 3초 대기한 뒤 정지와 W 보행을 각각 31프레임씩 측정했다. 모두 혼자 있고 눈싸움은 꺼진 상태다. 워밍업 직후 짧게 수집한 소프트웨어 렌더링 표본이므로 실기기의 프레임률을 추정할 수 없다.

| 코드와 동작 | 측정 시간 | 프레임 간격 중앙값 | 송신 | 수신 |
| --- | ---: | ---: | --- | --- |
| #543 정지 | 2211ms | 73ms | 0건 | 0건 |
| #543 보행 | 3402ms | 95ms | pose 7건 | 0건 |
| 변경 후 정지 | 2325ms | 76ms | 0건 | 0건 |
| 변경 후 보행 | 3251ms | 95ms | pose 6건 | 0건 |

참여 중에만 서 있는 캐릭터의 위치를 약 3.5초마다 갱신한다. 눈싸움은 방당 최대 16발, 최대 2초, 계정당 같은 방에서 최소 850ms 간격이다. 승인된 한 발당 발사와 착탄을 한 번씩 받는다. 비행 중 위치 전송은 없다. 기존 겨울 명령 제한과 위치 전송기를 유지한다. 마지막 발이 끝나면 방의 투척 타이머가 멈춘다.

## 최초 제출 당시 미확인과 주의점

- Galaxy S24, Galaxy A 시리즈, iPhone에서의 실제 터치·온도·메모리·성능과 실기기 간 통신은 미확인이다. 배포하거나 유료 기기를 실행하지 않았다. 구버전은 #543의 실제 수신 코드와 PlayCanvas 기본 모델의 객체 상태를 검사했다. 구버전 브라우저의 픽셀은 미확인이다.
- 서버는 마지막으로 받은 유효 위치에서 피격을 판정한다. 빠르게 가로지르는 상대의 화면 위치와 판정 위치가 다를 수 있다. 두 외형의 충돌체를 합치고 더 높은 지면을 적용해 일부 구간에서 눈이 일찍 터질 수 있다. 충돌체가 없는 장식은 통과한다. 투척은 같은 겨울 구역 안에서 공유한다.
- 합성 계정에는 후문 출발 지점 잠금이 있다. 전체 지도에서 (144.273, 103.772)를 선택해 자동 이동한 결과 (142.704, 100.735)의 `AREA_BACK_GATE`에 도착했다. 잠금 해제 후 이름 검색 경로, 실사용자 계정의 저장 데이터, 운영 인증, NPC 퀘스트 전 과정은 미확인이다.
- 로컬 합성 API는 비룡 기록 저장을 제공하지 않아 일부 화면에 재저장 안내가 나온다. 인경호 사진 저장은 PNG 시그니처와 앨범 저장 완료 문구로 확인했다. 일부 원격 시야에서 이름표가 겹친다. 장시간 기기 메모리 누수와 실제 회선 지연은 측정하지 않았다.

## 재현

저장소 루트에서 Bash와 Node 24.22.3을 사용했다. `WORLD_SMOKE_EXECUTABLE`은 로컬 Chromium 경로다. 명령별 수치는 서로 겹치므로 합산하지 않는다.

```bash
set -e
out="$(mktemp -d)"
export WORLD_SMOKE_EXECUTABLE=/usr/bin/chromium
(cd apps/world/live-worker && npm ci)
(cd apps/world/tests/browser && npm ci)
node apps/world/qa.mjs
cd apps/world
# 697/697 · 직접 참조하는 테스트 69개 파일
node --test --test-concurrency=2 $(rg -l 'src/(player-controller|network/protocol|mounts/mount-kinds|winter/play|orbit-camera-controller|winter/sled-arena)\.js' tests/*.test.mjs)
# 246/246
node --test --test-concurrency=2 tests/{winter-*,world-channels,online-live,online-protocol,campus-controls,mobility-*,photo-mounted,inkyung-photo-point,player-auto-move,world-auto-move}.test.mjs
# 234/234
node --test --test-concurrency=2 tests/{character-model-loading,main-gate-camera-collision,mount-shapes,tree-collision,*photo*}.test.mjs
(cd live-worker && npm test && npm run test:runtime) # 84/84, 16/16
node tests/browser/winter-campus-layout.mjs # 168/168
node scripts/build-cloudflare-live.mjs "$out/site" # 1488 files
node scripts/verify-cloudflare-live.mjs
(
  export WINTER_CAPTURE_ONLY=1
  cd live-worker
  node tests/runtime/campus-abc.mjs "$out/abc"
  for test in slopes controls rejoin regression; do
    WINTER_SHOTS="$out/$test" node "tests/runtime/campus-$test.mjs"
  done
  npm run test:winter # 기존 경기장 전용 보조 검사 5개
)
# 별도 기준 체크아웃에 같은 측정 도구와 의존성만 추가한다.
git worktree add --detach "$out/base" a581cd890133d8e25aab76094dd28cbaf1a4a053
node live-worker/tests/runtime/campus-legacy.mjs "$out/base"
base="$out/base/apps/world"
cp live-worker/tests/runtime/campus-{timing,clients}.mjs "$base/live-worker/tests/runtime/"
ln -s "$PWD/live-worker/node_modules" "$base/live-worker/node_modules"
ln -s "$PWD/tests/browser/node_modules" "$base/tests/browser/node_modules"
(cd "$base" && node live-worker/tests/runtime/campus-timing.mjs)
node live-worker/tests/runtime/campus-timing.mjs
```
