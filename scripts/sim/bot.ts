// 머리 없는(화면 없는) 자동 플레이 봇. 실제 game.ts 를 그대로 돌리고 손가락 입력만 흉내 낸다.
// 실행: node scripts/sim/run.mjs [runs] [mode]   (mode: normal | none | max)
// 플레이어 모형: 반응 0.3~0.6초, 집기 실패 8%, 높이 들어 내려찍기, 중갑병과 보스에게 다른 기체를 던지기,
// 빈 자리가 있으면 가끔 마당에 떨어뜨려 일꾼 얻기, 공짜 파워업은 위급할 때 쓰기.

import { Game, Enemy, CASTLE_L, CASTLE_R, CASTLE_X, GROUND, HOUSE, W } from '../../src/game';
import { STAGES, type StageDef } from '../../src/stages';
import * as save from '../../src/save';
import { SHOP, TREE } from '../../src/shop';
import { ALLIES } from '../../src/allies';
import { CARDS } from '../../src/cards';

// performance.now 를 게임 시계로 바꾼다 (던지기 속도를 손가락 기록으로 재기 때문)
let clock = 0;
(globalThis as any).performance = { now: () => clock };

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StageResult {
  n: number; win: boolean; hp: number; hpPct: number; stars: number; time: number; gold: number;
  wave: number; error?: string; stuck?: string; stallFix: number; anomalies: string[]; kills: number; converts: number; maxCombo: number;
  allies: number; score: number;
}

// react: 다음 집기까지 쉬는 시간(초), miss: 헛손질 확률, yard: 빈 자리가 있을 때 마당에 떨어뜨릴 확률,
// aimNoise: 던져 맞히기 오차(px), lift: 들어 올리는 시간(초), top: 들어 올리는 화면 높이 y 범위(땅 600),
// lapse: 한눈파는 확률(1~2.5초 쉼)
export interface Skill { react: [number, number]; miss: number; yard: number; aimNoise: number; lift: [number, number]; top: [number, number]; lapse: number }
// 보통 사람 (휴대폰, 엄지 하나)
export const NORMAL: Skill = { react: [0.55, 1.1], miss: 0.15, yard: 0.25, aimNoise: 38, lift: [0.45, 0.8], top: [190, 420], lapse: 0.12 };
// 아무것도 안 하는 사람 (일꾼만 싸운다, 참고용)
export const IDLE: Skill = { react: [1e9, 1e9], miss: 0, yard: 0, aimNoise: 0, lift: [1, 1], top: [300, 300], lapse: 0 };
// 잘하는 사람
export const GOOD: Skill = { react: [0.3, 0.6], miss: 0.08, yard: 0.3, aimNoise: 22, lift: [0.3, 0.55], top: [90, 300], lapse: 0.03 };

const FRAME = 1 / 60;
const MAX_T = 900; // 게임 시간 15분이 넘으면 막힘

type Act =
  | { k: 'lift'; e: Enemy; path: { x: number; y: number }[]; i: number; then: 'slam' | 'yard' | 'hit'; target?: Enemy }
  | null;

