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
# 원본은 밝은 버전(bright/, 2026-12-14 노아 피드백으로 전체를 다시 그림). 결과는 art/bluebird-paint/sprites/
PAINT = os.path.join(HERE, '..', 'art', 'bluebird-paint')
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(PAINT, 'bright')
OUT = os.path.join(os.path.abspath(sys.argv[1]), 'sprites') if len(sys.argv) > 1 else os.path.join(PAINT, 'sprites')
PIXEL = os.path.basename(ROOT.rstrip('/')) == 'bluebird'
FLAT = os.path.basename(ROOT.rstrip('/')) == 'flat'  # 평면 포스터풍(art/flat): 인물 시트 장갑 자리가 조금 다르다
ALPHA_CUT = 96
SHEETS = {
    # 색과 실루엣으로 나눈 적 그림이 있으면 그것을 쓴다 (enemies-color.png, enemies2-color.png)
    'enemies': ['enemy-basic', 'enemy-drone', 'enemy-heavy', 'enemy-giant', 'enemy-boss'],
    'enemies2': ['enemy-crab', 'enemy-shield', 'enemy-bomber', 'enemy-hook', 'enemy-smoke'],
    'allies': ['ally-archer', 'ally-crossbow', 'ally-wizard', 'ally-pyro', 'ally-frost'],
    'heroes': ['hero-romi', 'hero-finn', 'hero-aida'],
}
# 게임에서 가장 크게 그릴 때(논리 px x 화면 배율 2)에 맞춘 최대 높이(px)
MAX_H = {'enemies': 300, 'enemies2': 220, 'allies': 150, 'heroes': 420, 'house': 720}


def clean(a, cut=ALPHA_CUT):
    a = a.copy()
    al = a[..., 3]
    al[al < cut] = 0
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


def sheet_path(sheet):
    for n in (sheet + '-color.png', sheet + '.png'):
        if os.path.exists(os.path.join(ROOT, n)):
            return os.path.join(ROOT, n)
    return None


def split_thin(m):
    """발밑 그림자 줄처럼 가는 다리로 붙은 그림: 깎아서 덩어리를 나눈 뒤, 깎인 픽셀은 가장 가까운 덩어리로 되돌린다."""
    er = cv2.erode(m.astype(np.uint8), np.ones((5, 5), np.uint8), iterations=3)
    k, lab, st, cen = cv2.connectedComponentsWithStats(er, 8)
    lab = lab.astype(np.uint16)
    for _ in range(60):
        miss = m & (lab == 0)
        if not miss.any():
            break
        grown = cv2.dilate(lab, np.ones((3, 3), np.uint8))
        lab[miss] = grown[miss]
    lab[~m] = 0
    lab = lab.astype(np.int32)
    st = st.copy()
    for i in range(1, k):  # 넓이와 상자를 되돌린 픽셀까지 다시 잰다
        ys, xs = np.nonzero(lab == i)
        if len(xs):
            st[i] = [xs.min(), ys.min(), xs.max() - xs.min() + 1, ys.max() - ys.min() + 1, len(xs)]
            cen[i] = [xs.mean(), ys.mean()]
    return k, lab, st, cen


def slice_sheet(sheet, names):
    raw = remove_white(np.array(Image.open(sheet_path(sheet)).convert('RGBA')))
    # 1) 이어진 덩어리로 나눈다. 상자가 겹쳐도 덩어리가 다르면 다른 그림이다.
    #    발밑 회색 그림자(알파 45~160)로 붙어 있으면 알파 문턱을 200으로 올려 그림자를 지운다. 그래도 붙으면 깎아서 나눈다
    for cut in (ALPHA_CUT, 200):
        a = clean(raw, cut)
        m = a[..., 3] > 0
        k, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
        if sum(1 for i in range(1, k) if st[i][4] > 2500) >= len(names):
            break
    else:
        k, lab, st, cen = split_thin(m)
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
    #    알파 문턱을 올려 끊긴 조각(크레인 갈고리 줄 같은)은, 낮은 문턱에서 발밑 그림자 줄을 뺀 채로 이어진 그림을 따라간다
    loose = (raw[..., 3] >= ALPHA_CUT).astype(np.uint8)
    loose[ys[-1] - int((ys[-1] - ys[0]) * 0.12):] = 0
    _, lab2 = cv2.connectedComponents(loose, connectivity=8)
    for i in range(1, k):
        if i in big:
            continue
        piece = lab == i
        cand = None
        ids = np.unique(lab2[piece])
        ids = ids[ids > 0]
        if len(ids):
            reach = np.isin(lab2, ids)
            best = max(groups, key=lambda g: (np.isin(lab[reach], list(g[0] & set(big)))).sum())
            if np.isin(lab[reach], list(best[0] & set(big))).any():
                cand = best
        if cand is None:
            x = cen[i][0]
            cand = min(groups, key=lambda g: 0 if g[1] <= x < g[2] else min(abs(x - g[1]), abs(x - g[2])))
        cand[0].add(i)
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


