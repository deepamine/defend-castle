// 새 기체 다섯 종 동작 확인: 한 종만 나오게 해서 무슨 일이 일어나는지 본다
import { Game, CASTLE_L, CASTLE_R, GROUND, HOUSE, Kind } from '../../src/game';
import { STAGES } from '../../src/stages';
import * as save from '../../src/save';
let clock = 0;
(globalThis as any).performance = { now: () => clock };
const out: string[] = [];
const ok = (c: boolean, m: string) => out.push(`${c ? 'OK  ' : 'FAIL'} ${m}`);
function solo(kind: Kind, setup?: (g: Game) => void) {
  const g = new Game();
  const st = { ...STAGES[0], waves: [{ count: 1, interval: 1, mix: { [kind]: 1 }, speedMul: 1 }], hpMul: 1 };
  g.startStage(st as any, { rand: () => 0.3 });
  (g as any).spawnList = [kind];
  setup?.(g);
  return g;
}
const run = (g: Game, sec: number, f?: () => void) => { for (let i = 0; i < sec * 60 && g.phase === 'play'; i++) { f?.(); clock += 16.7; g.update(1 / 60); } };

// 방패: 일꾼 공격을 막는다
save.data().ups = { 'hire.archer': 2, cap: 1 };
let g = solo('shield');
run(g, 3);
let e = g.enemies.find((x) => x.kind === 'shield')!;
run(g, 20);
ok(e.hp === e.maxHp && e.shieldUp, `방패: 20초 동안 일꾼 화살에 안 다침 (hp ${e.hp}/${e.maxHp})`);
// 던져서 떨어뜨리면 방패를 놓친다
const c = g.center(e);
g.pointerDown(1, c.x, c.y);
for (let i = 0; i < 30; i++) { g.pointerMove(1, c.x, c.y - 10 * i); clock += 16.7; g.update(1 / 60); }
clock += 200; g.pointerUp(1);
run(g, 2);
ok(!e.shieldUp, `방패: 던져 떨어뜨리면 방패를 놓침 (shieldUp=${e.shieldUp}, state=${e.state})`);
run(g, 15);
ok(e.state === 'dead', `방패: 방패 놓친 뒤 일꾼이 잡음 (state=${e.state}, hp=${Math.round(e.hp)})`);

// 자폭: 집에 닿으면 터지고 집이 다친다
save.data().ups = {};
g = solo('bomber');
const hp0 = g.castleHp;
run(g, 15);
e = g.enemies.find((x) => x.kind === 'bomber') ?? ({} as any);
ok(g.castleHp < hp0 && g.castleHp > hp0 - 20, `자폭: 집에 닿아 터짐 (집 ${hp0} -> ${g.castleHp.toFixed(1)})`);

// 갈고리: 벽을 타고 올라가 일꾼을 밀어낸다
save.data().ups = { 'hire.archer': 1 };
g = solo('hook');
g.enemies.length; run(g, 2);
const h = g.enemies.find((x) => x.kind === 'hook')!;
h.hp = h.maxHp = 1e6; // 일꾼이 먼저 잡지 않게
let maxClimb = 0;
run(g, 20, () => (maxClimb = Math.max(maxClimb, h.climb)));
ok(maxClimb >= 0.999, `갈고리: 옥상까지 올라감 (climb ${maxClimb.toFixed(2)})`);
ok(g.allyCount === 0, `갈고리: 옥상 일꾼을 밀어냄 (남은 일꾼 ${g.allyCount})`);
// 벽에서 잡아 던지면 다시 땅에서 시작
const hc = g.center(h);
g.pointerDown(1, hc.x, hc.y);
ok(h.held, `갈고리: 벽에 붙은 것을 집을 수 있음 (held=${h.held}, y=${Math.round(hc.y)})`);
for (let i = 0; i < 20; i++) { g.pointerMove(1, hc.x - 80, hc.y - 60); clock += 16.7; g.update(1 / 60); }
clock += 200; g.pointerUp(1);
let minClimb = 1, walked = false;
run(g, 8, () => { minClimb = Math.min(minClimb, h.climb); if (h.state === 'walk') walked = true; });
ok(minClimb === 0 && walked, `갈고리: 놓은 뒤 땅에서 다시 걷기 (최저 climb ${minClimb.toFixed(2)}, 걸음 ${walked})`);

// 연막: 둘레 기체를 가린다
save.data().ups = { 'hire.archer': 2, cap: 1 };
g = solo('smoke');
run(g, 30);
const sm = g.enemies.find((x) => x.kind === 'smoke');
ok(!sm || sm.state === 'dead', `연막: 연막 기체 자신은 일꾼이 볼 수 있어 잡힘 (state=${sm?.state}, hp=${sm && Math.round(sm.hp)})`);

// 수중: 물에서 올라온 뒤 걷는다
save.data().ups = {};
g = solo('crab');
run(g, 1.5);
const cr = g.enemies.find((x) => x.kind === 'crab')!;
ok(cr.x > 20 && cr.x < 430 && (cr.x < CASTLE_L || cr.x > CASTLE_R), `수중: 골목 안쪽 물가에서 나옴 (x ${Math.round(cr.x)})`);
run(g, 15);
ok(cr.state === 'attack', `수중: 집까지 걸어와 공격 (${cr.state})`);
console.log(out.join('\n'));
