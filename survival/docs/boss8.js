// node boss8.js <html> <outdir> si...: boss fall, landing, each attack name, breaking apart
const { chromium } = require('playwright'); const fs = require('fs');
const [,, html, out, ...sis] = process.argv; fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ stg: 40, intro: true, hero: 'romi' })); window.__god = 1; window.__bot = () => [0, 0]; });
  await pg.goto('file://' + html); await pg.waitForTimeout(700);
  await pg.click('[data-a="go"]'); await pg.waitForTimeout(250); await pg.click('[data-a="h_romi"]'); await pg.waitForTimeout(300);
  const snap = async n => { await pg.evaluate(() => { G.state = 'pause' }); await pg.waitForTimeout(60); await pg.screenshot({ path: `${out}/${n}.png` }); await pg.evaluate(() => { G.state = 'play' }); };
  for (const si of sis) {
    await pg.evaluate(si => { start(+si); G.pend = 0; G.state = 'play'; hide(); G.p.need = 1e9; G.t = BOSS_AT - 3.2; G.ev.bw = 0; }, si);
    await pg.waitForTimeout(1500); await snap(`b${si}-0warn`);
    await pg.waitForFunction(() => G.boss && G.boss.drop > 0 && G.boss.drop < .45, null, { timeout: 8000 }).catch(() => { }); await snap(`b${si}-1fall`);
    await pg.waitForFunction(() => G.boss && !(G.boss.drop > 0), null, { timeout: 4000 }).catch(() => { }); await pg.waitForTimeout(90); await snap(`b${si}-2land`);
    for (let i = 0; i < 4; i++) { await pg.waitForFunction(n => G.boss && G.boss.n > n && G.warn.length, i, { timeout: 9000 }).catch(() => { }); await pg.waitForTimeout(500); await snap(`b${si}-3atk${i}`); await pg.evaluate(() => { G.p.hp = G.p.max }); }
    await pg.evaluate(() => { if (G.boss) { CUR = 'fist'; G.boss.hp = 1; hurt(G.boss, 50, 0, 0, 0, true) } }); await pg.waitForTimeout(500); await snap(`b${si}-4break`);
    await pg.waitForTimeout(1000); await snap(`b${si}-5shock`);
    await pg.evaluate(() => { G.state = 'over'; hide(); });
  }
  console.log('errors', errs.length, errs.slice(0, 5)); await b.close();
})();