# UI 그림 (ui/ 폴더): 이름과 최대 폭, 최대 높이
UI = {
    'buttons': (['ui-btn-primary', 'ui-btn-secondary', 'ui-btn-square', 'ui-btn-pressed'], 640, 160),
    'nodes': (['ui-node-open', 'ui-node-locked', 'ui-node-done', 'ui-node-boss'], 240, 240),
    'icons': (['ui-ic-gift', 'ui-ic-clipboard', 'ui-ic-trophy', 'ui-ic-calendar', 'ui-ic-shop', 'ui-ic-tree',
               'ui-ic-parts', 'ui-ic-star', 'ui-ic-box', 'ui-ic-sound', 'ui-ic-wrench', 'ui-ic-zap'], 128, 128),
    'banner': (['ui-banner'], 900, 400),
    # 기술 나무 12칸 (6x2): t1~t4, d1~d4, a1~a4 순서. 상점 6개: wall, cap, capM, arrow, spell, greedy
    'tree-icons': (['tree-t1', 'tree-t2', 'tree-t3', 'tree-t4', 'tree-d1', 'tree-d2', 'tree-d3', 'tree-d4', 'tree-a1', 'tree-a2', 'tree-a3', 'tree-a4'], 160, 160),
    'shop-icons': (['shop-wall', 'shop-cap', 'shop-capM', 'shop-arrow', 'shop-spell', 'shop-greedy'], 160, 160),
    'panel': (['ui-panel'], 600, 800),
}


def save_box(a, name, max_w, max_h):
    x0, y0, x1, y1 = bbox(a[..., 3])
    im = Image.fromarray(a[y0:y1, x0:x1])
    k = min(1, max_w / im.width, max_h / im.height)
    if k < 1:
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    p = os.path.join(OUT, name + '.webp')
    im.save(p, 'WEBP', quality=88, method=6)
    return {'name': name, 'w': im.width, 'h': im.height, 'kb': round(os.path.getsize(p) / 1024)}


def runs(v, gap=10, minlen=20):
    """값이 있는 구간들. gap 보다 짧은 빈칸은 이어 붙인다"""
    idx = np.nonzero(v)[0]
    out = []
    for i in idx:
        if out and i - out[-1][1] <= gap:
            out[-1][1] = i + 1
        else:
            out.append([i, i + 1])
    return [r for r in out if r[1] - r[0] >= minlen]


def remove_white(a, force=False):
    """흰색이나 밝은 회색 배경이 남은 시트: 가장자리와 이어진 밝고 색 없는 픽셀을 지운다"""
    corners = [a[2, 2, 3], a[2, -3, 3], a[-3, 2, 3], a[-3, -3, 3]]
    if max(corners) < 40 and not force:  # 이미 투명한 배경 (force: 투명 바탕 안에 흰 상자가 남은 시트)
        return a
    a = a.copy()
    rgb = a[..., :3].astype(int)
    bgish = ((rgb.min(-1) > 214) & (rgb.max(-1) - rgb.min(-1) < 22)) | (a[..., 3] < 40)
    k, lab = cv2.connectedComponents(bgish.astype(np.uint8), connectivity=4)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    a[np.isin(lab, list(edge)), 3] = 0
    return a


