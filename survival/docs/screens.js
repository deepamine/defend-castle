// every screen at 390x844: node screens.js <html> <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const [,, html, out] = process.argv; fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ stg: 6, sc: [1, 1, 1, 1, 1, 1], parts: 300, hero: 'romi', learn: ['chain', 'armor', 'bird', 'meteor', 'coil', 'saw'] })); window.__god = 1; window.__bot = () => [0, 0]; });
  const shot = async n => { await pg.waitForTimeout(250); await pg.screenshot({ path: `${out}/${n}.png` }); };
  // overflow check: anything wider than the viewport
  const over = async n => { const w = await pg.evaluate(() => document.documentElement.scrollWidth); if (w > 390) errs.push(`가로 넘침 ${n}: ${w}`); };
  await pg.goto('file://' + html); await pg.waitForTimeout(700); await shot('01-title'); await over('title');
  await pg.click('[data-a="go"]'); await shot('02-intro'); await over('intro');
  await pg.click('[data-a="ok"]'); await shot('03-hero'); await over('hero');
  await pg.click('[data-a="h_aida"]'); await shot('04-map'); await over('map');
  await pg.click('[data-a="up"]'); await shot('05-shop'); await over('shop');
  await pg.click('[data-a="back"]'); await pg.click('[data-a="s6"]'); await shot('06-story'); await over('story');
  await pg.click('[data-a="go"]'); await pg.waitForTimeout(1200);
  // bonus slot at start (stage 2-3 gives one)
  if (await pg.$('#lever')) { await shot('07-slot-idle'); await pg.click('#lever'); await pg.waitForTimeout(250); await shot('08-slot-spin'); for (let i = 0; i < 3; i++) { await pg.click('#lever'); await pg.waitForTimeout(150); } await shot('09-slot-done'); await over('slot'); await pg.waitForTimeout(400); await pg.click('.reel[data-i="0"]'); await pg.waitForTimeout(1300); }
  await pg.evaluate(() => { G.p.need = 1e9 }); await pg.waitForTimeout(3000); await pg.evaluate(() => { if (G.state !== 'play') { hide(); G.state = 'play' } }); await shot('10-play'); await over('play');
  await pg.evaluate(() => pause()); await shot('11-pause'); await over('pause');
  await pg.click('.card [data-a="go"]'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { G.chests.push(2) }); await pg.waitForTimeout(2600); await shot('12-chest'); await over('chest');
  await pg.waitForTimeout(1500); if (await pg.$('#cok:not([hidden])')) await pg.click('#cok'); await pg.waitForTimeout(300); await pg.evaluate(() => { if (G.state !== 'play') { hide(); G.state = 'play' } G.chests = []; G.pend = 0 });
  await pg.evaluate(() => { G.t = LEN - .05 }); await pg.waitForTimeout(1200); await shot('13-win-learn'); await over('win');
  await pg.evaluate(() => { start(8); G.pend = 0; hide(); G.state = 'play'; window.__god = 0; G.p.hp = 1; G.p.inv = 0; hurtP(50) }); await pg.waitForTimeout(1200); await shot('14-over'); await over('over');
  console.log('errors', errs.length, errs); await b.close();
})();
