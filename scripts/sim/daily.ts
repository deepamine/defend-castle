// 선단 습격(일일 도전) 확인: 보통 사람 봇이 1~30을 차례로 깨는 동안 LEVELS 스테이지를 깬 때마다 저장을 떠 두고,
// 그 저장으로 바다 다섯 가지(하루씩)의 선단 습격을 첫판으로 한 번씩 돈다. 세기는 깬 가장 높은 스테이지에 맞춘다.
// ENTRY=daily.ts node scripts/sim/run.mjs   (환경변수 SEEDS=시작:끝, 기본 0:4, LEVELS=5,10,15,20,25,30, OUT=결과.json)
// 바다 하나만 여러 번: MODS=fog REPS=4 (저장 하나로 판 시드만 바꿔 4번)
import { campaign, playStage, NORMAL } from './bot';
import * as ST from '../../src/stages';
const { makeDaily, dailyMod } = ST;
const dailyTierScores = (lv: number, mod?: string): number[] => (ST as any).dailyTierScores?.(lv, mod) ?? [];
import { seeded } from '../../src/meta';
import * as save from '../../src/save';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const DAYS = [20261214, 20261215, 20261216, 20261217, 20261218];
const LEVELS = (process.env.LEVELS ?? '5,10,15,20,25,30').split(',').map(Number);
const [s0, s1] = (process.env.SEEDS ?? '0:4').split(':').map(Number);
const rows: { seed: number; level: number; day: number; mod: string; win: boolean; wave: number; score: number; hp: number; err?: string; tier: number }[] = [];
// SNAPDIR 를 주면 캠페인 저장을 파일로 떠 두고 다음부터는 다시 깨지 않고 읽는다 (세기 숫자만 바꿔 볼 때 빠르다)
const SNAPDIR = process.env.SNAPDIR;
const MODS = process.env.MODS?.split(',');
const REPS = +(process.env.REPS ?? 1);
const runDaily = (seed: number, n: number, snap: string) => {
  for (const day of DAYS) for (let rep = 0; rep < REPS; rep++) {
    if (MODS && !MODS.includes(dailyMod(day).id)) continue;
    Object.assign(save.data(), JSON.parse(snap));
    const rnd = seeded(day * 7 + seed + rep * 1_000_003);
    const st = makeDaily(day, seeded(day), save.topCleared());
    const r = playStage(0, rnd, NORMAL, st) as any;
    rows.push({ seed, level: n, day, mod: dailyMod(day).id, win: r.win, wave: r.wave, score: r.score ?? 0, hp: r.hpPct, err: r.error, tier: dailyTierScores(n, dailyMod(day).id).filter((v) => (r.score ?? 0) >= v).length });
  }
  Object.assign(save.data(), JSON.parse(snap));
};
for (let seed = s0; seed < s1; seed++) {
  const file = SNAPDIR ? `${SNAPDIR}/snap-${seed}.json` : '';
  if (file && existsSync(file)) {
    const snaps: Record<string, string> = JSON.parse(readFileSync(file, 'utf8'));
    for (const n of LEVELS) if (snaps[n]) runDaily(seed, n, snaps[n]);
    continue;
  }
  const snaps: Record<number, string> = {};
  campaign(500 + seed, 'normal', 1, 30, NORMAL, (n) => {
    snaps[n] = JSON.stringify(save.data());
    if (LEVELS.includes(n)) runDaily(seed, n, snaps[n]);
  });
  if (file) writeFileSync(file, JSON.stringify(snaps));
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows));
const by = new Map<number, typeof rows>();
for (const r of rows) (by.get(r.level) ?? by.set(r.level, []).get(r.level)!).push(r);
for (const [lv, rs] of [...by].sort((a, b) => a[0] - b[0])) {
  const w = rs.filter((r) => r.win).length;
  const sc = rs.map((r) => r.score).sort((a, b) => a - b);
  console.log(`level ${String(lv).padStart(2)} 승 ${w}/${rs.length} (${Math.round((w / rs.length) * 100)}%) 점수 중앙 ${sc[sc.length >> 1]} 상위25% ${sc[Math.floor(sc.length * 0.75)]} 사다리 ${dailyTierScores(lv).join('/')} ${rs.filter((r) => r.err).length ? 'ERR ' + rs.find((r) => r.err)!.err : ''}`);
  console.log('   ' + DAYS.map((d) => { const x = rs.filter((r) => r.day === d); return x.length ? `${x[0].mod} ${x.filter((r) => r.win).length}/${x.length}` : ''; }).join('  '));
}
