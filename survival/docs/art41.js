// node art41.js <html> <outdir>: new enemy art check (mixed scene, close-ups, name band)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, html, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ open: 4, intro: true, hero: 'romi' })); window.__god = 1; window.__bot = () => [0, 0]; });
  await pg.goto('file://' + html); await pg.waitForTimeout(700);
  for (const s of ['[data-a="go"]', '[data-a="h_romi"]', '[data-a="c0"]', '[data-a="go"]']) { await pg.click(s); await pg.waitForTimeout(250); }
  await pg.waitForTimeout(1200);
  const K = ['line', 'ringer', 'guard', 'cmd', 'trap', 'blink', 'refl'];
  const reset = () => pg.evaluate(() => { G.en = []; G.pr = []; G.pk = []; G.tw = []; G.walls = []; G.mines = []; G.wp = {}; G.p.need = 1e9; G.pend = 0; G.evs = []; G.ev = { e1: 1, cat: 1, ring: 1, bw: 1, boss: 1, e3: 1, r2: 1 }; G.spawnAcc = -1e9; G.setT = { line: 1e9, ringer: 1e9, guardpack: 1e9, cmdpack: 1e9 }; G.planP = planNow(); G.band = null; G.evBand = null; G.propT = 1e9; G.seen = {}; });
  const pause = () => pg.evaluate(() => { G.state = 'pause' });
  const play = () => pg.evaluate(() => { G.state = 'play'; last = performance.now() });
  // mixed scene: 2 of each, frozen in place so they stay on screen
  await reset();
  await pg.evaluate((K) => { const p = G.p; let i = 0; for (const k of K) for (let j = 0; j < 2; j++) { const a = i / 14 * 6.283; const e = spawnAt(ET[k], p.x + Math.cos(a) * (120 + j * 70), p.y + Math.sin(a) * (150 + j * 60)); e.hp = e.max = 1e6; e.sp = 0; e.mir = 1; e.mirT = 99; e.bk = 99; e.mt = 99; i++; } G.band = null; }, K);
  await pg.waitForTimeout(400); await pause(); await pg.waitForTimeout(80); await pg.screenshot({ path: `${out}/mixed.png` }); await play();
  // close-ups with the first-appearance band
  for (const k of K) {
    await reset();
    await pg.evaluate((k) => { const p = G.p; const e = spawnAt(ET[k], p.x, p.y - 140); e.hp = e.max = 1e6; e.sp = 0; e.mir = 1; e.mirT = 99; e.bk = 99; e.mt = 99; }, k);
    await pg.waitForTimeout(450); await pause(); await pg.waitForTimeout(80);
    await pg.screenshot({ path: `${out}/band-${k}.png` });
    await pg.evaluate(() => { G.band = null }); await pg.waitForTimeout(80);
    await pg.screenshot({ path: `${out}/close-${k}.png`, clip: { x: 130, y: 215, width: 130, height: 110 } });
    await play();
  }
  // crowd perf: 300 mixed enemies for 4 s, record frame work time
  await reset();
  await pg.evaluate((K) => { const p = G.p; G.wp = { fist: 3, chain: 3, saw: 3 }; for (let i = 0; i < 300; i++) { const a = Math.random() * 6.283, r = 160 + Math.random() * 380; const e = spawnAt(ET[K[i % 7]], p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); e.hp = e.max = 3000; } window.__perf.log.length = 0; }, K);
  await pg.waitForTimeout(4000);
  await pause(); await pg.waitForTimeout(80); await pg.screenshot({ path: `${out}/crowd300.png` });
  const perf = await pg.evaluate(() => { const L = window.__perf.log.slice().sort((a, b) => a - b); return { frames: L.length, p50: L[L.length >> 1], p95: L[Math.floor(L.length * .95)], max: L[L.length - 1], q: Q.lv, en: G.en.length }; });
  console.log('perf', JSON.stringify(perf));
  console.log('errors', errs.length, errs.slice(0, 5));
  await b.close();
})();
