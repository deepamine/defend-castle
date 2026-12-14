"""UI 조각 임시 그림(손 떨림 먹 선). 진짜 그림이 오기 전 자리 잡기용. 이름과 크기는 docs/art/ui-2026-12-15/asset-list.md
python3 scripts/ui/ui6-placeholders.py  -> art/flat/ui6/*.png (이미 있는 그림은 덮지 않는다, --force 로 덮음)
"""
import os, sys, math, random
from PIL import Image, ImageDraw
OUT = 'art/flat/ui6/'; os.makedirs(OUT, exist_ok=True)
FORCE = '--force' in sys.argv
INK = (38, 48, 42, 255); INK2 = (91, 90, 76, 255); PAPER = (239, 230, 208, 255); PAPER2 = (226, 214, 184, 255)
OLIVE = (107, 111, 74, 255); STEEL = (138, 143, 134, 255); VERM = (216, 72, 46, 255); VERMD = (168, 54, 31, 255)
S = 2  # 그리고 나서 반으로 줄여 선을 부드럽게
def new(w, h): return Image.new('RGBA', (w * S, h * S), (0, 0, 0, 0))
def wob(pts, rnd, amp=1.2, step=14):
    out = []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / step))
        for i in range(n):
            t = i / n
            out.append((x0 + (x1 - x0) * t + rnd.uniform(-amp, amp), y0 + (y1 - y0) * t + rnd.uniform(-amp, amp)))
    out.append(pts[-1]); return out
