"""UI 전후 비교용 화면 찍기 (390x844 세로, 844x390 가로, 2배). 개발 서버(npx vite --port 5291)를 띄운 뒤
python3 scripts/ui/shots-ui.py docs/qa/shots-ui/before [land]
제목, 지도, 스테이지 창, 전투 HUD, 카드 고르기, 결과, 상점, 기술 나무, 업적, 설정, 출석, 튜토리얼 안내
"""
import asyncio, json, time, sys, os
from playwright.async_api import async_playwright
OUT = sys.argv[1].rstrip('/') + '/'
LAND = len(sys.argv) > 2 and sys.argv[2] == 'land'
os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:5291/defend-castle/?debug'
today = time.strftime('%Y-%m-%d')
stars = {str(i): (3 if i < 9 else 2 if i < 13 else 1) for i in range(1, 15)}
save = {"v": 1, "stars": stars, "best": {"5": 1830}, "gold": 2400, "ups": {"wall": 2}, "skills": ["t1", "a1"], "hearts": {"n": 4, "t": int(time.time() * 1000)},
        "boosters": {"hp": 1}, "powers": {}, "login": {"last": "", "day": 3}, "missions": {"day": "", "ids": [], "prog": {}, "claimed": []},
        "stats": {"kills": 260, "throws": 900, "combo": 9, "wins": 12}, "ach": [], "daily": {"day": "", "best": 0, "plays": 0, "total": 0}}
VW, VH = (844, 390) if LAND else (390, 844)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': VW, 'height': VH}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(f"localStorage.setItem('dc.save.v1', {json.dumps(json.dumps(save))});localStorage.setItem('muted','1');" + ("" if True else ""))
        pg = await ctx.new_page()
        async def shot(name, wait=900):
            await pg.wait_for_timeout(wait)
            await pg.screenshot(path=OUT + name + '.jpg', quality=86)
        await pg.goto(URL); await pg.wait_for_timeout(3000)
        await shot('01-title', 0)
        await pg.evaluate("__game.toMap()"); await shot('02-map', 1500)
        await pg.evaluate("document.querySelector('#modal').className=''")
        await pg.evaluate("__login()"); await shot('11-login')
        await pg.evaluate("__stage(9)"); await shot('03-stage')
        await pg.evaluate("__list('ach')"); await shot('09-achievements')
        await pg.evaluate("__settings()"); await shot('10-settings')
        await pg.evaluate("document.querySelector('#modal').className='';document.querySelector('#modal').innerHTML=''")
        # 튜토리얼: 1스테이지 처음
        await pg.evaluate("localStorage.removeItem('dc.tutorial'); __start(1)"); await shot('12-tutorial', 4000)
        await pg.evaluate("localStorage.setItem('dc.tutorial','1'); document.getElementById('tut')?.remove()")
        await pg.evaluate("__start(5); window.__pin=setInterval(()=>{__game.castleHp=Math.max(__game.castleHp,70)},100)")
        await shot('04-battle', 7000)
        await pg.evaluate("clearInterval(window.__pin); __game.pickChoices(); __game.setPhase('pick')"); await shot('05-cards', 1200)
        await pg.evaluate("__game.phase='win'; __game.maxCombo=7; __game.score=1650; __game.gold=120; __overlay('win')"); await shot('06-result', 2200)
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('#modal').className=''")
        await pg.evaluate("__shop('shop')"); await shot('07-shop')
        await pg.evaluate("__shop('tree')"); await shot('08-tree')
        await b.close()
asyncio.run(main())