def slice_grid(a, names, max_w, max_h, same_scale=False, rows_n=None):
    """줄과 칸 사이 빈 띠로 자른다 (반쪽으로 끊긴 메달도 한 칸으로)"""
    m = a[..., 3] > 0
    rows = runs(m.any(1), gap=24)
    if rows_n and len(rows) != rows_n:
        return None
    per = len(names) // len(rows)
    cells = []
    for y0, y1 in rows:
        col = m[y0:y1].sum(0).astype(float)
        xs = np.nonzero(col)[0]
        x0, x1 = xs[0], xs[-1] + 1
        w = (x1 - x0) / per
        cuts = [x0]
        for k in range(1, per):  # 같은 폭으로 나눈 자리 둘레에서 가장 빈 열을 자른다
            lo, hi = int(x0 + w * (k - 0.35)), int(x0 + w * (k + 0.35))
            cuts.append(lo + int(np.argmin(col[lo:hi])))
        cuts.append(x1)
        cells += [(y0, y1, cuts[k], cuts[k + 1]) for k in range(per)]
    if len(cells) != len(names):
        return None
    out = []
    if same_scale:
        # 같은 기체의 장들은 같은 배율로 줄인다 (발 위치와 키가 장마다 맞게)
        hs = [bbox(a[y0:y1, x0:x1, 3])[3] - bbox(a[y0:y1, x0:x1, 3])[1] for (y0, y1, x0, x1) in cells]
        k = min(1, max_h / max(hs))
    for (y0, y1, x0, x1), n in zip(cells, names):
        piece = np.zeros_like(a)
        piece[y0:y1, x0:x1] = a[y0:y1, x0:x1]
        if same_scale:
            bx0, by0, bx1, by1 = bbox(piece[..., 3])
            im = Image.fromarray(piece[by0:by1, bx0:bx1])
            im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
            pth = os.path.join(OUT, n + '.webp')
            im.save(pth, 'WEBP', quality=86, method=6)
            out.append({'name': n, 'w': im.width, 'h': im.height, 'kb': round(os.path.getsize(pth) / 1024)})
        else:
            out.append(save_box(piece, n, max_w, max_h))
    return out


def slice_ui(sheet, names, max_w, max_h):
    raw = remove_white(np.array(Image.open(os.path.join(ROOT, 'ui', sheet + '.png')).convert('RGBA')))
    a = clean(raw)
    if len(names) > 1 and sheet not in ('tree-icons', 'shop-icons'):
        # 뒤쪽 빛 번짐(옅은 알파)으로 그림끼리 붙어 있으면 문턱을 올린다
        k0, _, st0, _ = cv2.connectedComponentsWithStats((a[..., 3] > 0).astype(np.uint8), 8)
        if sum(1 for i in range(1, k0) if st0[i][4] > 2000) < len(names):
            a = clean(raw, 200)
    if len(names) == 1:
        return [save_box(a, names[0], max_w, max_h)]
    if sheet in ('tree-icons', 'shop-icons'):
        g = slice_grid(a, names, max_w, max_h)
        if g:
            return g
        print(sheet, 'grid failed', file=sys.stderr)
    m = a[..., 3] > 0
    k, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    if sum(1 for q in range(1, k) if st[q][4] > 2000) < len(names):
        # 그래도 붙어 있으면 불투명한 몸통만 깎아서 나누고, 나머지 픽셀은 가까운 덩어리로
        k, lab, st, cen = split_thin(a[..., 3] >= 250)
        a = a.copy()
        a[lab == 0] = 0
    # 상자 가운데가 다른 큰 덩어리 상자 안에 들면 한 그림 (현창 유리와 테두리처럼 떨어진 조각)
    for i in sorted(range(1, k), key=lambda i: -st[i][4]):
        for j in range(1, k):
            if j == i or st[j][4] <= st[i][4] or st[j][4] == 0:
                continue
            x, y, w, h = st[j][:4]
            if x <= cen[i][0] <= x + w and y <= cen[i][1] <= y + h:
                lab[lab == i] = j
                st[j][4] += st[i][4]
                st[i][4] = 0
                break
    order = sorted([i for i in range(1, k) if st[i][4] > 0], key=lambda i: -st[i][4])
    big = order[:len(names)]
    # 줄(세로 가운데가 60px 안)로 묶고 왼쪽부터
    big.sort(key=lambda i: cen[i][1])
    rows, cur = [], []
    for i in big:
        if cur and abs(cen[i][1] - cen[cur[0]][1]) > 60:
            rows.append(cur)
            cur = []
        cur.append(i)
    rows.append(cur)
    big = [i for r in rows for i in sorted(r, key=lambda i: cen[i][0])]
    groups = {i: {i} for i in big}
    # 작은 조각(번개 빛, 스피커 소리 줄, 깃털)은 가까운 그림에. 이미 붙은 조각까지 이어서 잰다
    # (스피커 소리 줄 셋 중 바깥 줄이 옆 렌치 그림에 더 가까워도 안쪽 줄을 따라 스피커에 붙게). 거리는 상자 사이 틈
    def gap(p, q):
        dx = max(0, max(st[p][0], st[q][0]) - min(st[p][0] + st[p][2], st[q][0] + st[q][2]))
        dy = max(0, max(st[p][1], st[q][1]) - min(st[p][1] + st[p][3], st[q][1] + st[q][3]))
        return dx * dx + dy * dy
    owner = {b: b for b in big}
    small = [i for i in range(1, k) if i not in groups and st[i][4] >= 40]
    for i in range(1, k):  # 티끌은 가운데가 가장 가까운 그림에
        if i not in groups and 0 < st[i][4] < 40:
            groups[min(big, key=lambda b: (cen[b][0] - cen[i][0]) ** 2 + (cen[b][1] - cen[i][1]) ** 2)].add(i)
    while small:
        d, i, t = min((gap(i, t), i, t) for i in small for t in owner)
        owner[i] = owner[t]
        groups[owner[t]].add(i)
        small.remove(i)
    out = []
    for i, n in zip(big, names):
        piece = a.copy()
        piece[~np.isin(lab, list(groups[i]))] = 0
        out.append(save_box(piece, n, max_w, max_h))
    return out


