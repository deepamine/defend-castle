"""시안 비교 한 장: 지금 + 시안 3개, 제목 / 1막 플레이 / 1막 플레이 흑백, 아래에 팔레트.
python3 scripts/art-direction/compare.py <preview 폴더> <출력 png>
"""
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageOps

sys.path.insert(0, os.path.dirname(__file__))
SRC, OUT = sys.argv[1], sys.argv[2]
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f_h = ImageFont.truetype(FONT, 30, index=6)
f_s = ImageFont.truetype(FONT, 19, index=0)
f_r = ImageFont.truetype(FONT, 22, index=6)

COLS = [
    ('now', '지금', '밝은 버전 그대로', []),
    ('A', 'A 금빛 오후', '오른쪽 위 금빛, 청록 그림자, 수채 가슈',
     ['#3E7C7A', '#E8B96A', '#A4523A', '#24404A', '#F3D9B1', '#F1E6CF', '#2A2420', '#E2492F']),
    ('B', 'B 바다 안개', '회청 안개, 적만 진하게, 주황 신호등',
     ['#5D7480', '#C9D3D6', '#7F9C9F', '#2B3942', '#ECE7DC', '#9A5A3C', '#1E2529', '#F06A2A']),
    ('C', 'C 판화 여섯 잉크', '쪽빛, 크림, 감빛 판화. 코드 근사라 거칠다',
     ['#23305A', '#F2E8D0', '#DE5B34', '#8FA88A', '#D8A247', '#9CC3CF', '#9B4A3A', '#1B1B22']),
]
ROWS = [('title', '제목'), ('play', '1막 플레이'), ('gray', '1막 흑백 (명도 분리 확인)')]
CW, CH = 390, 844
G = 18
LW = 0
HEAD = 96
SW = 46
W = G + len(COLS) * (CW + G)
H = HEAD + len(ROWS) * (CH + 40 + G) + SW + G * 2

img = Image.new('RGB', (W, H), '#F4EFE6')
d = ImageDraw.Draw(img)
for ci, (k, name, sub, pal) in enumerate(COLS):
    x = G + ci * (CW + G)
    d.text((x, 16), name, font=f_h, fill='#1E1E1E')
    d.text((x, 58), sub, font=f_s, fill='#55504A')
    for ri, (rk, rname) in enumerate(ROWS):
        y = HEAD + ri * (CH + 40 + G)
        d.text((x, y + 6), rname, font=f_r, fill='#3A342E')
        src = 'play' if rk == 'gray' else rk
        im = Image.open(os.path.join(SRC, f'{k}-{src}.jpg')).convert('RGB').resize((CW, CH), Image.LANCZOS)
        if rk == 'gray':
            im = ImageOps.grayscale(im).convert('RGB')
        img.paste(im, (x, y + 40))
    y = HEAD + len(ROWS) * (CH + 40 + G)
    sw = CW // 8
    for i, c in enumerate(pal):
        d.rectangle([x + i * sw, y, x + (i + 1) * sw - 3, y + SW], fill=c)
img.save(OUT, optimize=True)
print(OUT, img.size)