def sc(pts): return [(x * S, y * S) for x, y in pts]
def poly(d, pts, fill=None, line=None, w=3, rnd=None, amp=0.8):
    rnd = rnd or random.Random(len(pts))
    if fill: d.polygon(sc(pts), fill=fill)
    if line:
        p = wob(pts + [pts[0]], rnd, amp)
        d.line(sc(p), fill=line, width=int(w * S), joint='curve')
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def save(img, name):
    p = OUT + name + '.png'
    if os.path.exists(p) and not FORCE: print('keep', p); return
    img = img.resize((img.width // S, img.height // S), Image.LANCZOS); img.save(p); print('made', p, img.size)
def rivet(d, x, y, r=5):
    d.ellipse(sc([(x - r, y - r), (x + r, y + r)]), fill=STEEL, outline=INK, width=2 * S)
R = random.Random(7)

# 판: 종이, 바깥 굵은 먹 선, 안쪽 가는 선, 모서리 리벳, 오른쪽 아래 어긋난 먹 판
im = new(512, 512); d = ImageDraw.Draw(im)
poly(d, rect(8, 8, 510, 510), fill=INK)
poly(d, rect(2, 2, 504, 504), fill=PAPER, line=INK, w=4, rnd=R)
poly(d, rect(14, 14, 492, 492), line=INK, w=1.5, rnd=R, amp=0.6)
for x, y in ((26, 26), (480, 26), (26, 480), (480, 480)): rivet(d, x, y, 5)
save(im, 'panel')

# 목록 줄: 종이 띠, 위아래 먹 선, 왼쪽 세로 먹 선
im = new(384, 128); d = ImageDraw.Draw(im)
poly(d, rect(0, 2, 383, 124), fill=PAPER)
d.line(sc(wob([(0, 3), (384, 3)], R)), fill=INK, width=3 * S); d.line(sc(wob([(0, 124), (384, 124)], R)), fill=INK, width=3 * S)
d.line(sc(wob([(2, 3), (2, 124)], R)), fill=INK, width=3 * S); d.line(sc(wob([(381, 3), (381, 124)], R)), fill=INK, width=3 * S)
d.line(sc(wob([(12, 10), (12, 117)], R, 0.5)), fill=INK2, width=1 * S)
save(im, 'row')

# 그림 액자: 먹 선, 모서리 종이 꽂이 (가운데 비움)
im = new(320, 240); d = ImageDraw.Draw(im)
poly(d, rect(2, 2, 317, 237), line=INK, w=3, rnd=R)
for (x, y, sx, sy) in ((0, 0, 1, 1), (320, 0, -1, 1), (0, 240, 1, -1), (320, 240, -1, -1)):
    poly(d, [(x, y), (x + 22 * sx, y), (x, y + 22 * sy)], fill=PAPER, line=INK, w=2, rnd=R)
save(im, 'frame')

# 말풍선: 종이, 먹 선, 왼쪽 위 꼬리
im = new(480, 200); d = ImageDraw.Draw(im)
poly(d, rect(14, 12, 478, 198), fill=INK)
pts = [(10, 6), (474, 6), (474, 192), (10, 192), (10, 30), (0, 2), (24, 6)]
poly(d, pts, fill=PAPER, line=INK, w=3, rnd=R)
save(im, 'bubble')

# 리본: 먹 천 띠, 양 끝 제비 꼬리, 접힌 그늘
im = new(640, 112); d = ImageDraw.Draw(im)
poly(d, [(0, 22), (60, 22), (60, 100), (0, 100), (22, 61)], fill=INK2, line=INK, w=2, rnd=R)
poly(d, [(640, 22), (580, 22), (580, 100), (640, 100), (618, 61)], fill=INK2, line=INK, w=2, rnd=R)
poly(d, rect(36, 8, 604, 88), fill=INK, line=INK, w=2, rnd=R)
poly(d, [(36, 88), (60, 88), (60, 100)], fill=(20, 26, 22, 255))
poly(d, [(604, 88), (580, 88), (580, 100)], fill=(20, 26, 22, 255))
d.line(sc(wob([(44, 16), (596, 16)], R, 0.5)), fill=INK2, width=1 * S)
save(im, 'ribbon')

# HUD 띠: 올리브 철판, 양 끝 볼트, 아래 먹 선
im = new(900, 128); d = ImageDraw.Draw(im)
poly(d, rect(0, 0, 899, 120), fill=OLIVE)
d.line(sc(wob([(0, 121), (900, 121)], R)), fill=INK, width=6 * S)
d.line(sc(wob([(0, 6), (900, 6)], R, 0.5)), fill=(130, 134, 94, 255), width=2 * S)
for x in (22, 878):
    for y in (32, 90): rivet(d, x, y, 6)
save(im, 'hud')

# 체력 막대 틀: 먹 선 상자 (눈금은 코드)
im = new(600, 56); d = ImageDraw.Draw(im)
poly(d, rect(3, 3, 596, 52), line=INK, w=4, rnd=R, amp=0.5)
save(im, 'gauge')

# 나눔 줄: 붓 가로줄
im = new(640, 24); d = ImageDraw.Draw(im)
for i in range(60):
    x0 = 8 + i * 10.4; t = i / 59; w = 1 + 3.2 * math.sin(math.pi * t) ** 0.6
    d.line(sc([(x0, 12 + R.uniform(-0.8, 0.8)), (x0 + 11, 12 + R.uniform(-0.8, 0.8))]), fill=INK, width=max(1, int(w * S)))
save(im, 'divider')

# 주요 버튼: 주홍 철판 명판, 양 끝 리벳, 아래 어긋난 먹 판
def btn_main(name, fill, line, down=False, off=False):
    im = new(480, 128); d = ImageDraw.Draw(im); r = random.Random(3)
    dy = 6 if down else 0
    if not down: poly(d, rect(6, 12, 478, 126), fill=line)
    poly(d, rect(2, 2 + dy, 474, 116 + dy), fill=fill, line=line, w=4, rnd=r)
    if not off:
        poly(d, rect(12, 12 + dy, 464, 106 + dy), line=(255, 220, 200, 90) if fill == VERM else (0, 0, 0, 0), w=1, rnd=r, amp=0.4)
    for x in (30, 446): rivet(d, x, 59 + dy, 6)
    save(im, name)
btn_main('btn-main', VERM, INK)
btn_main('btn-main-down', VERMD, INK, down=True)
btn_main('btn-main-off', PAPER2, INK2, off=True)

# 보조 버튼: 종이 꼬리표, 왼쪽 비스듬, 끈 구멍
def btn_tag(name, down=False):
    im = new(360, 112); d = ImageDraw.Draw(im); r = random.Random(5)
    dy = 5 if down else 0
    shape = lambda o: [(24, 2 + o), (356, 2 + o), (356, 104 + o), (24, 104 + o), (2, 80 + o), (2, 26 + o)]
    if not down: poly(d, [(x + 3, y + 5) for x, y in shape(0)], fill=INK)
    poly(d, shape(dy), fill=PAPER, line=INK, w=3, rnd=r)
    d.ellipse(sc([(22, 45 + dy), (38, 61 + dy)]), fill=(0, 0, 0, 0), outline=INK, width=3 * S)
    d.ellipse(sc([(25, 48 + dy), (35, 58 + dy)]), fill=INK2)
    save(im, name)
btn_tag('btn-tag'); btn_tag('btn-tag-down', True)

# 정사각 아이콘 버튼: 종이 타일
def btn_sq(name, down=False):
    im = new(144, 144); d = ImageDraw.Draw(im); r = random.Random(9)
    dy = 6 if down else 0
    if not down: poly(d, rect(6, 10, 142, 142), fill=INK)
    poly(d, rect(2, 2 + dy, 136, 134 + dy), fill=PAPER, line=INK, w=3.5, rnd=r)
    save(im, name)
btn_sq('btn-sq'); btn_sq('btn-sq-down', True)

# 탭: 견출지
def tab(name, on):
    im = new(240, 96); d = ImageDraw.Draw(im); r = random.Random(11)
    pts = [(2, 95), (2, 22), (22, 2), (218, 2), (238, 22), (238, 95)]
    d.polygon(sc(pts), fill=PAPER if on else PAPER2)
    d.line(sc(wob(pts, r, 0.8)), fill=INK, width=3 * S, joint='curve')
    if not on: d.line(sc([(0, 93), (240, 93)]), fill=INK, width=3 * S)
    save(im, name)
tab('tab-on', True); tab('tab-off', False)

# 손잡이: 일자 나사 머리
im = new(96, 96); d = ImageDraw.Draw(im)
d.ellipse(sc([(6, 10), (94, 94)]), fill=INK)
d.ellipse(sc([(4, 4), (88, 88)]), fill=STEEL, outline=INK, width=4 * S)
d.line(sc([(26, 62), (66, 30)]), fill=INK, width=7 * S)
save(im, 'knob')

# 지도 말뚝: 육각 너트 머리와 짧은 기둥
def hexagon(cx, cy, rr): return [(cx + rr * math.cos(math.pi / 6 + k * math.pi / 3), cy + rr * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)]
def node(name, size, fill, line, flag=False, mark=False):
    im = new(size, size); d = ImageDraw.Draw(im); r = random.Random(size)
    u = size / 160; cx, cy, rr = size / 2, 70 * u, 56 * u
    poly(d, rect(cx - 7 * u, cy + 30 * u, cx + 7 * u, size - 4), fill=line)
    poly(d, [(x + 3 * u, y + 5 * u) for x, y in hexagon(cx, cy, rr)], fill=INK)
    poly(d, hexagon(cx, cy, rr), fill=fill, line=line, w=3.5 * u, rnd=r)
    poly(d, hexagon(cx, cy, rr * 0.78), line=line, w=1.2 * u, rnd=r, amp=0.5)
    if mark:
        mx, my = cx + 36 * u, cy + 34 * u
        d.ellipse(sc([(mx - 16 * u, my - 16 * u), (mx + 16 * u, my + 16 * u)]), fill=PAPER, outline=INK, width=int(3 * u * S))
        d.line(sc([(mx - 8 * u, my), (mx - 2 * u, my + 7 * u), (mx + 9 * u, my - 7 * u)]), fill=INK, width=int(4 * u * S), joint='curve')
    if flag:
        px = cx + 30 * u
        d.line(sc([(px, cy - 16 * u), (px, 4)]), fill=INK, width=int(4 * u * S))
        poly(d, [(px, 6), (px + 44 * u, 14 * u), (px + 30 * u, 22 * u), (px + 44 * u, 32 * u), (px, 36 * u)], fill=INK, line=INK, w=2, rnd=r)
    save(im, name)
node('node-locked', 160, PAPER2, INK2)
node('node-open', 160, PAPER, INK)
node('node-done', 160, OLIVE, INK, mark=True)
node('node-boss', 220, STEEL, INK, flag=True)
node('node-boss-off', 220, PAPER2, INK2, flag=True)

# 지금 위치 핀: 주홍 깃발
im = new(80, 120); d = ImageDraw.Draw(im)
d.line(sc([(20, 6), (20, 116)]), fill=INK, width=5 * S)
d.ellipse(sc([(12, 108), (28, 120)]), fill=INK)
poly(d, [(22, 8), (76, 24), (22, 44)], fill=VERM, line=INK, w=3, rnd=R)
save(im, 'pin')

# 도장
def star(cx, cy, ro, ri): return [(cx + (ro if k % 2 == 0 else ri) * math.cos(-math.pi / 2 + k * math.pi / 5), cy + (ro if k % 2 == 0 else ri) * math.sin(-math.pi / 2 + k * math.pi / 5)) for k in range(10)]
im = new(128, 128); d = ImageDraw.Draw(im)
poly(d, star(64, 68, 60, 26), fill=INK, line=INK, w=3, rnd=R, amp=1.4)
for _ in range(40):  # 번진 잉크 자국
    x, y = R.uniform(20, 108), R.uniform(24, 112)
    if R.random() < .5: d.ellipse(sc([(x, y), (x + 2.2, y + 2.2)]), fill=(0, 0, 0, 0))
save(im, 'stamp-star')
im = new(128, 128); d = ImageDraw.Draw(im)
p = wob(star(64, 68, 58, 25) + [star(64, 68, 58, 25)[0]], R, 0.6, 8)
for i in range(0, len(p) - 1, 2): d.line(sc([p[i], p[i + 1]]), fill=INK2, width=3 * S)
save(im, 'stamp-star-off')
im = new(128, 128); d = ImageDraw.Draw(im)
d.ellipse(sc([(8, 8), (120, 120)]), outline=INK, width=6 * S)
d.line(sc(wob([(34, 66), (56, 88), (96, 40)], R, 1, 6)), fill=INK, width=10 * S, joint='curve')
save(im, 'stamp-check')
im = new(128, 128); d = ImageDraw.Draw(im)
d.ellipse(sc([(6, 6), (122, 122)]), fill=VERM)
d.ellipse(sc([(14, 14), (114, 114)]), outline=PAPER, width=2 * S)
save(im, 'stamp-seal')