# 밝게 다시 그린 그림(bright/ 폴더, 같은 구도)이 있으면 그것을 쓴다. 그 밖의 그림은 끝에서 색을 맑게 보정한다
BRIGHT = os.path.join(ROOT, 'bright')
bright_used = set()


def src(rel, name):
    b = os.path.join(BRIGHT, rel)
    if os.path.exists(b):
        bright_used.add(name)
        return b
    return os.path.join(ROOT, rel)


def clear_up(path, extra=1.0):
    """채도 +18%, 밝기 +5%, 어두운 부분을 살짝 들어 올린다 (알파는 그대로)"""
    from PIL import ImageEnhance
    im = Image.open(path)
    alpha = im.getchannel('A') if im.mode == 'RGBA' else None
    rgb = im.convert('RGB')
    rgb = rgb.point(lambda v: min(255, round(v + 22 * (1 - v / 255) ** 3)))
    rgb = ImageEnhance.Color(rgb).enhance(1.18)
    rgb = ImageEnhance.Brightness(rgb).enhance(1.05 * extra)
    if alpha is not None:
        rgb.putalpha(alpha)
    rgb.save(path, 'WEBP', quality=86, method=6)


os.makedirs(OUT, exist_ok=True)
result = []
for sheet, (names, mw, mh) in UI.items():
    if os.path.exists(os.path.join(ROOT, 'ui', sheet + '.png')):
        result += slice_ui(sheet, names, mw, mh)
for c in ('map-c1', 'map-c2', 'map-c3'):  # 막마다 지도 그림
    if os.path.exists(src(os.path.join('ui', c + '.png'), c)):
        p = os.path.join(OUT, c + '.webp')
        Image.open(src(os.path.join('ui', c + '.png'), c)).convert('RGB').save(p, 'WEBP', quality=80, method=6)
        result.append({'name': c, 'w': 752, 'h': 1344, 'kb': round(os.path.getsize(p) / 1024)})
# 부스터, 필살기 (정사각) 는 256, 화면 그림(제목 세로, 결과 가로) 은 긴 변 900
for folder, pre, size in (('boosters', 'booster-', (256, 256)), ('powers', 'power-', (320, 320)), ('screens', 'screen-', None)):
    d = os.path.join(ROOT, folder)
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if not f.endswith('.png'):
            continue
        im = Image.open(src(os.path.join(folder, f), pre + f[:-4])).convert('RGB')
        k = 900 / max(im.size)
        im = im.resize(size or (round(im.width * k), round(im.height * k)), Image.LANCZOS)
        p = os.path.join(OUT, pre + f[:-4] + '.webp')
        im.save(p, 'WEBP', quality=80, method=6)
        result.append({'name': pre + f[:-4], 'w': im.width, 'h': im.height, 'kb': round(os.path.getsize(p) / 1024)})
