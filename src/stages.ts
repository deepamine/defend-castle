// 스테이지 지도: 30스테이지, 10개씩 3막(이태원 골목, 공원 언덕, 남산 지원선). 막마다 마지막 스테이지는 보스.
// 숫자는 여기서만 바꾼다.

import type { Kind } from './game';
import { t } from './content/texts';

export interface WaveDef { count: number; interval: number; mix: Partial<Record<Kind, number>>; speedMul: number; boss?: boolean }

export interface StageDef {
  n: number; // 1부터
  chapter: number; // 0부터
  name: string;
  waves: WaveDef[];
  hpGoal: number; // 별 2: 성 체력 비율
  comboGoal: number; // 별 3: 최대 콤보
  boss: boolean;
  bossHp: number;
  clearGold: number;
  killGold: number; // 처치 금화 배수
  hpMul?: number; // 보스 말고 기체 체력 배수
  dmgMul?: number; // 기체가 집을 때리는 힘 배수
  daily?: boolean;
  mod?: string; // 선단 습격의 그날 바다 (DAILY_MODS 의 id)
  level?: number; // 선단 습격 세기 (깬 가장 높은 스테이지)
}

export interface Chapter { name: string; need: number; boss: string }
// need: 이 장의 첫 스테이지를 열려면 모아야 하는 별 수
export const CHAPTERS: Chapter[] = [
  { name: t('chapters.c1.name'), need: 0, boss: t('chapters.c1.boss') },
  { name: t('chapters.c2.name'), need: 18, boss: t('chapters.c2.boss') },
  { name: t('chapters.c3.name'), need: 38, boss: t('chapters.c3.boss') },
];
export const PER_CHAPTER = 10;
export const STAGE_COUNT = CHAPTERS.length * PER_CHAPTER;

// 장 안의 아홉 스테이지 주제. 섞는 비율과 속도를 조금씩 바꿔 판마다 느낌이 다르게 한다.
// 이름은 texts.ko.json 의 stages.c1.s1 ~ c3.s9 (장소와 사건), 열 번째는 보스 이름
const THEMES: { mix: Partial<Record<Kind, number>>; count?: number; speed?: number; interval?: number }[] = [
  { mix: { basic: 0.85, balloon: 0.15 } },
  { mix: { basic: 0.45, balloon: 0.55 } },
  { mix: { basic: 0.6, balloon: 0.25, heavy: 0.15 } },
  { mix: { basic: 0.55, balloon: 0.15, heavy: 0.3 } },
  { mix: { basic: 0.7, balloon: 0.3 }, speed: 1.22, interval: 0.85 },
  { mix: { basic: 0.35, balloon: 0.5, heavy: 0.15 } },
  { mix: { basic: 0.6, balloon: 0.25, heavy: 0.15 }, count: 1.35, interval: 0.85 },
  { mix: { basic: 0.45, balloon: 0.2, heavy: 0.35 }, speed: 0.92 },
  { mix: { basic: 0.5, balloon: 0.3, heavy: 0.2 }, count: 1.15, speed: 1.1 },
];
// 새 기체 다섯 종을 장소에 맞게 섞는다 (몫만큼 다른 기체를 줄인다).
// 수중 기체: 물가(나루, 선착장, 연못, 부두), 자폭 기체: 좁은 길, 방패 기체: 계단과 정문, 갈고리 기체: 언덕과 크레인, 연막 기체: 안개와 밤
const SPECIAL: Partial<Record<Kind, number>>[][] = [
  [{}, { crab: 0.12 }, { crab: 0.3 }, { bomber: 0.15 }, { bomber: 0.1, crab: 0.1 }, { shield: 0.12 }, { shield: 0.2, crab: 0.1 }, { crab: 0.3, bomber: 0.1 }, { shield: 0.15, bomber: 0.15 }],
  [{ hook: 0.15 }, { smoke: 0.15 }, { hook: 0.15, shield: 0.1 }, { hook: 0.2, bomber: 0.1 }, { crab: 0.25, smoke: 0.1 }, { hook: 0.15, bomber: 0.15 }, { shield: 0.2, smoke: 0.1 }, { smoke: 0.2, hook: 0.15 }, { hook: 0.15, shield: 0.15, smoke: 0.1 }],
  [{ crab: 0.3, hook: 0.1 }, { bomber: 0.15, shield: 0.15 }, { hook: 0.25, crab: 0.1 }, { smoke: 0.2, shield: 0.1 }, { bomber: 0.2, smoke: 0.1 }, { bomber: 0.15, hook: 0.15 }, { crab: 0.2, shield: 0.15, smoke: 0.1 }, { smoke: 0.25, crab: 0.15 }, { shield: 0.15, hook: 0.15, bomber: 0.1, smoke: 0.1 }],
];
function withSpecial(mix: Partial<Record<Kind, number>>, sp: Partial<Record<Kind, number>>) {
  const add = Object.values(sp).reduce((a, b) => a + (b ?? 0), 0);
  const out: Partial<Record<Kind, number>> = {};
  for (const [k, v] of Object.entries(mix) as [Kind, number][]) out[k] = v * (1 - add);
  return { ...out, ...sp };
}

