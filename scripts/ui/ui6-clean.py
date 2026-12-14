"""받은 UI 그림(art/flat/ui6/src/*.png, 원본 크기)을 다듬어 art/flat/ui6/<이름>.png 로 쓴다.
- 배경을 지울 때 남은 반투명 검은 테(흐린 그림자처럼 보임)를 알파 문턱으로 자른다
- 내용 상자로 자르고 목록 크기(docs/art/ui-2026-12-15/asset-list.md)로 줄인다
- node-boss 에서 깃발을 지우고 색을 바꿔 node-open, node-locked, node-done, node-boss-off 를 만든다
- panel 의 테두리와 리벳을 잘라 btn-sq, btn-sq-down 을 만든다
python3 scripts/ui/ui6-clean.py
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
if have('panel'):
    p = load('panel'); fit(p, 512, 512).save(OUT + 'panel.png')
    # 정사각 타일: 판의 네 모서리(리벳 포함)를 잘라 붙인다
    P = fit(p, 512, 512); c = 72; T = 144
    sq = Image.new('RGBA', (T, T))
    sq.paste(P.crop((0, 0, c, c)), (0, 0)); sq.paste(P.crop((512 - c, 0, 512, c)), (T - c, 0))
    sq.paste(P.crop((0, 512 - c, c, 512)), (0, T - c)); sq.paste(P.crop((512 - c, 512 - c, 512, 512)), (T - c, T - c))
    sq.save(OUT + 'btn-sq.png')
    # 눌림: 조금 어둡게, 아래 어긋난 판 없이 3px 내린다
    dn = Image.new('RGBA', (T, T)); body = sq.crop((0, 0, T - 4, T - 4)).resize((T - 4, T - 4))
    px = body.load()
    for y in range(body.height):
        for x in range(body.width):
            r, g, b, a = px[x, y]
            if a and r > 150: px[x, y] = (int(r * .93), int(g * .93), int(b * .9), a)
    dn.paste(body, (2, 4)); dn.save(OUT + 'btn-sq-down.png')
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
    fit(recolor(base, PAPER, OLIVE), 160).save(OUT + 'node-open.png')
    fit(recolor(base, PAPER2, (190, 180, 150), INK2), 160).save(OUT + 'node-locked.png')
    fit(recolor(base, OLIVE, OLIVE_D), 160).save(OUT + 'node-done.png')
    fit(recolor(nb, PAPER2, (190, 180, 150), INK2), 220).save(OUT + 'node-boss-off.png')
print('ok')
