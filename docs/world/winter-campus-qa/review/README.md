# 겨울 캠퍼스 병합 전 재검증

[기반 #543](https://github.com/aldol2678/inhagame/pull/543)의 `a581cd890133d8e25aab76094dd28cbaf1a4a053`에서 분기했다. [#546](https://github.com/aldol2678/inhagame/pull/546)의 기존 수정 `41f6c3f8`, `4950dff8`을 포함한다. [최초 인수 검사](../README.md)에서 남았던 문제를 다시 확인했다.

- [공통 제품 코드](https://github.com/aldol2678/inhagame/commit/a0f64c9426e5d1e84fe0549296a4ac82e688151a)에서 W02·W03·W05–W08, W09의 구버전·조작 검사와 3인 플레이를 실행했다.
- [최종 제품 코드](https://github.com/aldol2678/inhagame/commit/b486e85540fcf7992b383b774a57d42422f15e87)는 넓은 PC 화면의 안내 위치만 바꿨다. W01·W04·W05의 세 화면, PC와 터치 배치, W09의 프레임 비교와 정적 빌드 검증은 이 버전으로 다시 확인했다.

## 세 사람이 본 활주와 피격

중앙 잔디광장에서 B가 던진 눈은 609ms 뒤 활주 중인 A에게 맞았다. C는 메뉴를 열지 않고 관찰했다. 단독 1발과 3인 6발에서 총 19개 수신 화면마다 동일한 발사와 착탄이 한 번씩 도착했고 눈 이펙트도 각각 한 번씩 표시됐다. 페이지 예외는 세 브라우저 컨텍스트 모두 0건이었다.

|시점|A 본체 z|B가 본 A|C가 본 A|
|---|---:|---:|---:|
| 출발 전 | -24.000 | -24.000 | -24.000 |
| 활주 | -26.141 | -25.875 | -25.808 |
| 정지 | -30.884 | -30.880 | -30.880 |
| 하차 | -30.884 | -30.880 | -30.880 |
| 보행 | -32.167 | -32.170 | -32.170 |

[앞선 실행](prior/observations.json)에서도 활주 중인 A가 588ms 후 맞았다. 이때 B의 활주 표본 3개에서 z축 차이의 중앙값은 0.150, 최댓값은 0.184였다. C의 활주 표본 3개에서 z축 차이의 중앙값은 0.144, 최댓값은 0.182였다. 최종 실행은 80ms 기준을 만족하는 표본이 없어 위 표에 시점별 위치만 실었다. 표본이 적어 다른 환경의 오차를 보장하지 않는다. 아래 화면은 눈이 보인 직후 캡처하도록 검사 도구를 조정하고 동일한 경로를 다시 실행한 결과다.

| 산책자 C가 본 비행 | 투척자 B가 본 착탄 | 탑승자 A가 본 피격 |
| --- | --- | --- |
| ![산책 중 본 눈](abc/06-downhill-C-flight.png) | ![투척자 시야](abc/06-downhill-B-impact.png) | ![눈이 맞은 썰매](abc/06-downhill-A-impact.png) |

- [눈을 던지기 전](abc/04-mounted-C.png) → [활주](abc/06-downhill-C-flight.png) → [제동](abc/07-braked-C.png) → [하차](abc/10-off-C.png) → [보행](abc/11-walk-C.png) · [세 클라이언트의 좌표와 사건](abc/observations.json)
- W01·W04에서 시작 위치와 초기 카메라를 맞춘 뒤 키와 마우스로 조작했다. 기록의 `movingGaps`는 z=-25부터 -30 사이에서 각 관찰자 화면의 위치를 같은 시각의 본체 위치와 비교한 값이다. 본체의 앞뒤 표본 간격이 80ms 이내일 때만 그 사이를 선형 보간했다. 임의의 단일 프레임과 전체 활주 오차를 구분한다.
- W05에서 눈싸움에 참여하지 않은 C의 조작과 카메라는 그대로였다. 양방향 차단, 동의 철회, 중복 탭, 일반 채널·타 구역 격리는 Worker 테스트로 확인했다.

## 수정 내용과 추가 검증

### 움직이는 표적과 엄폐

기존 공개 빌드는 위치 전송 간격을 500ms로 두고 일반 아바타를 600ms 늦춰 표시한다. 썰매는 화면과 방이 같은 계산을 사용하고 60ms 뒤에서 움직임을 따라간다. 다음 위치가 오지 않으면 최대 440ms와 1.8월드 단위 중 먼저 닿는 한계까지만 이동을 예측한다. 멈춤·하차·순간이동을 확인하면 이전 속도를 버린다. 발사나 위치 메시지를 추가하지 않았다.

서버는 눈과 썰매의 상대 이동을 짧은 구간씩 검사한다. 보고 위치와 예상 위치가 모두 엄폐물을 통과하지 않는지 검사한다. 빠른 횡단, 통과 직후, 정지, 반전, 끊긴 갱신, 차단과 동의 철회를 포함해 [단위 검사](../../../../apps/world/live-worker/tests/campus-snow.test.mjs)를 진행했다.

투척자의 실제 외형으로 착탄을 계산한다. 상대방 외형에만 있는 엄폐물은 그 사람을 보호한다. 외형 정보를 알리지 않는 이전 클라이언트에는 보수적인 판정을 유지한다. 프레임이 밀려도 이미 보인 눈은 한 번만 터지고 오래된 두 사건이 뒤늦게 함께 도착하면 재생하지 않는다.

W02·W03에서 실제 컨트롤러와 위치 전송기를 이은 동일 입력 재생은 공개 빌드와 같은 전송 조건과 10~40ms 모의 지연으로 실행했다. 원래 보간 방식과 썰매 방식을 비교한 56개 이동 표본의 평균 z축 차이는 2.464에서 0.378로 줄었다. 3초 동안 양쪽 모두 5회 전송했다. 이는 [자동 재생](../../../../apps/world/tests/winter-campus-sled.test.mjs)의 결과다. 실제 브라우저 수치는 위의 별도 표를 따른다.

### 관찰자와 기존 기능

W06에서 내 이름표가 썰매를 가리는 동안과 조준 중에만 내 이름표를 숨긴다. 원격 이름표와 채팅은 유지한다. 넓은 PC 화면의 명중·피격 문구가 상대 이름표와 겹치던 장면을 확인하고 안내를 상단으로 옮겼다. [조정 전](prior/06-downhill-B-impact.png)과 [조정 후](abc/06-downhill-B-impact.png)를 비교했다. 늦은 입장과 새로고침 뒤 탑승자는 한 명이었다. 정문으로 이동하면서 비어 있는 이전 구역에서 이름표가 다시 나타났고, 이전 소켓의 명령은 거부됐다. 연결 중단 후 하차, 재접속 후 다시 참여, 겨울 종료 후 [일반 채널](rejoin/normal.png)에서 z=-63.798부터 -64.381까지 보행을 확인했다. [구역 이동과 재접속 기록](rejoin/rejoin.json)

| 최초 실행 | 재검증 |
| --- | --- |
| ![본인 이름표가 썰매를 가린 상태](../rejoin/late.png) | ![앞사람과 썰매가 보이는 상태](rejoin/late.png) |

W07에서 [PC 포인터 잠금](controls/today-locked.png), Esc와 채팅, [터치 이동 중 조준](controls/anime-moving-aim.png), 취소, 복귀, [조향 중 제동](controls/anime-riding.png)과 하차를 검사했다. PC 5발과 터치 1발의 발사·착탄 수가 일치했다. 두 외형에서 메뉴 반복과 채널 2왕복 후 HUD가 하나씩 남고 눈싸움 참여는 해제됐다. [입력과 메시지 기록](controls/controls.json)

W08에서 로컬 서버가 비룡 진행 기록을 메모리에 계정별로 저장하고 병합한다. 두 합성 계정에서 각각 조회와 저장 후 재시도 안내가 없었다. 계정 격리와 저장 장애도 [별도로 검사](../../../../apps/world/live-worker/tests/runtime/local-biryong.test.mjs)했다. 신규 계정으로 [눈사람 제작](fresh/snowman.png), 축제에 기부하고 도감 보기, 표적 5/5, 기존 탈것 탑승과 하차, [좌표로 후문 도착](fresh/back-gate.png), 인경호 촬영 후 [PNG 내려받기와 앨범 저장](fresh/lake-saved.png)을 확인했다.

후문 이름 검색은 별도 계정으로 확인했다. [처음에는 목적지가 잠겼다](named/back-gate-locked.png). 로컬 NPC 검사 도구에서 실제 퀘스트 진행 함수로 만든 5단계 완료 상태를 주입했다. 이어 [후문 검색 결과](named/back-gate-search.png)에서 자동 이동을 눌렀다. 목적지는 `poi.back-gate`, 도착 지역은 [AREA_BACK_GATE](named/back-gate.png)였다. 화면의 NPC 표시는 검사 도구의 일부다. 제품의 잠금 로직과 운영 데이터를 변경하지 않았다.

W09에서 #543 정적 빌드로 접속한 구버전과 현재 빌드의 두 독립 브라우저 컨텍스트를 같은 로컬 서버에 연결했다. 구버전에서 [늦게 접속했을 때](legacy/late.png)와 [이동 후](legacy/after-ride.png) 모두 호환용 카트로 보였고 [하차하면 사라졌다](legacy/off.png). 용으로 표시된 적이 없었고 페이지 예외는 0건이었다. [구버전 좌표와 모델](legacy/legacy-browser.json)

## 환경과 검사 범위

2026-12-31 UTC 기준 Debian 13, Node 24.22.3, Chromium 156.0.8078.79와 SwiftShader를 사용했다. 공개 정적 빌드와 로컬 workerd에서 독립 컨텍스트·합성 계정으로 검사했다. 증거용 실행은 입력, 통신, 시뮬레이션이 실시간으로 동작하며 선택한 프레임만 GPU에 그린다. 초기 렌더링 시간 초과가 발생할 때는 공개 빌드에 있는 복구 동작을 사용한다. 성능 검사는 별도 연속 렌더링으로 측정한다.

| ID · UTC | 검증한 동작과 기대 | 관측과 증거 | 판정 |
| --- | --- | --- | --- |
| W01 · 09:28 | 야외에서 바로 탑승하고 그 자리에서 하차 | [탑승](abc/04-mounted-C.png) 후 제동 위치와 [하차](abc/10-off-C.png) 위치 일치 | 통과 |
| W02 · 09:25–09:26 | 같은 입력에서 내리막, 평지, 오르막 순의 속도 | 두 외형에서 [경사](slopes/anime-down.png)와 평지의 속도 순서 및 평지 정지 확인 | 통과 |
| W03 · 09:25–09:26 | 10·60Hz에서 장애물 충돌과 제동 후 보행 | 건물 모서리에서 감속하고 [나무](slopes/today-tree.png)와 물가·계단에서 정지. [실제 컨트롤러 측정값](slopes/slopes.json) | 통과 |
| W04 · 09:28 | 빗맞힘·활주 중 명중·벽·나무에서 한 번씩 착탄 | [일곱 발](abc/observations.json)에서 활주 중인 A만 한 번 맞음 | 통과 |
| W05 · 09:28, 09:17–09:19 | 비참여자·차단·다른 세션·타 구역에 피격 없음 | C 통과, Worker 및 workerd에서 참여 조건과 보상 격리 확인 | 통과 · 일부 서버 검사 |
| W06 · 09:21–09:22 | 늦은 접속·새로고침·구역 변경·종료 시 중복과 잠금 없음 | [이전 연결 명령 거부, 보행 복구](rejoin/rejoin.json) | 통과 |
| W07 · 09:23 | 이동하며 조준과 취소, 터치 제동 | [취소 시 추가 발사 없음](controls/controls.json) | 통과 · 에뮬레이션 |
| W08 · 09:16–09:19 | 기존 제작·축제·경기·탈것·후문 길찾기·촬영과 저장 | [후문 도착](named/back-gate.png), [저장 완료](fresh/lake-saved.png) | 통과 · 합성 상태 |
| W09 · 09:12–09:15, 09:23, 09:26–09:27 | 구버전 표시, 메뉴 반복·채널 전환·연사 후 중복 없음 | [구버전 카트](legacy/late.png), 입력당 한 발, HUD 한 개 | 통과 · 로컬 |

### 프레임과 통신량

[기준 빌드](before.json)와 [변경 빌드](after.json)를 같은 로컬 환경의 640×360 화면에서 연속 렌더링으로 비교했다. 한 명으로 31프레임 간격씩 측정했다. 짧은 소프트웨어 렌더링 표본이라 실기기 성능과 장시간 추세를 추정할 수 없다.

| 빌드와 동작 | 측정 시간 | 프레임 간격 중앙값 | 송신 | 수신 |
| --- | ---: | ---: | ---: | ---: |
| #543 정지 | 2484ms | 76ms | 0 | 0 |
| #543 보행 | 3280ms | 92ms | 6 | 0 |
| #546 정지 | 2195ms | 71ms | 0 | 0 |
| #546 보행 | 3366ms | 96ms | 6 | 0 |

### 자동 검사

| 검사 | 통과 |
| --- | ---: |
| 겨울·채널·이동·기존 기능 | 265/265 |
| 보간·장비·표시·눈놀이 | 69/69 |
| 캐릭터·충돌·사진 | 234/234 |
| Worker 단위 | 99/99 |
| 로컬 workerd | 17/17 |
| 월드 공통 검사 | 통과 |
| PC 명중·피격 안내 배치 | 3/3 |
| 터치 배치 | 168/168 |
| 공개 파일 기준 해시와 반복 빌드 | 1,488개 일치 |

일부 검사는 겹치므로 합산하지 않는다.

### 재시도와 미확인 범위

- 소프트웨어 GPU로 여러 검사를 동시에 실행한 첫 시도에서는 3인 피격과 이펙트 수가 일치했지만 80ms 이내의 위치 표본이 없었고, 구역 이동도 15초 대기 한도를 넘겼다. 다른 브라우저 검사가 진행 중이던 재시도에서 세 번째 클라이언트가 입력 컨트롤러를 준비하지 못했다. 시작 실패 원인을 검사 도구에서 보고하도록 개선했다. 위에는 다른 브라우저 검사와 분리해 같은 조건으로 다시 실행한 결과를 실었다. 구버전은 정적 요청을 가로채는 방식에서 오프라인으로 남아 같은 로컬 주소에서 브라우저별 쿠키로 정적 빌드를 구분했다.
- 급격한 선회나 긴 통신 지연 중 위치가 잠시 어긋날 수 있다. 두 외형이 다를 때는 양쪽의 엄폐를 존중한다. 충돌체가 없는 장식은 통과하며 다른 구역까지 눈을 던질 수 없다.
- Galaxy S24·Galaxy A 시리즈·iPhone에서의 양손 조작과 발열, 장시간 메모리, 실회선 지연, 운영 인증과 계정 저장, 실사용자의 NPC 퀘스트 진행 전 과정은 미확인이다. 프리뷰·운영 배포와 유료 실기기 사용은 하지 않았다.

## 재현 명령

저장소 루트에서 실행한다. 이전 정적 빌드는 별도 작업 트리로 준비한다. 소프트웨어 렌더링 환경에서는 각 검사를 순차 실행한다.

```bash
set -e
out="$(mktemp -d)"
git worktree add --detach "$out/base" a581cd890133d8e25aab76094dd28cbaf1a4a053
node "$out/base/apps/world/scripts/build-cloudflare-live.mjs" "$out/previous"
cd apps/world
node qa.mjs
(cd live-worker && npm ci)
(cd tests/browser && npm ci)
export WORLD_SMOKE_EXECUTABLE=/usr/bin/chromium
node --test tests/{winter-*,world-channels,online-live,online-protocol,campus-controls,mobility-*,photo-mounted,inkyung-photo-point,player-auto-move,world-auto-move}.test.mjs
node --test tests/{online-interpolation,online-protocol,staff-badges,multiplayer-equipment-*,winter-campus-play}.test.mjs
node --test tests/{character-model-loading,main-gate-camera-collision,mount-shapes,tree-collision,*photo*}.test.mjs
(cd live-worker && npm test && npm run test:runtime)
node tests/browser/winter-campus-layout.mjs
node scripts/verify-cloudflare-live.mjs
cp live-worker/tests/runtime/{campus-clients,campus-timing}.mjs "$out/base/apps/world/live-worker/tests/runtime/"
(cd "$out/base/apps/world/live-worker" && npm ci)
(cd "$out/base/apps/world/tests/browser" && npm ci)
node "$out/base/apps/world/live-worker/tests/runtime/campus-timing.mjs"
node live-worker/tests/runtime/campus-timing.mjs
(
  export WINTER_CAPTURE_ONLY=1
  (cd live-worker && npm run test:winter)
  tests=live-worker/tests/runtime
  node "$tests/campus-abc.mjs" "$out/abc"
  for test in slopes controls rejoin regression; do
    WINTER_SHOTS="$out/$test" node "$tests/campus-$test.mjs"
  done
  WINTER_NAMED_GATE=1 WINTER_SHOTS="$out/named" node "$tests/campus-regression.mjs"
  WINTER_SHOTS="$out/old" node "$tests/campus-legacy-browser.mjs" "$out/previous"
)
```