// 스테이지별 압력: 자동 플레이 봇(scripts/sim)으로 승률 목표에 맞춘 값 (docs/qa/stage-balance.md).
// 압력 p: 적 수와 나오는 빠르기에 p^0.8, 기체와 보스 체력에 p^0.2, 집을 때리는 힘에 p^0.4 를 곱한다.
// 주인 뜻대로 체력보다 수를 늘린다 (높이 들어 내려찍으면 졸개가 한 번에 죽는 손맛은 지킨다)
const PRESSURE: number[] = [
  1, 1, 1, 1.15, 1.76, 2.21, 1.53, 1.85, 1.74, 2.31,
  3.11, 3.42, 3.09, 2.7, 1.95, 2.8, 1.9, 1.96, 1.6, 2.01,
  3.74, 4.7, 4, 2.27, 2.87, 3.3, 2.05, 1.65, 1.8, 2.35,
];
const KILL_GOLD = 0.45; // 처치 금화 기본 배수
const EXP = [0.8, 0.2, 0.4]; // 압력 지수: 적 수, 체력, 집 때리는 힘
// __stagePressure 는 봇이 값을 바꿔 볼 때만 쓰는 자리 (게임에서는 비어 있다)
const pressure = (n: number) => ((globalThis as { __stagePressure?: number[] }).__stagePressure ?? PRESSURE)[n - 1] ?? 1;
function make(n: number): StageDef {
  const chapter = Math.floor((n - 1) / PER_CHAPTER);
  const i = (n - 1) % PER_CHAPTER;
  const d = (n - 1) / (STAGE_COUNT - 1); // 0..1
  const boss = i === PER_CHAPTER - 1;
  const th = boss ? THEMES[8] : THEMES[i];
  let mix = withSpecial(th.mix, SPECIAL[chapter][boss ? 8 : i]);
  // 첫 장 앞쪽은 종류를 하나씩 소개한다
  if (n === 1) mix = { basic: 1 };
  // 2, 3스테이지는 드론과 물에서 올라오는 수중 기체만 더한다
  else if (n < 4) mix = { basic: 1 - (mix.balloon ?? 0) - (mix.crab ?? 0), balloon: mix.balloon ?? 0, crab: mix.crab ?? 0 };
  // 4스테이지부터는 성 위 아군이 강해진 만큼 적이 더 많고 촘촘하고, 중갑병 몫이 조금 크다
  const early = n < 4;
  if (!early) {
    const add = Math.min(mix.basic ?? 0, 0.05 + 0.03 * d);
    mix = { ...mix, basic: (mix.basic ?? 0) - add, heavy: (mix.heavy ?? 0) + add };
  }
  const p = pressure(n);
  const dense = (early ? 1 : 1.3 + 0.2 * d) * p ** EXP[0];
  const count = boss ? 3 : 2 + (i >= 3 ? 1 : 0) + (i >= 7 ? 1 : 0);
  const waves: WaveDef[] = [];
  for (let w = 0; w < count; w++) {
    waves.push({
      count: Math.round((9 + 26 * d) * (1 + 0.2 * w) * (th.count ?? 1) * dense),
      interval: Math.max(0.2, ((1.4 - 0.95 * d) * (1 - 0.06 * w) * (th.interval ?? 1) * (early ? 1 : 0.88)) / p ** EXP[0]),
      mix,
      speedMul: (1 + 0.8 * d + 0.05 * w) * (th.speed ?? 1),
      boss: boss && w === count - 1,
    });
  }
  return {
    n, chapter, boss, waves,
    name: boss ? CHAPTERS[chapter].boss : t(`stages.c${chapter + 1}.s${i + 1}`),
    hpGoal: chapter === 0 ? 0.6 : 0.5,
    comboGoal: 3 + Math.floor((n - 1) / 4),
    bossHp: Math.round((900 + 600 * chapter) * p ** EXP[1]),
    clearGold: 20 + 4 * n + (boss ? 60 : 0),
    // 압력으로 늘린 적 수만큼 처치 금화를 나눠 판마다 버는 금화가 압력에 따라 크게 흔들리지 않게 한다
    killGold: KILL_GOLD / (1 + 0.08 * (n - 1)) / p ** EXP[0],
    hpMul: (1 + 0.8 * d) * p ** EXP[1],
    dmgMul: p ** EXP[2],
  };
}

