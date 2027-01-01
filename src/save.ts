// 진행 저장: localStorage 키 하나. 저장이 막혀도 메모리로 계속 돈다.
// 소리 설정(muted, pack)은 audio.ts가 따로 저장한다.

import { STAGES, CHAPTERS, PER_CHAPTER } from './stages';
import { SHOP, TREE } from './shop';
import { t } from './content/texts';

const KEY = 'dc.save.v1';

export interface SaveData {
  v: 1;
  supply: number;
  stars: Record<number, number>; // 스테이지 번호 -> 별
  best: Record<number, number>; // 최고 점수
  gold: number;
  ups: Record<string, number>; // 상점 단계
  skills: string[]; // 기술 트리
  hearts: { n: number; t: number }; // t: 마지막으로 하트가 찬 시각
  boosters: Record<string, number>; // 시작 전 부스터 보유 수
  powers: Record<string, number>; // 판 안 파워업 추가 사용 수
  login: { last: string; day: number }; // day: 지금까지 받은 출석 보상 수
  missions: { day: string; ids: string[]; prog: Record<string, number>; claimed: string[] };
  stats: Record<string, number>; // 누적 기록 (업적)
  ach: string[]; // 보상 받은 업적
  daily: { day: string; best: number; plays: number; total: number };
  ads?: { day: string; used: Record<string, number>; finished: number; lastInter: number }; // ads.ts
  shareDay?: string; // 공유 보상을 받은 날
}

function fresh(): SaveData {
  return {
    v: 1, supply: 0, stars: {}, best: {}, gold: 0, ups: {}, skills: [],
    hearts: { n: 5, t: Date.now() }, boosters: {}, powers: {},
    login: { last: '', day: 0 },
    missions: { day: '', ids: [], prog: {}, claimed: [] },
    stats: {}, ach: [],
    daily: { day: '', best: 0, plays: 0, total: 0 },
  };
}

let S: SaveData;
try {
  const raw = localStorage.getItem(KEY);
  const old = raw ? JSON.parse(raw) : {};
  S = Object.assign(fresh(), old);
  if (old.supply == null) S.supply = Object.values(S.stars).filter(n => n > 0).length * 3;
} catch {
  S = fresh();
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
  } catch {
    // 사생활 보호 모드 등. 이번 실행 동안만 유지된다
  }
}

export const data = () => S;

export function totalStars() {
  return Object.values(S.stars).reduce((a, b) => a + b, 0);
}
export const cleared = (n: number) => (S.stars[n] ?? 0) > 0;

// 앞 스테이지를 깼고, 장의 첫 스테이지라면 그 장에 필요한 별을 모았을 때 열린다
export function lockReason(n: number): string | null {
  if (n === 1) return null;
  if (!cleared(n - 1)) return t('lock.needPrev');
  const ch = CHAPTERS[STAGES[n - 1].chapter];
  if ((n - 1) % PER_CHAPTER === 0 && totalStars() < ch.need) return t('lock.needStars', { need: ch.need, have: totalStars() });
  return null;
}
export const unlocked = (n: number) => lockReason(n) === null;

// 지도에서 바로 시작할 스테이지: 열린 것 중 아직 안 깬 첫 스테이지, 다 깼으면 마지막
export function currentStage() {
  for (const s of STAGES) if (!cleared(s.n)) return unlocked(s.n) ? s.n : Math.max(1, s.n - 1);
  return STAGES.length;
}

export function recordStage(n: number, stars: number, score: number, gold: number) {
  const prev = S.stars[n] ?? 0;
  S.supply += prev ? 1 : 3;
  if (stars > prev) S.stars[n] = stars;
  S.best[n] = Math.max(S.best[n] ?? 0, score);
  S.gold += gold;
  save();
  return { prev, isBest: score > 0 && S.best[n] === score };
}
export function addGold(g: number) {
  S.gold += g;
  save();
}

// ---- 상점과 기술 트리 (지도에서만 산다) ----
export const upg = (id: string) => S.ups[id] ?? 0;
export const sk = (id: string) => S.skills.includes(id);

export function shopCost(id: string) {
  const it = SHOP.find((i) => i.id === id)!;
  const lv = upg(id);
  if (it.max && lv >= it.max) return null;
  return it.cost(lv);
}
export function buy(id: string) {
  const c = shopCost(id);
  if (c === null || c > S.gold) return false;
  S.gold -= c;
  S.ups[id] = upg(id) + 1;
  save();
  return true;
}
// 가지 안에서 아직 안 배운 첫 칸만 배울 수 있다
export function skillState(id: string): 'owned' | 'next' | 'locked' {
  if (sk(id)) return 'owned';
  for (const b of TREE) {
    const i = b.nodes.findIndex((n) => n.id === id);
    if (i >= 0) return i === 0 || sk(b.nodes[i - 1].id) ? 'next' : 'locked';
  }
  return 'locked';
}
export function learn(id: string) {
  if (skillState(id) !== 'next') return false;
  const node = TREE.flatMap((b) => b.nodes).find((n) => n.id === id)!;
  if (node.cost > S.gold) return false;
  S.gold -= node.cost;
  S.skills.push(id);
  save();
  return true;
}

// 출전 전 공통 보급. 금화로 산 힘과 증축도 같은 단계에 반영한다.
export const training = ['bow', 'magic', 'gun', 'cap', 'bounce', 'collision', 'repairKit'] as const;
export type Training = typeof training[number];
export function rank(id: Training) {
  return id === 'collision' && sk('t2') ? 1 : upg(id);
}
export const trainingMax = { bow: 5, magic: 5, gun: 5, cap: 5, bounce: 3, collision: 1, repairKit: 1 };
export function trainingCost(id: Training) {
  const lv = rank(id);
  if (lv >= trainingMax[id]) return null;
  if (id === 'repairKit') return 1;
  if (id === 'collision') return 3;
  return 2 + lv;
}
export function train(id: Training) {
  const cost = trainingCost(id);
  if (cost === null || cost > S.supply) return false;
  S.supply -= cost;
  S.ups[id] = rank(id) + 1;
  save();
  return true;
}
