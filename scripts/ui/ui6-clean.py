"""받은 UI 그림(art/flat/ui6/src/*.png, 원본 크기)을 다듬어 art/flat/ui6/<이름>.png 로 쓴다.
- 배경을 지울 때 남은 반투명 검은 테(흐린 그림자처럼 보임)를 알파 문턱으로 자른다
- 내용 상자로 자르고 목록 크기(docs/art/ui-2026-12-15/asset-list.md)로 줄인다
- node-boss 에서 깃발을 지우고 색을 바꿔 node-open, node-locked, node-done, node-boss-off 를 만든다
- panel 의 테두리와 리벳을 잘라 btn-sq, btn-sq-down 을 만든다
python3 scripts/ui/ui6-clean.py && python3 scripts/ui/ui6-webp.py
받은 그림은 art/flat/ui6/src/<이름>.png 에 넣는다. 따로 받은 그림이 있으면 만들어 내는 그림(node-*, btn-sq)보다 그것을 쓴다
"""
import os
from PIL import Image, ImageDraw
SRC = 'art/flat/ui6/src/'; OUT = 'art/flat/ui6/'
def load(n):
    im = Image.open(SRC + n + '.png').convert('RGBA')
    r, g, b, a = im.split()
    a = a.point(lambda v: 255 if v > 150 else 0)
    im.putalpha(a)
    return im.crop(a.getbbox())
def fit(im, w=None, h=None):
    if w and h: return im.resize((w, h), Image.LANCZOS)
    if w: return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
have = lambda n: os.path.exists(SRC + n + '.png')
# 목록 크기 (asset-list.md). 아래에서 따로 다루지 않는 그림은 내용 상자로 잘라 이 크기로 맞춘다
SIZES = {'row': (768, None), 'ribbon': (640, 112), 'hud': (900, 128), 'gauge': (600, 56), 'divider': (640, 24),
         'btn-main': (480, 128), 'btn-main-down': (480, 128), 'btn-main-off': (480, 128), 'btn-tag': (360, 112), 'btn-tag-down': (360, 112),
         'tab-on': (240, 96), 'tab-off': (240, 96), 'knob': (96, 96), 'stamp-star': (128, 128), 'stamp-star-off': (128, 128),
         'stamp-check': (128, 128), 'stamp-seal': (128, 128), 'node-open': (160, None), 'node-locked': (160, None), 'node-done': (160, None),
         'node-boss-off': (220, None), 'btn-sq': (144, 144), 'btn-sq-down': (144, 144)}
SPECIAL = {'panel', 'frame', 'bubble', 'row', 'pin', 'node-boss', 'btn-main', 'btn-main-alt', 'btn-tag', 'tab', 'tab-alt', 'ribbon', 'hud', 'knob',
           'gauge-divider-sheet', 'stamps-sheet', 'icons6', 'node-plain', 'badges', 'icons-extra'}
import glob
for f in sorted(glob.glob(SRC + '*.png')):
    n = os.path.basename(f)[:-4]
    if n in SPECIAL: continue
    if n == 'icons6':  # 8칸 2줄 시트는 자르지 않고 칸 크기만 맞춘다
        Image.open(f).convert('RGBA').resize((1024, 256), Image.LANCZOS).save(OUT + 'icons6.png'); continue
    w, h = SIZES.get(n, (None, None))
    im = load(n)
    (fit(im, w, h) if w else im).save(OUT + n + '.png')
if have('panel'):
    p = load('panel'); fit(p, 512, 512).save(OUT + 'panel.png')
    # 정사각 타일: 판의 네 모서리(리벳 포함)를 잘라 붙인다
    P = fit(p, 512, 512); c = 72; T = 144
    sq = Image.new('RGBA', (T, T))
    sq.paste(P.crop((0, 0, c, c)), (0, 0)); sq.paste(P.crop((512 - c, 0, 512, c)), (T - c, 0))
    sq.paste(P.crop((0, 512 - c, c, 512)), (0, T - c)); sq.paste(P.crop((512 - c, 512 - c, 512, 512)), (T - c, T - c))
    if not have('btn-sq'): sq.save(OUT + 'btn-sq.png')
    # 눌림: 조금 어둡게, 아래 어긋난 판 없이 3px 내린다
    dn = Image.new('RGBA', (T, T)); body = sq.crop((0, 0, T - 4, T - 4)).resize((T - 4, T - 4))
    px = body.load()
    for y in range(body.height):
        for x in range(body.width):
            r, g, b, a = px[x, y]
            if a and r > 150: px[x, y] = (int(r * .93), int(g * .93), int(b * .9), a)
    dn.paste(body, (2, 4))
    if not have('btn-sq-down'): dn.save(OUT + 'btn-sq-down.png')
