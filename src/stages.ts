// 스테이지 지도: 30스테이지, 10개씩 3장. 장마다 마지막 스테이지는 거인 보스.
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

interface KindDef { hp: number; speed: number; dps: number; s: number; score: number }
export const KINDS: Record<Kind, KindDef> = {
  runner: { hp: 46, speed: 118, dps: 8, s: 0.68, score: 16 },
  basic: { hp: 100, speed: 25, dps: 5.5, s: 1, score: 10 },
  balloon: { hp: 80, speed: 28, dps: 4.5, s: 0.95, score: 15 },
  heavy: { hp: 200, speed: 16, dps: 9, s: 1.3, score: 30 },
  // 보스: 들 수 없다. 다른 적을 던져 부딪히거나 화살, 마법으로 잡는다. 체력은 스테이지마다 정한다
  giant: { hp: 1000, speed: 9, dps: 10, s: 2.2, score: 500 },
};

const GOLD: Record<Kind, number> = { runner: 4, basic: 3, balloon: 4, heavy: 8, giant: 80 };

export const REWARD = {
  gold: GOLD, comboCap: 10, comboDivisor: 2, highImpact: 1100, highBonus: 2, greed: 1.5, greedy: 0.1,
};

export const SPAWN = {
  opening: ['basic', 'basic'] as Kind[], maxActive: 26,
  burstStart: 3, heavyStart: 8,
  supportLimit: 8, balloonChance: 0.25, supportInterval: 2.2,
  intervalMin: 0.7, intervalRange: 0.6, speedMin: 0.9, speedRange: 0.2,
};

export function burstEvery(n: number) {
  return n >= 15 ? 4 : 6;
}

export function enemyHp(stage: StageDef, kind: Kind) {
  const pressure = stage.daily || stage.n < 3 ? 1 : 1.08 + (stage.n - 3) * 0.025;
  return Math.round((kind === 'giant' ? stage.bossHp : KINDS[kind].hp) * pressure);
}

// 첫 웨이브 속도가 직전 판보다 낮은 판은 6, 8, 11, 16, 18, 21, 26, 28이다.
// 장 안의 아홉 스테이지 주제. 섞는 비율과 속도를 조금씩 바꿔 판마다 느낌이 다르게 한다
const THEMES: { name: string; mix: Partial<Record<Kind, number>>; count?: number; speed?: number; interval?: number }[] = [
  { name: t('stages.themes.plain'), mix: { basic: 0.85, balloon: 0.15 } },
  { name: t('stages.themes.balloons'), mix: { basic: 0.45, balloon: 0.55 } },
  { name: t('stages.themes.mixed'), mix: { basic: 0.6, balloon: 0.25, heavy: 0.15 } },
  { name: t('stages.themes.armored'), mix: { basic: 0.55, balloon: 0.15, heavy: 0.3 } },
  { name: t('stages.themes.rush'), mix: { basic: 0.7, balloon: 0.3 }, speed: 1.22, interval: 0.85 },
  { name: t('stages.themes.sky'), mix: { basic: 0.35, balloon: 0.5, heavy: 0.15 } },
  { name: t('stages.themes.horde'), mix: { basic: 0.6, balloon: 0.25, heavy: 0.15 }, count: 1.35, interval: 0.85 },
  { name: t('stages.themes.ironwall'), mix: { basic: 0.45, balloon: 0.2, heavy: 0.35 }, speed: 0.92 },
  { name: t('stages.themes.assault'), mix: { basic: 0.5, balloon: 0.3, heavy: 0.2 }, count: 1.15, speed: 1.1 },
];

function make(n: number): StageDef {
  const chapter = Math.floor((n - 1) / PER_CHAPTER);
  const i = (n - 1) % PER_CHAPTER;
  const d = (n - 1) / (STAGE_COUNT - 1); // 0..1
  const boss = i === PER_CHAPTER - 1;
  const th = boss ? THEMES[8] : THEMES[i];
  let mix = th.mix;
  // 첫 장 앞쪽은 종류를 하나씩 소개한다
  if (n === 1) mix = { basic: 1 };
  else if (n < 4) mix = { basic: 1 - (mix.balloon ?? 0), balloon: mix.balloon ?? 0 };
  // 기본 부대에 돌진병과 중갑병을 추가한다.
  if (n >= 3) mix = { ...mix, runner: 0.23 + (n - 3) * 0.01, heavy: (mix.heavy ?? 0) + 0.08 };
  const count = n < 4 ? 2 : n < 8 ? 3 : 4;
  const waves: WaveDef[] = [];
  for (let w = 0; w < count; w++) {
    waves.push({
      count: Math.round((n < 3 ? 9 + 26 * d : 21 + n - 3) * (1 + 0.2 * w)),
      interval: (n < 3 ? 1.4 - 0.95 * d : 0.54 - 0.011 * (n - 3)) * (1 - 0.06 * w),
      mix,
      speedMul: (1 + 0.8 * d + 0.05 * w) * (th.speed ?? 1),
      boss: boss && w === count - 1,
    });
  }
  return {
    n, chapter, boss, waves,
    name: boss ? CHAPTERS[chapter].boss : th.name,
    hpGoal: chapter === 0 ? 0.6 : 0.5,
    comboGoal: 3 + Math.floor((n - 1) / 4),
    bossHp: 900 + 600 * chapter,
    clearGold: 20 + 4 * n + (boss ? 60 : 0),
  };
}

export const STAGES: StageDef[] = Array.from({ length: STAGE_COUNT }, (_, k) => make(k + 1));

// 일일 도전: 날짜 시드로 만든 한 판. 같은 날이면 누구나 같은 적 구성과 순서
export function makeDaily(seed: number, rnd: () => number): StageDef {
  const waves: WaveDef[] = [];
  for (let w = 0; w < 4; w++) {
    const th = THEMES[1 + Math.floor(rnd() * (THEMES.length - 1))];
    waves.push({
      count: Math.round((16 + 6 * w) * (th.count ?? 1)),
      interval: Math.max(0.4, 0.95 * (1 - 0.07 * w) * (th.interval ?? 1)),
      mix: th.mix,
      speedMul: (1.3 + 0.06 * w) * (th.speed ?? 1),
      boss: w === 3,
    });
  }
  return {
    n: 0, chapter: seed % CHAPTERS.length, boss: true, daily: true, waves,
    name: t('daily.stageName'), hpGoal: 0.5, comboGoal: 8, bossHp: 1200, clearGold: 80,
  };
}
