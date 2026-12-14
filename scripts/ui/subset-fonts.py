"""게임 글씨 파일 줄이기. 원본 TTF(구글 폰트 ofl/blackhansans, ofl/ibmplexsanskr)를 받아 둔 폴더를 넘긴다.
python3 scripts/ui/subset-fonts.py <원본 폴더>
- 제목 글씨(검은고딕): 게임 글(texts.ko.json, src/*.ts)에 나오는 글자와 ASCII만
- 본문 글씨(IBM Plex Sans KR 500, 700): 위 글자 + 자주 쓰는 한글 2,350자(KS X 1001)
IBM Plex 는 예약 이름(Plex)이 있어 줄인 파일의 이름을 BB Body 로 바꾼다(OFL 1.1 조건).
"""
import sys, glob, re, os
from fontTools import subset
from fontTools.ttLib import TTFont
SRC = sys.argv[1]
OUT = 'src/fonts/'
game = set()
for f in ['src/content/texts.ko.json', *glob.glob('src/*.ts'), *glob.glob('src/editor/*.ts'), 'index.html']:
    game |= set(open(f, encoding='utf-8').read())
game = {c for c in game if ord(c) >= 32}
ascii_ = {chr(i) for i in range(32, 127)} | set('·×—–…“”‘’★☆✓✕%°↑↓←→▶')
ks = set()
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF):
        try: ks.add(bytes([a, b]).decode('euc-kr'))
        except Exception: pass
def run(src, dst, chars, rename=None):
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.name_IDs = ['*']; opt.notdef_outline = True
    f = TTFont(src)
    if rename:
        for r in f['name'].names:
            if r.nameID in (1, 4, 16):
                r.string = rename + ('' if r.nameID == 1 or r.nameID == 16 else '')
            elif r.nameID == 6:
                r.string = rename.replace(' ', '') + '-' + os.path.basename(src).split('-')[-1][:-4]
            elif r.nameID == 3:
                r.string = rename
    s = subset.Subsetter(opt); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f)
    f.flavor = 'woff2'; f.save(dst)
    print(dst, os.path.getsize(dst) // 1024, 'KB', len(chars), '자')
run(f'{SRC}/BlackHanSans-Regular.ttf', OUT + 'BlackHanSans-game.woff2', game | ascii_)
# 영어 게임 이름: Big Shoulders Display(가변)를 굵기 900 하나로 고정하고 영문만
if os.path.exists(f'{SRC}/BigShouldersDisplay.ttf'):
    from fontTools.varLib import instancer
    f = instancer.instantiateVariableFont(TTFont(f'{SRC}/BigShouldersDisplay.ttf'), {'wght': 900})
    opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['*']; opt.name_IDs = ['*']
    s = subset.Subsetter(opt); s.populate(unicodes=list(range(32, 127)) + [0xA0, 0x2019]); s.subset(f)
    f.flavor = 'woff2'; f.save(OUT + 'BigShoulders-Black.woff2'); print(OUT + 'BigShoulders-Black.woff2')
for w in ('Medium', 'Bold'):
    run(f'{SRC}/IBMPlexSansKR-{w}.ttf', OUT + f'BBBody-{w}.woff2', game | ascii_ | ks, 'BB Body')
