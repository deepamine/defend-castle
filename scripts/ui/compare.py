"""전후 비교 한 장: docs/qa/shots-ui/compare.jpg (위 줄 전, 아래 줄 후). 라벨 글씨는 본문 글씨(src/fonts 의 woff2 는 PIL 이 못 읽어 원본 TTF 경로를 넘긴다)
python3 scripts/ui/compare.py <IBMPlexSansKR-Bold.ttf 경로> [3]   (3 이면 셋째 묶음 compare3.jpg 만)
"""
import sys
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype(sys.argv[1], 30); FS = ImageFont.truetype(sys.argv[1], 22)
D = 'docs/qa/shots-ui/'
def sheet(names, out, title, a='before', b='after'):
    w, h = 390, 844; gap = 14; top = 70; lab = 40
    img = Image.new('RGB', (len(names) * (w + gap) + gap + 60, top + 2 * (h + lab) + gap), (226, 214, 184))
    d = ImageDraw.Draw(img)
    d.text((gap, 18), title, font=F, fill=(38, 48, 42))
    for r, (k, rowname) in enumerate(((a, '전'), (b, '후'))):
        y = top + r * (h + lab)
        d.text((gap, y + h // 2), rowname, font=F, fill=(38, 48, 42))
        for i, (n, label) in enumerate(names):
            x = 60 + gap + i * (w + gap)
            im = Image.open(f'{D}{k}/{n}.jpg').convert('RGB').resize((w, h))
            img.paste(im, (x, y + lab - 4))
            if r == 0: d.text((x, y + 4), label, font=FS, fill=(38, 48, 42))
            d.rectangle((x - 1, y + lab - 5, x + w, y + lab + h - 4), outline=(38, 48, 42), width=2)
    img.save(D + out, quality=84)
if len(sys.argv) < 3:
  sheet([('01-title', '타이틀'), ('02-map', '지도'), ('04-battle', '전투'), ('06-result', '결과'), ('07-shop', '상점'), ('08-tree', '기술 나무')], 'compare.jpg', '블루버드 UI 전후 (390x844): 타이틀, 지도, 전투, 결과, 상점, 기술 나무')
if len(sys.argv) < 3: sheet([('03-stage', '스테이지 창'), ('05-cards', '카드 고르기'), ('09-achievements', '업적'), ('10-settings', '설정'), ('11-login', '출석'), ('12-tutorial', '튜토리얼 안내')], 'compare-more.jpg', '블루버드 UI 전후 (390x844): 스테이지 창, 카드, 업적, 설정, 출석, 안내')
if len(sys.argv) < 3:
  sheet([('01-title', '타이틀'), ('02-map', '지도'), ('04-battle', '전투'), ('06-result', '결과'), ('07-shop', '상점'), ('10-settings', '설정')], 'compare2.jpg', '블루버드 UI 둘째 묶음 전후 (390x844): 영어 제목, 그린 버튼과 탭과 도장과 아이콘, 결과 버튼 한 줄', 'after', 'after2')
if len(sys.argv) > 2 and sys.argv[2] == '3':
    sheet([('09-achievements', '업적'), ('06-result', '결과'), ('02-map', '지도'), ('07-shop', '상점'), ('11-login', '출석'), ('13-over', '패배'), ('18-hearts', '도시락'), ('14-revive', '부활')],
          'compare3.jpg', '블루버드 UI 셋째 묶음 전후 (390x844): 그린 배지, 도시락과 광고와 공유 아이콘, 새로 열린 칸', 'before3', 'after3')
