# UI 그림 조각 (art/flat/ui6/)

목록과 크기: `docs/art/ui-2026-12-15/asset-list.md`. 게임은 `art/flat/sprites/ui6-<이름>.webp` 를 쓴다(`src/style.css` 맨 위 --u-* 변수).

다시 만들기
```
python3 scripts/ui/ui6-clean.py      # src/ 의 받은 그림 -> 알파 정리, 자르기, 목록 크기
python3 scripts/ui/ui6-webp.py       # ui6/*.png -> sprites/ui6-*.webp
```
받은 그림은 `src/<이름>.png` 에 원본 크기로 넣는다. 아직 안 온 그림은 `scripts/ui/ui6-placeholders.py` 가 그린 임시 그림이다(이미 있는 파일은 덮지 않는다).

| 그림 | 지금 (2026-12-15 둘째 묶음 뒤) |
|---|---|
| panel, frame, bubble, row, pin, node-boss | 그림 담당이 그린 것 |
| btn-main | 그린 것 (btn-main 과 btn-main-alt 중 아래 먹 판이 또렷한 btn-main). btn-main-down, btn-main-off 는 여기서 만듦 |
| btn-tag | 그린 것. btn-tag-down 은 여기서 만듦 |
| tab-on, tab-off | tab-alt 에서 만듦 (키가 커서 탭 높이로 늘려도 모서리가 덜 일그러짐) |
| ribbon, hud, knob, icons6 | 그린 것 (icons6 은 칸을 찾아 128 칸 시트로 다시 놓음) |
| gauge, divider | gauge-divider-sheet 를 위아래로 잘라 만듦 |
| stamp-star, stamp-star-off, stamp-check, stamp-seal | stamps-sheet 를 넷으로 잘라 만듦 |
| node-open, node-locked, node-done | node-plain 을 색만 바꿔 만듦. node-boss-off 는 node-boss 에서 |
| btn-sq, btn-sq-down | panel 모서리를 잘라 만듦 |
| badges | 그린 것 (2026-12-15 셋째 묶음). 원판이 맞닿아 줄을 6으로 나누고 원으로 오려 160 칸 시트로 놓음. `badge-1` ~ `badge-12.webp` 를 덮는다 (옛 코발트 원본 art/flat/ui/badges.png 는 그대로 둠) |
| icons-extra | 그린 것. 두 단 도시락통(`ui6-ic-lunch`, 아이콘 이름 box 가 이것을 씀), 텔레비전(`ui6-ic-ad`), 봉투(`ui6-ic-share`), 하트 구급함(`ui6-ic-heal`, 아직 쓰는 곳 없음) |
