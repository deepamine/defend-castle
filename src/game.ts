import { DT, Ragdoll, HIP, HEAD } from './physics';
import { CARDS, Card } from './cards';
import { StageDef } from './stages';
import * as save from './save';
import { t as tr } from './content/texts';

// 논리 해상도 9:16
export const W = 450, H = 800, GROUND = 690;
export const GRAVITY = 1500;
export const CASTLE_X = 225;
// 성은 폭 150 기준 좌표로 설계하고 가운데 바닥을 기준으로 줄여서 쓴다
export const CASTLE_SCALE = 0.72;
export const cx = (x: number) => CASTLE_X + (x - CASTLE_X) * CASTLE_SCALE;
export const cy = (y: number) => GROUND - (GROUND - y) * CASTLE_SCALE;
export const CASTLE_L = cx(150), CASTLE_R = cx(300);
export const SPIKE_W = 48;
export const MAX_HP = 100;
const MAX_ACTIVE = 26;

export interface Rect { l: number; r: number; t: number }
// 성벽, 양쪽 탑, 가운데 망루
export const CASTLE_RECTS: Rect[] = [
  { l: 150, r: 300, t: 560 },
  { l: 150, r: 195, t: 500 },
  { l: 255, r: 300, t: 500 },
  { l: 200, r: 250, t: 470 },
].map((r) => ({ l: cx(r.l), r: cx(r.r), t: cy(r.t) }));

export type Kind = 'runner' | 'basic' | 'balloon' | 'heavy' | 'giant';
export type EState = 'walk' | 'attack' | 'rag' | 'dead';
export type Phase = 'title' | 'map' | 'play' | 'pick' | 'over' | 'win';
export type Tower = 'L' | 'R' | 'M';

interface KindDef { hp: number; speed: number; dps: number; s: number; score: number }
export const KINDS: Record<Kind, KindDef> = {
  runner: { hp: 46, speed: 118, dps: 8, s: 0.68, score: 16 },
  basic: { hp: 100, speed: 25, dps: 5.5, s: 1, score: 10 },
  balloon: { hp: 80, speed: 28, dps: 4.5, s: 0.95, score: 15 },
  heavy: { hp: 200, speed: 16, dps: 9, s: 1.3, score: 30 },
  // 보스: 들 수 없다. 다른 적을 던져 부딪히거나 화살, 마법으로 잡는다. 체력은 스테이지마다 정한다
  giant: { hp: 1000, speed: 9, dps: 10, s: 2.2, score: 500 },
};

export interface Enemy {
  id: number;
  kind: Kind;
  state: EState;
  x: number;
  dir: 1 | -1;
  speed: number;
  hp: number;
  maxHp: number;
  s: number;
  walkT: number;
  rag: Ragdoll | null;
  held: boolean;
  previousCenter?: { x: number; y: number };
  flight?: { releaseY: number; base: number; peak: number; hits: Set<number>; rising: boolean; armed: boolean };
  liftLimitY?: number;
  lastLift?: number;
  apexY?: number;
  rival?: Enemy;
  strikeCd?: number;
  thrown: boolean; // 던져졌거나 튕겨 나가 날아가는 중
  settle: number;
  ragT: number; // 쓰러져 있던 시간 (안 일어나는 적 구제용)
  holdT: number;
  balloon: boolean;
  floatT: number;
  charged: boolean;
  exploded: boolean;
  quaked: boolean;
  lastImpact: number;
  fullMsg: boolean;
  hitCd: number;
  impCd: number;
  deadT: number;
  hurtT: number;
}

export function walkAngle(e: Enemy) {
  return e.walkT * (e.kind === 'giant' ? 3.5 : e.kind === 'heavy' ? 6 : e.kind === 'runner' ? 23 : 9);
}

export function walkBob(e: Enemy, angle = walkAngle(e)) {
  return e.state === 'walk' ? -Math.abs(Math.cos(angle)) * 1.5 : 0;
}

export interface Popup { x: number; y: number; text: string; color: string; size: number; t: number; life: number }
export type Effect =
  | { kind: 'boom'; x: number; y: number; t: number }
  | { kind: 'bolt'; pts: number[]; t: number }
  | { kind: 'spark'; x: number; y: number; t: number }
  | { kind: 'pop'; x: number; y: number; t: number }
  | { kind: 'pillar'; x: number; y: number; t: number }
  | { kind: 'magic'; x: number; y: number; t: number };
export const EFFECT_LIFE = { boom: 0.45, bolt: 0.3, spark: 0.3, pop: 0.3, pillar: 1.1, magic: 0.45 };
// 탑 위치 (성 좌표 기준 x를 줄인 값)
export const TOWER_X: Record<Tower, number> = { L: cx(172), R: cx(278), M: CASTLE_X };
const GOLD: Record<Kind, number> = { runner: 4, basic: 3, balloon: 4, heavy: 8, giant: 80 };

export type Sfx = 'grab' | 'throw' | 'impact' | 'hit' | 'death' | 'castle' | 'card' | 'wave' | 'convert' | 'boom' | 'zap';
export interface StartOpts { rand?: () => number; hpBonus?: number; allyStart?: boolean; repairKit?: boolean; goldMul?: number }
// 기존 보유량을 유지하기 위해 최면의 저장 키는 slow로 둔다.
export const POWER_IDS = ['meteor', 'freeze', 'slow'] as const;
export type PowerId = (typeof POWER_IDS)[number];

export interface Arrow { x: number; y: number; vx: number; vy: number; t: number; dead: boolean }

interface Grab { anchor?: { x: number; y: number }; tap: boolean; startX: number; startTime: number; touch: boolean; startY: number; e: Enemy; idx: number; tx: number; ty: number; hist: { x: number; y: number; t: number }[] }

