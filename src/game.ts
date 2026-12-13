import { DT, Ragdoll, HIP, HEAD } from './physics';
import { CARDS, Card } from './cards';
import { StageDef } from './stages';
import * as save from './save';
import { t as tr } from './content/texts';
import type { AllyType } from './allies';
import { ALLIES } from './allies';

// 논리 해상도 9:16
export const W = 450, H = 800, GROUND = 600; // 땅(길)을 올려 화면 아래 3분의 1이 놀이 공간
export const GRAVITY = 1500;
export const CASTLE_X = 225;
// 파란집 자리 (논리 좌표). 파란집 그림(sprites/house.webp)의 벽, 옥상 바닥, 옥탑방에 맞춘 값이다.
// 그림을 바꾸면 이 숫자와 render.ts 의 HOUSE_ART 를 같이 맞춘다
export const HOUSE = {
  l: 144, r: 306, // 벽 왼쪽, 오른쪽 (집 높이는 화면의 약 37%)
  deck: 361, // 옥상 바닥 (난간 뒤 일꾼이 서는 높이)
  eave: 496, // 2층과 가게 사이 처마 (자리가 많을 때 일꾼이 선다)
  room: { l: 228, r: 295, t: 313 }, // 옥탑방 (지붕 위에 옥탑 일꾼)
  tank: 301, // 물탱크 위
  sill: 425, // 3층 창턱 (옥탑 일꾼이 많을 때)
};
export const CASTLE_L = HOUSE.l, CASTLE_R = HOUSE.r;
// 옥상 일꾼이 서는 자리(발). 들어온 순서대로 채운다: 난간 위, 처마 둘, 난간 끝 둘.
// 옥탑은 옥탑방 지붕 둘, 물탱크 위, 옥탑방 문 앞, 오른쪽 처마 끝. 그림과 쏘는 자리가 같이 쓴다
// 난간 줄 x: 144 180 216 254 298 318, 처마 줄 x: 152 190 228 266 304 (약 38px 간격, 일꾼 폭 약 40px)
const SLOTS: Record<'L' | 'R' | 'M', [number, number][]> = {
  L: [[180, HOUSE.deck], [152, HOUSE.eave], [190, HOUSE.eave], [144, HOUSE.deck], [216, HOUSE.deck]],
  R: [[298, HOUSE.deck], [304, HOUSE.eave], [266, HOUSE.eave], [254, HOUSE.deck], [326, HOUSE.deck]],
  M: [[240, HOUSE.room.t], [284, HOUSE.room.t], [197, HOUSE.tank], [214, HOUSE.sill], [282, HOUSE.sill]],
};
export const allySlot = (t: 'L' | 'R' | 'M', i: number) => SLOTS[t][Math.min(i, SLOTS[t].length - 1)];
export const SPIKE_W = 48;
export const MAX_HP = 100;
const MAX_ACTIVE = 32;

export interface Rect { l: number; r: number; t: number }
// 벽과 옥상 바닥, 옥탑방
export const CASTLE_RECTS: Rect[] = [
  { l: HOUSE.l, r: HOUSE.r, t: HOUSE.deck },
  { l: HOUSE.room.l, r: HOUSE.room.r, t: HOUSE.room.t },
];

// 기본 넷(징발, 드론, 장갑, 보스)과 새 기체 다섯: 수중(물에서 올라옴), 방패(던져야 뚫림), 자폭(집에 닿으면 터짐),
// 갈고리(벽을 타고 옥상 일꾼을 밀어냄), 연막(둘레의 기체를 일꾼 눈에서 가림)
export type Kind = 'basic' | 'balloon' | 'heavy' | 'giant' | 'crab' | 'shield' | 'bomber' | 'hook' | 'smoke';
export type EState = 'walk' | 'attack' | 'rag' | 'dead';
export type Phase = 'title' | 'map' | 'play' | 'pick' | 'over' | 'win';
export type Tower = 'L' | 'R' | 'M';

interface KindDef { hp: number; speed: number; dps: number; s: number; score: number }
export const KINDS: Record<Kind, KindDef> = {
  basic: { hp: 100, speed: 25, dps: 5.5, s: 2, score: 10 },
  balloon: { hp: 80, speed: 28, dps: 4.5, s: 1.9, score: 15 },
  heavy: { hp: 200, speed: 16, dps: 9, s: 2.6, score: 30 },
  // 보스: 들 수 없다. 다른 적을 던져 부딪히거나 화살, 마법으로 잡는다. 체력은 스테이지마다 정한다
  giant: { hp: 1000, speed: 9, dps: 10, s: 4.4, score: 500 },
  crab: { hp: 120, speed: 21, dps: 6, s: 2.1, score: 15 },
  shield: { hp: 150, speed: 17, dps: 6, s: 2.2, score: 20 },
  bomber: { hp: 60, speed: 34, dps: 0, s: 1.8, score: 15 },
  hook: { hp: 90, speed: 29, dps: 4, s: 2, score: 20 },
  smoke: { hp: 120, speed: 19, dps: 5, s: 2.2, score: 20 },
};
export const SMOKE_R = 100; // 연막 반지름
const BOMB_R = 115; // 자폭 반지름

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
  topY: number; // 놓은 뒤 가장 높이 올라간 허리 높이. 낙하 피해는 여기서 떨어진 높이로 잰다
  fullMsg: boolean;
  highSent?: boolean; // 높이 던졌다는 안내 이벤트를 이미 보냈는지
  hitCd: number;
  impCd: number;
  deadT: number;
  hurtT: number;
  slowT: number; // 서리술사에게 맞아 느려진 남은 시간
  burnT: number; // 화염술사에게 맞아 타는 남은 시간
  burnDps: number;
  shieldUp: boolean; // 방패 기체: 땅에서는 일꾼 공격을 막는다. 한 번 던져 떨어지면 방패를 놓친다
  blockT: number;
  emerge: number; // 수중 기체: 물에서 올라온 정도 0..1
  climb: number; // 갈고리 기체: 벽을 탄 정도 0..1 (1이면 옥상 위)
  stealT: number;
  bombed: boolean;
}