# 효과 16종 (fx1, fx2: 2줄 4칸), 업적 배지 12 (2줄 6칸), 보상 8 (2줄 4칸)
GRIDS = {
    'fx/fx1': ['fx-explode', 'fx-spark', 'fx-dust', 'fx-smoke', 'fx-splash', 'fx-wave', 'fx-elec', 'fx-frost'],
    'fx/fx2': ['fx-debris', 'fx-ring', 'fx-nail', 'fx-harpoon', 'fx-weld', 'fx-torch', 'fx-foam', 'fx-crate'],
    'ui/badges': ['badge-1', 'badge-2', 'badge-3', 'badge-4', 'badge-5', 'badge-6', 'badge-7', 'badge-8', 'badge-9', 'badge-10', 'badge-11', 'badge-12'],
    'rewards/rewards': ['reward-nuts', 'reward-sack', 'reward-box', 'reward-gift', 'reward-gate', 'reward-nailgun', 'reward-gears', 'reward-medal'],
}
for path, names in GRIDS.items():
    f = os.path.join(ROOT, path + '.png')
    if not os.path.exists(f):
        continue
    a = clean(remove_white(np.array(Image.open(f).convert('RGBA'))))
    g = slice_grid(a, names, 200, 200, rows_n=2)
    if not g:
        print(path, 'grid failed', file=sys.stderr)
        continue
    result += g
# 기체 동작 (poses/<id>.png: 한 줄, 걷기 3장 + 던져질 때 1장). 같은 배율로 잘라 pose-<id>-<n>
POSES = {'basic': 4, 'balloon': 4, 'heavy': 4, 'amphib': 4, 'bomber': 4, 'hook': 4, 'shield': 4, 'smoke': 4, 'giant': 3, 'boss-c1': 3}
for pid, n in POSES.items():
    f = os.path.join(ROOT, 'poses', pid + '.png')
    if not os.path.exists(f):
        continue
    raw = remove_white(np.array(Image.open(f).convert('RGBA')), force=pid == 'hook')
    a = clean(raw, 160)
    g = slice_grid(a, [f'pose-{pid}-{i}' for i in range(n)], 400, 300, same_scale=True, rows_n=1)
    if not g:
        print(pid, 'pose grid failed', file=sys.stderr)
        continue
    result += g
# 옥상 일꾼 쏘는 동작 (poses/allies/<무기>.png: 한 줄 3장, 겨누기, 쏘기, 되돌리기). ally-<일꾼>-<n>
# 세 장을 같은 상자(같은 배율, 같은 왼쪽 끝, 같은 위아래)로 잘라 몸이 장마다 제자리에 있게 한다
ALLY_POSES = {'nailgun': 'archer', 'harpoon': 'crossbow', 'welder': 'wizard', 'torch': 'pyro', 'foam': 'frost'}
ally_meta = {}
for fname, aid in ALLY_POSES.items():
    f = os.path.join(ROOT, 'poses', 'allies', fname + '.png')
    if not os.path.exists(f):
        continue
    a = clean(remove_white(np.array(Image.open(f).convert('RGBA'))), 160)
    m = a[..., 3] > 0
    rows = runs(m.any(1), gap=24)
    y0, y1 = rows[0][0], rows[-1][1]
    col = m[y0:y1].sum(0).astype(float)
    xs = np.nonzero(col)[0]
    w = (xs[-1] + 1 - xs[0]) / 3
    cuts = [xs[0]] + [int(xs[0] + w * (k - 0.35)) + int(np.argmin(col[int(xs[0] + w * (k - 0.35)):int(xs[0] + w * (k + 0.35))])) for k in (1, 2)] + [xs[-1] + 1]
    boxes = [bbox(a[y0:y1, cuts[k]:cuts[k + 1], 3]) for k in range(3)]
    bw = max(b[2] - b[0] for b in boxes)
    top = min(b[1] for b in boxes)
    bot = max(b[3] for b in boxes)
    k = min(1, 150 / (bot - top))
    for n in range(3):
        bx0 = cuts[n] + boxes[n][0]
        piece = np.zeros((bot - top, bw, 4), np.uint8)
        src_ = a[y0 + top:y0 + bot, bx0:min(cuts[n + 1], bx0 + bw)]
        piece[:, :src_.shape[1]] = src_
        im = Image.fromarray(piece).resize((max(1, round(bw * k)), max(1, round((bot - top) * k))), Image.LANCZOS)
        pth = os.path.join(OUT, f'ally-{aid}-{n}.webp')
        im.save(pth, 'WEBP', quality=86, method=6)
        result.append({'name': f'ally-{aid}-{n}', 'w': im.width, 'h': im.height, 'kb': round(os.path.getsize(pth) / 1024)})
    # 몸 가운데(겨누기 장의 몸통 상자 가운데)가 상자 폭의 몇 할인지. 게임이 발 자리를 맞출 때 쓴다
    b0 = boxes[0]
    ally_meta[aid] = round((b0[2] - b0[0]) / 2 / bw, 3)
