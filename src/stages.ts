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
  // 4스테이지부터는 성 위 아군이 강해진 만큼 적이 더 많고 촘촘하고, 중갑병 몫이 조금 크다
  const early = n < 4;
  if (!early) {
    const add = Math.min(mix.basic ?? 0, 0.05 + 0.03 * d);
    mix = { ...mix, basic: (mix.basic ?? 0) - add, heavy: (mix.heavy ?? 0) + add };
  }
  const dense = early ? 1 : 1.3 + 0.2 * d;
  const count = boss ? 3 : 2 + (i >= 3 ? 1 : 0) + (i >= 7 ? 1 : 0);
  const waves: WaveDef[] = [];
  for (let w = 0; w < count; w++) {
    waves.push({
      count: Math.round((9 + 26 * d) * (1 + 0.2 * w) * (th.count ?? 1) * dense),
      interval: Math.max(0.32, (1.4 - 0.95 * d) * (1 - 0.06 * w) * (th.interval ?? 1) * (early ? 1 : 0.88)),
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
      count: Math.round((16 + 6 * w) * (th.count ?? 1) * 1.3),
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