// who, val: 피해 숫자일 때 맞은 기체 번호와 합친 값 (같은 기체를 빨리 연달아 때리면 한 숫자로 합친다)
export interface Popup { x: number; y: number; text: string; color: string; size: number; t: number; life: number; who?: number; val?: number }
export type Effect =
  | { kind: 'boom'; x: number; y: number; t: number }
  | { kind: 'bolt'; pts: number[]; t: number }
  | { kind: 'spark'; x: number; y: number; t: number }
  | { kind: 'pop'; x: number; y: number; t: number }
  | { kind: 'pillar'; x: number; y: number; t: number }
  | { kind: 'magic'; x: number; y: number; t: number }
  | { kind: 'flame'; x: number; y: number; t: number }
  | { kind: 'frost'; x: number; y: number; t: number }
  | { kind: 'splash'; x: number; y: number; t: number }
  | { kind: 'dust'; x: number; y: number; t: number }
  | { kind: 'debris'; x: number; y: number; t: number }
  | { kind: 'wave'; x: number; y: number; t: number };
export const EFFECT_LIFE = { boom: 0.6, bolt: 0.3, spark: 0.3, pop: 0.4, pillar: 1.1, magic: 0.5, flame: 0.55, frost: 0.55, splash: 0.7, dust: 0.55, debris: 0.6, wave: 1.2 };
// 일꾼 자리: 왼쪽 옥상, 오른쪽 옥상(옥탑방 앞), 옥탑방 지붕. y는 일꾼 발
export const TOWER_X: Record<Tower, number> = { L: 183, R: 280, M: 262 };
export const TOWER_Y: Record<Tower, number> = { L: HOUSE.deck, R: HOUSE.deck, M: HOUSE.room.t };
const GOLD: Record<Kind, number> = { basic: 3, balloon: 4, heavy: 8, giant: 80, crab: 4, shield: 6, bomber: 4, hook: 5, smoke: 5 };

// robot: 기체가 나타날 때(tag: 종류), shot: 옥상 일꾼이 쏠 때(tag: 일꾼 종류)
export type Sfx = 'grab' | 'throw' | 'impact' | 'hit' | 'death' | 'castle' | 'card' | 'wave' | 'convert' | 'boom' | 'zap' | 'robot' | 'shot';
// 첫 스테이지 안내와 손맛(진동)에 넘기는 놀이 이벤트. high: 높이 던짐, land: 세게 떨어짐(v: 세기)
export type PlayEv = 'high' | 'combo' | 'convert' | 'power' | 'land';
export interface StartOpts { rand?: () => number; hpBonus?: number; allyStart?: boolean; goldMul?: number }
export const POWER_IDS = ['meteor', 'freeze', 'slow'] as const;
export type PowerId = (typeof POWER_IDS)[number];

// 아군이 쏘는 것: 화살(궁수), 쇠뇌 살(석궁병), 불덩이(화염술사), 얼음 조각(서리술사)
export type ShotKind = 'arrow' | 'bolt' | 'fire' | 'ice';
export interface Arrow { x: number; y: number; vx: number; vy: number; t: number; dead: boolean; kind: ShotKind; g: number }
export interface Ally { type: AllyType; t: number; freed?: boolean; shotAt?: number } // t: 다음 공격까지 남은 시간, freed: 마당에 떨어져 풀려난 작업 기체, shotAt: 마지막으로 쏜 판 시각(쏘는 동작 그림용)

// 아군 공격 간격(초)과 사거리(성 가운데에서 떨어진 거리). 피해는 shoot/hitShot 에 있다
export const ALLY_STATS: Record<AllyType, { cd: number; range: number }> = {
  archer: { cd: 3.0, range: 260 },
  crossbow: { cd: 3.4, range: 320 },
  wizard: { cd: 4.5, range: 300 },
  pyro: { cd: 5.5, range: 300 },
  frost: { cd: 3.2, range: 300 },
};
// 고용한 병사를 탑에 세우는 순서: 드문 병사부터
const DEPLOY: AllyType[] = ['crossbow', 'pyro', 'frost', 'wizard', 'archer'];
const armored = (e: Enemy) => e.kind === 'heavy' || e.kind === 'giant';

export interface Grab { e: Enemy; idx: number; tx: number; ty: number; hist: { x: number; y: number; t: number }[] }

