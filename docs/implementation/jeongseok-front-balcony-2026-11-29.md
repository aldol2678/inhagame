# 정석학술정보관 앞 전망 테라스
- 알돌의 현장 답사 사진집(2026-10-14) p. 8 정면·계단 사진 두 장으로 낮은 곡면 석재 옹벽, 밝은 금속 난간, 양쪽 계단을 판독했다. pp. 25–27에는 정석 앞에서 수로 쪽을 내려다본 시야가 나온다. 연결 PC에서 [네이버 거리뷰 2026년 4월](https://map.naver.com/p/search/인하대학교%20학생회관?c=17.00,0,0,2,adh&p=v41qVjqhvXKXw7LDITPtOQ,-66.06,8.19,79.95,Float)을 보고 본관과 수로 방향의 상대 위치 및 도서관 전면의 긴 수평선을 대조했다. 폭·높이는 게임 스케일에 맞춘 추정이며 원본 사진은 저장소에 넣지 않았다.
- 입구와 같은 높이(1.65 WU)의 개방형 데크가 중앙에서 나오고, 양옆의 계단을 통해 이어진다. 전면 곡선 16구간을 바닥 판정, 옹벽, 난간 충돌이 공유한다. 기존 계단 높이·단수·보행로, 입구·열람 좌표, 실내, 후면 계단은 유지했다. 맨 아래 포장은 기존 정석 안내 도착점과 양쪽 계단 사이를 시각적으로 이어 준다.
- 이전 검토 브랜치와 직렬화 비교: 전체 길찾기 노드·간선과 보행 경로, 새 테라스 방호 외 기존 충돌 목록은 동일. 정석 안내는 이전과 같이 계단 아래에 도착한다. 좌·우 계단을 통해 오르내리고 중간 데크에 접근하는 동작을 실제 이동 컨트롤러로 확인했다.

## 전면 양쪽 연결부
- 현장사진 p. 8의 중앙 차양보다 낮은 좌우 수평부를 해석해, 외벽 쪽 석재 기둥과 얇은 처마가 있는 열린 통로를 기존 계단참 위에 추가했다. 처마 끝은 기존 전면 외곽 안에 두고, 발코니에서 양쪽으로 이어지는 포장 이음선을 넣었다. 새 문·실내·진입로는 만들지 않았다.
- 연결된 PC의 네이버 거리뷰 2026년 4월 근접 화면에서 석재 옹벽과 금속 난간을 추가 확인했다. 해당 회차의 거리뷰 위치 이동은 브라우저 제어가 끊겨 검증하지 못했다. 좌우 처마와 기둥 배치는 현장사진으로 확인한 외관의 게임용 재현이다.
- 기둥은 보행 중심선에서 물렸으며 기존 높이 및 충돌, 길찾기 자료는 수정하지 않았다. 양쪽 계단과 각각의 통로 끝에서 발코니로 오가는 이동을 검증했다.

## 로드뷰 대조: 계단 옆 돌담과 옆 보행로
- 연결된 PC에서 [정면](https://map.naver.com/p/search/인하대학교%20학생회관?c=17.00,0,0,2,adh&p=GZz7UFiOJUvBKKESeqRi6g,-39.88,10,53.75,Float), [계단 사선](https://map.naver.com/p/search/인하대학교%20학생회관?c=17.00,0,0,2,adh&p=udbU73fz0j1uj0l8ougm9g,-120.09,10,53.75,Float), [옆 보행로](https://map.naver.com/p/search/인하대학교%20학생회관?c=17.00,0,0,2,adh&p=mddtqRf23amRZyyParW-Ag,-120.09,10,53.75,Float)를 대조했다(2026년 4월 촬영). 각 계단 양옆 벽을 세 높이로 나누고 난간 높이와 충돌도 같은 구간에 맞췄다. 석재 줄눈·두겁돌을 무늬와 얇은 돌판으로 모델링했다. 구간 길이와 높이는 실측치가 아니다.
- 긴 옹벽은 이미 높이가 있는 옆 보행로 `library_upper_walk_1`의 바깥 면에 붙였다. 벽을 길 쪽으로 밀거나 새 길을 만들지 않았다. 계단 중앙, 발코니 바닥, 입구, 후면 계단, 보행로 높이와 길찾기 데이터는 유지했다. 신규 계단 옆 충돌 외 기존 충돌은 동일하다.


### Front court and balcony clearance
The April 2026 lower-road Street View capture informed the dusty-rose paving and low planted edge. The reviewed game adaptation uses two chamfered low beds outside the original travel lanes. Render and collision share the bed polygons. The foreground strip and two stair connections sample existing terrain; neither creates a new road or changes grades or the navigation graph. Existing stair flights and the building/door anchors are unchanged. The curved balcony projection increases from 2.2 to 3.6 game units past the landing. Its flatter arc creates usable depth across the center rather than only at the midpoint. Deck support, retaining face, guard mesh and guard collision use the same 16 segments.

## 정석 앞마당 재구성
- 현장사진 8쪽 정면을 기준으로 독립 분홍 보도 세 조각을 철거했다. 양쪽 계단 발치부터 도로 앞까지 같은 옅은 석재 마당을 깔고, 중앙 보행 방향은 한 톤 밝은 판으로 표시했다. 도로 쪽 분홍빛은 얇은 경계 한 줄로만 남겼다.
- 화단을 마당 한복판에서 곡면 옹벽 쪽으로 당겼다. 렌더와 충돌은 같은 다각형을 쓰고, 중앙 안내 동선과 양쪽 계단 입구는 비워 뒀다. 포장 사이로 잔디 경사가 솟지 않도록 계단 아래 마당 안쪽의 낮은 둔덕만 평탄화했다. 기존 길찾기·계단 폭·발코니 확장 치수는 유지했다.
- 현장사진의 넓은 곡면 차양을 재현해, 전면 차양 상단과 기존 깊이는 유지하고 아랫면만 안쪽에서 내려왔다가 바깥 끝에서 올라오는 형태로 만들었다. 새 출입구나 이동 장벽은 추가하지 않았다.