if have('frame'): fit(load('frame'), 320, 220).save(OUT + 'frame.png')
if have('bubble'): fit(load('bubble'), 480, 160).save(OUT + 'bubble.png')
if have('row'): fit(load('row'), 768).save(OUT + 'row.png')
if have('pin'): fit(load('pin'), h=150).save(OUT + 'pin.png')
if have('node-boss'):
    nb = load('node-boss')  # 772x836 근처
    fit(nb, 220).save(OUT + 'node-boss.png')
    W, H = nb.size
    # 깃발 지우기: 육각 윗변(약 26%) 위를 지우고, 오른쪽 위 꼭짓점의 깃대 받침을 먹 선 꼭짓점으로 다시 그린다
    top = int(H * 0.257)
    base = nb.copy(); d = ImageDraw.Draw(base)
    d.rectangle((0, 0, W, top), fill=(0, 0, 0, 0))
    px = base.load()
    for y in range(top, int(H * 0.31)):
        for x in range(int(W * 0.62), int(W * 0.75)):
            r, g, b, a = px[x, y]
            if a and r > 170 and g > 160: px[x, y] = (38, 48, 42, 255)
    base = base.crop(base.getchannel('A').getbbox())
    def recolor(im, face, side, line=None):
        im = im.copy(); px = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, a = px[x, y]
                if not a: continue
                if r > 170 and g > 160: px[x, y] = face + (a,)            # 종이 면
                elif g > r and g > 90 and r > 80: px[x, y] = side + (a,)   # 올리브 옆면
                elif line and r + g + b < 200: px[x, y] = line + (a,)       # 먹 선
        return im
    PAPER, PAPER2, OLIVE, OLIVE_D, INK2, STEEL = (239, 230, 208), (226, 214, 184), (107, 111, 74), (78, 82, 52), (110, 108, 92), (138, 143, 134)
    if not have('node-plain'): fit(recolor(base, PAPER, OLIVE), 160).save(OUT + 'node-open.png')
    if not have('node-plain'): fit(recolor(base, PAPER2, (190, 180, 150), INK2), 160).save(OUT + 'node-locked.png')
    if not have('node-plain'): fit(recolor(base, OLIVE, OLIVE_D), 160).save(OUT + 'node-done.png')
    if not have('node-boss-off'): fit(recolor(nb, PAPER2, (190, 180, 150), INK2), 220).save(OUT + 'node-boss-off.png')

# ---- 2026-12-15 둘째 묶음 ----
PAPER, PAPER2, OLIVE, OLIVE_D, INK, INK2 = (239, 230, 208), (226, 214, 184), (107, 111, 74), (78, 82, 52), (38, 48, 42), (110, 108, 92)
def remap(im, f):
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            p = px[x, y]
            if p[3]: px[x, y] = f(p[:3]) + (p[3],)
    return im
is_paper = lambda c: c[0] > 170 and c[1] > 160
is_red = lambda c: c[0] > 150 and c[1] < 120
is_ink = lambda c: sum(c) < 200
def shifted(im, dx, dy):
    out = Image.new('RGBA', im.size); out.alpha_composite(im.crop((0, 0, im.width - dx, im.height - dy)), (dx, dy)); return out
def segments(mask_line, gap):
    segs, start, last = [], None, None
    for i, v in enumerate(mask_line):
        if v:
            if start is None: start = i
            elif i - last > gap: segs.append((start, last)); start = i
            last = i
    if start is not None: segs.append((start, last))
    return segs
def split(im, axis, gap):
    a = im.getchannel('A'); W, H = im.size; px = a.load()
    if axis == 'x': line = [any(px[x, y] for y in range(0, H, 2)) for x in range(W)]
    else: line = [any(px[x, y] for x in range(0, W, 2)) for y in range(H)]
    out = []
    for s0, s1 in segments(line, gap):
        c = im.crop((s0, 0, s1 + 1, H)) if axis == 'x' else im.crop((0, s0, W, s1 + 1))
        out.append(c.crop(c.getchannel('A').getbbox()))
    return out
