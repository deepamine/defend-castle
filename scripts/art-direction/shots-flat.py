"""평면 포스터풍 적용 뒤 화면 찍기 (390x844, 2배). 개발 서버(npx vite --port 5291)를 띄운 뒤
python3 scripts/art-direction/shots-flat.py docs/qa/shots-flat
제목, 지도(1막), 1막, 2막, 3막 플레이, 결과, 상점, 기술 나무, 그리고 플레이 3장의 흑백본(-gray)
"""
import asyncio, json, time, sys, os
from playwright.async_api import async_playwright
from PIL import Image, ImageOps
OUT = sys.argv[1].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:5291/defend-castle/?debug'
today = time.strftime('%Y-%m-%d')
save = {"v": 1, "stars": {str(i): 3 for i in range(1, 30)}, "best": {}, "gold": 2400, "ups": {}, "skills": [], "hearts": {"n": 5, "t": int(time.time() * 1000)},
        "boosters": {}, "powers": {}, "login": {"last": today, "day": 3}, "missions": {"day": "", "ids": [], "prog": {}, "claimed": []},
        "stats": {}, "ach": [], "daily": {"day": "", "best": 0, "plays": 0, "total": 0}}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(f"localStorage.setItem('dc.save.v1', {json.dumps(json.dumps(save))});localStorage.setItem('dc.tutorial','1');localStorage.setItem('muted','1');")
        pg = await ctx.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(3000)
        await pg.screenshot(path=OUT + '01-title.png')
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + '02-map.png')
        for name, n in (('03-act1', 5), ('04-act2', 14), ('05-act3', 21)):
            await pg.evaluate(f"__start({n}); window.__pin=setInterval(()=>{{__game.castleHp=Math.max(__game.castleHp,70)}},100)")
            await pg.wait_for_timeout(8000)
            await pg.screenshot(path=OUT + name + '.png')
            Image.open(OUT + name + '.png').convert('L').save(OUT + name + '-gray.png')
            await pg.evaluate("clearInterval(window.__pin)")
        await pg.evaluate("__game.phase='win'; __overlay('win')"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT + '06-result.png')
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(800)
        await pg.evaluate("__shop('shop')"); await pg.wait_for_timeout(1000)
        await pg.screenshot(path=OUT + '07-shop.png')
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(800)
        await pg.evaluate("__shop('tree')"); await pg.wait_for_timeout(1000)
        await pg.screenshot(path=OUT + '08-tree.png')
        await b.close()
asyncio.run(main())
