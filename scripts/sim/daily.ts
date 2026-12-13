// 선단 습격(일일 도전) 확인: 바다 다섯 가지를 하루씩 골라, 1~15스테이지를 깬 저장 상태에서 몇 판씩 돌린다.
// ENTRY=daily.ts node scripts/sim/run.mjs
import { campaign, playStage, NORMAL } from './bot';
import { makeDaily, dailyMod } from '../../src/stages';
import { seeded } from '../../src/meta';

const DAYS = [20261214, 20261215, 20261216, 20261217, 20261218];
for (const day of DAYS) {
  const res = { day, mod: dailyMod(day).id, plays: 0, win: 0, waves: 0, errors: [] as string[] };
  for (let s = 0; s < 8; s++) {
    campaign(500 + s, 'normal', 1, 15);
    const rnd = seeded(day);
    const st = makeDaily(day, rnd);
    const r = playStage(0, rnd, NORMAL, st);
    res.plays++;
    if (r.win) res.win++;
    res.waves += r.wave ?? 0;
    if (r.error) res.errors.push(r.error);
  }
  const st = makeDaily(day, seeded(day));
  const mix = st.waves.map((w) => Object.entries(w.mix).map(([k, v]) => `${k}${Math.round((v ?? 0) * 100)}`).join(' ')).join(' | ');
  console.log(`${day} ${res.mod.padEnd(6)} 막${st.chapter + 1} 승 ${res.win}/${res.plays} 평균웨이브 ${(res.waves / res.plays).toFixed(1)} ${res.errors.length ? 'ERR ' + res.errors[0] : ''}\n   ${mix}`);
}
