"""UI 셋째 묶음 전후 비교용 화면 찍기 (390x844 세로, 2배). 개발 서버(npx vite --port 5291)를 띄운 뒤
python3 scripts/ui/shots-ui3.py docs/qa/shots-ui/before3
shots-ui.py 의 열두 화면에 더해 패배, 부활, 선단 습격 창과 결과, 미션, 도시락, 일시정지(판 중 설정), 이야기 장면, 공유 창을 찍고
화면마다 콘솔 오류, 작은 터치, 글자 넘침, 이모지, 둥근 모서리, 흐린 그림자, 그라데이션을 check.txt 에 적는다
"""
import asyncio, json, time, sys, os
from playwright.async_api import async_playwright
OUT = sys.argv[1].rstrip('/') + '/'
os.makedirs(OUT, exist_ok=True)
URL = 'http://localhost:5291/defend-castle/?debug'
stars = {str(i): (3 if i < 9 else 2 if i < 13 else 1) for i in range(1, 15)}
save = {"v": 1, "stars": stars, "best": {"5": 1830}, "gold": 2400, "ups": {"wall": 2}, "skills": ["t1", "a1"], "hearts": {"n": 4, "t": int(time.time() * 1000)},
        "boosters": {"hp": 1}, "powers": {}, "login": {"last": "", "day": 3}, "missions": {"day": "", "ids": [], "prog": {}, "claimed": []},
        "stats": {"kills": 3200, "throws": 900, "combo": 9, "wins": 12, "bosses": 1}, "ach": ["kill500"], "daily": {"day": "", "best": 0, "plays": 0, "total": 0}}
CHECK = r"""() => { const out = []; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  for (const e of document.querySelectorAll('#game button, #game input')) { if (!vis(e) || e.closest('#overlay:empty')) continue; const r = e.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) out.push('작은 터치 ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.className || e.id) + ' ' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 14)); }
  for (const e of document.querySelectorAll('#game button, #game b, #game small, #game p, #game span')) { if (!vis(e)) continue; if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') out.push('넘침 ' + (e.className || e.tagName) + ' ' + e.textContent.trim().slice(0, 14)); }
  const emo = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{2194}-\u{21FF}]/u;
  for (const e of document.querySelectorAll('#game *')) { if (!vis(e)) continue; const cs = getComputedStyle(e);
    for (const n of e.childNodes) if (n.nodeType === 3 && emo.test(n.textContent)) out.push('이모지 ' + n.textContent.trim().slice(0, 20));
    if (cs.boxShadow !== 'none' && /px [1-9]\d*px [1-9]/.test(cs.boxShadow.replace(/rgba?\([^)]*\)/g, ''))) out.push('흐린 그림자 ' + (e.className || e.tagName) + ' ' + cs.boxShadow.slice(0, 40));
    if (/gradient/.test(cs.backgroundImage) && !/repeating-linear/.test(cs.backgroundImage)) out.push('그라데이션 ' + (e.className || e.tagName));
    if (parseFloat(cs.borderTopLeftRadius) > 6 && e.tagName === 'BUTTON') out.push('둥근 버튼 ' + e.className);
    if (e.tagName === 'svg' && e.closest('#game') && e.classList.contains('ico')) out.push('SVG 아이콘 ' + (e.parentElement.className || e.parentElement.tagName)); }
  return [...new Set(out)]; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.add_init_script(f"if(!sessionStorage.getItem('seeded')){{localStorage.setItem('dc.save.v1', {json.dumps(json.dumps(save))});localStorage.setItem('muted','1');localStorage.setItem('dc.tutorial','1');localStorage.setItem('dc.mapSeen','14');sessionStorage.setItem('seeded','1')}}")
        pg = await ctx.new_page()
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        report = []
        async def shot(name, wait=900):
            await pg.wait_for_timeout(wait)
            await pg.screenshot(path=OUT + name + '.jpg', quality=86)
            for line in await pg.evaluate(CHECK): report.append(name + ': ' + line)
            while errs: report.append(name + ': 콘솔 오류 ' + errs.pop(0)[:160])
        clear = "document.querySelector('#modal').className='';document.querySelector('#modal').innerHTML=''"
        await pg.goto(URL); await pg.wait_for_timeout(3000)
        await shot('01-title', 0)
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(800); await pg.evaluate(clear); await shot('02-map', 900)
        await pg.evaluate("__login()"); await shot('11-login')
        await pg.evaluate("__stage(9)"); await shot('03-stage')
        await pg.evaluate("__list('ach')"); await shot('09-achievements')
        await pg.evaluate("__list('missions')"); await shot('17-missions')
        await pg.evaluate("__hearts()"); await shot('18-hearts')
        await pg.evaluate("__dailySheet()"); await shot('15-daily')
        await pg.evaluate("__settings()"); await shot('10-settings')
        await pg.evaluate(clear)
        await pg.evaluate("localStorage.removeItem('dc.tutorial'); __start(1)"); await shot('12-tutorial', 4000)
        await pg.evaluate("localStorage.setItem('dc.tutorial','1'); document.getElementById('tut')?.remove()")
        await pg.evaluate("__start(5); window.__pin=setInterval(()=>{__game.castleHp=Math.max(__game.castleHp,70)},100)")
        await shot('04-battle', 7000)
        await pg.evaluate("__settings()"); await shot('19-pause'); await pg.evaluate(clear)
        await pg.evaluate("clearInterval(window.__pin); __game.pickChoices(); __game.setPhase('pick')"); await shot('05-cards', 1200)
        await pg.evaluate("__game.phase='win'; __game.maxCombo=7; __game.score=1650; __game.gold=120; __overlay('win')"); await shot('06-result', 2200)
        await pg.evaluate("__game.phase='over'; __game.revived=false; __overlay('over')"); await shot('14-revive')
        await pg.evaluate("__game.revived=true; __game.maxCombo=12; __overlay('over')"); await shot('13-over')
        await pg.evaluate("document.querySelector('.icon-btn.cap')?.click()"); await shot('21-share', 1200); await pg.evaluate(clear)
        await pg.evaluate("__start(5)"); await pg.wait_for_timeout(1500)
        await pg.evaluate("__daily()"); await pg.wait_for_timeout(2500)
        await pg.evaluate("__game.phase='over'; __game.score=2100; __overlay('over')"); await shot('16-daily-end', 1200)
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(600); await pg.evaluate(clear)
        await pg.evaluate("__shop('shop')"); await shot('07-shop')
        await pg.evaluate("__shop('tree')"); await shot('08-tree')
        await pg.evaluate("__game.toMap()"); await pg.wait_for_timeout(400)
        await pg.evaluate("__story && __story(0)"); await shot('20-story', 2500)
        await b.close()
        open(OUT + 'check.txt', 'w').write('\n'.join(report) + '\n')
        print('\n'.join(report) or '걸린 것 없음')
asyncio.run(main())
