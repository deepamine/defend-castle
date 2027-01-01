# 글꼴

| 파일 | 글꼴 | 쓰는 곳 | 출처 | 라이선스 |
|---|---|---|---|---|
| song-myung.woff2 | 송명 Song Myung | HUD, 버튼, 본문 | https://github.com/google/fonts/tree/main/ofl/songmyung | SIL OFL 1.1 (OFL-songmyung.txt) |
| black-and-white-picture.woff2 | Black And White Picture | 웨이브, 보스, 클리어 같은 큰 제목 | https://github.com/google/fonts/tree/main/ofl/blackandwhitepicture | SIL OFL 1.1 (OFL-blackandwhitepicture.txt) |
| hahmlet.woff2 | 함렛 Hahmlet | 글꼴 비교 페이지(fonts.html)만 | https://github.com/google/fonts/tree/main/ofl/hahmlet | SIL OFL 1.1 (OFL-hahmlet.txt) |

원본 TTF에서 KS X 1001 한글 2350자, ASCII, 게임 글(src/content/texts.ko.json)에 나오는 글자만 남겨 woff2로 줄였다.
글 편집기에서 이 범위 밖의 글자를 쓰면 그 글자만 기기 기본 명조로 나온다. 다시 만들 때:

```
pyftsubset SongMyung-Regular.ttf --text-file=chars.txt --flavor=woff2 --layout-features='*' --output-file=song-myung.woff2
```
