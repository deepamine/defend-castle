// node gallery5.js <html> <outdir>: map, stage backgrounds, shop, first stage
const { chromium } = require('playwright');
const fs = require('fs');
const [,, html, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ stg: 5, sc: [1, 2, 1, 1, 1], parts: 420, learn: ['chain', 'armor', 'bird', 'meteor', 'coil', 'frost', 'saw'], intro: true, hero: 'romi' })); window.__god = 1; window.__bot = () => [0, 0]; });
  await pg.goto('file://' + html); await pg.waitForTimeout(700);
  await pg.click('[data-a="go"]'); await pg.waitForTimeout(250); await pg.click('[data-a="h_romi"]'); await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${out}/map.png` });
  await pg.click('[data-a="up"]'); await pg.waitForTimeout(300); await pg.screenshot({ path: `${out}/shop.png` });
  await pg.click('[data-a="back"]'); await pg.waitForTimeout(250);
  await pg.click('[data-a="s4"]'); await pg.waitForTimeout(300); await pg.screenshot({ path: `${out}/story-2-2.png` });
  // backgrounds: start several stages and capture 2.5 s in
  for (const si of [0, 1, 4, 6, 9, 11]) {
    await pg.evaluate(si => { start(si); G.pend = 0; G.state = 'play'; hide(); for (let i = 0; i < 25; i++) { const a = Math.random() * 6.28, r = 120 + Math.random() * 200; spawnAt(ET[[...G.U.e][i % G.U.e.size]], G.p.x + Math.cos(a) * r, G.p.y + Math.sin(a) * r); } }, si); await pg.waitForTimeout(1500);
    await pg.evaluate(() => { G.state = 'pause' }); await pg.waitForTimeout(80);
    await pg.screenshot({ path: `${out}/bg-${si}.png` });
    await pg.evaluate(() => { G.state = 'over'; hide(); });
  }
  console.log('errors', errs.length, errs.slice(0, 5));
  await b.close();
})();