// def 를 주면 그 판(선단 습격 같은 STAGES 밖의 판)을 돈다. game 을 주면 그 Game 을 다시 쓴다
export function playStage(n: number, rnd: () => number, skill = NORMAL, def?: StageDef, game?: Game): StageResult {
  const g = game ?? new Game(); // game 을 주면 앱처럼 한 판을 계속 다시 쓴다 (heap.ts)
  const st = def ?? STAGES[n - 1];
  const anomalies = new Set<string>();
  let error: string | undefined, stuck: string | undefined;
  let stallFix = 0;
  g.startStage(st, { rand: rnd });
  let cool = skill === IDLE ? 1e9 : 0.8;
  let act: Act = null;
  const pid = 1;
  const born = new Map<number, number>();
  const usePower = () => {
    const alive = g.enemies.filter((e) => e.state !== 'dead');
    const near = alive.filter((e) => Math.abs(g.center(e).x - CASTLE_X) < 130).length;
    const hpf = g.castleHp / g.maxHp();
    if (g.powerFree.meteor && (near >= 5 || (g.boss && g.boss.state === 'attack'))) g.usePower('meteor');
    if (g.powerFree.freeze && hpf < 0.45 && near >= 3) g.usePower('freeze');
    if (g.powerFree.slow && (hpf < 0.3 || (g.boss && hpf < 0.6))) g.usePower('slow');
  };
  const pickCard = () => {
    const pref = ['explode', 'lightning', 'heavy', 'spikes', 'greed', 'multi', 'slowmo', 'repair'];
    const hpf = g.castleHp / g.maxHp();
    const ch = g.choices.slice().sort((a, b) => {
      const ra = a.id === 'repair' && hpf < 0.6 ? -1 : pref.indexOf(a.id);
      const rb = b.id === 'repair' && hpf < 0.6 ? -1 : pref.indexOf(b.id);
      return ra - rb;
    });
    // 사람은 늘 최선을 고르진 않는다
    const c = rnd() < 0.7 ? ch[0] : ch[Math.floor(rnd() * ch.length)];
    g.chooseCard(c.id);
  };

  // 다음 할 일 고르기
  const decide = () => {
    const can = g.enemies.filter((e) => e.state !== 'dead' && !e.held && e.kind !== 'giant' && (e.state === 'walk' || e.state === 'attack' || (e.rag && g.center(e).y > GROUND - 60)));
    const liftable = can.filter((e) => e.kind !== 'heavy' || g.sk('t3'));
    if (!liftable.length) return;
    const threat = (e: Enemy) => {
      const c = g.center(e);
      const d = Math.abs(c.x - CASTLE_X);
      let s = d;
      if (e.state === 'attack') s -= 120;
      if (e.kind === 'bomber') s -= 90;
      if (e.kind === 'hook') s -= 60 + 150 * e.climb;
      if (c.x < 0 || c.x > W) s += 200;
      return s;
    };
    liftable.sort((a, b) => threat(a) - threat(b));
    // 가장 위험한 것 셋 중 하나
    const e = liftable[Math.min(liftable.length - 1, Math.floor(rnd() * rnd() * 3))];
    const c = g.center(e);
    if (rnd() < skill.miss) {
      g.pointerDown(pid, c.x + 45, c.y - 30); // 헛손질
      g.pointerUp(pid);
      cool = 0.3;
      return;
    }
    g.pointerDown(pid, c.x, c.y);
    const held = g.enemies.find((x) => x.held);
    if (!held) {
      cool = 0.25;
      return;
    }
    const caps = save.towerCaps();
    const free = g.allies.L.length < caps.side + g.bonusCap || g.allies.R.length < caps.side + g.bonusCap || g.allies.M.length < caps.mid;
    const armoredT = g.enemies.filter((o) => o.state !== 'dead' && (o.kind === 'heavy' || o.kind === 'giant') && !o.rag);
    let then: 'slam' | 'yard' | 'hit' = 'slam';
    let target: Enemy | undefined;
    if (held.kind !== 'heavy' && free && rnd() < skill.yard) then = 'yard';
    else if (armoredT.length && rnd() < 0.65) {
      armoredT.sort((a, b) => Math.abs(a.x - CASTLE_X) - Math.abs(b.x - CASTLE_X));
      target = armoredT[0];
      then = 'hit';
    }
    const path: { x: number; y: number }[] = [];
    const sx = c.x, sy = c.y;
    let ex: number, ey: number;
    if (then === 'yard') {
      ex = CASTLE_L + 20 + rnd() * (CASTLE_R - CASTLE_L - 40);
      ey = HOUSE.room.t - 60 - rnd() * 40;
    } else if (then === 'hit') {
      const tc = g.center(target!);
      const side = tc.x < CASTLE_X ? -1 : 1;
      ex = Math.max(20, Math.min(W - 20, tc.x + side * (90 + rnd() * 60)));
      ey = tc.y - 140 - rnd() * 60;
    } else {
      // 높이 들어 올린다 (집에서 먼 쪽 하늘). 사람마다 높이가 다르다
      ex = Math.max(20, Math.min(W - 20, sx + (sx < CASTLE_X ? -30 : 30)));
      ey = skill.top[0] + rnd() * (skill.top[1] - skill.top[0]);
      if (held.kind === 'heavy') ey = GROUND - 250;
    }
    const dur = skill.lift[0] + rnd() * (skill.lift[1] - skill.lift[0]);
    const steps = Math.ceil(dur / FRAME);
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      path.push({ x: sx + (ex - sx) * f, y: sy + (ey - sy) * f });
    }
    // 잠깐 멈춤 (흔들림이 가라앉게)
    for (let i = 0; i < 6; i++) path.push({ x: ex, y: ey });
    act = { k: 'lift', e: held, path, i: 0, then, target };
  };

  const finish = () => {
    if (!act) return;
    const a = act;
    act = null;
    if (!a.e.held) return;
    const last = a.path[a.path.length - 1];
    if (a.then === 'yard') {
      // 그대로 놓는다 (손가락 멈춘 뒤 떼기)
      clock += 150;
      g.pointerUp(pid);
    } else {
      let tx: number, ty: number;
      if (a.then === 'hit' && a.target && a.target.state !== 'dead') {
        const tc = g.center(a.target);
        tx = tc.x + (rnd() - 0.5) * skill.aimNoise * 2;
        ty = tc.y + (rnd() - 0.5) * skill.aimNoise * 2;
      } else {
        tx = last.x + (rnd() - 0.5) * 60;
        ty = GROUND;
      }
      // 짧게 휙 그어 놓는다: 60ms 동안 목표 쪽으로 손가락을 움직인다
      const dx = tx - last.x, dy = ty - last.y;
      const L = Math.hypot(dx, dy) || 1;
      const speed = 1500 + rnd() * 900;
      const d = speed * 0.06;
      for (let k = 1; k <= 4; k++) {
        clock += 15;
        g.pointerMove(pid, last.x + (dx / L) * d * (k / 4), last.y + (dy / L) * d * (k / 4));
      }
      g.pointerUp(pid);
    }
    cool = skill.react[0] + rnd() * (skill.react[1] - skill.react[0]);
    if (rnd() < skill.lapse) cool += 1 + rnd() * 1.5;
  };

  try {
    let guard = 0;
    while (g.phase !== 'win' && g.phase !== 'over') {
      if (++guard > MAX_T / FRAME + 10) {
        stuck = `시간 초과(웨이브 ${g.wave}, 남은 적 ${g.remaining})`;
        break;
      }
      if (g.phase === 'pick') {
        pickCard();
        continue;
      }
      // 안전장치(45초 처치 없음) 작동 감지
      const sAny = g as any;
      if (!sAny.spawnList.length && !g.boss && sAny.stallT > 45 - FRAME * 2) {
        stallFix++;
        const left = g.enemies.filter((e) => e.state !== 'dead').map((e) => `${e.kind}:${e.state}${e.climb ? `/climb${e.climb.toFixed(1)}` : ''}${e.emerge < 1 ? '/emerge' : ''}@${Math.round(e.x)}`);
        anomalies.add(`stall: ${left.join(',')}`);
      }
      // 입력
      if (act) {
        if (!act.e.held || act.e.state === 'dead') act = null;
        else if (act.i < act.path.length) {
          const p = act.path[act.i++];
          g.pointerMove(pid, p.x, p.y);
        } else finish();
      } else {
        cool -= FRAME;
        if (cool <= 0) decide();
      }
      if (g.phase === 'play') usePower();
      clock += FRAME * 1000;
      g.update(FRAME);
      // 이상 감지
      for (const e of g.enemies) {
        if (!born.has(e.id)) born.set(e.id, g.time);
        const c = g.center(e);
        if (!Number.isFinite(c.x) || !Number.isFinite(c.y)) anomalies.add(`NaN 좌표: ${e.kind}`);
        if (e.state !== 'dead' && e.kind !== 'giant' && g.time - born.get(e.id)! > 120 && !e.held) anomalies.add(`120초 넘게 산 기체: ${e.kind}:${e.state}@${Math.round(c.x)},${Math.round(c.y)}`);
        if (e.climb > 1.001 || e.climb < 0) anomalies.add(`갈고리 climb 범위 밖 ${e.climb}`);
        if (e.state === 'attack' && e.x > CASTLE_L + 2 && e.x < CASTLE_R - 2) anomalies.add(`집 안에서 공격: ${e.kind}`);
      }
      if (!Number.isFinite(g.castleHp)) anomalies.add('집 체력 NaN');
    }
  } catch (err: any) {
    error = String(err?.stack ?? err).split('\n').slice(0, 3).join(' | ');
  }
  const win = g.phase === 'win';
  const stars = win ? g.starGoals().filter(Boolean).length : 0;
  return {
    n, win, hp: Math.max(0, g.castleHp), hpPct: Math.max(0, g.castleHp) / g.maxHp(), stars, time: g.time, gold: g.gold, wave: g.wave,
    error, stuck, stallFix, anomalies: [...anomalies], kills: g.kills, converts: g.converts, maxCombo: g.maxCombo, allies: g.allyCount, score: g.score,
  };
}

