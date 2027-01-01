# 전투 효과음 10종의 파일 후보와 합성안

2026-12-31 기준. [효과 초안](sfx-vfx-draft.md)의 잡기와 던지기는 현재 src/audio.ts의 Web Audio 합성을 유지하는 편이 좋다. 입력 직후에 소리가 나야 하고 속도에 따라 길이와 높이를 바꾸기 쉽다. 나무, 돌, 종처럼 재질이 중요한 세 효과부터 파일과 비교 청취할 것을 권한다.

## 이용 조건과 읽는 법

20개 모두 [Mixkit Sound Effects Free License](https://mixkit.co/license/) 적용 후보이며 [공식 안내](https://mixkit.co/free-sound-effects/)에 따르면 상업 프로젝트에서 무료로 쓸 수 있고 저작자 표기는 선택이다. CC0 후보는 이번 조사에서 개별 형식과 길이까지 확인하지 못했다. 표의 파일은 CC0가 아니다. 사용 전 게임에 포함하는 방식과 원본 재배포 제한을 [약관](https://mixkit.co/terms/)에서 다시 확인한다.

링크는 원본 제목을 찾을 수 있는 목록이다. 괄호 안은 항목 번호, 다운로드 안내 HTML에 표시된 원본 확장자, 목록에 표시된 초 단위 길이다. 파일을 받거나 듣지 않았다. 아래 편집과 합성 제안은 제목과 길이를 바탕으로 정한 청취 시험안이다.

|효과|후보 1|후보 2|라이선스와 표기 조건|합성안 한 줄|추천|
|---|---|---|---|---|---|
|잡기|[Bag of coins touch](https://mixkit.co/free-sound-effects/thud/) (3187 WAV 1초)|[Swirling whoosh](https://mixkit.co/free-sound-effects/whoosh/) (1493 WAV 2초)|Mixkit Sound Effects Free License, 표기 선택|대역 통과 잡음을 70ms 안에 감쇠시킨다.|합성 유지|
|던지기|[Cinematic wind swoosh](https://mixkit.co/free-sound-effects/wind/) (1471 WAV 1초)|[Fast sword whoosh](https://mixkit.co/free-sound-effects/wind/) (2792 WAV 1초)|Mixkit Sound Effects Free License, 표기 선택|150ms 잡음의 필터 중심 주파수를 손의 속도에 맞춰 올린다.|합성 유지|
|낙하 피해|[Falling hit on gravel](https://mixkit.co/free-sound-effects/thud/) (756 WAV 1초)|[Falling hit](https://mixkit.co/free-sound-effects/thud/) (757 WAV 1초)|Mixkit Sound Effects Free License, 표기 선택|저역 잡음에 큰 피해일 때만 90Hz에서 내려가는 정현파를 더한다.|후보 1의 흙 질감 확인|
|화면 밖 비행|[Breeze through the trees](https://mixkit.co/free-sound-effects/wind/) (2427 WAV 14초)|[Winter wind loop](https://mixkit.co/free-sound-effects/wind/) (1175 WAV 13초)|Mixkit Sound Effects Free License, 표기 선택|거리로 잡음의 음량과 고역을 함께 줄였다가 복원할 수 있다.|합성 우선|
|공중 충돌|[Tree branch brake](https://mixkit.co/free-sound-effects/wood/) (2943 WAV 1초)|[Wood plank dominoes fall](https://mixkit.co/free-sound-effects/wood/) (3136 WAV 2초)|Mixkit Sound Effects Free License, 표기 선택|서로 다른 공명 필터 두 개로 짧은 잡음을 울리고 충돌 위치로 좌우 음량을 조절한다.|후보 2의 첫 타격과 합성 비교|
|최면|[Fairy glitter](https://mixkit.co/free-sound-effects/magic/) (867 WAV 2초)|[Magic sparkle touch](https://mixkit.co/free-sound-effects/magic/) (3083 WAV 2초)|Mixkit Sound Effects Free License, 표기 선택|정현파 두 개를 약간 어긋나게 겹치고 음높이와 음량을 동시에 낮춘다.|합성 우선|
|탑 공격|[Game gun shot](https://mixkit.co/free-sound-effects/gun/) (1662 MP3 1초)|[Short laser gun shot](https://mixkit.co/free-sound-effects/gun/) (1670 WAV 1초)|Mixkit Sound Effects Free License, 표기 선택|궁수에 짧은 삼각파, 마법사에 높은 정현파, 포수에 저역 잡음을 써서 구별한다.|합성 우선|
|성 피해|[Stones and rocks falling](https://mixkit.co/free-sound-effects/rock/) (400 WAV 4초)|[Stone debris falling](https://mixkit.co/free-sound-effects/rock/) (403 WAV 7초)|Mixkit Sound Effects Free License, 표기 선택|저역 충격 뒤에 작은 잡음 몇 번을 불규칙하게 넣는다.|두 후보의 첫 충격과 합성 비교, 300ms 재발음 제한|
|웨이브 시작|[Cinematic trailer apocalypse horn](https://mixkit.co/free-sound-effects/horn/) (724 WAV 17초)|[Suspense alien horns](https://mixkit.co/free-sound-effects/horn/) (714 WAV 7초)|Mixkit Sound Effects Free License, 표기 선택|톱니파의 고역을 줄이고 천천히 음량을 올려 먼 뿔피리를 표현한다.|합성 우선|
|웨이브 끝|[Service bell](https://mixkit.co/free-sound-effects/bell/) (931 WAV 1초)|[Cinematic church bell hit](https://mixkit.co/free-sound-effects/bell/) (619 WAV 7초)|Mixkit Sound Effects Free License, 표기 선택|정수배에서 벗어난 정현파를 겹치고 높은 성분부터 빠르게 줄인다.|후보 1과 후보 2의 짧은 잔향 비교|

## 적용 전 비교

같은 음량으로 맞춘 뒤 첫 입력부터 들리기까지의 지연, 연속 충돌 때 잡기와 성 피해의 구별, 음소거 후 재개를 비교한다. 파일은 전송량과 디코딩 메모리가 늘어난다. 특히 긴 바람과 뿔피리는 원본 길이로 미리 읽지 않는다. 합성은 추가 전송이 없지만 동시 발음 수가 늘면 연산량이 커진다. 두 방식 모두 기존 음량 제어를 거치고 탑 공격의 우선순위를 낮춘다.
