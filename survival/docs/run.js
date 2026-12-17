// usage: node run.js <html> <outdir> <seconds> <island>
const { chromium } = require('playwright');
const fs = require('fs');
const [,, html, out, secs = '250', island = '0', god = '1'] = process.argv;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  pg.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await pg.addInitScript(([isl, god, upg]) => {
    localStorage.setItem('bluebird-seoul-survival-v1', JSON.stringify({ stg: 40, open: 4, intro: true, hero: 'romi', parts: 0, up: upg === 2 ? { hp: 6, dmg: 6, spd: 3, mag: 3, ult: 3, rev: 1, twc: 3, rr: 3, pick: 1 } : upg ? { hp: 4, dmg: 4, spd: 2, mag: 2, ult: 2, rev: 1, twc: 2, rr: 2, pick: 1 } : {} }));
    if (god === '1') window.__god = 1;
    window.__learnN = 2 + (+isl);
    // bot: flee crowd, lean to pickups, dodge telegraphs
    window.__bot = G => {
      const p = G.p; let mx = 0, my = 0;
      for (const e of G.en) { if (e.prop) continue; const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy; if (d2 < 220 * 220) { const w = (e.boss ? 6 : 1) / (d2 + 200); mx += dx * w; my += dy * w; } }
      for (const m of G.mines) { const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy); if (d < 75) { mx += dx / (d + 1) * .04; my += dy / (d + 1) * .04; } }
      for (const w of G.warn) { const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy); if (d < w.r + 30) { mx += dx / (d + 1) * .05; my += dy / (d + 1) * .05; } }
      let best = null, bd = 1e9; for (const k of G.pk) { const d = ((k.x - p.x) ** 2 + (k.y - p.y) ** 2) / (k.k === 'box' ? 100 : 1); if (d < bd && (k.k !== 'xp' || d < 300 * 300)) { bd = d; best = k; } }
      if (best) { const dx = best.x - p.x, dy = best.y - p.y, d = Math.hypot(dx, dy) || 1; const wgt = best.k === 'box' ? .03 : .004; mx += dx / d * wgt; my += dy / d * wgt; }
      for (const e of G.en) if (e.prop) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 400) { mx += dx / d * .002; my += dy / d * .002; } }
      const hx = -p.x, hy = -p.y, hd = Math.hypot(hx, hy); if (hd > 500) { mx += hx / hd * .003; my += hy / hd * .003; }
      if (!G.__bt || G.t - G.__bt > 1.2) { G.__bt = G.t; const ks = ['tgun', 'tpost', 'tgun'].filter(k => lvOf(k) > 0); const k = ks[G.built % ks.length]; if (k && !G.tw.some(t => (t.x - p.x) ** 2 + (t.y - p.y) ** 2 < 110 * 110)) build(k); }
      if (!G.__wt || G.t - G.__wt > 2.2) { G.__wt = G.t; let ax = 0, ay = 0, n = 0; for (const e of G.en) { if (e.prop || e.t.fly) continue; const dx = e.x - p.x, dy = e.y - p.y; if (dx * dx + dy * dy < 260 * 260) { ax += dx; ay += dy; n++; } } if (n >= 5) { const l = Math.hypot(ax, ay) || 1, fx = p.fx, fy = p.fy; p.fx = ax / l; p.fy = ay / l; build('twall'); p.fx = fx; p.fy = fy; } }
      for (const t of G.tw) { const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > 140 && d < 500) { mx += dx / d * .0008; my += dy / d * .0008; } }
      const l = Math.hypot(mx, my); return l > 1e-5 ? [mx / l, my / l] : [0, 0];
    };
  }, [island, god, +(process.env.UPG || 0)]);
  await pg.goto('file://' + html);
  await pg.waitForTimeout(800);
  const click = async sel => { const el = await pg.$(sel); if (el) await el.click(); };
  await click('[data-a="go"]'); await pg.waitForTimeout(300);
  await click('[data-a="h_romi"]'); await pg.waitForTimeout(300);
  await click(`[data-a="s${island}"]`); await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${out}/story.png` });
  await click('[data-a="go"]'); await pg.waitForTimeout(200);
  const shots = {}; const shot = async (n) => { if (shots[n]) return; shots[n] = 1; await pg.screenshot({ path: `${out}/${n}.png` }); console.log('shot', n); };
  const t0 = Date.now(); let lastLog = 0;
  while (Date.now() - t0 < (+secs) * 1000) {
    const st = await pg.evaluate(() => {
      if (!window.G && typeof G === 'undefined') return null;
      return { s: G.state, t: G.t, wave: G.wave, bw: G.bossWarn, boss: !!G.boss, n: G.en.length, combo: G.combo, call: G.call && G.call.s, ch: !!document.querySelector('.chest.open'), items: document.querySelectorAll('.chest .it').length, cok: !!document.querySelector('#cok:not([hidden])'), choices: G.choices, wp: G.wp, hp: G.p.hp / G.p.max, q: Q.lv, tw: G.tw.length, sc: G.scrap, walls: G.walls.length, evb: G.evBand && G.evBand.t < 2.2 ? G.evLog[G.evLog.length - 1] : null, mn: (G.__maxEn = Math.max(G.__maxEn || 0, G.en.length)) };
    }).catch(() => null);
    if (!st) { await pg.waitForTimeout(200); continue; }
    if (Date.now() - lastLog > 10000) { lastLog = Date.now(); console.log(JSON.stringify({ t: Math.round(st.t), s: st.s, n: st.n, tw: st.tw, sc: st.sc, wave: st.wave, q: st.q, hp: st.hp.toFixed(2), wp: st.wp })); }
    if (st.s === 'lvl') {
      await pg.waitForTimeout(120); if (!shots['slot-idle']) await shot('slot-idle');
      if (await pg.$('#lever:not([hidden])')) { await click('#lever'); await pg.waitForTimeout(260); if (!shots['slot-spin']) await shot('slot-spin');
        for (let i = 0; i < 3; i++) { await click('#lever'); await pg.waitForTimeout(160); if (i === 1 && !shots['slot-stop2']) await shot('slot-stop2'); } }
      await pg.waitForTimeout(200); if (!shots['slot-done']) await shot('slot-done');
      if (await pg.$('.slot2.jack') && !shots['slot-match']) await shot('slot-match');
      if (await pg.$('.reel.choose')) { await pg.waitForTimeout(380); const bi = await pg.evaluate(() => { const R = [...document.querySelectorAll('.reel')]; let b = 0; R.forEach((r, i) => { if (+r.dataset.n > +R[b].dataset.n) b = i }); return { b, n: +R[b].dataset.n } });
        await click(`.reel[data-i="${bi.b}"]`); await pg.waitForTimeout(280); if (bi.n >= 2 && !shots['slot-win' + bi.n]) await shot('slot-win' + bi.n); await pg.waitForTimeout(bi.n >= 2 ? 1000 : 250); }
      else if (await pg.$('#take:not([hidden])')) await click('#take');
      else { const k = await pg.evaluate(() => (G.choices || [])[0]); await click(`.opt[data-k="${k}"]`).catch(() => { }); }
      continue;
    }
    if (st.s === 'chest') {
      if (st.items >= 1 && !shots['chest']) { await pg.waitForTimeout(500); await shot('chest'); }
      if (st.cok) { await click('#cok'); }
      await pg.waitForTimeout(150); continue;
    }
    if (st.s === 'win' || st.s === 'over') { await pg.waitForTimeout(1400); await shot('result'); break; }
    if (st.s === 'play') {
      if (st.t > 30) await shot('normal');
      if (st.wave === 'surge' && st.t > 75) await shot('surge');
      if (st.bw > 0 && st.bw < 2) await shot('boss-warning');
      if (st.boss && st.t > 172) await shot('boss');
      if (st.call === '진화!') await shot('evolution');
      if (st.t > 215) await shot('last30');
      if (st.combo >= 50) await shot('combo');
      if (st.evb) await shot('event-' + st.evb);
      if (st.walls >= 3) await shot('walls');
      if (st.tw >= 4) await shot('turrets');
      if (st.hp < .3) await shot('lowhp');
    }
    await pg.waitForTimeout(120);
  }
  const perf = await pg.evaluate(() => { const L = window.__perf.log.slice().sort((a, b) => a - b); const avg = L.reduce((a, b) => a + b, 0) / L.length; return { frames: L.length, avg: +avg.toFixed(2), p50: L[L.length >> 1], p95: L[Math.floor(L.length * .95)], p99: L[Math.floor(L.length * .99)], max: L[L.length - 1], q: Q.lv, best: { pMax: G && G.pMax } }; });
  const final = await pg.evaluate(() => ({ state: G.state, t: G.t, kills: G.kills, lv: G.p.lv, wp: G.wp, dmg: G.dmg, bestCombo: G.bestCombo, built: G.built, towers: G.tw.length, LEN, evs: G.evLog, jack: G.jack, slots: G.slots, dmgTaken: Math.round(G.dmgTaken), minHp: +G.minHp.toFixed(2), maxEn: G.__maxEn }));
  fs.writeFileSync(`${out}/report.json`, JSON.stringify({ errs, perf, final }, null, 1));
  console.log('errors', errs.length, errs.slice(0, 10)); console.log('perf', perf); console.log('final', JSON.stringify(final));
  await b.close();
})();
function WP_isEvo(st, k) { return st.wp && st.wp[k] === 5; }