if ally_meta:
    json.dump(ally_meta, open(os.path.join(OUT, 'ally-poses.json'), 'w'), indent=1)
# 안내 대화창 얼굴(인물 시트에서 머리와 어깨)과 로미의 하역 장갑 (heroes.png, 1344x752 기준 자리)
hf = src('heroes.png', 'heroes')
if os.path.exists(hf):
    him = Image.open(hf).convert('RGBA')
    sx = him.width / 1344
    for nm, box in (('face-romi', (215, 0, 415, 200)), ('face-finn', (570, 75, 750, 255)), ('face-aida', (905, 0, 1085, 180))):
        c = him.crop(tuple(round(v * sx) for v in box)).resize((160, 160), Image.LANCZOS)
        pth = os.path.join(OUT, nm + '.webp')
        c.save(pth, 'WEBP', quality=86, method=6)
        result.append({'name': nm, 'w': 160, 'h': 160, 'kb': round(os.path.getsize(pth) / 1024)})
    glove = (168, 280, 282, 498) if FLAT else (170, 278, 264, 500)
    g = clean(remove_white(np.array(him.crop(tuple(round(v * sx) for v in glove)))))
    result.append(save_box(g, 'hero-glove', 120, 220))
# 막 사이 이야기 그림 (story/act<n>-end.png, 가로) 은 긴 변 1344 그대로
sdir = os.path.join(ROOT, 'story')
for f in sorted(os.listdir(sdir)) if os.path.isdir(sdir) else []:
    if f.endswith('.png'):
        p = os.path.join(OUT, 'story-' + f[:-8] + '.webp')
        Image.open(os.path.join(sdir, f)).convert('RGB').save(p, 'WEBP', quality=76, method=6)
        result.append({'name': 'story-' + f[:-8], 'w': 1344, 'h': 752, 'kb': round(os.path.getsize(p) / 1024)})
# 2막 보스 (투명, 왼쪽 보기)
if os.path.exists(os.path.join(ROOT, 'boss-c2.png')):
    b2 = clean(remove_white(np.array(Image.open(os.path.join(ROOT, 'boss-c2.png')).convert('RGBA'))), 200)
    result.append(save(b2, 'enemy-boss2', 300))
# 카드 그림 (cards/<카드 id>.png, 3:4) 은 330x440 으로
cdir = os.path.join(ROOT, 'cards')
for f in sorted(os.listdir(cdir)) if os.path.isdir(cdir) else []:
    if f.endswith('.png'):
        p = os.path.join(OUT, 'card-' + f[:-4] + '.webp')
        Image.open(os.path.join(cdir, f)).convert('RGB').resize((330, 440), Image.LANCZOS).save(p, 'WEBP', quality=82, method=6)
        result.append({'name': 'card-' + f[:-4], 'w': 330, 'h': 440, 'kb': round(os.path.getsize(p) / 1024)})
for sheet, names in SHEETS.items():
    if sheet_path(sheet):
        result += slice_sheet(sheet, names)
h = clean(remove_white(np.array(Image.open(src('house.png', 'house')).convert('RGBA'))))
result.append(save(h, 'house', MAX_H['house']))
for i in (1, 2, 3):
    p = os.path.join(OUT, f'bg-c{i}.webp')
    Image.open(src(f'bg-c{i}.png', f'bg-c{i}')).convert('RGB').save(p, 'WEBP', quality=80, method=6)
    result.append({'name': f'bg-c{i}', 'w': 752, 'h': 1344, 'kb': round(os.path.getsize(p) / 1024)})
# 색 보정(clear_up)은 쓰지 않는다: 원본이 이미 밝은 버전
for r in result:
    print(r)
json.dump(result, open(os.path.join(OUT, 'sizes.json'), 'w'), ensure_ascii=False, indent=1)
