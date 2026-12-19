# 노아가 직접 해야 할 일

작성 2026-12-20. 밤새 작업에서는 계정 만들기, 결제, 외부 제출, push를 하지 않았다.

## 꼭 해야 하는 것 (순서대로)
1. 최종 게임 이름 고르기(아래 후보). 정해지면 project.godot의 config/name, export_presets.cfg의 package/name, i18n/strings.csv의 TITLE 네 언어를 바꾼다.
2. 번들 ID(패키지 이름) 정하기. 지금은 자리표시 `com.placeholder.bluebirdisles`. 한 번 올리면 못 바꾼다. 예: `com.<노아 도메인 또는 스튜디오>.<게임이름>`. export_presets.cfg의 Android 두 개와 iOS 하나를 함께 바꾼다.
3. 개발자 계정
   - 구글 Play Console(1회 25달러), 판매자 계정 연결(유료 앱 필수), 세금 정보, 은행 계좌.
   - Apple Developer Program(연 99달러), Paid Apps Agreement 동의, 세금 양식(W-8BEN 등), 은행 계좌. 사업자로 내면 D-U-N-S 번호.
4. 릴리스 서명 키(안드로이드)
   - 만들기: `keytool -genkeypair -v -keystore release.keystore -alias bluebird -keyalg RSA -keysize 2048 -validity 10000`
   - 키 파일과 비밀번호는 레포에 넣지 않는다(.gitignore에 *.keystore 있음). 두 곳 이상에 백업. 잃어버리면 같은 앱으로 업데이트를 못 낸다(구글 Play 앱 서명을 켜면 업로드 키만 관리).
   - 편집기 설정의 export/android/release_keystore에 경로, 또는 환경 변수 GODOT_ANDROID_KEYSTORE_RELEASE_PATH, _USER, _PASSWORD.
5. iOS 빌드: 이 노트북에는 Xcode가 없어 iOS는 내보내기 설정만 해 두었다. Xcode 설치 후 `Godot --headless --export-debug iOS`로 Xcode 프로젝트를 만들고, Xcode에서 팀(Team ID)을 넣고 서명해 실기기와 시뮬레이터에서 확인.
6. AAB 빌드: 구글 플레이는 AAB만 받는다. Godot에서 프로젝트 > Android 빌드 템플릿 설치 후 "Android AAB" 프리셋으로 내보낸다(그레이들이 인터넷에서 받을 것이 있어 처음 한 번 오래 걸림). 밤새 시도 결과는 night-godot.md 5단계 참고.
7. 개인정보처리방침 웹 주소 만들기(privacy-policy.md를 웹에 게시). 연락용 이메일.
8. 등급 설문(구글 IARC, 애플 연령 등급). taiwan-and-ratings.md 참고.
9. 가격 확정(pricing-and-paid-app.md). 출시 할인 여부.
10. 휴대폰에서 직접 해 보기: 손맛, 글자 크기, 노치 화면, 소리 크기, 진동 세기. 봇은 벽을 활용하지 못하니 사람 난이도는 다르게 느껴질 수 있다.
11. 번체 번역 대만 원어민 검수(translation-review-zh_TW.md 목록), 일본어 원어민 검수.

## 게임 이름 후보
### 영어
| 후보 | 뜻 | 이유 |
|---|---|---|
| Bluebird Isles | 파랑새 섬들 | 지금 가제. 파랑새(희망, 집으로)와 섬 진행이 한 번에 읽힌다 |
| Wallbreak Isles | 벽에 부딪히는 섬들 | 벽치기 핵심 손맛을 이름에 넣음. 비슷한 장르 속에서 구별됨 |
| Last Ferry Home | 집으로 가는 마지막 배 | 이야기 끝(배를 타고 파란집으로)을 제목으로. 감성 쪽 |
| Isle Lever | 섬과 레버 | 슬롯 레버를 앞세운 짧은 이름. 검색 중복 확인 필요 |
| Seoul Drift | 서울 군도를 떠돎 | 지역색이 분명. 해외에서 서울 배경을 장점으로 |

### 번체 중국어(대만)
| 후보 | 뜻 | 이유 |
|---|---|---|
| 青鳥群島 | 파랑새 군도 | 지금 가제의 직역. 짧고 읽기 쉬움 |
| 撞牆求生 | 벽에 부딪혀 살아남기 | 대만에서 撞牆은 일상어라 친숙하고 핵심 규칙이 바로 보임 |
| 回家的島 | 집으로 가는 섬 | 따뜻한 느낌, 이야기 강조 |
| 首爾群島生存戰 | 서울 군도 생존전 | 장르(생존)와 배경을 그대로 알림. 검색 노출에 유리 |

### 확인할 것
- 각 스토어에서 같은 이름 검색, 상표 검색(미국 USPTO, 대만 TIPO, 한국 KIPRIS).
- 이름 길이: 앱 스토어 30자, 구글 플레이 30자.
