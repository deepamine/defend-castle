// 스테이지 숫자 표 (웨이브별 적 수, 나오는 간격, 속도, 체력 배수, 보스 체력)
import { STAGES } from '../../src/stages';
for (const s of STAGES) {
  const tot = s.waves.reduce((a, w) => a + w.count, 0);
  console.log(
    s.n, `waves ${s.waves.length}`, `counts ${s.waves.map((w) => w.count).join('/')}`, `total ${tot}`,
    `int ${s.waves[0].interval.toFixed(2)}`, `speed ${s.waves[0].speedMul.toFixed(2)}`, `hp x${s.hpMul?.toFixed(2)}`,
    `dmg x${s.dmgMul?.toFixed(2)}`, s.boss ? `boss ${s.bossHp}` : '', `killGold ${s.killGold.toFixed(2)}`,
  );
}
