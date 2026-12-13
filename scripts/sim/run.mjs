// 자동 플레이 묶음 실행: node scripts/sim/run.mjs <판 수> <mode: normal|none|max> [out.json] [from] [to]
// game.ts 를 esbuild 로 묶어(그림, 아이콘은 빈 것으로 바꿈) CPU 수만큼 나눠 돌린다.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [runs = '10', mode = 'normal', outPath = '', from = '1', to = '30'] = process.argv.slice(2);
const ENTRY = process.env.ENTRY ?? 'entry.ts'; // kinds.ts(새 기체 확인), defs.ts(숫자 표)도 같은 방식으로 돌린다
const bundle = join(tmpdir(), `bluebird-sim-${process.pid}.mjs`);
const stub = {
  name: 'stub',
  setup(b) {
    b.onResolve({ filter: /\/icons$/ }, () => ({ path: 'icons', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const withIcons = (s) => s;', loader: 'js' }));
  },
};
await build({
  entryPoints: [join(here, ENTRY)], bundle: true, platform: 'node', format: 'esm', outfile: bundle, plugins: [stub],
  banner: { js: 'globalThis.localStorage={getItem(){return null},setItem(){}};globalThis.location={search:""};if(process.env.PRESSURE)globalThis.__stagePressure=JSON.parse(process.env.PRESSURE);if(process.env.DAILYK)globalThis.__dailyK=JSON.parse(process.env.DAILYK);' },
  logLevel: 'error',
});
if (ENTRY !== 'entry.ts') {
  const r = spawn(process.execPath, [bundle], { stdio: 'inherit' });
  await new Promise((ok) => r.on('exit', ok));
  process.exit(0);
}
const N = +runs, P = Math.min(N, Math.max(1, cpus().length - 1));
const all = [];
await Promise.all(Array.from({ length: P }, (_, k) => new Promise((ok, bad) => {
  const s0 = Math.floor((N * k) / P), s1 = Math.floor((N * (k + 1)) / P);
  const ch = spawn(process.execPath, [bundle, mode, String(s0), String(s1), from, to]);
  let buf = '';
  ch.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      all.push(JSON.parse(buf.slice(0, i)));
      buf = buf.slice(i + 1);
      process.stderr.write('.');
    }
  });
  ch.stderr.on('data', (d) => process.stderr.write(d));
  ch.on('exit', (c) => (c === 0 ? ok() : bad(new Error('child ' + c))));
})));
process.stderr.write('\n');
// 스테이지별 모으기
const S = {};
for (const run of all) for (const r of run.res) {
  const s = (S[r.n] ??= { n: r.n, att: 0, win: 0, first: 0, firstN: 0, hp: 0, stars: 0, time: 0, errors: new Set(), stuck: 0, stall: 0, anomalies: new Map(), gold: 0, allies: 0 });
  s.att++;
  if (r.win) { s.win++; s.hp += r.hpPct; s.stars += r.stars; }
  if (r.attempt === 1) { s.firstN++; if (r.win) s.first++; }
  s.time += r.time; s.gold += r.gold; s.allies += r.allies;
  if (r.error) s.errors.add(r.error);
  if (r.stuck) s.stuck++;
  s.stall += r.stallFix;
  for (const a of r.anomalies) { const k = a.replace(/@-?\d+(,-?\d+)?/g, '').slice(0, 120); s.anomalies.set(k, (s.anomalies.get(k) ?? 0) + 1); }
}
const rows = Object.values(S).sort((a, b) => a.n - b.n).map((s) => ({
  n: s.n, attempts: s.att, winRate: +(s.win / s.att).toFixed(2), firstTry: +(s.first / s.firstN).toFixed(2),
  hpLeft: s.win ? +(s.hp / s.win).toFixed(2) : 0, stars: s.win ? +(s.stars / s.win).toFixed(1) : 0, time: Math.round(s.time / s.att),
  gold: Math.round(s.gold / s.att), allies: +(s.allies / s.att).toFixed(1), stuck: s.stuck, stall: s.stall, errors: [...s.errors],
  anomalies: [...s.anomalies].sort((a, b) => b[1] - a[1]).slice(0, 4),
}));
const lastShop = all.map((r) => r.res[r.res.length - 1]?.shop);
console.log(`mode=${mode} runs=${N}`);
console.log('stage  att  win%  1st%  hp%  star  time  gold ally stuck stall');
for (const r of rows) console.log(`${String(r.n).padStart(5)} ${String(r.attempts).padStart(4)} ${String(Math.round(r.winRate * 100)).padStart(5)} ${String(Math.round(r.firstTry * 100)).padStart(5)} ${String(Math.round(r.hpLeft * 100)).padStart(4)} ${String(r.stars).padStart(5)} ${String(r.time).padStart(5)} ${String(r.gold).padStart(5)} ${String(r.allies).padStart(4)} ${String(r.stuck).padStart(5)} ${String(r.stall).padStart(5)}${r.errors.length ? '  ERR ' + r.errors[0] : ''}${r.anomalies.length ? '  ' + r.anomalies.map((a) => a[0] + ' x' + a[1]).join(' ; ') : ''}`);
console.log('final shop sample:', lastShop.slice(0, 3));
if (outPath) writeFileSync(outPath, JSON.stringify({ mode, runs: N, rows, raw: all }, null, 0));
