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
}

export interface Chapter { name: string; need: number; boss: string }
// need: 이 장의 첫 스테이지를 열려면 모아야 하는 별 수
export const CHAPTERS: Chapter[] = [
  { name: t('chapters.c1.name'), need: 0, boss: t('chapters.c1.boss') },
  { name: t('chapters.c2.name'), need: 18, boss: t('chapters.c2.boss') },
  { name: t('chapters.c3.name'), need: 42, boss: t('chapters.c3.boss') },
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

// 일일 도전: 날짜 시드로 만든 한 판. 같은 날이면 누구나 같은 적 구성과 순서
export function makeDaily(seed: number, rnd: () => number): StageDef {
  const waves: WaveDef[] = [];
  for (let w = 0; w < 4; w++) {
    const ti = 1 + Math.floor(rnd() * (THEMES.length - 1));
    const th = THEMES[ti];
    waves.push({
      count: Math.round((16 + 6 * w) * (th.count ?? 1) * 1.3),
      interval: Math.max(0.4, 0.95 * (1 - 0.07 * w) * (th.interval ?? 1)),
      mix: withSpecial(th.mix, SPECIAL[seed % CHAPTERS.length][ti]),
      speedMul: (1.3 + 0.06 * w) * (th.speed ?? 1),
      boss: w === 3,
    });
  }
  return {
    n: 0, chapter: seed % CHAPTERS.length, boss: true, daily: true, waves,
    name: t('daily.stageName'), hpGoal: 0.5, comboGoal: 8, bossHp: 1200, clearGold: 80, killGold: 0.6,
  };
}
