# UI 그림 조각 (art/flat/ui6/)

목록과 크기: `docs/art/ui-2026-12-15/asset-list.md`. 게임은 `art/flat/sprites/ui6-<이름>.webp` 를 쓴다(`src/style.css` 맨 위 --u-* 변수).

다시 만들기
```
python3 scripts/ui/ui6-clean.py      # src/ 의 받은 그림 -> 알파 정리, 자르기, 목록 크기
python3 scripts/ui/ui6-webp.py       # ui6/*.png -> sprites/ui6-*.webp
```
받은 그림은 `src/<이름>.png` 에 원본 크기로 넣는다. 아직 안 온 그림은 `scripts/ui/ui6-placeholders.py` 가 그린 임시 그림이다(이미 있는 파일은 덮지 않는다).

| 그림 | 지금 (2026-12-15) |
|---|---|
| panel, frame, bubble, row, pin, node-boss | 그림 담당이 그린 것 (src/ 원본) |
| node-open, node-locked, node-done, node-boss-off | node-boss 에서 깃발을 지우고 색을 바꿔 만든 것 |
| btn-sq, btn-sq-down | panel 모서리를 잘라 만든 것 |
| btn-main(-down, -off), btn-tag(-down), tab-on, tab-off, ribbon, hud, gauge, divider, knob, stamp-* | 임시 그림 (코드로 그린 손 떨림 선) |
| icons6, badges | 아직 없음. 아이콘은 art/flat/ui/icons 와 색을 줄인 SVG, 배지는 CSS로 색을 눌러 씀 |