function shuffle<T>(a: T[], rnd: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Game {
  // 개발용 비교 시험에서만 바꾸는 추가 가로 폭 (게임 좌표)
  extraReach: 0 | 12 | 24 = 24;
  regrab: 'recent' | 'distance' = 'distance';
  phase: Phase = 'title';
  enemies: Enemy[] = [];
  popups: Popup[] = [];
  effects: Effect[] = [];
  arrows: Arrow[] = [];
  grabs = new Map<number, Grab>();
  cards = new Map<string, number>();
  choices: Card[] = [];
  castleHp = MAX_HP;
  score = 0;
  kills = 0;
  wave = 0;
  stage: StageDef | null = null;
  combo = 0;
  comboT = 0;
  maxCombo = 0;
  shake = 0;
  time = 0;
  slow = 1;
  allies: Record<Tower, number> = { L: 0, R: 0, M: 0 };
  gold = 0; // 이번 스테이지에서 번 금화. 끝나면 저장된 금화에 더한다
  bannerT = 0;
  bossBannerT = 0;
  // 일일 도전은 시드 난수로 적 순서와 카드를 고정한다
  rand: () => number = Math.random;
  bonusHp = 0;
  goldMul = 1;
  // 판 안 파워업: 남은 공짜 횟수, 효과 시간
  powerFree: Record<PowerId, number> = { meteor: 1, freeze: 1, slow: 1 };
  freezeT = 0;
  hypnosisT = 0;
  meteors: { x: number; t: number }[] = [];
  // 미션과 업적에 넘길 판 기록
  throws = 0;
  converts = 0;
  powersUsed = 0;
  bossKills = 0;
  revived = false; // 광고 부활은 판마다 한 번
  private acc = 0;
  private spawnList: Kind[] = [];
  private spawnT = 0;
  private spawnInterval = 1;
  private speedMul = 1;
  private archerT = 0;
  private mageT = 0;
  private nextId = 1;
  private gunT = 0;
  private repairKit = false;
  private burst = 0;
  onPhase?: (p: Phase) => void;
  // 소리와 진동을 내는 쪽에 넘기는 이벤트. v는 세기나 콤보 수
  sfx?: (name: Sfx, v?: number) => void;
  private castleHitAcc = 0;
  private stallT = 0; // 마지막 처치 뒤 흐른 시간. 웨이브가 멈추지 않게 하는 안전장치

  startStage(def: StageDef, o: StartOpts = {}) {
    this.stage = def;
    this.rand = o.rand ?? Math.random;
    this.bonusHp = o.hpBonus ?? 0;
    this.goldMul = o.goldMul ?? 1;
    this.powerFree = { meteor: 1, freeze: 1, slow: 1 };
    this.freezeT = this.hypnosisT = 0;
    this.meteors = [];
    this.throws = this.converts = this.powersUsed = this.bossKills = 0;
    this.revived = false;
    this.enemies = [];
    this.popups = [];
    this.effects = [];
    this.arrows = [];
    this.grabs.clear();
    this.cards.clear();
    this.archerT = this.gunT = this.mageT = 0;
    this.repairKit = !!o.repairKit;
    const extra = o.allyStart ? 1 : 0;
    this.allies = {
      L: Math.min(this.cap('L'), this.upg('bow') + extra),
      M: Math.min(this.cap('M'), this.upg('magic')),
      R: Math.min(this.cap('R'), this.upg('gun') + extra),
    };
    this.castleHp = this.maxHp();
    this.bossBannerT = 0;
    this.score = this.kills = this.combo = this.comboT = this.maxCombo = 0;
    this.shake = this.time = this.gold = 0;
    this.slow = 1;
    this.startWave(1);
  }

  lvl(id: string) {
    return this.cards.get(id) ?? 0;
  }
  has(id: string) {
    return this.lvl(id) > 0;
  }
  fallMul() {
    return 1 + 0.5 * this.lvl('heavy') + (this.sk('t1') ? 0.2 : 0);
  }
  upg(id: string) {
    return save.upg(id);
  }
  sk(id: string) {
    return save.sk(id);
  }
  get waveCount() {
    return this.stage?.waves.length ?? 0;
  }
  get boss() {
    return this.enemies.find((e) => e.kind === 'giant' && e.state !== 'dead');
  }
  // 별 3개: 성 지키기, 성 체력 목표, 최대 콤보 목표
  starGoals() {
    const st = this.stage!;
    return [true, this.castleHp >= this.maxHp() * st.hpGoal, this.maxCombo >= st.comboGoal];
  }
  get archers() {
    return this.allies.L;
  }
  maxHp() {
    return MAX_HP + 20 * this.upg('wall') + (this.sk('d4') ? 40 : 0) + this.bonusHp;
  }
  cap(t: Tower) {
    const seats = 1 + this.upg('cap');
    if (t === 'M') return (this.upg('magic') || this.sk('a2')) ? seats + (this.sk('a4') ? 1 : 0) : 0;
    return seats;
  }
  private castleDmgMul() {
    return (this.sk('d1') ? 0.85 : 1) * (this.sk('d4') ? 0.85 : 1);
  }

  // 파워업. extra는 공짜 횟수를 다 쓴 뒤 보유분을 쓸 수 있는지 (밖에서 하나 줄인다)
  usePower(id: PowerId, extra = false) {
    if (this.phase !== 'play') return false;
    if (this.powerFree[id] > 0) this.powerFree[id]--;
    else if (!extra) return false;
    this.powersUsed++;
    if (id === 'meteor') {
      // 성에 가까운 적이 가장 많은 쪽에 떨어진다
      let best = CASTLE_X - 90, bn = -1;
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.held) continue;
        const x = this.center(e).x;
        const n = this.enemies.filter((o) => o.state !== 'dead' && Math.abs(this.center(o).x - x) < 80).length;
        if (n > bn || (n === bn && Math.abs(x - CASTLE_X) < Math.abs(best - CASTLE_X))) {
          bn = n;
          best = x;
        }
      }
      this.meteors.push({ x: best, t: 0 });
      this.sfx?.('throw', 2000);
    } else if (id === 'freeze') {
      this.freezeT = 5;
      this.sfx?.('zap');
    } else {
      this.hypnosisT = 6;
      this.sfx?.('card');
    }
    return true;
  }

  private blast(x: number, y: number, r: number, dmg: number) {
    this.effects.push({ kind: 'boom', x, y, t: 0 });
    this.sfx?.('boom');
    this.shake = Math.min(14, this.shake + 10);
    for (const b of this.enemies) {
      if (b.state === 'dead' || b.held) continue;
      const cb = this.center(b);
      const d = Math.hypot(cb.x - x, cb.y - y);
      if (d > r) continue;
      const f = 1 - d / r;
      if (b.kind !== 'heavy' && b.kind !== 'giant') {
        if (!b.rag) {
          b.rag = new Ragdoll(b.x, GROUND, b.s);
          b.state = 'rag';
        }
        b.thrown = true;
        b.exploded = true;
        b.settle = 0;
        b.rag.addVel(((cb.x - x) / (d || 1)) * 600 * f, -450 - 300 * f);
      }
      this.damage(b, dmg * (0.5 + 0.5 * f), true);
    }
  }

  // 아직 안 나온 적과 살아 있는 적 수 (아깝게 진 판 안내용)
  get remaining() {
    return this.spawnList.length + this.enemies.filter((e) => this.alive(e)).length;
  }

  // 성이 무너진 뒤 한 번 되살린다: 체력 절반, 성에 붙은 적을 밀어내고 잠깐 얼린다
  revive() {
    if (this.phase !== 'over' || this.revived) return;
    this.revived = true;
    this.castleHp = this.maxHp() * 0.5;
    for (const e of this.enemies) {
      if (e.state !== 'attack' || e.kind === 'heavy' || e.kind === 'giant') continue;
      e.rag = new Ragdoll(e.x, GROUND, e.s, -e.dir * 500, -500);
      e.state = 'rag';
      e.thrown = true;
      e.settle = 0;
    }
    this.freezeT = 2.5;
    this.shake = 8;
    this.sfx?.('boom');
    this.setPhase('play');
  }

  // 지도로 돌아갈 때 판을 비운다
  toMap() {
    this.releaseAll();
    this.stage = null;
    this.enemies = [];
    this.arrows = [];
    this.effects = [];
    this.popups = [];
    this.setPhase('map');
  }

  private setPhase(p: Phase) {
    this.phase = p;
    this.onPhase?.(p);
  }

  private startWave(n: number) {
    const def = this.stage!.waves[n - 1];
    this.wave = n;
    const list: Kind[] = [];
    for (const [k, frac] of Object.entries(def.mix) as [Kind, number][]) {
      for (let i = 0; i < Math.round(def.count * frac); i++) list.push(k);
    }
    shuffle(list, this.rand);
    // 처음 두 명은 기본 졸개로 시작하고 보스는 그 다음에 나온다
    if (def.boss) list.push('giant');
    list.push('basic', 'basic');
    // 돌진병과 보병을 같은 순간에 보내고 나머지는 기존 순서로 보낸다.
    this.burst = 0;
    this.spawnList = list;
    this.spawnInterval = def.interval;
    this.speedMul = def.speedMul;
    this.spawnT = 1.2;
    this.bannerT = 2;
    this.sfx?.('wave');
    this.setPhase('play');
  }

  chooseCard(id: string) {
    if (this.phase !== 'pick') return;
    if (id === 'repair') this.castleHp = Math.min(this.maxHp(), this.castleHp + 40);
    this.cards.set(id, this.lvl(id) + 1);
    this.sfx?.('card');
    this.startWave(this.wave + 1);
  }

  private pickChoices() {
    const pool = CARDS.filter((c) => c.stack || !this.has(c.id));
    this.choices = shuffle(pool.slice(), this.rand).slice(0, 3);
  }

  update(realDt: number) {
    if (this.phase !== 'play') return;
    realDt = Math.min(realDt, 0.05);
    const target = this.grabs.size > 0 && this.has('slowmo') ? 0.35 : 1;
    this.slow += (target - this.slow) * Math.min(1, realDt * 10);
    this.acc += realDt * this.slow;
    let n = 0;
    while (this.acc >= DT && n < 10 && this.phase === 'play') {
      this.step();
      this.acc -= DT;
      n++;
    }
    if (n >= 10) this.acc = 0;
  }

  alive(e: Enemy) {
    return e.state !== 'dead';
  }

  private step() {
    const dt = DT;
    this.time += dt;
    this.stallT += dt;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.bossBannerT = Math.max(0, this.bossBannerT - dt);
    this.freezeT = Math.max(0, this.freezeT - dt);
    this.hypnosisT = Math.max(0, this.hypnosisT - dt);
    for (const m of this.meteors) {
      m.t += dt;
      if (m.t >= 0.45) this.blast(m.x, GROUND - 20, 100, 110);
    }
    this.meteors = this.meteors.filter((m) => m.t < 0.45);
    const boss = this.boss;

    if (this.spawnList.length) {
      this.spawnT -= dt;
      if (this.spawnT <= 0 && this.enemies.filter((e) => this.alive(e)).length < MAX_ACTIVE) {
        this.spawn(this.spawnList.pop()!);
        const stage = this.stage!;
        if (!stage.daily && stage.n >= 3 && ++this.burst % (stage.n >= 15 ? 4 : 6) === 0) {
          const active = this.enemies.filter(e => this.alive(e)).length;
          if (active < MAX_ACTIVE) this.spawn('runner');
          if (active + 1 < MAX_ACTIVE) this.spawn(stage.n >= 8 ? 'heavy' : 'basic');
        }
        this.stallT = 0;
        this.spawnT = this.spawnInterval * (0.7 + this.rand() * 0.6);
      }
    } else if (boss) {
      // 보스가 살아 있는 동안 던질 졸개가 계속 나온다
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        if (this.enemies.filter((e) => this.alive(e)).length < 8) this.spawn(this.rand() < 0.25 ? 'balloon' : 'basic');
        this.spawnT = 2.2;
      }
    }

    this.pairRivals();
    const track = save.rank('collision') && this.enemies.some(e => e.flight && !e.held);
    for (const e of this.enemies) {
      e.previousCenter = track ? this.center(e) : undefined;
      this.updateEnemy(e, dt);
    }
    this.collideProjectiles();
    this.updateArchers(dt);
    this.updateMages(dt);
    this.updateGuns(dt);
    if (this.repairKit && this.castleHp <= this.maxHp() - 40) {
      this.repairKit = false;
      this.castleHp += 40;
      this.popup(CASTLE_X, cy(440), '+40', '#9dff8a', 19, 1);
    }
    if (this.sk('d2')) this.castleHp = Math.min(this.maxHp(), this.castleHp + 0.3 * dt);
    this.updateArrows(dt);

    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < p.life);
    for (const f of this.effects) f.t += dt;
    this.effects = this.effects.filter((f) => f.t < EFFECT_LIFE[f.kind]);
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    this.shake = Math.max(0, this.shake - dt * 30);
    this.enemies = this.enemies.filter((e) => !(e.state === 'dead' && e.deadT > 2.6));

    if (this.castleHp <= 0) {
      this.castleHp = 0;
      this.releaseAll();
      this.setPhase('over');
    } else if (!this.spawnList.length && !boss && this.stallT > 45) {
      // 안전장치: 처치 없이 45초가 지나면 남은 적을 정리해 웨이브를 끝낸다
      for (const e of this.enemies) if (this.alive(e)) this.kill(e, false);
      this.stallT = 0;
    } else if (!this.spawnList.length && !this.enemies.some((e) => this.alive(e))) {
      this.stallT = 0;
      this.releaseAll();
      if (this.wave >= this.waveCount) {
        this.gold += this.stage!.clearGold * this.goldMul;
        this.setPhase('win');
      } else {
        this.pickChoices();
        this.setPhase('pick');
      }
    }
  }

  private spawn(kind: Kind) {
    const d = KINDS[kind];
    const stage = this.stage!;
    const pressure = stage.daily || stage.n < 3 ? 1 : 1.08 + (stage.n - 3) * 0.025;
    const hp = Math.round((kind === 'giant' ? stage.bossHp : d.hp) * pressure);
    if (kind === 'giant') {
      this.bossBannerT = 2.6;
      this.shake = 8;
      this.sfx?.('wave');
    }
    const dir: 1 | -1 = this.rand() < 0.5 ? 1 : -1;
    this.enemies.push({
      id: this.nextId++, kind, state: 'walk', x: dir > 0 ? -18 : W + 18, dir,
      speed: d.speed * this.speedMul * (0.9 + this.rand() * 0.2),
      hp, maxHp: hp, s: d.s, walkT: this.rand() * 3,
      rag: null, held: false, thrown: false, settle: 0,
      balloon: kind === 'balloon', floatT: 0, charged: false, exploded: false,
      hitCd: 0, impCd: 0, quaked: false, lastImpact: 0, fullMsg: false, ragT: 0, holdT: 0, deadT: 0, hurtT: 0,
    });
  }

  onSpikes(x: number) {
    return this.has('spikes') && ((x > CASTLE_L - SPIKE_W && x < CASTLE_L) || (x > CASTLE_R && x < CASTLE_R + SPIKE_W));
  }

  center(e: Enemy) {
    return e.rag ? e.rag.center() : { x: e.x, y: GROUND - 28 * e.s };
  }

  private pairRivals() {
    for (const e of this.enemies) e.rival = undefined;
    if (this.hypnosisT <= 0 || this.freezeT > 0) return;
    for (const dir of [1, -1]) {
      const side = this.enemies.filter(e => e.dir === dir && (e.state === 'walk' || e.state === 'attack'));
      side.sort((a, b) => dir * (b.x - a.x));
      for (let i = 1; i < side.length; i += 2) {
        const a = side[i - 1], b = side[i];
        a.rival = b;
        b.rival = a;
      }
    }
  }

  private updateEnemy(e: Enemy, dt: number) {
    e.hitCd = Math.max(0, e.hitCd - dt);
    e.impCd = Math.max(0, e.impCd - dt);
    e.hurtT = Math.max(0, e.hurtT - dt);

    if (e.state === 'walk' || e.state === 'attack') {
      if (this.freezeT > 0) {
        if (this.onSpikes(e.x)) this.damage(e, 8 * this.lvl('spikes') * dt);
        return;
      }
      e.walkT += dt;
      const rival = e.rival;
      if (rival && rival.state !== 'dead') {
        const dx = rival.x - e.x;
        e.strikeCd = (e.strikeCd ?? 0) - dt;
        if (Math.abs(dx) > 22) {
          e.x += Math.sign(dx) * 65 * dt;
          e.state = 'walk';
        } else if (e.strikeCd <= 0) {
          this.damage(rival, 4 * KINDS[e.kind].dps);
          this.effects.push({ kind: 'spark', x: rival.x, y: GROUND - 32 * rival.s, t: 0 });
          e.strikeCd = 0.7;
        }
        return;
      }
      if (e.state === 'walk') {
        const tx = e.dir > 0 ? CASTLE_L - 8 * e.s : CASTLE_R + 8 * e.s;
        e.x += e.dir * e.speed * dt;
        if ((e.x - tx) * e.dir >= 0) {
          e.x = tx;
          e.state = 'attack';
        }
      } else {
        const d = KINDS[e.kind].dps * this.castleDmgMul() * dt;
        this.castleHp -= d;
        this.castleHitAcc += d;
        if (this.sk('d3')) this.damage(e, 8 * dt);
        if (this.castleHitAcc >= 2) {
          this.castleHitAcc = 0;
          this.sfx?.('castle');
        }
      }
      if (this.onSpikes(e.x)) this.damage(e, 8 * this.lvl('spikes') * dt);
      return;
    }

    const r = e.rag;
    if (!r) return;
    if (e.state === 'dead') e.deadT += dt;

    // 풍선을 단 적은 터지기 전까지 둥실 떠서 멀리 날아간다
    let g = GRAVITY, damp = 0.998;
    if (e.balloon && !e.held) {
      g = GRAVITY * 0.22;
      damp = 0.993;
      if (e.thrown) {
        e.floatT += dt;
        if (e.floatT > 2.2) this.popBalloon(e);
      }
    }

    let grab = e.held ? this.grabOf(e) : undefined;
    // 손가락 떼기를 놓쳐 잡힌 채로 남거나 너무 오래 잡힌 적은 놓아준다
    if (e.held) e.holdT += dt;
    if (e.held && (!grab || e.holdT > 15)) {
      for (const [id, gr] of this.grabs) if (gr.e === e) this.pointerCancel(id);
      e.held = false;
      e.thrown = true;
      grab = undefined;
    }
    if (grab) {
      r.pin = grab.idx;
      const p = r.pts[grab.idx];
      // 중갑병은 낮게만 들린다
      const ty = e.kind === 'heavy' ? Math.max(grab.ty, GROUND - (this.sk('t3') ? 220 : 70)) : grab.ty;
      p.px = p.x;
      p.py = p.y;
      p.x += (grab.tx - p.x) * 0.35;
      p.y += (Math.max(ty, e.liftLimitY! + p.y - r.center().y) - p.y) * 0.35;
    } else {
      r.pin = -1;
    }
    r.integrate(g, damp);
    r.solve(3);

    // 잡고 있는 동안에만 손으로 들어 올리는 거리를 제한한다.
    if (e.held && e.liftLimitY !== undefined && e.state === 'rag') {
      const excess = e.liftLimitY - r.center().y;
      if (excess > 0) {
        for (const p of r.pts) {
          p.y += excess;
          p.py = p.y;
        }
      }
    }

    if (!e.held && e.state === 'rag' && e.kind !== 'heavy') {
      const c = r.center();
      if (c.x > CASTLE_L && c.x < CASTLE_R && c.y > cy(400) && c.y < GROUND) {
        const t = this.towerFor(c.x);
        if (t) {
          this.convert(e, t);
          return;
        }
        if (!e.fullMsg) {
          e.fullMsg = true;
          this.popup(c.x, cy(400), tr('play.towerFull'), '#ffb3a7', 15, 0.9);
        }
      }
    }

    let impact = 0, spike = false;
    for (const p of r.pts) {
      const vx = p.x - p.px;
      // 좌우 벽에서만 튕긴다
      if (p.x < 6) {
        p.x = 6;
        p.px = p.x + vx * 0.5;
      } else if (p.x > W - 6) {
        p.x = W - 6;
        p.px = p.x + vx * 0.5;
      }
      if (p.y > GROUND) {
        impact = Math.max(impact, this.land(p, GROUND));
        if (this.onSpikes(p.x)) spike = true;
      }
      for (const rc of CASTLE_RECTS) {
        if (p.x <= rc.l || p.x >= rc.r || p.y <= rc.t) continue;
        const up = p.y - rc.t, left = p.x - rc.l, right = rc.r - p.x;
        if (up <= Math.min(left, right)) {
          impact = Math.max(impact, this.land(p, rc.t));
        } else {
          const pvx = p.x - p.px;
          p.x = left < right ? rc.l : rc.r;
          p.px = p.x + pvx * 0.4;
        }
      }
    }
    // 드래그와 반동은 제외하고, 놓은 직후 첫 상승 구간만 센다.
    if (impact > 0) e.flight = undefined;
    if (e.flight && !e.held && e.flight.rising) {
      const y = r.center().y;
      if (y >= (e.apexY ?? y)) e.flight.rising = false;
      else {
        const rise = e.flight.releaseY - y;
        if (rise >= 1) e.flight.armed = true;
        e.flight.peak = Math.max(e.flight.peak, e.flight.base + rise);
      }
    }
    if (e.thrown && !e.held && e.state === 'rag') {
      // 몸통이 놓인 뒤 최고점에서 실제로 내려온 높이만 인정한다.
      const y = r.center().y;
      e.apexY = Math.min(e.apexY ?? y, y);
      if (impact > 0) {
        const fallSpeed = Math.sqrt(2 * g * (y - e.apexY));
        this.onImpact(e, Math.min(impact, fallSpeed), spike);
        e.apexY = y;
      }
    }

    if (e.held) {
      e.settle = 0;
      e.ragT = 0;
      return;
    }
    const vh = r.vel(HIP), vd = r.vel(HEAD);
    if (Math.hypot(vh.x, vh.y) < 60 && Math.hypot(vd.x, vd.y) < 80) e.settle += dt;
    else e.settle = 0;
    if (e.state === 'rag') e.ragT += dt;
    // 6초 넘게 떨리는 적은 바닥이나 성에 닿았을 때만 일으킨다
    if (e.state === 'rag' && (e.settle > 0.6 || (e.ragT > 6 && impact > 0))) this.getUp(e);
  }

  // 바닥에 닿은 점을 되튕기고 수직 충돌 속도를 돌려준다
  private land(p: { x: number; y: number; px: number; py: number }, y: number) {
    const vy = p.y - p.py;
    p.y = y;
    p.py = y + vy * 0.25;
    p.px = p.x - (p.x - p.px) * 0.75;
    return vy / DT;
  }

  private onImpact(e: Enemy, impact: number, spike: boolean) {
    if (impact < 150 || e.impCd > 0) return;
    e.impCd = 0.15;
    if (e.balloon) this.popBalloon(e);
    if (impact > 300) this.sfx?.('impact', impact);
    if (impact > 600) this.shake = Math.min(10, this.shake + impact / 350);
    if (e.charged) {
      e.charged = false;
      this.lightning(e);
    }
    e.lastImpact = impact;
    const heavyMul = e.kind === 'heavy' ? (this.sk('t3') ? 0.5 : 0) : 1;
    let dmg = Math.max(0, impact - 480) * 0.28 * this.fallMul() * heavyMul;
    if (this.sk('t4') && !e.quaked && impact > 800) {
      e.quaked = true;
      this.quake(e);
    }
    if (spike && impact > 200) dmg += 25;
    if (this.has('explode') && !e.exploded && impact > 650) {
      e.exploded = true;
      this.explode(e.rag!.center(), e);
    }
    if (dmg > 0) this.damage(e, dmg, true);
  }

  private getUp(e: Enemy) {
    let x = e.rag!.pts[HIP].x;
    if (x > CASTLE_L - 4 && x < CASTLE_R + 4) x = x < CASTLE_X ? CASTLE_L - 10 : CASTLE_R + 10;
    x = Math.max(-15, Math.min(W + 15, x));
    e.x = x;
    e.dir = x < CASTLE_X ? 1 : -1;
    e.rag = null;
    e.state = 'walk';
    e.flight = undefined;
    e.lastLift = e.liftLimitY = e.apexY = undefined;
    e.thrown = e.charged = false;
    e.settle = e.floatT = e.ragT = e.holdT = 0;
  }

  damage(e: Enemy, d: number, byThrow = false) {
    if (e.state === 'dead' || d <= 0) return;
    e.hp -= d;
    e.hurtT = 0.2;
    if (d >= 5) {
      const c = this.center(e);
      this.popup(c.x, c.y - 24, String(Math.round(d)), '#ffffff', 15, 0.7);
    }
    if (e.hp <= 0) this.kill(e, byThrow);
  }

  private kill(e: Enemy, byThrow: boolean) {
    if (!e.rag) e.rag = new Ragdoll(e.x, GROUND, e.s, -e.dir * 120, -260);
    e.state = 'dead';
    e.deadT = 0;
    e.charged = false;
    this.sfx?.('death');
    if (e.held) {
      for (const [id, g] of this.grabs) if (g.e === e) this.grabs.delete(id);
      e.held = false;
      e.rag.pin = -1;
    }
    this.popBalloon(e);
    this.kills++;
    this.stallT = 0;
    if (byThrow) this.bumpCombo();
    const mul = Math.min(10, Math.max(1, this.combo));
    this.score += KINDS[e.kind].score * mul;
    // 금화: 종류별 기본 + 콤보 보너스 + 높이 떨어뜨린 보너스
    const high = byThrow && e.lastImpact > 1100;
    if (e.kind === 'giant') {
      this.shake = 14;
      this.effects.push({ kind: 'boom', x: e.x, y: GROUND - 50, t: 0 });
      this.sfx?.('boom');
      this.popup(CASTLE_X, 250, tr('play.bossDown'), '#ffd23f', 36, 1.6);
      this.bossKills++;
    }
    const g = Math.round(GOLD[e.kind] * (this.has('greed') ? 1.5 : 1) * (1 + 0.1 * this.upg('greedy')) * this.goldMul) + Math.floor(mul / 2) + (high ? 2 : 0);
    this.gold += g;
    const c = e.rag.center();
    this.popup(c.x, c.y - 40, tr(high ? 'play.goldHigh' : 'play.gold', { g }), '#ffd23f', 17, 0.9);
  }

  private bumpCombo() {
    this.combo++;
    this.comboT = 1.6;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
  }

  private popBalloon(e: Enemy) {
    if (!e.balloon) return;
    e.balloon = false;
    const c = e.rag ? e.rag.pts[HEAD] : { x: e.x, y: GROUND - 46 * e.s };
    this.effects.push({ kind: 'pop', x: c.x, y: c.y - 30 * e.s, t: 0 });
    this.popup(c.x, c.y - 40, tr('play.pop'), '#ff8a7a', 16, 0.6);
  }

  // 떨어진 위치의 탑. 가운데 망루는 마법사 자리이고, 마법사가 없으면 가까운 쪽 탑으로 보낸다
  private towerFor(x: number): Tower | null {
    const free = (t: Tower) => this.allies[t] < this.cap(t);
    if (x < cx(197.5)) return free('L') ? 'L' : null;
    if (x > cx(252.5)) return free('R') ? 'R' : null;
    if (this.cap('M') > 0) return free('M') ? 'M' : null;
    const near: Tower = x < CASTLE_X ? 'L' : 'R', far: Tower = near === 'L' ? 'R' : 'L';
    return free(near) ? near : free(far) ? far : null;
  }

  private convert(e: Enemy, t: Tower) {
    this.allies[t]++;
    this.converts++;
    e.state = 'dead';
    e.deadT = 99;
    this.score += 20;
    const tx = TOWER_X[t];
    this.popup(tx, cy(400), t === 'M' ? tr('play.wizardJoined') : t === 'R' ? tr('play.gunnerJoined') : tr('play.archerJoined'), t === 'M' ? '#e2b8ff' : '#9dff8a', 18, 1.1);
    this.effects.push({ kind: 'pillar', x: tx, y: cy(t === 'M' ? 470 : 500), t: 0 });
    this.sfx?.('convert');
  }

  private quake(src: Enemy) {
    const c = src.rag!.center();
    this.effects.push({ kind: 'magic', x: c.x, y: GROUND - 6, t: 0 });
    for (const b of this.enemies) {
      if (b === src || b.state === 'dead' || b.held) continue;
      if (Math.abs(this.center(b).x - c.x) < 60) this.damage(b, 20, true);
    }
  }

  private updateMages(dt: number) {
    const m = this.allies.M;
    if (!m) return;
    this.mageT -= dt;
    if (this.mageT > 0) return;
    let target: Enemy | null = null, bd = 300;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held) continue;
      const d = Math.abs(this.center(e).x - CASTLE_X);
      if (d < bd) {
        bd = d;
        target = e;
      }
    }
    if (!target) return;
    const c = this.center(target);
    this.mageT = 3.2 / m;
    this.effects.push({ kind: 'bolt', pts: [CASTLE_X, cy(410), c.x, c.y], t: 0 });
    this.effects.push({ kind: 'magic', x: c.x, y: c.y, t: 0 });
    this.sfx?.('zap');
    const dmg = (30 + 6 * this.upg('magic')) * (this.sk('a4') ? 1.5 : 1);
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held) continue;
      const ce = this.center(e);
      if (Math.hypot(ce.x - c.x, ce.y - c.y) < 55) this.damage(e, dmg);
    }
  }

  private popup(x: number, y: number, text: string, color: string, size: number, life: number) {
    if (this.popups.length > 40) this.popups.shift();
    this.popups.push({ x: Math.max(30, Math.min(W - 30, x)), y, text, color, size, t: 0, life });
  }

  // 날아가는 적이 다른 적에 부딪히면 볼링처럼 쓰러뜨린다
  private collideProjectiles() {
    if (!save.rank('collision')) return;
    for (const a of this.enemies) {
      const f = a.flight;
      if (!a.rag || a.held || !a.thrown || a.state !== 'rag' || !f?.armed || f.peak < 1) continue;
      const limit = f.peak > 410 ? 3 : f.peak > 205 ? 2 : 1;
      const v = a.rag.vel(HIP);
      if (Math.hypot(v.x, v.y) < 260) continue;
      const ca = a.rag.center();
      const ra = 13 * a.s;
      for (const b of this.enemies) {
        if (b === a || b.state === 'dead' || b.held || b.hitCd > 0) continue;
        if (f.hits.size >= limit) break;
        if (f.hits.has(b.id) || b.flight?.hits.has(a.id)) continue;
        const cb = this.center(b);
        const rr = ra + 13 * b.s;
        const dx = cb.x - ca.x, dy = cb.y - ca.y;
        if (dx * dx + dy * dy > rr * rr) {
          // 한 틱 사이에 두 몸이 스쳐 지나갔는지 상대 이동 선분의 최근접점으로 판정한다.
          const pa = a.previousCenter, pb = b.previousCenter;
          if (!pa || !pb) continue;
          const sx = pb.x - pa.x - dx, sy = pb.y - pa.y - dy;
          const len2 = sx * sx + sy * sy;
          if (!len2) continue;
          const t = Math.min(1, -(dx * sx + dy * sy) / len2);
          if (t <= 0 || (dx + t * sx) ** 2 + (dy + t * sy) ** 2 > rr * rr) continue;
        }
        const bv = b.rag ? b.rag.vel(HIP) : { x: b.state === 'walk' ? b.dir * b.speed : 0, y: 0 };
        const rvx = v.x - bv.x, rvy = v.y - bv.y;
        const rs = Math.hypot(rvx, rvy);
        if (rs < 260) continue;
        f.hits.add(b.id);
        this.hit(a, b, rvx, rvy, rs, (ca.x + cb.x) / 2, (ca.y + cb.y) / 2);
        if (!a.rag) break;
      }
    }
  }

  private hit(a: Enemy, b: Enemy, vx: number, vy: number, rs: number, mx: number, my: number) {
    b.hitCd = 0.4;
    this.bumpCombo();
    this.sfx?.('hit', this.combo);
    this.shake = Math.min(10, this.shake + rs / 300);
    this.effects.push({ kind: 'spark', x: mx, y: my, t: 0 });
    this.popup(mx, my - 14, tr('play.bang'), '#ffd23f', 17, 0.5);
    this.popBalloon(a);
    if (a.charged) {
      a.charged = false;
      this.lightning(a);
    }
    if (b.kind === 'heavy' || b.kind === 'giant') {
      // 중갑병과 거인은 쓰러지지 않고 위에서 떨어진 적에 크게 다친다
      this.damage(b, rs * 0.16 * this.fallMul() * (this.sk('t2') ? 1.5 : 1), true);
      a.rag!.addVel(-vx * 0.5, -vy * 0.5 - 200);
      return;
    }
    if (!b.rag) {
      b.rag = new Ragdoll(b.x, GROUND, b.s);
      b.state = 'rag';
    }
    b.thrown = true;
    b.settle = 0;
    b.rag.addVel(vx * 0.7, vy * 0.7 - 180);
    a.rag!.addVel(-vx * 0.4, -vy * 0.4);
    this.damage(b, rs * 0.03 * (this.sk('t2') ? 1.5 : 1), true);
  }

  private explode(c: { x: number; y: number }, src: Enemy) {
    this.effects.push({ kind: 'boom', x: c.x, y: c.y, t: 0 });
    this.sfx?.('boom');
    this.shake = Math.min(12, this.shake + 7);
    for (const b of this.enemies) {
      if (b === src || b.state === 'dead' || b.held) continue;
      const cb = this.center(b);
      const d = Math.hypot(cb.x - c.x, cb.y - c.y);
      if (d > 72) continue;
      const f = 1 - d / 72;
      if (b.kind !== 'heavy' && b.kind !== 'giant') {
        if (!b.rag) {
          b.rag = new Ragdoll(b.x, GROUND, b.s);
          b.state = 'rag';
        }
        b.thrown = true;
        b.exploded = true; // 폭발에 날아간 적은 다시 터지지 않아 연쇄 폭발이 끝없이 번지지 않는다
        b.settle = 0;
        const nx = (cb.x - c.x) / (d || 1);
        b.rag.addVel(nx * 550 * f, -350 - 300 * f);
      }
      this.damage(b, 30 * f + 10, true);
    }
  }

  private lightning(src: Enemy) {
    let cur = this.center(src);
    const pts = [cur.x, cur.y];
    const done = new Set<Enemy>([src]);
    for (let i = 0; i < 3; i++) {
      let best: Enemy | null = null, bd = 190;
      for (const e of this.enemies) {
        if (done.has(e) || e.state === 'dead') continue;
        const c = this.center(e);
        const d = Math.hypot(c.x - cur.x, c.y - cur.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) break;
      done.add(best);
      cur = this.center(best);
      pts.push(cur.x, cur.y);
      this.damage(best, 55, true);
    }
    if (pts.length > 2) {
      this.effects.push({ kind: 'bolt', pts, t: 0 });
      this.sfx?.('zap');
    }
  }

  private updateGuns(dt: number) {
    if (!this.allies.R || (this.gunT -= dt) > 0) return;
    let target: Enemy | undefined;
    for (const e of this.enemies) {
      if (e.state !== 'walk' && e.state !== 'attack') continue;
      if (!target || Math.abs(e.x - CASTLE_X) < Math.abs(target.x - CASTLE_X)) target = e;
    }
    if (!target) return;
    this.gunT = 2.1 / this.allies.R;
    const c = this.center(target);
    this.effects.push({ kind: 'bolt', pts: [TOWER_X.R, cy(492), c.x, c.y], t: 0 });
    this.effects.push({ kind: 'spark', x: c.x, y: c.y, t: 0 });
    const push = (36 + 8 * this.upg('gun')) / target.s;
    target.x = Math.max(-18, Math.min(W + 18, target.x - target.dir * push));
    target.state = 'walk';
    this.damage(target, 22);
  }

  private updateArchers(dt: number) {
    if (!this.archers) return;
    this.archerT -= dt;
    if (this.archerT > 0) return;
    let target: Enemy | null = null, bd = 260;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held) continue;
      const d = Math.abs(this.center(e).x - CASTLE_X);
      if (d < bd) {
        bd = d;
        target = e;
      }
    }
    if (!target) return;
    const c = this.center(target);
    this.archerT = Math.max(0.16, (1.05 / this.archers) * (this.sk('a1') ? 0.7 : 1));
    const fx = TOWER_X.L, fy = cy(492);
    const T = 0.25 + Math.abs(c.x - fx) / 1400;
    const distance = Math.max(0, Math.abs(c.x - CASTLE_X) - (CASTLE_R - CASTLE_X) - 8 * target.s);
    const tx = target.state === 'walk' ? c.x + target.dir * Math.min(target.speed * T, distance) : c.x;
    const g = GRAVITY * 0.5;
    this.arrows.push({ x: fx, y: fy, vx: (tx - fx) / T, vy: (c.y - fy) / T - 0.5 * g * T, t: 0, dead: false });
  }

  private updateArrows(dt: number) {
    for (const a of this.arrows) {
      a.vy += GRAVITY * 0.5 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.t += dt;
      if (a.y > GROUND || a.t > 3) a.dead = true;
      if (a.dead) continue;
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.held) continue;
        const c = this.center(e);
        if (Math.hypot(c.x - a.x, c.y - a.y) < 16 * e.s) {
          this.damage(e, (e.kind === 'heavy' || e.kind === 'giant' ? 16 : 28) * (1 + 0.15 * this.upg('bow')) * (1 + 0.25 * this.upg('arrow')));
          a.dead = true;
          if (this.sk('a3')) {
            this.effects.push({ kind: 'spark', x: a.x, y: a.y, t: 0 });
            for (const o of this.enemies) {
              if (o === e || o.state === 'dead' || o.held) continue;
              const co = this.center(o);
              if (Math.hypot(co.x - a.x, co.y - a.y) < 32) this.damage(o, 12);
            }
          }
          break;
        }
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
  }

  private grabOf(e: Enemy) {
    for (const g of this.grabs.values()) if (g.e === e) return g;
    return undefined;
  }

  pointerCancel(id: number) {
    const grab = this.grabs.get(id);
    if (!grab) return;
    this.grabs.delete(id);
    const e = grab.e;
    e.held = e.charged = false;
    e.lastLift = undefined;
    e.thrown = true;
    if (e.rag) {
      e.rag.pin = -1;
      e.rag.setVel(0, 0);
      e.apexY = e.rag.center().y;
      if (e.flight) {
        e.flight.base = 0;
        e.flight.releaseY = e.apexY;
      }
    }
  }

  releaseAll() {
    for (const id of this.grabs.keys()) this.pointerCancel(id);
  }

  // ---- 입력 (논리 좌표) ----
  pointerDown(id: number, x: number, y: number, touch = false, viewTop = 0, viewScale = 1) {
    if (this.phase !== 'play') return;
    // 같은 포인터 id가 다시 눌렸다면 이전 떼기 이벤트를 놓친 것이니 먼저 놓는다
    if (this.grabs.has(id)) this.pointerCancel(id);
    if (this.grabs.size >= (this.has('multi') ? 2 : 1)) return;
    let best: Enemy | null = null, bd = 38;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held || e.kind === 'giant') continue;
      let d: number;
      if (e.rag) {
        d = Math.min(...e.rag.pts.map((p) => Math.hypot(p.x - x, p.y - y)));
      } else {
        const top = GROUND - 50 * e.s;
        d = Math.hypot(x - e.x, y - Math.max(top, Math.min(GROUND, y)));
      }
      if (touch && e.balloon) {
        const head = e.rag?.pts[HEAD] ?? { x: e.x, y: GROUND - 46 * e.s };
        d = Math.min(d, Math.hypot(x - head.x, y - head.y + 46 * e.s));
      }
      if (touch && e.rag && e.thrown && e.rag.center().y < GROUND - 65) {
        // 손가락보다 위로 들어 올렸던 몸을 다시 잡되, 직접 누른 다른 적은 우선한다.
        const c = e.rag.center();
        const offset = Math.max(0, Math.min(56, y - c.y));
        d = Math.min(d, 14 + Math.hypot(x - c.x, y - c.y - offset));
      }
      if (touch && e.kind === 'runner') d = Math.max(0, d - 8);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    // 직접 잡힌 적이 없을 때만 같은 세로 줄에서 방금 띄운 적을 이어 잡는다.
    if (!best && touch && y < GROUND - 70) {
      for (const e of this.enemies) {
        if (e.state !== 'rag' || !e.thrown || !e.rag || e.held || e.lastLift === undefined) continue;
        const c = e.rag.center();
        if (this.time - e.lastLift > 0.75 || c.y < viewTop || c.y > GROUND - 65) continue;
        // 몸 높이를 맞춘 재입력에만 가로 이동 여유를 더한다.
        // 작은 화면도 손가락 기준 폭을 유지하되 아주 좁은 창에서는 확대를 제한한다.
        const near = Math.abs(c.y - y) <= 38;
        const scale = Math.max(0.7, viewScale);
        const reach = near ? Math.max(74, 61 / scale) : Math.max(62, 48 / scale);
        if (Math.abs(c.x - x) > reach + this.extraReach || c.y - y > 175) continue;
        const score = this.regrab === 'distance' ? Math.hypot(c.x - x, c.y - y) : -e.lastLift;
        if (!best || score < bd) {
          best = e;
          bd = score;
        }
      }
    }
    // 축소 화면에서 기존 판정이 비었을 때만 지상 적의 몸 중심까지 화면 거리로 확인한다.
    if (!best && touch && viewScale * 38 < 32) {
      let nearest = 32;
      for (const e of this.enemies) {
        if (e.rag || e.held || e.kind === 'giant' || (e.state !== 'walk' && e.state !== 'attack')) continue;
        const torsoY = GROUND - 29 * e.s + walkBob(e);
        const distance = Math.hypot(e.x - x, torsoY - y) * viewScale;
        if (distance < nearest) {
          best = e;
          nearest = distance;
        }
      }
    }
    if (!best) return;
    if (!best.rag) {
      best.rag = new Ragdoll(best.x, GROUND, best.s);
      best.state = 'rag';
    }
    let idx = 0, id2 = Infinity;
    best.rag.pts.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < id2) {
        id2 = d;
        idx = i;
      }
    });
    const start = best.rag.center().y;
    const airborne = best.thrown && start < GROUND - 65;
    const rise = (GROUND - 30 - 45) / 3 * (1 + 0.2 * this.upg('bounce'));
    best.liftLimitY = start - rise;
    best.rag.setVel(0, 0);
    if (best.flight) {
      const f = best.flight;
      f.base = Math.max(0, Math.min(f.peak, f.base + f.releaseY - start));
      f.releaseY = start;
      f.rising = f.armed = false;
    }
    best.held = true;
    best.apexY = undefined;
    best.holdT = 0;
    best.settle = 0;
    best.thrown = false;
    this.sfx?.('grab');
    // 공중 탭을 판별하는 동안 몸을 손가락 위치까지 끌어내리지 않는다.
    if (airborne && touch) idx = HIP;
    const anchor = airborne && touch ? best.rag.pts[idx] : { x, y };
    this.grabs.set(id, { anchor: airborne && touch ? { x: anchor.x, y: anchor.y } : undefined, tap: airborne, startX: x, startTime: performance.now(), touch, startY: y, e: best, idx, tx: anchor.x, ty: anchor.y, hist: [{ x, y, t: performance.now() }] });
  }

  pointerMove(id: number, x: number, y: number) {
    const g = this.grabs.get(id);
    if (!g) return;
    const distance = Math.hypot(x - g.startX, y - g.startY);
    if (g.tap && g.touch && distance < 26) return;
    if (distance >= 12) g.tap = false;
    // 연속 스와이프는 손가락의 이동량만 반영해 적이 아래로 순간 이동하지 않게 한다.
    g.tx = g.anchor ? g.anchor.x + x - g.startX : x;
    // 손가락으로 들어 올릴 때만 간격을 벌린다. 바닥으로 돌아오면 간격도 사라진다.
    const lift = g.touch ? Math.max(0, Math.min(56, g.startY - y, y - 32)) : 0;
    g.ty = g.anchor && y < g.startY
      ? g.anchor.y - Math.min(85, g.startY - y)
      : y - lift;
    g.hist.push({ x, y, t: performance.now() });
    if (g.hist.length > 8) g.hist.shift();
  }

  pointerUp(id: number) {
    const g = this.grabs.get(id);
    if (!g) return;
    this.grabs.delete(id);
    const e = g.e;
    e.held = false;
    if (!e.rag) return;
    e.rag.pin = -1;
    e.thrown = true;
    const now = performance.now();
    const h = g.hist;
    let i = 0;
    while (i < h.length - 1 && now - h[i].t > 90) i++;
    const a = h[i], b = h[h.length - 1];
    const span = (b.t - a.t) / 1000;
    let vx = 0, vy = 0;
    if (span > 0.005 && now - b.t < 100) {
      vx = (b.x - a.x) / span;
      vy = (b.y - a.y) / span;
    }
    // 마지막 이동 표본이 드문 터치에서도 위로 쓸어 올린 전체 거리를 확인한다.
    const dy = g.startY - b.y;
    if (g.touch && dy >= 36 && dy > Math.abs(b.x - g.startX) && now - g.startTime < 550 && now - b.t < 160) {
      vy = Math.min(vy, -1200);
    }
    // 공중에서 짧게 다시 누르면 스와이프 없이도 한 번 더 튕긴다.
    if (g.tap && now - g.startTime < (g.touch ? 350 : 180)) {
      vx = 0;
      vy = -1200;
    }
    const max = (e.kind === 'heavy' ? (this.sk('t3') ? 1100 : 400) : 2600) * (this.sk('t1') ? 1.15 : 1);
    const sp = Math.hypot(vx, vy);
    if (sp > max) {
      vx *= max / sp;
      vy *= max / sp;
    }
    e.apexY = e.rag.center().y;
    e.lastLift = vy < 0 || dy >= 36 ? this.time : undefined;
    const remaining = Math.max(0, e.apexY - e.liftLimitY!);
    // 정점에서 속도 0으로 시작해 적분을 거꾸로 풀면 천장 없이 상승 거리를 맞출 수 있다.
    const gravity = e.balloon ? GRAVITY * 0.22 : GRAVITY;
    const drag = e.balloon ? 0.993 : 0.998;
    let launch = 0;
    for (let height = 0; height < remaining; height += launch * DT) {
      launch = (launch + gravity * DT) / drag;
    }
    const up = Math.min(launch, Math.max(0, -vy));
    if (up > 0) {
      const prev = e.flight;
      // 재터치 전 이미 내려온 거리와 손으로 끌어올린 거리는 합산하지 않는다.
      const base = prev ? Math.max(0, prev.base - Math.max(0, e.apexY - prev.releaseY)) : 0;
      e.flight = { releaseY: e.apexY, base, peak: prev?.peak ?? 0, hits: prev?.hits ?? new Set(), rising: true, armed: false };
    } else if (e.flight) {
      e.flight.base = Math.max(0, e.flight.base - Math.max(0, e.apexY - e.flight.releaseY));
      e.flight.releaseY = e.apexY;
    }
    e.rag.setVel(vx, -up);
    if (sp > 300) {
      this.sfx?.('throw', sp);
      this.throws++;
    }
    if (sp > 1100 && this.has('lightning') && e.state === 'rag') e.charged = true;
    e.floatT = 0;
  }
}
