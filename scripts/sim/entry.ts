// 자식 프로세스 진입점: 시드 범위를 받아 캠페인을 돌리고 JSON 한 줄씩 낸다
import { campaign, NORMAL, GOOD, IDLE } from './bot';
const [, , mode, s0, s1, from, to] = process.argv;
for (let s = +s0; s < +s1; s++) {
  const res = campaign(1000 + s, mode as 'normal' | 'none' | 'max', +(from || 1), +(to || 30), process.env.SKILL === 'good' ? GOOD : process.env.SKILL === 'idle' ? IDLE : NORMAL);
  process.stdout.write(JSON.stringify({ seed: s, mode, res }) + '\n');
}
