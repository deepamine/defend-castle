"""art/flat/ui6/*.png 를 게임에서 쓰는 art/flat/sprites/ui6-<이름>.webp 로 바꾼다. icons6.png 는 128 칸으로 잘라 ui6-ic-<이름>.webp
python3 scripts/ui/ui6-webp.py
"""
import glob, os
from PIL import Image
SRC = 'art/flat/ui6/'; DST = 'art/flat/sprites/'
EXTRA = ['lunch', 'ad', 'share', 'heal']  # icons-extra.png 한 줄 4칸
ICONS = ['star', 'parts', 'box', 'wrench', 'sound', 'mute', 'lock', 'gift', 'clipboard', 'trophy', 'calendar', 'shop', 'tree', 'retry', 'close', 'check']
for f in sorted(glob.glob(SRC + '*.png')):
    n = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA')
    if n == 'icons6':
        c = im.width // 8
        for k, name in enumerate(ICONS):
            im.crop(((k % 8) * c, (k // 8) * c, (k % 8 + 1) * c, (k // 8 + 1) * c)).save(DST + f'ui6-ic-{name}.webp', quality=90, method=6)
        continue
    if n == 'badges':  # 업적 배지: badge-1 ~ badge-12 (옛 art/flat/ui/badges.png 를 자른 것을 덮는다)
        for k in range(12):
            im.crop(((k % 6) * 160, (k // 6) * 160, (k % 6 + 1) * 160, (k // 6 + 1) * 160)).save(DST + f'badge-{k + 1}.webp', quality=86, method=6)
        continue
    if n == 'icons-extra':
        for k, name in enumerate(EXTRA):
            im.crop((k * 128, 0, (k + 1) * 128, 128)).save(DST + f'ui6-ic-{name}.webp', quality=90, method=6)
        continue
    im.save(DST + f'ui6-{n}.webp', quality=92, method=6)
    print(n, im.size)
