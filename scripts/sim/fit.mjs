// 스테이지 압력 자동 맞추기: 보통 진행(normal) 캠페인을 돌려 승률이 목표 띠에 들게 압력을 고친다.
// node scripts/sim/fit.mjs <반복 수> <판 수> [시작 압력 JSON 파일]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const [iters = '6', runs = '16', start = ''] = process.argv.slice(2);
// 목표 승률 띠 (지시: 1~3 95%+, 4~10 80~90%, 11~20 65~80%, 21~29 50~70%, 보스 45% 넘게 조금 어렵게)
export const band = (n) => n <= 3 ? [0.95, 1.0] : n % 10 === 0 ? (n === 10 ? [0.6, 0.78] : n === 20 ? [0.52, 0.7] : [0.47, 0.62]) : n <= 10 ? [0.8, 0.9] : n <= 20 ? [0.66, 0.8] : [0.52, 0.7];
let P = start ? JSON.parse(readFileSync(start, 'utf8')) : Array(30).fill(1);
const out = join(tmpdir(), 'bluebird-fit.json');
for (let it = 0; it < +iters; it++) {
  execFileSync(process.execPath, [join(here, 'run.mjs'), runs, 'normal', out], { env: { ...process.env, PRESSURE: JSON.stringify(P) }, stdio: ['ignore', 'ignore', 'ignore'] });
  const rows = JSON.parse(readFileSync(out, 'utf8')).rows;
  let line = [];
  rows.forEach((r) => {
    const [lo, hi] = band(r.n), mid = (lo + hi) / 2;
    let f = 1;
    if (r.winRate > hi) f = 1 + 0.6 * (r.winRate - mid) + (r.winRate >= 0.999 ? 0.25 * Math.max(0, r.hpLeft - 0.3) : 0);
    else if (r.winRate < lo) f = 1 - 0.5 * (mid - r.winRate);
    if (r.n <= 3) f = Math.min(f, 1); // 앞 세 스테이지는 올리지 않는다
    P[r.n - 1] = +Math.max(0.5, Math.min(16, P[r.n - 1] * f)).toFixed(3);
    line.push(`${r.n}:${Math.round(r.winRate * 100)}`);
  });
  console.log(`iter ${it}: ${line.join(' ')}`);
  console.log('  P=' + JSON.stringify(P));
}
writeFileSync(join(here, '..', '..', 'scripts', 'sim', 'pressure.json'), JSON.stringify(P));