function shuffle<T>(a: T[], rnd: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Game {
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
  allies: Record<Tower, Ally[]> = { L: [], R: [], M: [] };
  bonusCap = 0; // 선발 궁수 부스터: 이번 판만 양쪽 탑 정원 +1
  gold = 0; // 이번 스테이지에서 번 금화. 끝나면 저장된 금화에 더한다
  private goldAcc = 0; // 아직 한 닢이 안 된 처치 금화
  bannerT = 0;
  bossBannerT = 0;
  // 일일 도전은 시드 난수로 적 순서와 카드를 고정한다
  rand: () => number = Math.random;
  bonusHp = 0;
  goldMul = 1;
  // 판 안 파워업: 남은 공짜 횟수, 효과 시간
  powerFree: Record<PowerId, number> = { meteor: 1, freeze: 1, slow: 1 };
  freezeT = 0;
  slowT = 0;
  meteors: { x: number; t: number }[] = [];
  // 미션과 업적에 넘길 판 기록
  throws = 0;
  converts = 0;
  powersUsed = 0;
  bossKills = 0;
  revived = false; // 광고 부활은 판마다 한 번
  ease = 1; // 첫 스테이지 안내 중에는 집이 받는 피해를 줄인다 (안내를 읽는 동안 무너지지 않게)
  private acc = 0;
  private spawnList: Kind[] = [];
  private spawnT = 0;
  private spawnInterval = 1;
  private speedMul = 1;
  private nextId = 1;
  private pairHits = new Map<number, number>(); // 같은 두 적이 계속 맞부딪혀 콤보가 부풀지 않게
  onPhase?: (p: Phase) => void;
  // 소리와 진동을 내는 쪽에 넘기는 이벤트. v는 세기나 콤보 수, tag는 기체나 일꾼 종류
  sfx?: (name: Sfx, v?: number, tag?: string) => void;
  onEvent?: (ev: PlayEv, v?: number) => void;
  private castleHitAcc = 0;
  private stallT = 0; // 마지막 처치 뒤 흐른 시간. 웨이브가 멈추지 않게 하는 안전장치

  startStage(def: StageDef, o: StartOpts = {}) {
    this.stage = def;
    this.rand = o.rand ?? Math.random;
    this.bonusHp = o.hpBonus ?? 0;
    this.goldMul = o.goldMul ?? 1;
    this.powerFree = { meteor: 1, freeze: 1, slow: 1 };
    this.freezeT = this.slowT = 0;
    this.meteors = [];
    this.throws = this.converts = this.powersUsed = this.bossKills = 0;
    this.revived = false;
    this.ease = 1;
    this.enemies = [];
    this.popups = [];
    this.effects = [];
    this.arrows = [];
    this.grabs.clear();
    this.cards.clear();
    this.allies = { L: [], R: [], M: [] };
    this.bonusCap = o.allyStart ? 1 : 0;
    // 상점에서 고용한 병사를 탑에 세운다. 자리가 모자라면 남는 병사는 이번 판에 못 나온다
    for (const ty of DEPLOY) for (let i = 0; i < save.hired(ty); i++) this.place(ty);
    if (o.allyStart) {
      this.place('archer');
      this.place('archer');
    }
    this.castleHp = this.maxHp();
    this.bossBannerT = 0;
    this.score = this.kills = this.combo = this.comboT = this.maxCombo = 0;
    this.shake = this.time = this.gold = this.goldAcc = 0;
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
  // 탑에 선 아군 수
  get allyCount() {
    return this.allies.L.length + this.allies.R.length + this.allies.M.length;
  }
  // 아군을 빈 자리에 세운다. 궁수, 석궁병은 양쪽 탑부터, 마법사 무리는 망루부터
  place(type: AllyType) {
    const home = ALLIES.find((d) => d.id === type)!.home;
    const free = (t: Tower) => this.allies[t].length < this.cap(t);
    const side: Tower = this.allies.L.length <= this.allies.R.length ? 'L' : 'R';
    const other: Tower = side === 'L' ? 'R' : 'L';
    const order: Tower[] = home === 'mid' ? ['M', side, other] : [side, other, 'M'];
    for (const t of order) {
      if (!free(t)) continue;
      this.allies[t].push({ type, t: 0.8 + 0.4 * this.allyCount });
      return t;
    }
    return null;
  }
  maxHp() {
    return MAX_HP + 20 * this.upg('wall') + (this.sk('d4') ? 40 : 0) + this.bonusHp;
  }
  cap(t: Tower) {
    const c = save.towerCaps();
    return t === 'M' ? c.mid : c.side + this.bonusCap;
  }
  arrowMul() {
    return 1 + 0.2 * this.upg('arrow');
  }
  spellMul() {
    return 1 + 0.2 * this.upg('spell');
  }
  private castleDmgMul() {
    return (this.sk('d1') ? 0.85 : 1) * (this.sk('d4') ? 0.85 : 1) * this.ease;
  }

  // 파워업. extra는 공짜 횟수를 다 쓴 뒤 보유분을 쓸 수 있는지 (밖에서 하나 줄인다)
  usePower(id: PowerId, extra = false) {
    if (this.phase !== 'play') return false;
    if (this.powerFree[id] > 0) this.powerFree[id]--;
    else if (!extra) return false;
    this.powersUsed++;
    if (id === 'freeze') this.onEvent?.('power');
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
      this.slowT = 6;
      this.sfx?.('card');
      for (const x of [70, 225, 380]) this.effects.push({ kind: 'wave', x, y: GROUND, t: 0 });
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
          b.rag = new Ragdoll(b.x, this.footY(b), b.s);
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
      e.rag = new Ragdoll(e.x, this.footY(e), e.s, -e.dir * 500, -500);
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
    const target = this.slowT > 0 ? 0.4 : this.grabs.size > 0 && this.has('slowmo') ? 0.35 : 1;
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
    // 집을 때리는 적이 있으면 웨이브는 멈춘 게 아니다 (안전장치가 공격 중인 방패 기체를 공짜로 없애지 않게)
    if (this.enemies.some((e) => e.state === 'attack')) this.stallT = 0;
    else this.stallT += dt;
    this.bannerT = Math.max(0, this.bannerT - dt);
    this.bossBannerT = Math.max(0, this.bossBannerT - dt);
    this.freezeT = Math.max(0, this.freezeT - dt);
    // 느린 시간은 실제 시간으로 6초가 되게 느려진 만큼 덜 줄인다
    this.slowT = Math.max(0, this.slowT - dt / Math.max(0.4, this.slow));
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

    for (const e of this.enemies) this.updateEnemy(e, dt);
    this.collideProjectiles();
    this.updateAllies(dt);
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
    const hp = kind === 'giant' ? this.stage!.bossHp : Math.round(d.hp * (this.stage!.hpMul ?? 1));
    if (kind === 'giant') {
      this.bossBannerT = 2.6;
      this.shake = 8;
      this.sfx?.('wave', 1);
    }
    const dir: 1 | -1 = this.rand() < 0.5 ? 1 : -1;
    // 수중 기체는 골목 한가운데 물가에서 올라온다
    const x = kind === 'crab' ? (dir > 0 ? 40 + this.rand() * (CASTLE_L - 110) : CASTLE_R + 70 + this.rand() * (W - CASTLE_R - 110)) : dir > 0 ? -12 * d.s : W + 12 * d.s;
    if (kind === 'crab') this.effects.push({ kind: 'splash', x, y: GROUND, t: 0 });
    // 갈고리 기체는 벽을 탈 때 긁는 소리를 낸다. 나타날 때는 보통 기체 소리
    this.sfx?.('robot', 0, kind === 'hook' ? 'basic' : kind);
    this.enemies.push({
      id: this.nextId++, kind, state: 'walk', x, dir,
      speed: d.speed * this.speedMul * (0.9 + this.rand() * 0.2),
      hp, maxHp: hp, s: d.s, walkT: this.rand() * 3,
      rag: null, held: false, thrown: false, settle: 0,
      balloon: kind === 'balloon', floatT: 0, charged: false, exploded: false,
      hitCd: 0, impCd: 0, quaked: false, lastImpact: 0, topY: GROUND, fullMsg: false, ragT: 0, holdT: 0, deadT: 0, hurtT: 0,
      slowT: 0, burnT: 0, burnDps: 0,
      shieldUp: kind === 'shield', blockT: 0, emerge: kind === 'crab' ? 0 : 1, climb: 0, stealT: 1.5, bombed: false,
    });
  }

  onSpikes(x: number) {
    return this.has('spikes') && ((x > CASTLE_L - SPIKE_W && x < CASTLE_L) || (x > CASTLE_R && x < CASTLE_R + SPIKE_W));
  }

  // 걷는 기체의 발 높이: 갈고리 기체는 벽을 타는 만큼 올라간다
  footY(e: Enemy) {
    return GROUND - e.climb * (GROUND - HOUSE.deck);
  }

  center(e: Enemy) {
    return e.rag ? e.rag.center() : { x: e.x, y: this.footY(e) - 28 * e.s };
  }

  private updateEnemy(e: Enemy, dt: number) {
    e.hitCd = Math.max(0, e.hitCd - dt);
    e.impCd = Math.max(0, e.impCd - dt);
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.slowT = Math.max(0, e.slowT - dt);
    if (e.burnT > 0) {
      e.burnT -= dt;
      this.damage(e, e.burnDps * dt);
    }
    const slowMul = e.slowT > 0 ? 0.45 : 1;

    if (e.state === 'walk' || e.state === 'attack') {
      if (this.freezeT > 0) {
        if (this.onSpikes(e.x)) this.damage(e, 8 * this.lvl('spikes') * dt);
        return;
      }
      if (e.emerge < 1) {
        e.emerge = Math.min(1, e.emerge + dt / 1.1);
        return;
      }
      e.walkT += dt;
      if (e.state === 'walk') {
        const gap = (e.kind === 'giant' ? 20 : 8) * e.s; // 보스는 큰 그림이 집을 덮지 않게 조금 떨어져 선다
        const tx = e.dir > 0 ? CASTLE_L - gap : CASTLE_R + gap;
        e.x += e.dir * e.speed * slowMul * dt;
        if ((e.x - tx) * e.dir >= 0) {
          e.x = tx;
          e.state = 'attack';
          if (e.kind === 'hook') this.sfx?.('robot', 0, 'hook');
        }
      } else if (e.kind === 'bomber') {
        this.selfDestruct(e);
        return;
      } else if (e.kind === 'hook' && e.climb < 1) {
        e.climb = Math.min(1, e.climb + (dt * slowMul) / 3.5);
      } else if (e.kind === 'hook' && this.stealAlly(e, dt)) {
        // 옥상에 올라 일꾼을 밀어내는 중
      } else {
        const d = KINDS[e.kind].dps * (this.stage!.dmgMul ?? 1) * this.castleDmgMul() * (e.slowT > 0 ? 0.5 : 1) * dt;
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
      for (const [id, gr] of this.grabs) if (gr.e === e) this.grabs.delete(id);
      e.held = false;
      e.thrown = true;
      grab = undefined;
    }
    if (grab) {
      r.pin = grab.idx;
      const p = r.pts[grab.idx];
      // 중갑병은 낮게만 들린다
      const ty = e.kind === 'heavy' ? Math.max(grab.ty, GROUND - (this.sk('t3') ? 260 : 110)) : grab.ty;
      p.px = p.x;
      p.py = p.y;
      p.x += (grab.tx - p.x) * 0.35;
      p.y += (ty - p.y) * 0.35;
    } else {
      r.pin = -1;
    }
    r.integrate(g, damp);
    r.solve(3);
    // 잡고 있는 동안은 놓는 자리부터, 날아가는 동안은 가장 높았던 자리를 기억한다
    const hipY = r.pts[HIP].y;
    e.topY = e.held ? hipY : Math.min(e.topY, hipY);
    if (!e.held && e.thrown && !e.highSent && hipY < GROUND - 250) {
      e.highSent = true;
      this.onEvent?.('high');
    }

    if (!e.held && e.state === 'rag' && e.kind !== 'heavy') {
      const c = r.center();
      if (c.x > CASTLE_L && c.x < CASTLE_R && c.y > HOUSE.room.t - 30 && c.y < GROUND) {
        const t = this.towerFor(c.x);
        if (t) {
          this.convert(e, t);
          return;
        }
        if (!e.fullMsg) {
          e.fullMsg = true;
          this.popup(c.x, HOUSE.room.t - 30, tr('play.towerFull'), '#ffb3a7', 15, 0.9);
        }
      }
    }

    let impact = 0, spike = false;
    for (const p of r.pts) {
      const vx = p.x - p.px;
      // 화면 밖으로 나가면 손가락으로 집을 수 없으니 화면 안에 가둔다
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
    if (impact > 0 && e.thrown && e.state === 'rag') this.onImpact(e, impact, spike);
    // 땅에 닿으면 높이를 다시 잰다 (튀어 오른 뒤 떨어지는 높이만 센다)
    if (impact > 0) e.topY = r.pts[HIP].y;

    if (e.held) {
      e.settle = 0;
      e.ragT = 0;
      return;
    }
    const vh = r.vel(HIP), vd = r.vel(HEAD);
    if (Math.hypot(vh.x, vh.y) < 60 && Math.hypot(vd.x, vd.y) < 80) e.settle += dt;
    else e.settle = 0;
    if (e.state === 'rag') e.ragT += dt;
    // 떨리거나 끼어서 멈추지 못해도 6초 뒤에는 일어난다
    if (e.state === 'rag' && (e.settle > 0.6 || e.ragT > 6)) this.getUp(e);
  }

  // 바닥에 닿은 점을 되튕기고 수직 충돌 속도를 돌려준다
  private land(p: { x: number; y: number; px: number; py: number }, y: number) {
    const vy = p.y - p.py;
    p.y = y;
    p.py = y + vy * 0.25;
    p.px = p.x - (p.x - p.px) * 0.75;
    return vy / DT;
  }

  // 낙하 세기: 떨어진 높이에서 나오는 속도에, 아래로 내리꽂은 힘을 높이에 따라 조금만 더한다.
  // 땅 가까이에서 놓거나 아래로 내리면 0에 가깝고, 높이 들어 던질수록 커진다
  private fallSpeed(e: Enemy, impact: number) {
    const h = Math.max(0, e.rag!.pts[HIP].y - e.topY);
    const vh = Math.sqrt(2 * GRAVITY * h);
    const k = Math.min(1, h / 300);
    return Math.min(impact, vh + Math.max(0, impact - vh) * 0.6 * k * k);
  }

  private onImpact(e: Enemy, raw: number, spike: boolean) {
    if (raw < 150 || e.impCd > 0) return;
    e.impCd = 0.15;
    if (e.shieldUp) {
      e.shieldUp = false;
      this.sfx?.('robot', 0, 'shieldBreak');
      const c = e.rag!.center();
      this.popup(c.x, c.y - 36, tr('play.shieldBreak'), '#ffd08a', 15, 0.9);
    }
    // 자폭 기체는 세게 떨어지면 그 자리에서 터진다 (기체 무리에 던지면 무기가 된다)
    if (e.kind === 'bomber' && raw > 450) {
      this.kill(e, true);
      return;
    }
    if (e.balloon) this.popBalloon(e);
    if (raw > 300) this.sfx?.('impact', raw, e.kind);
    const impact = this.fallSpeed(e, raw);
    if (impact > 600) {
      this.shake = Math.min(10, this.shake + impact / 350);
      this.onEvent?.('land', impact);
    }
    if (e.charged) {
      e.charged = false;
      this.lightning(e);
    }
    e.lastImpact = impact;
    if (impact > 450 && this.effects.length < 60) this.effects.push({ kind: 'dust', x: e.rag!.center().x, y: Math.min(GROUND, e.rag!.center().y + 20), t: 0 });
    const heavyMul = e.kind === 'heavy' ? (this.sk('t3') ? 0.5 : 0) : 1;
    let dmg = Math.max(0, impact - 480) * 0.28 * this.fallMul() * heavyMul;
    if (this.sk('t4') && !e.quaked && impact > 800) {
      e.quaked = true;
      this.quake(e);
    }
    if (spike && raw > 200) dmg += 25; // 가시는 살짝 떨어져도 찔린다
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
    e.thrown = e.charged = false;
    e.settle = e.floatT = e.ragT = e.holdT = 0;
    e.topY = GROUND;
    e.climb = 0;
    e.emerge = 1;
  }

  damage(e: Enemy, d: number, byThrow = false) {
    if (e.state === 'dead' || d <= 0) return;
    if (e.shieldUp && !byThrow && !e.rag) {
      if (this.time - e.blockT > 1) {
        e.blockT = this.time;
        const c = this.center(e);
        this.effects.push({ kind: 'spark', x: c.x + e.dir * 10, y: c.y, t: 0 });
        this.popup(c.x, c.y - 30, tr('play.shieldBlock'), '#c9cfd8', 14, 0.6);
      }
      return;
    }
    e.hp -= d;
    e.hurtT = 0.2;
    if (d >= 5) this.damageNumber(e, d);
    if (e.hp <= 0) this.kill(e, byThrow);
  }

  private kill(e: Enemy, byThrow: boolean) {
    if (!e.rag) e.rag = new Ragdoll(e.x, this.footY(e), e.s, -e.dir * 120, -260);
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
    if (e.kind === 'bomber') this.bomb(e.rag.center(), e);
    else if (this.effects.length < 60) this.effects.push({ kind: 'debris', x: e.rag.center().x, y: e.rag.center().y, t: 0 });
    this.kills++;
    this.stallT = 0;
    if (byThrow) this.bumpCombo();
    const mul = Math.min(10, Math.max(1, this.combo));
    this.score += KINDS[e.kind].score * mul;
    // 금화: 종류별 기본 + 콤보 보너스 + 높이 떨어뜨린 보너스
    const high = byThrow && e.lastImpact > 1100;
    if (e.kind === 'giant') {
      this.shake = 14;
      this.effects.push({ kind: 'boom', x: e.x, y: GROUND - 25 * e.s, t: 0 });
      this.sfx?.('boom', 1);
      this.popup(CASTLE_X, 250, tr('play.bossDown'), '#ffd23f', 36, 1.6);
      this.bossKills++;
    }
    // 뒤 스테이지일수록, 적이 많은 스테이지일수록 처치 금화를 줄인다 (stages.ts 의 killGold). 상점을 다 사는 때가 3막 끝 무렵이 되게
    // 소수점까지 쌓아 두고 한 닢이 모이면 준다 (적이 많은 판에서 한 마리 1닢 바닥에 막히지 않게)
    const kg = this.stage?.killGold ?? 1;
    this.goldAcc += (GOLD[e.kind] * (this.has('greed') ? 1.5 : 1) * (1 + 0.1 * this.upg('greedy')) + 0.25 * (mul - 1) + (high ? 2 : 0)) * kg * this.goldMul;
    const g = Math.floor(this.goldAcc);
    this.goldAcc -= g;
    this.gold += g;
    const c = e.rag.center();
    if (g > 0) this.popup(c.x, c.y - 40, tr(high ? 'play.goldHigh' : 'play.gold', { g }), '#ffd23f', 17, 0.9);
  }

  // 자폭: 둘레의 기체를 날리고, 파란집 가까이면 집도 다친다
  private bomb(c: { x: number; y: number }, src: Enemy) {
    if (src.bombed) return;
    src.bombed = true;
    this.sfx?.('robot', 0, 'bomberPop');
    this.effects.push({ kind: 'boom', x: c.x, y: c.y, t: 0 });
    this.sfx?.('boom');
    this.shake = Math.min(12, this.shake + 8);
    if (c.x > CASTLE_L - 30 && c.x < CASTLE_R + 30 && c.y > HOUSE.deck - 40) {
      this.castleHp -= 12 * (this.stage!.dmgMul ?? 1) * this.castleDmgMul();
      this.sfx?.('castle');
    }
    for (const b of this.enemies) {
      if (b === src || b.state === 'dead' || b.held) continue;
      const cb = this.center(b);
      const d = Math.hypot(cb.x - c.x, cb.y - c.y);
      if (d > BOMB_R) continue;
      const f = 1 - d / BOMB_R;
      if (b.kind !== 'heavy' && b.kind !== 'giant') {
        if (!b.rag) {
          b.rag = new Ragdoll(b.x, this.footY(b), b.s);
          b.state = 'rag';
        }
        b.thrown = true;
        b.settle = 0;
        b.rag.addVel(((cb.x - c.x) / (d || 1)) * 520 * f, -380 - 260 * f);
      }
      this.damage(b, 60 * f + 20, true);
    }
  }

  // 자폭 기체가 집에 닿았다: 보상 없이 터진다
  private selfDestruct(e: Enemy) {
    const c = this.center(e);
    this.popup(c.x, c.y - 30, tr('play.boomHouse'), '#ff8a5a', 17, 0.8);
    this.bomb(c, e);
    if (!e.rag) e.rag = new Ragdoll(e.x, this.footY(e), e.s);
    e.state = 'dead';
    e.deadT = 99;
  }

  // 갈고리 기체가 옥상에 올랐다: 3초마다 가까운 옥상의 일꾼을 하나 밀어낸다. 일꾼이 없으면 false (집을 친다)
  private stealAlly(e: Enemy, dt: number) {
    const near: Tower = e.dir > 0 ? 'L' : 'R', far: Tower = near === 'L' ? 'R' : 'L';
    const t = ([near, 'M', far] as Tower[]).find((k) => this.allies[k].length > 0);
    if (!t) return false;
    e.stealT -= dt;
    if (e.stealT > 0) return true;
    e.stealT = 3;
    this.allies[t].pop();
    const [px, py] = allySlot(t, this.allies[t].length);
    this.effects.push({ kind: 'pop', x: px, y: py - 30, t: 0 });
    this.popup(px, py - 70, tr('play.hookSteal'), '#ffb3a7', 15, 1.1);
    this.sfx?.('death');
    return true;
  }

  // 연막 속에 있는지 (일꾼이 못 본다). 연막 기체 자신은 연막을 뿜는 게 보이니 가리지 않는다 (self)
  inSmoke(p: { x: number; y: number }, self?: Enemy) {
    for (const s of this.enemies) {
      if (s.kind !== 'smoke' || s.state === 'dead' || s === self) continue;
      const c = this.center(s);
      if (Math.hypot(c.x - p.x, c.y - p.y) < SMOKE_R) return true;
    }
    return false;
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
    const free = (t: Tower) => this.allies[t].length < this.cap(t);
    if (x < 222) return free('L') ? 'L' : null;
    if (x > 262) return free('R') ? 'R' : null;
    if (this.cap('M') > 0) return free('M') ? 'M' : null;
    const near: Tower = x < CASTLE_X ? 'L' : 'R', far: Tower = near === 'L' ? 'R' : 'L';
    return free(near) ? near : free(far) ? far : null;
  }

  private convert(e: Enemy, t: Tower) {
    this.allies[t].push({ type: t === 'M' ? 'wizard' : 'archer', t: 1, freed: true });
    this.converts++;
    e.state = 'dead';
    e.deadT = 99;
    this.score += 20;
    const [tx, ty] = allySlot(t, this.allies[t].length - 1);
    this.popup(tx, ty - 90, t === 'M' ? tr('play.wizardJoined') : tr('play.archerJoined'), t === 'M' ? '#9cc8ff' : '#ffd08a', 18, 1.1);
    this.effects.push({ kind: 'pillar', x: tx, y: ty, t: 0 });
    this.sfx?.('convert');
    this.onEvent?.('convert');
  }

  private quake(src: Enemy) {
    const c = src.rag!.center();
    this.effects.push({ kind: 'magic', x: c.x, y: GROUND - 6, t: 0 });
    for (const b of this.enemies) {
      if (b === src || b.state === 'dead' || b.held) continue;
      if (Math.abs(this.center(b).x - c.x) < 60) this.damage(b, 20, true);
    }
  }

  private popup(x: number, y: number, text: string, color: string, size: number, life: number, who?: number, val?: number) {
    if (this.popups.length > 40) this.popups.shift();
    // 글자 폭 어림 (굵은 글꼴이라 한글은 size, 숫자는 size*0.85). 화면 끝에서 잘리지 않게 폭의 반만큼 안쪽으로
    const wOf = (q: { text: string; size: number }) => [...q.text].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 1 : 0.85), 0) * q.size + 6;
    const w = wOf({ text, size });
    const clampX = (v: number) => Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, v));
    x = clampX(x);
    // 이미 떠 있는 글자와 겹치면 한 줄씩 위로 쌓고, 네 줄이 차면 옆 칸으로 옮겨 다시 쌓는다 (기체가 한쪽에 몰려도 숫자가 뭉개지지 않게)
    const hits = (x: number, y: number) => this.popups.some((q) => Math.abs(q.x - x) < (wOf(q) + w) / 2 + 8 && Math.abs(q.y - q.t * 40 - y) < (q.size + size) * 0.5);
    const y0 = y;
    let placed = false;
    for (let col = 0; col < 3 && !placed; col++) {
      const cx = clampX(x + (col === 0 ? 0 : (col === 1 ? 1 : -1) * (w + 16)));
      for (let k = 0; k < 4; k++) {
        const cy = y0 - k * size * 0.95;
        if (!hits(cx, cy)) { x = cx; y = cy; placed = true; break; }
      }
    }
    // 열두 자리가 다 차면 첫 칸 위로 빈 줄이 나올 때까지 더 올린다
    if (!placed) {
      x = clampX(x);
      for (let k = 4; k < 12; k++) {
        y = y0 - k * size * 0.95;
        if (!hits(x, y)) break;
      }
    }
    this.popups.push({ x, y, text, color, size, t: 0, life, who, val });
  }
  // 피해 숫자: 같은 기체를 0.35초 안에 또 때리면 떠 있는 숫자에 더한다. 한꺼번에 뜨는 피해 숫자는 10개까지
  private damageNumber(e: Enemy, d: number) {
    const prev = this.popups.find((q) => q.who === e.id && q.t < 0.35);
    const size = (v: number) => Math.min(28, 18 + v / 40);
    if (prev) {
      prev.val! += d;
      prev.text = String(Math.round(prev.val!));
      prev.size = size(prev.val!);
      // 다시 또렷하게 (위로 떠오른 자리는 그대로 두어 아래 숫자와 겹치지 않게)
      const nt = Math.min(prev.t, 0.08);
      prev.y -= (prev.t - nt) * 40;
      prev.t = nt;
      return;
    }
    const dmg = this.popups.filter((q) => q.who !== undefined);
    if (dmg.length >= 10) this.popups.splice(this.popups.indexOf(dmg[0]), 1);
    const c = this.center(e);
    this.popup(c.x, c.y - 30 * e.s, String(Math.round(d)), '#ffffff', size(d), 0.8, e.id, d);
  }

  // 날아가는 적이 다른 적에 부딪히면 볼링처럼 쓰러뜨린다
  private collideProjectiles() {
    if (this.pairHits.size > 300) {
      for (const [k, t] of this.pairHits) if (this.time - t > 0.6) this.pairHits.delete(k);
    }
    for (const a of this.enemies) {
      if (!a.rag || !(a.held || a.thrown)) continue;
      if (a.state === 'dead' && a.deadT > 1.2) continue;
      const v = a.rag.vel(HIP);
      if (Math.hypot(v.x, v.y) < 260) continue;
      const ca = a.rag.center();
      const ra = 13 * a.s;
      for (const b of this.enemies) {
        if (b === a || b.state === 'dead' || b.held || b.hitCd > 0) continue;
        const key = Math.min(a.id, b.id) * 100000 + Math.max(a.id, b.id);
        if (this.time - (this.pairHits.get(key) ?? -9) < 0.6) continue;
        const cb = this.center(b);
        const rr = ra + 13 * b.s;
        const dx = cb.x - ca.x, dy = cb.y - ca.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        const bv = b.rag ? b.rag.vel(HIP) : { x: b.state === 'walk' ? b.dir * b.speed : 0, y: 0 };
        const rvx = v.x - bv.x, rvy = v.y - bv.y;
        const rs = Math.hypot(rvx, rvy);
        if (rs < 260) continue;
        this.pairHits.set(key, this.time);
        this.hit(a, b, rvx, rvy, rs, (ca.x + cb.x) / 2, (ca.y + cb.y) / 2);
        if (!a.rag) break;
      }
    }
  }

  private hit(a: Enemy, b: Enemy, vx: number, vy: number, rs: number, mx: number, my: number) {
    b.hitCd = 0.4;
    this.bumpCombo();
    this.sfx?.('hit', this.combo);
    this.onEvent?.('combo', this.combo);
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
      b.rag = new Ragdoll(b.x, this.footY(b), b.s);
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
          b.rag = new Ragdoll(b.x, this.footY(b), b.s);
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

  // 탑 위 아군이 저마다 공격 간격마다 쏜다
  private updateAllies(dt: number) {
    for (const tw of ['L', 'R', 'M'] as Tower[]) {
      const list = this.allies[tw];
      list.forEach((u, i) => {
        u.t -= dt;
        if (u.t > 0) return;
        const [sx, sy] = allySlot(tw, i);
        const fx = sx, fy = sy - 40;
        if (!this.shoot(u.type, fx, fy)) {
          u.t = 0.3; // 사거리 안에 적이 없으면 곧 다시 본다
          return;
        }
        u.shotAt = this.time;
        this.sfx?.('shot', 0, u.type);
        const cd = ALLY_STATS[u.type].cd * (u.type === 'archer' && this.sk('a1') ? 0.7 : 1);
        u.t = cd * (0.9 + this.rand() * 0.2); // 일일 도전이 시드대로 같게 Math.random 대신
      });
    }
  }

  // 옥상 일꾼은 골목(땅)만 겨눈다. 걷거나 집을 때리는 적, 땅에 떨어져 거의 멈춘 적만 노리고
  // 잡혀 있거나 던져져 날아가거나 떨어지는 적, 하늘에 뜬 드론은 노리지 않는다
  private onGround(e: Enemy) {
    if (e.state === 'walk' || e.state === 'attack') return true;
    if (e.state !== 'rag' || e.held || !e.rag) return false;
    const v = e.rag.vel(HIP);
    return e.rag.center().y > GROUND - 22 * e.s && Math.hypot(v.x, v.y) < 150;
  }

  // 사거리 안에서 점수가 가장 낮은 땅 위 적. 점수는 성 가운데에서 떨어진 거리에 종류별 가산
  private pick(range: number, score: (e: Enemy, d: number) => number) {
    let best: Enemy | null = null, bs = Infinity;
    for (const e of this.enemies) {
      if (e.state === 'dead' || !this.onGround(e) || (e.shieldUp && !e.rag)) continue;
      const c = this.center(e);
      if (this.inSmoke(c, e)) continue;
      const d = Math.abs(c.x - CASTLE_X);
      if (d > range) continue;
      const v = score(e, d);
      if (v < bs) {
        bs = v;
        best = e;
      }
    }
    return best;
  }

  private shoot(type: AllyType, fx: number, fy: number) {
    const range = ALLY_STATS[type].range;
    let target: Enemy | null;
    if (type === 'crossbow') target = this.pick(range, (e, d) => d - (armored(e) ? 400 : 0)); // 중갑병, 거인부터
    else if (type === 'frost') target = this.pick(range, (e, d) => d + (e.slowT > 0 ? 250 : 0) - (armored(e) ? 120 : 0)); // 안 느려진 적, 무거운 적부터
    else if (type === 'pyro') {
      // 적이 몰린 곳
      target = this.pick(range, (e, d) => {
        const c = this.center(e);
        let n = 0;
        for (const o of this.enemies) if (o.state !== 'dead' && Math.abs(this.center(o).x - c.x) < 70) n++;
        return d - 70 * n;
      });
    } else target = this.pick(range, (_e, d) => d);
    if (!target) return false;
    const c = this.center(target);

    if (type === 'wizard') {
      this.effects.push({ kind: 'bolt', pts: [fx, fy, c.x, c.y], t: 0 });
      this.effects.push({ kind: 'magic', x: c.x, y: c.y, t: 0 });
      const dmg = 30 * (this.sk('a4') ? 1.5 : 1) * this.spellMul();
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.held) continue;
        const ce = this.center(e);
        if (Math.hypot(ce.x - c.x, ce.y - c.y) < 55) this.damage(e, dmg);
      }
      return true;
    }
    // 날아가는 시간 T와 중력으로 맞춘다. 걷는 적은 앞으로 갈 자리를 노린다.
    // 옥상에서 골목으로 내려 쏘므로 처음부터 아래로 향하게 하고, 하늘로 솟구치지 않게 한다
    const dist = Math.abs(c.x - fx);
    const [T, gm] = type === 'crossbow' ? [0.22 + dist / 1500, 0.12] : type === 'pyro' ? [0.75 + dist / 900, 0.5] : type === 'frost' ? [0.5 + dist / 1100, 0.3] : [0.55 + dist / 900, 0.5];
    const slow = target.slowT > 0 ? 0.45 : 1;
    const tx = target.state === 'walk' ? c.x + target.dir * target.speed * slow * T : c.x;
    const dy = Math.max(1, c.y - fy);
    const vy = Math.max((c.y - fy) / T - 0.5 * GRAVITY * gm * T, (0.35 * dy) / T);
    const g = (2 * (dy - vy * T)) / (T * T);
    const kind: ShotKind = type === 'crossbow' ? 'bolt' : type === 'pyro' ? 'fire' : type === 'frost' ? 'ice' : 'arrow';
    this.arrows.push({ x: fx, y: fy, vx: (tx - fx) / T, vy, t: 0, dead: false, kind, g });
    return true;
  }

  private updateArrows(dt: number) {
    for (const a of this.arrows) {
      a.vy += a.g * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.t += dt;
      if (a.y > GROUND || a.t > 3) {
        a.dead = true;
        // 불덩이와 얼음은 땅에 떨어져도 터진다
        if (a.kind === 'fire' || a.kind === 'ice') this.burst(a, Math.min(a.y, GROUND - 6));
      }
      if (a.dead) continue;
      for (const e of this.enemies) {
        if (e.state === 'dead' || e.held) continue;
        const c = this.center(e);
        if (Math.hypot(c.x - a.x, c.y - a.y) < 16 * e.s) {
          a.dead = true;
          this.hitShot(a, e);
          break;
        }
      }
    }
    this.arrows = this.arrows.filter((a) => !a.dead);
  }

  private hitShot(a: Arrow, e: Enemy) {
    if (a.kind === 'fire' || a.kind === 'ice') {
      this.burst(a, a.y);
      return;
    }
    if (a.kind === 'bolt') {
      // 석궁: 갑옷을 뚫는다. 중갑병과 거인에게 가장 세다
      this.damage(e, (armored(e) ? 75 : 35) * this.arrowMul());
      this.effects.push({ kind: 'spark', x: a.x, y: a.y, t: 0 });
      return;
    }
    this.damage(e, (armored(e) ? 16 : 28) * this.arrowMul());
    if (this.sk('a3')) {
      this.effects.push({ kind: 'spark', x: a.x, y: a.y, t: 0 });
      for (const o of this.enemies) {
        if (o === e || o.state === 'dead' || o.held) continue;
        const co = this.center(o);
        if (Math.hypot(co.x - a.x, co.y - a.y) < 32) this.damage(o, 12);
      }
    }
  }

  // 불덩이: 넓게 터지고 불을 붙인다. 얼음: 좁게 터지고 느리게 만든다
  private burst(a: Arrow, y: number) {
    const fire = a.kind === 'fire', r = fire ? 70 : 52, m = this.spellMul();
    this.effects.push({ kind: fire ? 'flame' : 'frost', x: a.x, y, t: 0 });
    this.sfx?.(fire ? 'impact' : 'zap', 700);
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held) continue;
      const c = this.center(e);
      const d = Math.hypot(c.x - a.x, c.y - y);
      if (d > r) continue;
      if (fire) {
        e.burnT = 3;
        e.burnDps = 8 * m;
        this.damage(e, 34 * m * (1 - 0.4 * (d / r)));
      } else {
        e.slowT = 4;
        this.damage(e, 12 * m);
      }
    }
  }

  private grabOf(e: Enemy) {
    for (const g of this.grabs.values()) if (g.e === e) return g;
    return undefined;
  }

  releaseAll() {
    for (const g of this.grabs.values()) {
      g.e.held = false;
      g.e.thrown = true;
      if (g.e.rag) g.e.rag.pin = -1;
    }
    this.grabs.clear();
  }

  // ---- 입력 (논리 좌표) ----
  pointerDown(id: number, x: number, y: number) {
    if (this.phase !== 'play') return;
    // 같은 포인터 id가 다시 눌렸다면 이전 떼기 이벤트를 놓친 것이니 먼저 놓는다
    if (this.grabs.has(id)) this.pointerUp(id);
    if (this.grabs.size >= (this.has('multi') ? 2 : 1)) return;
    let best: Enemy | null = null, bd = 38;
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.held || e.kind === 'giant') continue;
      let d: number;
      if (e.rag) {
        d = Math.min(...e.rag.pts.map((p) => Math.hypot(p.x - x, p.y - y)));
      } else {
        const fy = this.footY(e), top = fy - 50 * e.s;
        d = Math.hypot(x - e.x, y - Math.max(top, Math.min(fy, y)));
      }
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    if (!best) return;
    if (!best.rag) {
      best.rag = new Ragdoll(best.x, this.footY(best), best.s);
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
    best.held = true;
    best.holdT = 0;
    best.settle = 0;
    best.thrown = false;
    this.sfx?.('grab');
    this.grabs.set(id, { e: best, idx, tx: x, ty: y, hist: [{ x, y, t: performance.now() }] });
  }

  pointerMove(id: number, x: number, y: number) {
    const g = this.grabs.get(id);
    if (!g) return;
    g.tx = x;
    g.ty = y;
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
    const max = (e.kind === 'heavy' ? (this.sk('t3') ? 1100 : 400) : 2600) * (this.sk('t1') ? 1.15 : 1);
    const sp = Math.hypot(vx, vy);
    if (sp > max) {
      vx *= max / sp;
      vy *= max / sp;
    }
    e.rag.setVel(vx, vy);
    if (sp > 300) {
      this.sfx?.('throw', sp);
      this.throws++;
    }
    if (sp > 1100 && this.has('lightning') && e.state === 'rag') e.charged = true;
    e.floatT = 0;
  }
}