// ---- 상점: 보통 플레이어가 사는 순서 ----
function shopBuyNormal(rnd: () => number) {
  for (let guard = 0; guard < 40; guard++) {
    const d = save.data();
    const cands: { cost: number; w: number; buy: () => boolean }[] = [];
    const slotsFree = save.slotTotal() - save.hiredTotal();
    for (const a of ALLIES) {
      const c = save.hireCost(a.id);
      if (c === null || slotsFree <= 0) continue;
      // 가운데 망루 병사는 망루에 자리가 있을 때
      const w = a.id === 'archer' ? 1.3 : a.id === 'crossbow' ? 1.1 : a.id === 'wizard' ? 1.0 : 0.8;
      cands.push({ cost: c, w, buy: () => save.hire(a.id) });
    }
    for (const it of SHOP) {
      const c = save.shopCost(it.id);
      if (c === null) continue;
      let w = { wall: 0.8, cap: slotsFree <= 0 ? 1.4 : 0.5, capM: slotsFree <= 0 ? 1.1 : 0.4, arrow: 0.9, spell: 0.6, greedy: 0.5 }[it.id] ?? 0.5;
      cands.push({ cost: c, w, buy: () => save.buy(it.id) });
    }
    for (const b of TREE) {
      const node = b.nodes.find((x) => save.skillState(x.id) === 'next');
      if (node) cands.push({ cost: node.cost, w: 0.6, buy: () => save.learn(node.id) });
    }
    if (!cands.length) return;
    // 값 대비 가치가 좋은 것 (조금 무작위)
    cands.sort((a, b) => a.cost / a.w * (0.85 + rnd() * 0.3) - b.cost / b.w * (0.85 + rnd() * 0.3));
    const best = cands[0];
    if (best.cost > d.gold) return; // 모은다
    best.buy();
  }
}

