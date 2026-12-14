"""아트 방향 시안 미리보기: 지금 화면 스크린샷에 코드로 색 보정을 걸어 본다.

입력: 같은 장면을 세 번 찍은 스크린샷 (layers.py)
  play-full  전체, play-noui  UI 숨김, play-bg  적과 효과도 지움
  title-full 전체, title-art  UI 숨김
세 장의 차이로 UI, 적, 배경 마스크를 만들고 단계마다 따로 보정한다.
(게임 에셋과 코드는 건드리지 않는다. 결과는 docs/art/direction-2026-12-15/)

python3 scripts/art-direction/grade.py <layers 폴더> <출력 폴더>
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)


def load(n):
    return np.asarray(Image.open(os.path.join(SRC, n)).convert('RGB')).astype(np.float32) / 255.0


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0


def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


def sat(a, k):
    l = lum(a)[..., None]
    return np.clip(l + (a - l) * k, 0, 1)


def contrast(a, k, pivot=0.5):
    return np.clip((a - pivot) * k + pivot, 0, 1)


def ramp(a, stops):
    """그라데이션 맵: 밝기를 색 띠에 대응시킨다. stops = [(위치, hex), ...]"""
    l = lum(a)
    xs = np.array([s[0] for s in stops], np.float32)
    cs = np.stack([hexc(s[1]) for s in stops])
    out = np.stack([np.interp(l, xs, cs[:, c]) for c in range(3)], -1)
    return out


def mix(a, b, t):
    if np.ndim(t) == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def blur_mask(m, r):
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
    return np.asarray(im).astype(np.float32) / 255.0


def hue_sat(a):
    mx, mn = a.max(-1), a.min(-1)
    return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)


def quantize(a, pal, mask=None):
    """가장 가까운 잉크로 바꾼다 (판화풍). mask가 있으면 그 자리만."""
    cs = np.stack([hexc(c) for c in pal])
    d = ((a[..., None, :] - cs[None, None]) ** 2 * np.array([0.9, 1.2, 0.7])).sum(-1)
    q = cs[d.argmin(-1)]
    return q if mask is None else mix(a, q, mask)


def game_box(full):
    """나무 여백을 뺀 게임 영역 (위아래 행 범위)"""
    h = full.shape[0]
    return int(h * 0.0885), int(h * 0.912)


# ---------------- 방향 정의 ----------------
DIRS = {
    'A': dict(
        name='A 금빛 오후',
        palette=['#3E7C7A', '#E8B96A', '#A4523A', '#24404A', '#F3D9B1', '#F1E6CF', '#2A2420', '#E2492F'],
        ramp=[(0, '#1A2C36'), (0.3, '#2F6467'), (0.55, '#B98A55'), (0.8, '#F0C887'), (1, '#FFF1D6')],
        ramp_k=0.3, sat=1.05, con=1.1, rim_k=0.35, fg_tint='#9C7A66', fg_k=0.55,
        light=('#FFB45A', '#2E6A78', 0.75),
        haze='#F0D2A0', haze_k=0.22, far_con=0.78, far_sat=0.85,
        act_con=1.22, act_gain=0.9, act_sat=1.0,
        ui_ramp=[(0, '#2A2420'), (0.45, '#7A5E42'), (0.8, '#E6D6B6'), (1, '#F6ECD8')], ui_accent='#E2492F',
        letter='#2A2420',
    ),
    'B': dict(
        name='B 바다 안개',
        palette=['#5D7480', '#C9D3D6', '#7F9C9F', '#2B3942', '#ECE7DC', '#9A5A3C', '#1E2529', '#F06A2A'],
        ramp=[(0, '#18232A'), (0.3, '#3F5560'), (0.6, '#8EA3A8'), (0.85, '#D7DEDC'), (1, '#F4F3EE')],
        ramp_k=0.55, sat=0.75, con=1.14, rim_k=0.45, light=('#E8E4D8', '#5A7686', 0.45), fg_tint='#6F8189', fg_k=0.6,
        haze='#CDD8DA', haze_k=0.5, far_con=0.55, far_sat=0.5,
        act_con=1.35, act_gain=0.78, act_sat=0.85,
        ui_ramp=[(0, '#1E2529'), (0.45, '#55636A'), (0.8, '#DCDAD2'), (1, '#F1EEE6')], ui_accent='#F06A2A',
        letter='#1E2529',
    ),
    'C': dict(
        name='C 판화 여섯 잉크',
        palette=['#23305A', '#F2E8D0', '#DE5B34', '#8FA88A', '#D8A247', '#9CC3CF', '#9B4A3A', '#1B1B22'],
        ramp=[(0, '#1B1B22'), (0.3, '#23305A'), (0.6, '#8FA88A'), (0.85, '#F2E8D0'), (1, '#FBF5E6')],
        ramp_k=0.25, sat=0.9, con=1.05, rim_k=0.95, rim_r=3, fg_tint='#7D86A8', fg_k=0.45,
        haze='#E6E4D2', haze_k=0.4, far_con=0.6, far_sat=0.6,
        act_con=1.2, act_gain=0.9, act_sat=1.0,
        ui_ramp=[(0, '#1B1B22'), (0.45, '#23305A'), (0.8, '#E9DEC4'), (1, '#F2E8D0')], ui_accent='#DE5B34',
        letter='#1B1B22',
        inks=['#23305A', '#F2E8D0', '#DE5B34', '#8FA88A', '#D8A247', '#9CC3CF', '#9B4A3A', '#1B1B22', '#5E7F86', '#C9B48E'],
        far_inks=['#F2E8D0', '#9CC3CF', '#C9DCD6', '#8FA88A', '#B9CBB8'],
    ),
}


def grade(full, ui_m, act_m, far_m, game_m, fg_m, D, rim=True):
    a = full.copy()
    # 1. 전체: 색 띠 + 채도 낮추기 (따로 생성한 그림을 한 빛 아래로 묶는다)
    r = ramp(a, D['ramp'])
    # 색 모드: 띠의 색만 가져오고 밝기는 원래 그림을 지킨다
    rc = np.clip(r * (lum(a) / np.maximum(lum(r), 1e-3))[..., None], 0, 1)
    g = mix(sat(a, D['sat']), rc, D['ramp_k'])
    g = mix(g, r, D.get('ramp_n', 0.08))
    g = contrast(g, D.get('con', 1.06), 0.5)
    # 빛 방향 하나로 묶기: 오른쪽 위에서 오는 빛, 왼쪽 아래는 그림자 색 (소프트 라이트)
    if 'light' in D:
        wc, cc, k = D['light']
        h, w = g.shape[:2]
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        t = np.clip((xx / w) * 0.45 + (1 - yy / h) * 0.75, 0, 1)[..., None]
        b = mix(np.broadcast_to(hexc(cc), g.shape), np.broadcast_to(hexc(wc), g.shape), t)
        b = 0.5 + (b - 0.5) * k
        sl = (1 - 2 * b) * g * g + 2 * b * g
        g = np.clip(mix(g, sl, (1 - ui_m)), 0, 1)
    # 가까운 앞 바닥(계단, 담)은 어둡게 눌러 시선을 판으로 모은다
    g = mix(g, g * hexc(D['fg_tint']) * 1.0, fg_m * D['fg_k'])
    # 2. 먼 배경: 공기 색으로 덮고 대비, 채도를 낮춘다
    hz = hexc(D['haze'])
    far = sat(contrast(g, D['far_con'], 0.62), D['far_sat'])
    far = mix(far, np.broadcast_to(hz, far.shape), D['haze_k'])
    g = mix(g, far, far_m)
    # 3. 적: 대비를 가장 높게, 살짝 어둡게 해 배경에서 떼어낸다
    act = sat(contrast(g * D['act_gain'], D['act_con'], 0.45), D['act_sat'])
    g = mix(g, act, act_m)
    # 4. UI: 중립 종이색 띠, 채도 높던 자리(체력 막대, 버튼 면)만 강조색
    u = ramp(full, D['ui_ramp'])
    # 나무 판(갈색, 중간 밝기)은 종이로, 밝은 주황 버튼과 체력 막대만 강조색
    hot = smooth(0.86, 0.95, hue_sat(full)) * smooth(0.38, 0.55, lum(full))
    warm = (full[..., 0] > full[..., 2]).astype(np.float32)
    shade = (0.55 + 0.6 * lum(full)[..., None])
    u = mix(u, np.broadcast_to(hexc(D['ui_accent']), u.shape) * shade, hot * warm * 0.8)
    u = mix(u, np.broadcast_to(hexc(D['palette'][0]), u.shape) * shade, hot * (1 - warm) * 0.55)
    g = mix(g, np.clip(u, 0, 1), ui_m)
    # 5. 게임 밖 여백
    g = mix(np.broadcast_to(hexc(D['letter']), g.shape), g, game_m)
    if 'inks' in D:  # 판화: 평평한 면 + 제한 잉크, 먼 곳은 옅은 잉크만
        def med(x, n, k):
            im = Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8))
            for _ in range(n):
                im = im.filter(ImageFilter.MedianFilter(k))
            return np.asarray(im).astype(np.float32) / 255
        s_bg = mix(med(g, 2, 5), med(g, 3, 9), smooth(0.2, 0.5, far_m))
        s_act = med(g, 1, 3)
        q = quantize(s_bg, D['inks'])
        qf = quantize(med(g, 3, 13), D['far_inks'])
        q = mix(q, qf, smooth(0.3, 0.6, far_m))
        q = np.asarray(Image.fromarray((q * 255).astype(np.uint8)).filter(ImageFilter.ModeFilter(9))).astype(np.float32) / 255
        q = mix(q, quantize(s_act, D['inks']), smooth(0.3, 0.6, act_m))
        q = mix(q, quantize(g, [D['ui_ramp'][0][1], D['ui_ramp'][-1][1], D['ui_accent'], D['palette'][0], '#C9B48E']), ui_m)
        rng = np.random.default_rng(3)
        grain = rng.normal(0, 0.02, q.shape[:2]).astype(np.float32)[..., None]
        g = np.clip(mix(q, g, 0.1) + grain, 0, 1)
        g = mix(np.broadcast_to(hexc(D['letter']), g.shape), g, game_m)
    # 적 테두리: 실루엣을 먹선 한 줄로 떼어낸다
    if rim:
        m = (act_m > 0.5).astype(np.float32)
        edge = np.clip(blur_mask(m, D.get('rim_r', 2.5)) * 2.5, 0, 1) * (1 - m)
        g = mix(g, np.broadcast_to(hexc(D['letter']), g.shape), edge * D.get('rim_k', 0.6))
    return g


def save(a, n):
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, n.replace('.png', '.jpg')), quality=90)


# ---------------- 플레이 화면 마스크 ----------------
P, Pn, Pb = load('play-full.png'), load('play-noui.png'), load('play-bg.png')
H, W = P.shape[:2]
y0, y1 = game_box(P)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
game_m = ((yy >= y0) & (yy < y1)).astype(np.float32)
ui_p = blur_mask(np.clip((np.abs(P - Pn).sum(-1) - 0.08) / 0.35, 0, 1), 1.5) * game_m
ui_p = np.maximum(ui_p, 0)
act_p = blur_mask((np.abs(Pn - Pb).sum(-1) > 0.16).astype(np.float32), 2)
# 파란집과 옥상 일꾼: 중간 거리, 보정은 전체 값만
hx0, hx1, hy0, hy1 = W * 0.31, W * 0.69, y0 + (y1 - y0) * 0.39, y0 + (y1 - y0) * 0.75
house = ((xx > hx0) & (xx < hx1) & (yy > hy0) & (yy < hy1)).astype(np.float32)
# 먼 배경: 위로 갈수록 멀다. 땅(적이 걷는 줄) 근처는 0
gy = (yy - y0) / (y1 - y0)
fg_p = smooth(0.78, 0.98, gy) * (1 - ui_p) * game_m
far_p = smooth(0.72, 0.42, gy) * (1 - blur_mask(house, 12)) * (1 - act_p) * (1 - ui_p) * game_m

# ---------------- 제목 화면 마스크 ----------------
T, Ta = load('title-full.png'), load('title-art.png')
ty0, ty1 = game_box(T)
tgm = ((yy >= ty0) & (yy < ty1)).astype(np.float32)
ui_t = blur_mask(np.clip((np.abs(T - Ta).sum(-1) - 0.08) / 0.35, 0, 1), 1.5) * tgm
tgy = (yy - ty0) / (ty1 - ty0)
# 왼쪽 아래 아이들과 담장은 가깝다
near_t = smooth(0.42, 0.3, xx / W) * smooth(0.4, 0.55, tgy)
far_t = smooth(0.8, 0.35, tgy) * (1 - near_t) * (1 - ui_t) * tgm
act_t = near_t * 0.6 * (1 - ui_t)
fg_t = smooth(0.85, 1.0, tgy) * (1 - ui_t) * tgm

save(P, 'now-play.png')
save(T, 'now-title.png')
for k, D in DIRS.items():
    save(grade(P, ui_p, act_p, far_p, game_m, fg_p, D), f'{k}-play.png')
    save(grade(T, ui_t, act_t, far_t, tgm, fg_t, D, rim=False), f'{k}-title.png')
    print('done', k)
