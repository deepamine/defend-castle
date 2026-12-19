# 대만 출시와 연령 등급 정리

작성 2026-12-20 밤. 웹 자료 조사 결과이며 법률 자문이 아니다. 제출 전에 각 공식 페이지에서 다시 확인한다.

## 1. 대만 게임 등급(遊戲軟體分級)
- 근거: 대만 遊戲軟體分級管理辦法(Game Software Rating Regulations, 2006년부터, 지금은 디지털발전부 소관). 대만에 내는 게임은 출시 전에 등급 정보를 표시해야 한다.
- 등급 다섯 단계: 普遍級(0+), 保護級(6+), 輔導級12(12+), 輔導級15(15+), 限制級(18+).
- 심사 기구: 台灣數位遊戲自律委員會(DGSC, gamerating.org.tw). 2023년 IARC에 참여했고 2024년부터 IARC로 등급을 낸다. 그래서 구글 플레이의 IARC 설문을 채우면 대만 등급도 함께 나온다.
- 게시자 의무: 등급과 내용 표시를 정부(또는 DGSC) 사이트에 등록하는 것은 게시자 책임이라고 Microsoft 안내가 적고 있다. 디지털 게임도 IARC 등급을 받은 뒤 DGSC에 등록해야 한다고 한다. 구글 플레이에서도 같은 의무가 있는지는 DGSC에 확인이 필요하다(밤새 찾은 자료로는 구글 플레이 전용 대만 안내를 찾지 못함).
- 스토어 소개글 표시: 대만 소개글에 등급(예: 普遍級)을 적어 두는 것이 안전하다. store-listing.md 번체 소개글 끝에 자리를 만들어 두었다.

### 이 게임의 예상 등급
- 내용: 사람이 아닌 기계(기체)를 쓰러뜨림, 피와 신체 훼손 없음, 말과 성적 내용 없음, 도박 없음. 슬롯 레버는 돈을 걸지 않고 실제 돈과 바꿀 수 없는 게임 안 보상 뽑기.
- 예상: IARC 기준 3+ 또는 7+(만화풍 폭력), 대만 普遍級 또는 保護級. 슬롯 모양이 도박 연출로 읽힐 수 있으니 설문에서 모의 도박(simulated gambling) 항목은 정직하게 답한다. 실제 돈이 오가지 않으므로 아니오가 맞을 가능성이 크지만, 슬롯 모양 자체를 모의 도박으로 보는 기준이 있으면 등급이 오를 수 있다. 등급이 오르면 슬롯 그림을 레버 상자 모양으로 바꾸는 선택지가 있다.

## 2. 구글 플레이 IARC
- Play Console의 콘텐츠 등급 설문을 채우면 IARC가 나라별 등급(ESRB, PEGI, USK, ClassInd, GRAC, 대만 등)을 자동으로 붙인다.
- 같이 채울 것: 타깃 연령(13세 미만 포함 여부. 어린이를 주 대상으로 하지 않는 일반 게임으로 둘 것을 권함. 어린이 대상이면 가족 정책 추가 요건), 데이터 보안 양식(수집 없음), 광고 포함 여부(없음), 앱 접근 권한(진동만).

## 3. 애플 연령 등급
- 애플은 2025년에 등급 체계를 4+, 9+, 13+, 16+, 18+로 바꿨다. 등급은 나라별로 다를 수 있다. 새 설문에 답하지 않으면 업데이트 제출이 막힐 수 있다(기한 2026-01-31은 지남).
- 2026-11-16부터 App Store Connect에 새 내용 표시 항목이 추가된다고 공지했다.
- 예상: 만화풍 또는 판타지 폭력 드물게/약하게 → 9+ 정도. 모의 도박 항목 답에 따라 달라짐.
- 대만 전용 애플 요건은 이번 조사에서 찾지 못했다. App Store Connect의 대만 지역 등급 화면에서 확인할 것.

## 4. 대만 스토어 요구 사항 체크리스트
- [ ] 번체 중국어 이름, 부제, 설명, 키워드, 스크린샷(docs/release/screenshots/zh_TW)
- [ ] 등급 표시(IARC 결과의 대만 등급)와 필요하면 DGSC 등록
- [ ] 개인정보처리방침 번체판 링크(privacy-policy.md에 번체 포함)
- [ ] 가격 NT$ 확인(pricing-and-paid-app.md)
- [ ] 세금: 구글은 대만 5% 영업세를 대신 받음, 원천징수 가능성은 세무사 확인
- [ ] 고객 문의 메일 주소(스토어 필수)
- [ ] 번체 번역 사람 검수(translation-review-zh_TW.md 목록)

## 출처
- https://en.wikipedia.org/wiki/Game_Software_Rating_Regulations
- https://learn.microsoft.com/en-us/gaming/game-publishing/concepts/age-ratings-guidance
- https://globalratings.com/milestones/
- https://law.moda.gov.tw/EngLawContent.aspx?lan=E&id=34
- https://developer.apple.com/news/?id=ks775ehf
- https://developer.apple.com/help/app-store-connect/reference/age-ratings
- https://www.pocketgamer.biz/apple-overhauls-app-store-age-ratings-with-new-categories
