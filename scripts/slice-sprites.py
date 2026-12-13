"""그림 시트를 투명한 틈으로 잘라 <폴더>/sprites/ 에 WebP 로 저장한다. 배경도 WebP 로 줄인다.
쓰는 법: python3 scripts/slice-sprites.py [art/bluebird-paint]   (기본은 회화풍 폴더)
- 배경 제거가 남긴 옅은 알파(ALPHA_CUT 미만)는 지우고, 가장자리 흰 테두리는 깎아 낸다
- 이어진 덩어리(8방향)로 나누고, 모자라면(무기 끝이 옆 그림에 닿은 경우) 발 사이 틈에서 열로 가른다
- 작은 조각(불꽃 가루, 냉각 가루, 연기)은 가장 가까운 그림에 붙인다
- 게임에서 쓰는 크기로 줄인다 (회화풍이라 LANCZOS. 픽셀아트 폴더면 NEAREST)
"""
import json, os, sys
from PIL import Image
import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, '..', 'art', 'bluebird-paint')
OUT = os.path.join(ROOT, 'sprites')
PIXEL = os.path.basename(ROOT.rstrip('/')) == 'bluebird'
ALPHA_CUT = 96
SHEETS = {
    'enemies': ['enemy-basic', 'enemy-drone', 'enemy-heavy', 'enemy-giant', 'enemy-boss'],
    'enemies2': ['enemy-crab', 'enemy-shield', 'enemy-bomber', 'enemy-hook', 'enemy-smoke'],
    'allies': ['ally-archer', 'ally-crossbow', 'ally-wizard', 'ally-pyro', 'ally-frost'],
    'heroes': ['hero-romi', 'hero-finn', 'hero-aida'],
}
# 게임에서 가장 크게 그릴 때(논리 px x 화면 배율 2)에 맞춘 최대 높이(px)
MAX_H = {'enemies': 300, 'enemies2': 220, 'allies': 150, 'heroes': 420, 'house': 720}


def clean(a):
    a = a.copy()
    al = a[..., 3]
    al[al < ALPHA_CUT] = 0
    # 가장자리 흰 테두리: 투명과 닿은 밝고 색이 없는 픽셀을 두 번 깎는다
    for _ in range(2):
        solid = (al > 0).astype(np.uint8)
        edge = solid - cv2.erode(solid, np.ones((3, 3), np.uint8))
        rgb = a[..., :3].astype(int)
        whiteish = (rgb.min(-1) > 200) & (rgb.max(-1) - rgb.min(-1) < 30)
        al[(edge > 0) & whiteish] = 0
    if PIXEL:
        al[al > 0] = 255
    a[al == 0] = 0
    return a


def bbox(al):
    ys, xs = np.nonzero(al)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def save(a, name, max_h):
    x0, y0, x1, y1 = bbox(a[..., 3])
    im = Image.fromarray(a[y0:y1, x0:x1])
    if im.height > max_h:
        k = max_h / im.height
        im = im.resize((round(im.width * k), max_h), Image.NEAREST if PIXEL else Image.LANCZOS)
    p = os.path.join(OUT, name + '.webp')
    im.save(p, 'WEBP', quality=88, method=6)
    return {'name': name, 'w': im.width, 'h': im.height, 'kb': round(os.path.getsize(p) / 1024), 'crop': [int(x0), int(y0), int(x1), int(y1)]}


def slice_sheet(sheet, names):
    a = clean(np.array(Image.open(os.path.join(ROOT, sheet + '.png')).convert('RGBA')))
    m = a[..., 3] > 0
    # 1) 이어진 덩어리로 나눈다. 상자가 겹쳐도 덩어리가 다르면 다른 그림이다
    k, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    big = [i for i in range(1, k) if st[i][4] > 2500]
    groups = sorted([[{i}, int(st[i][0]), int(st[i][0] + st[i][2]), False] for i in big], key=lambda g: g[1])
    # 상자가 거의 다 겹치는 덩어리(그림에서 떨어져 나온 큰 조각)는 합친다
    merged = []
    for g in groups:
        if merged and g[1] < merged[-1][2] - 0.6 * (g[2] - g[1]):
            merged[-1][0] |= g[0]
            merged[-1][2] = max(merged[-1][2], g[2])
        else:
            merged.append(g)
    groups = merged
    # 2) 모자라면 가장 넓은 조각을 가른다. 발 높이(아래 30%)가 빈 열 중 합계가 가장 작은 곳
    col = m.sum(0).astype(float)
    ys = np.nonzero(m.any(1))[0]
    feet = m[ys[-1] - int((ys[-1] - ys[0]) * 0.3):].sum(0)
    while len(groups) < len(names):
        j = max(range(len(groups)), key=lambda q: groups[q][2] - groups[q][1])
        labs, s, e, _ = groups[j]
        w = e - s
        lo, hi = s + int(w * 0.2), e - int(w * 0.2)
        cut = lo + int(np.argmin(col[lo:hi] + (feet[lo:hi] > 0) * 1e6))
        groups[j:j + 1] = [[labs, s, cut, True], [labs, cut, e, True]]
    if len(groups) != len(names):
        print(sheet, 'found', len(groups), 'pieces', [(g[1], g[2]) for g in groups], file=sys.stderr)
    # 3) 작은 조각은 가장 가까운 그림에 붙인다
    for i in range(1, k):
        if i in big:
            continue
        x = cen[i][0]
        g = min(groups, key=lambda g: 0 if g[1] <= x < g[2] else min(abs(x - g[1]), abs(x - g[2])))
        g[0].add(i)
    out = []
    for (labs, s, e, split), n in zip(groups, names):
        keep = np.isin(lab, list(labs))
        if split:  # 가른 조각만 열로 자른다
            keep[:, :s] = False
            keep[:, e:] = False
        piece = a.copy()
        piece[~keep] = 0
        info = save(piece, n, MAX_H[sheet])
        info['src'] = [int(s), int(e)]
        out.append(info)
    return out


os.makedirs(OUT, exist_ok=True)
result = []
for sheet, names in SHEETS.items():
    if os.path.exists(os.path.join(ROOT, sheet + '.png')):
        result += slice_sheet(sheet, names)
h = clean(np.array(Image.open(os.path.join(ROOT, 'house.png')).convert('RGBA')))
result.append(save(h, 'house', MAX_H['house']))
for i in (1, 2, 3):
    p = os.path.join(OUT, f'bg-c{i}.webp')
    Image.open(os.path.join(ROOT, f'bg-c{i}.png')).convert('RGB').save(p, 'WEBP', quality=80, method=6)
    result.append({'name': f'bg-c{i}', 'w': 752, 'h': 1344, 'kb': round(os.path.getsize(p) / 1024)})
for r in result:
    print(r)
json.dump(result, open(os.path.join(OUT, 'sizes.json'), 'w'), ensure_ascii=False, indent=1)
