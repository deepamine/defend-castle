// staged screenshots for 4판: node gallery4.js <html> <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const [,, html, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ open: 4, intro: true, hero: 'romi' })); window.__god = 1; window.__bot = () => [0, 0]; });
  await pg.goto('file://' + html); await pg.waitForTimeout(600);
  for (const s of ['[data-a="go"]', '[data-a="h_romi"]', '[data-a="c0"]', '[data-a="go"]']) { await pg.click(s); await pg.waitForTimeout(250); }
  await pg.waitForTimeout(1500);
  const reset = (wp) => pg.evaluate((wp) => { G.en = []; G.pr = []; G.pk = []; G.tw = []; G.walls = []; G.mines = []; G.marks = []; G.met = []; G.warn = []; G.dec = []; G.wp = wp; G.p.need = 1e9; G.p.xp = 0; G.pend = 0; G.chests = []; G.evs = []; G.ev = { e1: 1, cat: 1, ring: 1, bw: 1, boss: 1, e3: 1, r2: 1 }; G.spawnAcc = -1e9; G.setT = { line: 1e9, ringer: 1e9, guardpack: 1e9, cmdpack: 1e9 }; G.planP = planNow(); G.band = null; G.evBand = null; G.propT = 1e9; G.cd = {}; G.call = null; G.fog = 0; G.tide = null; G.cage = null; G.bomb = null; G.bounty = null; G.drop = null; G.p.hp = G.p.max; }, wp);
  const shot = async n => { await pg.evaluate(() => { G.state = 'pause' }); await pg.waitForTimeout(80); await pg.screenshot({ path: `${out}/${n}.png` }); await pg.evaluate(() => { G.state = 'play'; last = performance.now() }); console.log('shot', n); };
  const spawn = (key, n, R, opts) => pg.evaluate(([key, n, R, opts]) => { const p = G.p; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .3; const e = spawnAt(ET[key], p.x + Math.cos(a) * R, p.y + Math.sin(a) * R * .8); if (opts.tough) e.hp = e.max = 9999; } }, [key, n, R, opts || {}]);
  // set pieces and new kinds (weapons off)
  const scenes = [
    ['enemy-line', async () => { await pg.evaluate(() => SETS.line()); await spawn('walker', 0, 0); }, 1500],
    ['enemy-ringer', async () => { await pg.evaluate(() => SETS.ringer()); }, 2500],
    ['enemy-guard', async () => { await pg.evaluate(() => { const p = G.p; const g = spawnAt(ET.guard, p.x + 150, p.y - 60); g.hp = g.max = 9999; for (let i = 0; i < 5; i++) { const e = spawnAt(ET.walker, p.x + 170 + i * 10, p.y - 80 + i * 14); e.hp = e.max = 9999; } }); }, 900],
    ['enemy-cmd', async () => { await pg.evaluate(() => { const p = G.p; const c = spawnAt(ET.cmd, p.x - 160, p.y - 160); c.hp = c.max = 9999; for (let i = 0; i < 6; i++) { const e = spawnAt(ET.walker, p.x - 140 + i * 15, p.y - 120 + (i % 2) * 20); e.hp = e.max = 9999; } }); }, 900],
    ['enemy-trap', async () => { await spawn('trap', 3, 200, { tough: 1 }); await pg.evaluate(() => { for (const e of G.en) e.mt = 0; }); }, 2600],
    ['enemy-blink', async () => { await spawn('blink', 4, 200, { tough: 1 }); await pg.evaluate(() => { for (const e of G.en) e.bk = .45; }); }, 300],
    ['enemy-refl', async () => { await spawn('refl', 3, 170, { tough: 1 }); await pg.evaluate(() => { for (const e of G.en) { e.mir = 1; e.mirT = 9; } G.wp = { ice: 3 }; }); }, 1100],
  ];
  for (const [n, f, w] of scenes) { await reset({}); await f(); await pg.waitForTimeout(w); await shot(n); }
  // events
  const evs = ['fog', 'tide', 'cage', 'bomb', 'bounty'];
  for (const k of evs) { await reset({ fist: 3, chain: 2 }); await pg.evaluate(k => { const p = G.p; for (let i = 0; i < 20; i++) { const a = Math.random() * 6.28, r = 140 + Math.random() * 200; spawnAt(ET.walker, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } startEvent(k); }, k); await pg.waitForTimeout(k === 'bomb' ? 1400 : 1000); await shot('event-' + k); }
  // walls + turrets defense line
  await reset({ fist: 2, tgun: 3, twall: 3, tpost: 2 });
  await pg.evaluate(() => { const p = G.p; G.scrap = 999; const put = (dx, dy, k, fx, fy) => { p.x += dx; p.y += dy; p.fx = fx; p.fy = fy; build(k); p.x -= dx; p.y -= dy; }; put(0, -40, 'twall', 0, -1); put(-90, -10, 'twall', -.7, -.7); put(90, -10, 'twall', .7, -.7); put(-30, 30, 'tgun', 0, 1); put(40, 30, 'tgun', 0, 1); put(0, 70, 'tpost', 0, 1); for (const t of G.tw) t.up = 0; for (const w of G.walls) w.up = 0; for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.6, r = 260 + Math.random() * 120; spawnAt(ET.walker, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } });
  await pg.waitForTimeout(2200); await shot('walls-turrets');
  // new weapons
  const sets = [['w-lance-disc', { lance: 6, disc: 4, wing: 1 }], ['w-acid-boomer', { acid: 6, boomer: 5, lens: 1 }], ['w-escort-gust-mark', { escort: 6, gust: 4, mark: 6, repair: 1, amp: 1 }]];
  for (const [n, wp] of sets) {
    await reset(wp);
    await pg.evaluate(() => { const p = G.p; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = 90 + Math.random() * 220; const e = spawnAt(ET.walker, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); e.hp = e.max = 400; } });
    await pg.waitForTimeout(1600); for (let i = 0; i < 2; i++) { await shot(n + '-' + i); await pg.waitForTimeout(300); }
  }
  // slot
  await reset({ fist: 2, chain: 1 }); await pg.evaluate(() => { G.p.need = 1; G.p.xp = 0; gainXp(2); });
  await pg.waitForTimeout(450); await pg.screenshot({ path: `${out}/slot-spin.png` }); await pg.waitForTimeout(1100); await pg.screenshot({ path: `${out}/slot-done.png` });
  console.log('errors', errs.length, errs.slice(0, 5));
  await b.close();
})();