export const STAGES: StageDef[] = Array.from({ length: STAGE_COUNT }, (_, k) => make(k + 1));

// ---- 일일 도전: 블랙스완 선단 습격 ----
// 날짜마다 그날의 바다(밀물 날, 안개 날, 드론 떼 날, 방패 행렬 날, 불꽃 날)가 하루씩 돌아가며 정해진다.
// 같은 날이면 누구나 같은 날씨, 같은 기체가 같은 순서로 온다. 웨이브마다 새 기체 두 종을 날짜 시드로 더 섞는다.
export interface DailyMod {
  id: 'tide' | 'fog' | 'drone' | 'shield' | 'blast';
  mix: Partial<Record<Kind, number>>; // 그날 바탕 구성
  speed: number; // 걷는 빠르기 배수
  interval: number; // 나오는 간격 배수 (작을수록 촘촘)
  count: number; // 기체 수 배수
  hiCount?: number; // 깬 스테이지 20에서 25로 갈수록 기체 수에 더 곱하는 값 (25 이상은 그대로). 높은 레벨에서만 어려운 날을 고르게
  score: number; // 그날 점수 사다리 배수: 기체 수와 구성 때문에 나는 점수 차이를 맞춘다 (보통 사람 봇 점수 중앙값을 모든 날 중앙값으로 나눈 값)
}
export const DAILY_MODS: DailyMod[] = [
  { id: 'tide', mix: { basic: 0.35, crab: 0.35, balloon: 0.1, heavy: 0.1, shield: 0.1 }, speed: 0.92, interval: 0.9, count: 1.1, score: 1.1 },
  { id: 'fog', mix: { basic: 0.35, smoke: 0.3, hook: 0.15, balloon: 0.1, heavy: 0.1 }, speed: 1, interval: 1.2, count: 0.66, hiCount: 0.88, score: 0.78 },
  { id: 'drone', mix: { basic: 0.25, balloon: 0.55, bomber: 0.1, smoke: 0.1 }, speed: 1.05, interval: 0.82, count: 1.2, score: 1.17 },
  { id: 'shield', mix: { basic: 0.3, shield: 0.3, heavy: 0.25, hook: 0.15 }, speed: 0.9, interval: 1.1, count: 0.9, score: 1.12 },
  { id: 'blast', mix: { basic: 0.4, bomber: 0.3, balloon: 0.15, crab: 0.15 }, speed: 1.08, interval: 0.95, count: 1.08, score: 1 },
];
const NEW_KINDS: Kind[] = ['crab', 'shield', 'bomber', 'hook', 'smoke'];
// 2000-01-01 부터 센 날 수 (시드 YYYYMMDD 에서). 하루씩 다음 날씨로 넘어간다
const dayNum = (seed: number) => Math.round(Date.UTC(Math.floor(seed / 10000), Math.floor(seed / 100) % 100 - 1, seed % 100) / 86_400_000) - 10_957;
export const dailyMod = (seed: number) => DAILY_MODS[((dayNum(seed) % DAILY_MODS.length) + DAILY_MODS.length) % DAILY_MODS.length];

