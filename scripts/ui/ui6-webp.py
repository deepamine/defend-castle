"""art/flat/ui6/*.png 를 게임에서 쓰는 art/flat/sprites/ui6-<이름>.webp 로 바꾼다. icons6.png 는 128 칸으로 잘라 ui6-ic-<이름>.webp
python3 scripts/ui/ui6-webp.py
"""
import glob, os
from PIL import Image
SRC = 'art/flat/ui6/'; DST = 'art/flat/sprites/'
ICONS = ['star', 'parts', 'box', 'wrench', 'sound', 'mute', 'lock', 'gift', 'clipboard', 'trophy', 'calendar', 'shop', 'tree', 'retry', 'close', 'check']
for f in sorted(glob.glob(SRC + '*.png')):
    n = os.path.basename(f)[:-4]
    im = Image.open(f).convert('RGBA')
    if n == 'icons6':
        c = im.width // 8
        for k, name in enumerate(ICONS):
            im.crop(((k % 8) * c, (k // 8) * c, (k % 8 + 1) * c, (k // 8 + 1) * c)).save(DST + f'ui6-ic-{name}.webp', quality=90, method=6)
        continue
    im.save(DST + f'ui6-{n}.webp', quality=92, method=6)
    print(n, im.size)
