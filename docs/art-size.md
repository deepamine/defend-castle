# 그림 원본 크기 메모 (2026-12-14)

결정할 사람: 노아. 이 메모는 선택지만 정리한다. 그림은 하나도 지우지 않았고 git 설정도 바꾸지 않았다.

## 지금 상태

- `art/` 폴더 223MB (작업 폴더 기준). 그중 `art/bluebird-paint/` 199MB.
- `.git` 439MB. 거의 다 PNG다 (히스토리 안 PNG 295개, 418MB). PNG는 이미 압축된 파일이라 git이 더 줄이지 못한다.
- 그림 말고 스크린샷도 크다: `docs/screenshots/` 64MB, `docs/qa/shots-final/` 64MB, `docs/qa/shots-2026-12-14/` 38MB. 히스토리로 보면 스크린샷이 210MB쯤으로 그림 원본과 비슷하다 (shots-final 은 두 번 찍어 두 번 들어갔다).
- `art/ai-style/` (8.7MB)은 아직 커밋하지 않은 폴더다.

## 빌드에 들어가는 것

- 게임은 `src/sprites.ts` 의 `import.meta.glob('../art/bluebird-paint/sprites/*.webp')` 로 **WebP만** 가져온다.
- `npm run build` 결과 `dist/` 8.4MB, 파일 196개, PNG 0개 (2026-12-14 05시 확인). 가장 큰 파일은 지도 그림 WebP 3장(각 300KB 안팎)과 글꼴.
- 휴대폰 여러 파일 빌드(`defend-castle-phone/multi/`)도 같은 WebP만 쓴다.
- PNG 원본은 `scripts/slice-sprites.py` 가 잘라 WebP로 만들 때만 쓴다. 게임을 돌리는 데는 필요 없다.

## 가장 큰 원본 폴더 (작업 폴더 기준)

| 폴더 | 크기 | 무엇 |
|---|---|---|
| art/bluebird-paint/bright/ | 102MB | 밝은 버전 원본 전체 (아래 줄이 그 안) |
| bright/poses | 20MB | 기체 걷기, 일꾼 쏘는 동작 |
| bright/ui | 18MB | 종이 판, 버튼, 배지 |
| bright/cards | 18MB | 카드 그림 |
| bright/story, powers, boosters, screens | 각 6~7MB | 이야기 장면, 파워업, 부스터, 제목과 결과 화면 |
| art/bluebird-paint/ui | 17MB | 밝은 버전 전의 UI 원본 |
| art/bluebird-paint/cards | 17MB | 밝은 버전 전의 카드 원본 |
| art/bluebird/ | 15MB | 픽셀아트 원본 (지금 게임에서 안 씀) |
| art/bluebird-paint/poses | 12MB | 밝은 버전 전의 동작 원본 |
| art/bluebird-paint/sprites | 7MB | **실제로 게임에 들어가는 WebP** |

밝은 버전 전의 원본(ui, cards, poses, powers, boosters, screens, 합쳐 약 65MB)과 픽셀아트 원본은 지금 빌드에 쓰이지 않는다. 지우지 말고 보관만 하면 된다.

## 선택지

1. **그대로 둔다.** GitHub 한 파일 한도(100MB)와 경고(50MB)에 걸리는 파일은 없다. 레포 전체가 1GB를 넘기 전에는 당장 문제는 없다. 다만 clone 이 느리고, 그림을 다시 뽑을 때마다 수십 MB씩 늘어난다.
2. **Git LFS 로 PNG 를 옮긴다.** `*.png` 를 LFS 로 추적하면 앞으로 넣는 PNG 는 가벼운 포인터만 레포에 남는다. 이미 히스토리에 있는 PNG 까지 줄이려면 `git lfs migrate import` 로 히스토리를 다시 써야 해서, 열려 있는 PR(#2~#7)과 다른 PC의 clone 을 모두 맞춰야 한다. 무료 계정은 LFS 저장 1GB, 월 전송 1GB 한도가 있다. 이 PC에는 git-lfs 가 설치돼 있지 않다.
3. **원본을 레포 밖 저장소로 옮긴다.** PNG 원본과 스크린샷을 Google Drive나 별도 저장소(예: defend-castle-art)에 두고, 레포에는 게임에 들어가는 WebP 와 자르기 스크립트, 원본 위치를 적은 README 만 둔다. 레포가 가장 가벼워지지만 원본을 고칠 때 한 단계가 늘어난다. 히스토리에서 빼려면 2번처럼 히스토리를 다시 써야 한다.
4. **스크린샷만 먼저 줄인다.** 점검용 스크린샷을 WebP나 JPEG(화질 80)로 바꾸면 210MB가 30MB 안팎으로 준다. 히스토리는 그대로 두고 앞으로 찍는 것부터 적용할 수 있어 가장 손이 덜 간다.

추천: 지금은 4번만 하고, PR 을 다 머지한 뒤 한 번에 2번이나 3번을 정한다. 히스토리를 다시 쓰는 일은 열린 PR 이 없을 때 해야 덜 꼬인다.
