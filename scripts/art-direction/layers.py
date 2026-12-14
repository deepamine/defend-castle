"""grade.py 입력 만들기. 개발 서버(npx vite --port 5291)를 띄운 뒤 같은 장면을
UI 있음, UI 없음, 적 없음으로 찍는다 (390x844, 2배).
python3 scripts/art-direction/layers.py <출력 폴더>
"""
import asyncio, json, time, sys
from playwright.async_api import async_playwright
OUT = sys.argv[1].rstrip('/') + '/'
import os; os.makedirs(OUT,exist_ok=True)
URL='http://localhost:5291/defend-castle/?debug'
today=time.strftime('%Y-%m-%d')
save={"v":1,"stars":{str(i):3 for i in range(1,15)},"best":{},"gold":2400,"ups":{},"skills":[],"hearts":{"n":5,"t":int(time.time()*1000)},
 "boosters":{},"powers":{},"login":{"last":today,"day":3},"missions":{"day":"","ids":[],"prog":{},"claimed":[]},
 "stats":{},"ach":[],"daily":{"day":"","best":0,"plays":0,"total":0}}
HIDE_UI="#hud,#powers,#toast,#overlay>*{visibility:hidden!important}"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
    await ctx.add_init_script(f"localStorage.setItem('dc.save.v1', {json.dumps(json.dumps(save))});localStorage.setItem('dc.tutorial','1');localStorage.setItem('muted','1');")
    pg=await ctx.new_page()
    await pg.goto(URL); await pg.wait_for_timeout(2500)
    await pg.screenshot(path=OUT+'title-full.png')
    h=await pg.add_style_tag(content=HIDE_UI); await pg.wait_for_timeout(200)
    await pg.screenshot(path=OUT+'title-art.png')
    await h.evaluate("e=>e.remove()")
    await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(800)
    await pg.evaluate("__start(5); window.__pin=setInterval(()=>{__game.castleHp=Math.max(__game.castleHp,70)},100)"); await pg.wait_for_timeout(7500)
    await pg.evaluate("__game.update=()=>{}"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=OUT+'play-full.png')
    h=await pg.add_style_tag(content=HIDE_UI); await pg.wait_for_timeout(200)
    await pg.screenshot(path=OUT+'play-noui.png')
    await pg.evaluate("__game.enemies=[];__game.arrows=[];__game.effects=[];__game.popups=[]"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=OUT+'play-bg.png')
    await b.close()
asyncio.run(main())
