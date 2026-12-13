// 긴 판 동안 메모리가 새는지: 앱처럼 Game 하나로 스테이지를 연달아(기본 1~10을 3바퀴) 돌며 판마다 GC 뒤 힙을 잰다.
// ENTRY=heap.ts NODE_OPTIONS=--expose-gc node scripts/sim/run.mjs   (환경변수 LAPS=3)
import { Game } from '../../src/game';
import { playStage, NORMAL, mulberry } from './bot';
const gc = (globalThis as { gc?: () => void }).gc;
if (!gc) throw new Error('NODE_OPTIONS=--expose-gc 로 돌릴 것');
const g = new Game();
const rnd = mulberry(7);
const laps = +(process.env.LAPS ?? 3);
const mb = () => (gc(), gc(), process.memoryUsage().heapUsed / 1048576);
const base = mb();
const rows: string[] = [];
for (let lap = 0; lap < laps; lap++) {
  for (let n = 1; n <= 10; n++) {
    const r = playStage(n, rnd, NORMAL, undefined, g) as { win: boolean; time: number };
    rows.push(`${lap + 1}-${n} ${r.win ? 'W' : 'L'} ${Math.round(r.time)}s heap ${mb().toFixed(1)}MB enemies ${g.enemies.length} popups ${g.popups.length} effects ${g.effects.length} arrows ${(g as any).arrows?.length ?? '-'}`);
  }
}
console.log(`base ${base.toFixed(1)}MB`);
console.log(rows.join('\n'));