function maxOut() {
  const d = save.data();
  d.gold = 1e9;
  for (const it of SHOP) while (save.buy(it.id));
  for (const a of ALLIES) while (save.hire(a.id));
  for (let k = 0; k < 20; k++) for (const b of TREE) for (const n of b.nodes) save.learn(n.id);
  d.gold = 0;
}

export function resetSave() {
  const d = save.data();
  d.stars = {}; d.best = {}; d.gold = 0; d.ups = {}; d.skills = [];
}

// 한 사람이 1~30을 차례로 깬다. 지면 다시 하고(최대 6번), 사이사이 상점에서 산다.
export function campaign(seed: number, mode: 'normal' | 'none' | 'max', from = 1, to = 30, skill = NORMAL, onStage?: (n: number) => void) {
  const rnd = mulberry(seed);
  resetSave();
  if (mode === 'max') maxOut();
  const out: (StageResult & { attempt: number; goldBank: number; shop: string })[] = [];
  for (let n = from; n <= to; n++) {
    for (let attempt = 1; attempt <= 6; attempt++) {
      const r = playStage(n, rnd, skill);
      const d = save.data();
      if (r.win) d.stars[n] = Math.max(d.stars[n] ?? 0, r.stars);
      if (mode === 'normal') d.gold += r.gold; // 이기든 지든 번 금화는 남는다
      if (mode === 'normal') shopBuyNormal(rnd);
      const shop = `hire ${ALLIES.map((a) => save.hired(a.id)).join('/')} cap ${save.upg('cap')}/${save.upg('capM')} wall ${save.upg('wall')} arrow ${save.upg('arrow')} spell ${save.upg('spell')} skills ${d.skills.length}`;
      out.push({ ...r, attempt, goldBank: d.gold, shop });
      if (r.win) break;
    }
    onStage?.(n);
  }
  return out;
}
export { CARDS };
