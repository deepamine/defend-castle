// staged screenshots: node gallery.js <html> <outdir>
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
  await pg.waitForTimeout(3000);
  const reset = (wp) => pg.evaluate((wp) => { G.en = []; G.pr = []; G.pk = []; G.tw = []; G.met = []; G.warn = []; G.wp = wp; G.p.need = 1e9; G.p.xp = 0; G.pend = 0; G.chests = []; G.ev = { e1: 1, cat: 1, ring: 1, e2: 1, bw: 1, boss: 1, e3: 1, r2: 1 }; G.spawnAcc = -1e9; G.band = null; G.propT = 1e9; G.cd = {}; G.call = null; G.combo = 0; }, wp);
  const shot = async n => { await pg.evaluate(() => { G.state = 'pause' }); await pg.waitForTimeout(80); await pg.screenshot({ path: `${out}/${n}.png` }); await pg.evaluate(() => { G.state = 'play'; last = performance.now() }); console.log('shot', n); };
  const ring = (key, n, R, extra) => pg.evaluate(([key, n, R, extra]) => { const p = G.p; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + .3; const e = spawnAt(ET[key], p.x + Math.cos(a) * R, p.y + Math.sin(a) * R * .8); e.hp = e.max = 9999; if (extra === 'orb') e.orb = 1; } G.seen = {}; }, [key, n, R, extra]);

  // orbs
  await reset({});
  await pg.evaluate(() => { const p = G.p; G.magM = .001; for (let i = 0; i < 45; i++) { const a = Math.random() * 6.28, r = 60 + Math.random() * 230; G.pk.push({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, v: i % 9 === 0 ? 8 : i % 4 === 0 ? 4 : 1, k: 'xp' }); } for (let i = 0; i < 6; i++) G.pk.push({ x: p.x + 40 + i * 12, y: p.y - 200 + i * 20, v: 1, k: 'xp', pull: 1 }); });
  await pg.waitForTimeout(700); await shot('orbs');
  await pg.evaluate(() => { G.magM = 1 });

  // enemies, one kind each (weapons off so they live)
  const kinds = [['walker', 6, 170], ['swarm', 7, 150, 'orb'], ['split', 5, 180], ['bomb', 4, 120], ['shoot', 5, 220], ['shield', 5, 160], ['dash', 3, 200], ['giant', 3, 190]];
  for (const [k, n, R, x] of kinds) {
    await reset({}); await ring(k, n, R, x);
    await pg.evaluate((k) => { G.seen = {}; const t = ET[k]; G.band = { n: t.n, h: t.hint || '', t: 2.6, max: 2.6 }; for (const e of G.en) { e.st = .1; e.ct = 0; } }, k);
    await pg.waitForTimeout(k === 'bomb' ? 900 : k === 'dash' ? 280 : 800);
    if (k === 'split') { await pg.evaluate(() => { const e = G.en[0]; e.hp = 1; CUR = 'fist'; HN = 1; hurt(e, 5, 0, 0, 0, true); }); await pg.waitForTimeout(250); }
    await shot('enemy-' + k);
  }
  // engineers vs turret line
  await reset({ tgun: 3, twall: 2, tpost: 2 });
  await pg.evaluate(() => { const p = G.p; G.scrap = 999; const pos = [[-90, -60, 'twall'], [0, -90, 'tgun'], [90, -60, 'tpost'], [-70, 60, 'tgun'], [70, 60, 'twall'], [0, 110, 'tpost']]; for (const [dx, dy, k] of pos) { p.x += dx; p.y += dy; build(k); p.x -= dx; p.y -= dy; } for (const t of G.tw) t.up = 0; });
  await ring('eng', 4, 260); await ring('walker', 10, 300); await ring('shield', 3, 280);
  await pg.waitForTimeout(1600); await shot('turret-line');
  // weapons, evolved and not
  const sets = [['w-fist-evo', { fist: 6, armor: 1 }], ['w-chain-bird-evo', { chain: 6, bird: 6, coil: 1 }], ['w-meteor-frost-evo', { meteor: 6, frost: 6, scope: 1, boots: 1 }], ['w-saw-flame-evo', { saw: 6, flame: 6, engine: 1, armor: 1 }], ['w-basic', { fist: 3, chain: 2, bird: 2, saw: 2 }]];
  for (const [n, wp] of sets) {
    await reset(wp);
    await pg.evaluate(() => { const p = G.p; for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = 90 + Math.random() * 220; const e = spawnAt(ET.walker, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); e.hp = e.max = 400; } });
    await pg.waitForTimeout(n.includes('meteor') ? 1300 : 900); for (let i = 0; i < 3; i++) { await shot(n + '-' + i); await pg.waitForTimeout(260); }
  }
  console.log('errors', errs.length, errs.slice(0, 5));
  await b.close();
})();
