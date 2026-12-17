const { chromium } = require('playwright');
const [,, html, out, wpj] = process.argv;
(async () => {
  const b = await chromium.launch();
  const pg = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.addInitScript(() => { localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ stg: 40, intro: true, hero: 'romi' })); window.__god = 1; window.__bot = () => [0, 0]; });
  await pg.goto('file://' + html); await pg.waitForTimeout(700);
  await pg.click('[data-a="go"]'); await pg.waitForTimeout(250); await pg.click('[data-a="h_romi"]'); await pg.waitForTimeout(300);
  await pg.evaluate(() => { start(12); G.pend = 0; G.state = 'play'; hide(); });
  await pg.waitForTimeout(400);
  await pg.evaluate((wp) => { G.wp = JSON.parse(wp); G.p.need = 1e9; G.spawnAcc = -1e9; G.evs = []; const K = ['walker', 'split', 'shield', 'dash', 'guard', 'giant', 'blink']; for (let i = 0; i < 300; i++) { const a = Math.random() * 6.283, r = 140 + Math.random() * 380; const e = spawnAt(ET[K[i % 7]], G.p.x + Math.cos(a) * r, G.p.y + Math.sin(a) * r); e.hp = e.max = 5000; } window.__perf.log.length = 0; }, wpj);
  if (process.env.PIN) await pg.evaluate(q => { Q.lv = +q; Q.p = [.4, .7, 1][Q.lv]; Q.cap = [.6, .8, 1][Q.lv]; resize(); const t0 = tune; tune = (r, w) => { const l = Q.lv; t0(r, w); Q.lv = l; Q.p = [.4, .7, 1][l]; } }, process.env.PIN);
  const cdp = await pg.context().newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.THR || 1) });
  const ql = []; for (let i = 0; i < 9; i++) { await pg.waitForTimeout(2500); ql.push(await pg.evaluate(() => Q.lv)); } console.log('quality over time', ql.join(','));
  await pg.evaluate(() => { window.__perf.log.length = 0; window.__acc = { u: 0, d: 0, n: 0 }; const u0 = update, d0 = draw; update = function (dt) { const t = performance.now(); u0(dt); __acc.u += performance.now() - t; }; draw = function () { const t = performance.now(); d0(); __acc.d += performance.now() - t; __acc.n++; }; }); await pg.waitForTimeout(+(process.env.MS || 8000));
  if (process.env.SECP) { await pg.evaluate(() => { for (const k in __S) __S[k] = 0; window.__n0 = __acc.n }); await pg.waitForTimeout(5000); console.log('sections', await pg.evaluate(() => { const n = __acc.n - __n0, o = {}; for (const k in __S) o[k] = +(__S[k] / n).toFixed(2); return JSON.stringify(o) })) }
  console.log('split ms per frame', await pg.evaluate(() => JSON.stringify({ u: (__acc.u / __acc.n).toFixed(2), d: (__acc.d / __acc.n).toFixed(2), n: __acc.n })));
  if (process.env.FN) { const r = await pg.evaluate(async () => { const N = ['drawEnemy', 'gl', 'sprite', 'spriteC', 'shadow', 'routeAround', 'segD', 'segX', 'nearest', 'hurt', 'drawMini', 'groundTells', 'drawEvGround', 'hud', 'orb', 'drawHero', 'twTick', 'flameTick', 'wChain', 'bolt', 'evTick', 'drawEvScreen', 'kill', 'part', 'burst', 'bossAI', 'mineTick', 'drawTw', 'txImg', 'flashAt', 'ring', 'hitFx', 'orbImg', 'whiteOf', 'sprOf', 'drawProp', 'muzzle', 'spikes', 'debris']; const acc = {}; for (const n of N) { if (typeof window[n] !== 'function') continue; const f = window[n]; acc[n] = 0; let depth = 0; window[n] = function () { if (depth) return f.apply(this, arguments); depth++; const t = performance.now(); try { return f.apply(this, arguments) } finally { acc[n] += performance.now() - t; depth-- } } }
      const u0 = update, d0 = draw; let U = 0, D = 0, n = 0; update = function (dt) { const t = performance.now(); u0(dt); U += performance.now() - t }; draw = function () { const t = performance.now(); d0(); D += performance.now() - t; n++ };
      await new Promise(r => setTimeout(r, 5000)); const o = { frames: n, update: (U / n).toFixed(2), draw: (D / n).toFixed(2) }; for (const k in acc) o[k] = (acc[k] / n).toFixed(2); return o; }); console.log('per frame ms', JSON.stringify(r)); }
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); await pg.waitForTimeout(5000); const { profile } = await cdp.send('Profiler.stop');
    const self = {}; const dt = profile.timeDeltas; const byId = {}; for (const n of profile.nodes) byId[n.id] = n; const cnt = {}; for (const s of profile.samples) cnt[s] = (cnt[s] || 0) + 1;
    let tot = 0; for (const id in cnt) { const n = byId[id]; const k = (n.callFrame.functionName || '(anon)') + ':' + n.callFrame.lineNumber; self[k] = (self[k] || 0) + cnt[id]; tot += cnt[id]; }
    console.log('self top', Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => k + ' ' + (v / tot * 100).toFixed(1) + '%').join('\n')); }
  await pg.evaluate(() => { G.state = 'pause' }); await pg.waitForTimeout(80); await pg.screenshot({ path: out });
  const perf = await pg.evaluate(() => { const L = window.__perf.log.slice().sort((a, b) => a - b); return { frames: L.length, p50: L[L.length >> 1], p95: L[Math.floor(L.length * .95)], max: L[L.length - 1], q: Q.lv, en: G.en.length, parts: G.pc }; });
  console.log(JSON.stringify(perf), 'errors', errs);
  await b.close();
})();