// 선단 습격 세기: 그 사람이 깬 가장 높은 스테이지(level)에 맞춘다. 앞뒤 다섯 스테이지 압력을 고르게 편 값에
// DAILY_K 를 곱한다. 보통 사람 봇(scripts/sim/daily.ts)으로 첫판 승률 55~65% 에 맞춘 값.
// DAILY_K: 깬 스테이지 1, 5, 10, 15, 20, 25, 30 에서의 보정 (사이는 곧게 잇는다)
const DAILY_K = [2.6, 1.5, 1.12, 0.92, 0.91, 0.79, 1.2];
export const dailyLevel = (level: number) => Math.max(1, Math.min(STAGE_COUNT, Math.round(level) || 1));
function dailyPressure(L: number) {
  let s = 0, k = 0;
  for (let n = L - 2; n <= L + 2; n++) if (n >= 1 && n <= STAGE_COUNT) { s += pressure(n); k++; }
  const x = L <= 5 ? (L - 1) / 4 : 1 + (L - 5) / 5;
  const i = Math.min(DAILY_K.length - 2, Math.floor(x));
  const env = (globalThis as { __dailyK?: number[] }).__dailyK ?? DAILY_K;
  return (s / k) * (env[i] + (env[i + 1] - env[i]) * (x - i));
}
const hiMul = (mod: DailyMod, L: number) => 1 + ((mod.hiCount ?? 1) - 1) * Math.max(0, Math.min(1, (L - 20) / 5));
export function makeDaily(seed: number, rnd: () => number, level = 15): StageDef {
  const mod = dailyMod(seed);
  const chapter = ((dayNum(seed) % CHAPTERS.length) + CHAPTERS.length) % CHAPTERS.length;
  const L = dailyLevel(level);
  const d = (L - 1) / (STAGE_COUNT - 1);
  const early = L < 4;
  const p = dailyPressure(L);
  const hi = hiMul(mod, L);
  const dense = (early ? 1 : 1.3 + 0.2 * d) * p ** EXP[0] * hi;
  const waves: WaveDef[] = [];
  for (let w = 0; w < 4; w++) {
    // 그날 바탕에 새 기체 두 종을 0.1씩 더 섞는다 (그날 주인공 기체와 겹쳐도 된다)
    const pool = NEW_KINDS.slice();
    const mix: Partial<Record<Kind, number>> = { ...mod.mix };
    for (let k = 0; k < 2; k++) {
      const kind = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      mix[kind] = (mix[kind] ?? 0) + 0.1;
    }
    const sum = Object.values(mix).reduce((a, b) => a + (b ?? 0), 0);
    for (const k of Object.keys(mix) as Kind[]) mix[k] = mix[k]! / sum;
    waves.push({
      count: Math.round((9 + 26 * d) * (1 + 0.2 * w) * dense * mod.count),
      interval: Math.max(0.2, ((1.4 - 0.95 * d) * (1 - 0.06 * w) * (early ? 1 : 0.88) * mod.interval) / p ** EXP[0]),
      mix,
      speedMul: (1 + 0.8 * d + 0.05 * w) * mod.speed,
      boss: w === 3,
    });
  }
  const bossCh = Math.floor((L - 1) / PER_CHAPTER);
  return {
    n: 0, chapter, boss: true, daily: true, mod: mod.id, waves, level: L,
    name: t('daily.stageName', { mod: t(`daily.mods.${mod.id}.name`) }), hpGoal: 0.5, comboGoal: 8,
    bossHp: Math.round((900 + 600 * bossCh) * p ** EXP[1]),
    clearGold: 40 + 3 * L,
    killGold: KILL_GOLD / (1 + 0.08 * (L - 1)) / p ** EXP[0],
    hpMul: (1 + 0.8 * d) * p ** EXP[1],
    dmgMul: p ** EXP[2],
  };
}

// 선단 습격 점수 사다리: 그날 처음 넘을 때마다 부품을 준다. 점수 기준은 세기(level)와 그날 바다에 맞춰 늘어난다.
// 이긴 판 점수는 그날 중앙값의 0.9~1.06배에 몰려 있어서 등대와 흑조 깃털 사이가 좁다
export const DAILY_TIERS = [
  { id: 'bronze', mul: 0.6, gold: 20 },
  { id: 'silver', mul: 0.97, gold: 40 },
  { id: 'gold', mul: 1.01, gold: 70 },
] as const;
// 점수 기준: 보통 사람 봇의 첫판 점수 중앙값 (깬 스테이지 1, 5, 10, 15, 20, 25, 30, 사이는 곧게 잇는다. scripts/sim/daily.ts).
// 첫판 기준으로 갈매기는 열에 아홉, 등대는 열에 여섯, 흑조 깃털은 셋에 하나쯤 넘는다. 그날 바다(modId)의 score, hiCount 로 날마다 맞춘다
const DAILY_MED = [12000, 28000, 43000, 47500, 64500, 71500, 83500];
export const dailyTierScores = (level: number, modId?: string) => {
  const L = dailyLevel(level);
  const mod = DAILY_MODS.find((m) => m.id === modId);
  const k = mod ? mod.score * hiMul(mod, L) : 1;
  const x = L <= 5 ? (L - 1) / 4 : 1 + (L - 5) / 5;
  const i = Math.min(DAILY_MED.length - 2, Math.floor(x));
  const base = DAILY_MED[i] + (DAILY_MED[i + 1] - DAILY_MED[i]) * (x - i);
  return DAILY_TIERS.map((tr) => Math.round((base * k * tr.mul) / 500) * 500);
};