def square(im, n, pad):
    im = im.copy(); im.thumbnail((n - pad * 2, n - pad * 2), Image.LANCZOS)
    out = Image.new('RGBA', (n, n)); out.alpha_composite(im, ((n - im.width) // 2, (n - im.height) // 2)); return out
if have('btn-main'):
    # 두 판 중 btn-main 을 쓴다: 아래 어긋난 먹 판이 또렷해 누를 것으로 읽힌다 (alt 는 판이 얇다)
    b = fit(load('btn-main'), 480); b.save(OUT + 'btn-main.png')
    # 눌림: 판을 어긋난 먹 판 자리로 내리고(먹 판이 가려짐) 주홍을 조금 어둡게
    dn = remap(shifted(b, 3, 5), lambda c: (int(c[0] * .86), int(c[1] * .86), int(c[2] * .86)) if is_red(c) else c)
    dn.save(OUT + 'btn-main-down.png')
    remap(b, lambda c: PAPER2 if is_red(c) else (INK2 if is_ink(c) else c)).save(OUT + 'btn-main-off.png')
if have('btn-tag'):
    b = fit(load('btn-tag'), 360); b.save(OUT + 'btn-tag.png')
    remap(shifted(b, 2, 4), lambda c: (int(c[0] * .93), int(c[1] * .93), int(c[2] * .9)) if is_paper(c) else c).save(OUT + 'btn-tag-down.png')
if have('tab-alt'):
    # 견출지는 tab-alt 를 쓴다: 키가 커서 탭 높이(약 56px)로 늘려도 비스듬한 모서리가 덜 일그러진다
    b = fit(load('tab-alt'), 240); b.save(OUT + 'tab-on.png')
    off = remap(b, lambda c: PAPER2 if is_paper(c) else c)
    d = ImageDraw.Draw(off); d.rectangle((0, off.height - 3, off.width, off.height), fill=INK + (255,))
    off.save(OUT + 'tab-off.png')
if have('ribbon'): fit(load('ribbon'), 640).save(OUT + 'ribbon.png')
if have('hud'): fit(load('hud'), 900).save(OUT + 'hud.png')
if have('knob'): fit(load('knob'), 96, 96).save(OUT + 'knob.png')
if have('gauge-divider-sheet'):
    g, dv = split(load('gauge-divider-sheet'), 'y', 6)[:2]
    fit(g, 600).save(OUT + 'gauge.png'); fit(dv, 640).save(OUT + 'divider.png')
if have('stamps-sheet'):
    for n, im in zip(['stamp-star', 'stamp-star-off', 'stamp-check', 'stamp-seal'], split(load('stamps-sheet'), 'x', 12)):
        square(im, 128, 4).save(OUT + n + '.png')
if have('icons6'):
    sheet = Image.new('RGBA', (1024, 256))
    rows = split(load('icons6'), 'y', 20)[:2]
    for r, row in enumerate(rows):
        gap = 14
        cells = split(row, 'x', gap)
        while len(cells) > 8:  # 소리 끔의 X 처럼 떨어진 조각은 틈 기준을 넓혀 앞 칸에 붙인다
            gap += 6; cells = split(row, 'x', gap)
        for c, im in enumerate(cells[:8]):
            sheet.alpha_composite(square(im, 128, 10), (c * 128, r * 128))
    sheet.save(OUT + 'icons6.png')
if have('node-plain'):
    np_ = load('node-plain')
    side = lambda c: (not is_paper(c)) and c[1] > c[0] and c[1] > 90
    if not have('node-open'): fit(np_, 160).save(OUT + 'node-open.png')
    if not have('node-locked'): fit(remap(np_, lambda c: PAPER2 if is_paper(c) else ((190, 180, 150) if side(c) else (INK2 if is_ink(c) else c))), 160).save(OUT + 'node-locked.png')
    if not have('node-done'): fit(remap(np_, lambda c: OLIVE if is_paper(c) else (OLIVE_D if side(c) else c)), 160).save(OUT + 'node-done.png')
# ---- 2026-12-15 셋째 묶음: 업적 배지 12개, 더 받은 아이콘 4개 ----
def load_soft(n, cut=60):
    # 배지와 아이콘은 가장자리가 고와서 알파를 둘로 자르지 않고 옅은 것만 지운다
    im = Image.open(SRC + n + '.png').convert('RGBA')
    a = im.getchannel('A').point(lambda v: 0 if v < cut else min(255, round(v * 255 / 254)))
    im.putalpha(a)
    return im.crop(a.getbbox())
if have('badges'):
    # 2줄 6칸 (art/flat/ui/badges.png 와 같은 순서). 칸마다 160 정사각으로 놓은 960x320 시트
    sheet = Image.new('RGBA', (960, 320))
    for r, row in enumerate(split(load_soft('badges'), 'y', 20)[:2]):
        # 원판끼리 맞닿아 틈으로 못 가른다: 줄 너비를 6으로 나누고 원 모양으로 오린다
        W, H = row.size; cw = W / 6
        for c in range(6):
            cell = row.crop((round(c * cw), 0, round((c + 1) * cw), H))
            m = Image.new('L', cell.size); d = min(cell.size)
            ImageDraw.Draw(m).ellipse(((cell.width - d) / 2, (cell.height - d) / 2, (cell.width + d) / 2 - 1, (cell.height + d) / 2 - 1), fill=255)
            from PIL import ImageChops
            cell.putalpha(ImageChops.multiply(cell.getchannel('A'), m))
            sheet.alpha_composite(square(cell.crop(cell.getchannel('A').getbbox()), 160, 2), (c * 160, r * 160))
    sheet.save(OUT + 'badges.png')
if have('icons-extra'):
    # 한 줄 4칸: 두 단 도시락통, 텔레비전(광고), 봉투(공유), 하트 구급함. 128 칸 시트
    cells = split(load_soft('icons-extra'), 'x', 20)
    assert len(cells) == 4, f'icons-extra: {len(cells)} cells'
    sheet = Image.new('RGBA', (512, 128))
    for c, im in enumerate(cells): sheet.alpha_composite(square(im, 128, 8), (c * 128, 0))
    sheet.save(OUT + 'icons-extra.png')
print('ok')
