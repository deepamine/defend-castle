// 다시 오게 하는 장치: 하트, 부스터, 파워업, 7일 출석, 일일 미션, 업적, 일일 도전 기록.
// 저장은 save.ts의 같은 키. 시각은 기기 시계 기준(서버 없음).

import { data, save, totalStars } from './save';

const MIN = 60_000;
export const dayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const daySeed = (k = dayKey()) => Number(k.replace(/-/g, ''));

// 시드 난수 (mulberry32)
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 하트: 최대 5, 20분에 1개. 1~5스테이지와 일일 도전은 하트 없이 하고 져도 줄지 않는다 ----
export const HEART_MAX = 5, HEART_MIN = 20, FREE_UNTIL = 5;
export const heartFree = (n: number) => n <= FREE_UNTIL;
function syncHearts() {
  const h = data().hearts, per = HEART_MIN * MIN, t = Date.now();
  if (h.n >= HEART_MAX) {
    h.t = t;
    return;
  }
  const k = Math.floor((t - h.t) / per);
  if (k > 0) {
    h.n = Math.min(HEART_MAX, h.n + k);
    h.t = h.n >= HEART_MAX ? t : h.t + k * per;
    save();
  }
}
export function hearts() {
  syncHearts();
  return data().hearts.n;
}
export function nextHeartMs() {
  syncHearts();
  const h = data().hearts;
  return h.n >= HEART_MAX ? 0 : Math.max(0, h.t + HEART_MIN * MIN - Date.now());
}
export function loseHeart() {
  syncHearts();
  const h = data().hearts;
  if (h.n >= HEART_MAX) h.t = Date.now();
  h.n = Math.max(0, h.n - 1);
  save();
}
export function addHearts(k: number) {
  syncHearts();
  data().hearts.n = Math.min(HEART_MAX, data().hearts.n + k);
  save();
}
export const mmss = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

// ---- 시작 전 부스터 (보유분을 쓰거나 금화로 산다) ----
export interface Item { id: string; icon: string; name: string; desc: string; price: number }
export const BOOSTERS: Item[] = [
  { id: 'hp', icon: '🧱', name: '튼튼한 성', desc: '최대 체력 +30으로 시작', price: 60 },
  { id: 'ally', icon: '🏹', name: '선발 궁수', desc: '양쪽 탑에 궁수 1명씩 두고 시작', price: 90 },
  { id: 'gold2', icon: '💰', name: '금화 2배', desc: '이번 스테이지에서 버는 금화 2배', price: 120 },
];
// ---- 판 안 파워업: 스테이지마다 하나씩 공짜, 보유분은 더 쓸 수 있다 ----
export const POWERS: Item[] = [
  { id: 'meteor', icon: '☄️', name: '운석', desc: '적이 가장 많은 곳에 운석', price: 0 },
  { id: 'freeze', icon: '❄️', name: '얼음', desc: '걷는 적이 5초 동안 얼어붙음', price: 0 },
  { id: 'slow', icon: '🐢', name: '느린 시간', desc: '6초 동안 시간이 느려짐', price: 0 },
];
export const owned = (kind: 'boosters' | 'powers', id: string) => data()[kind][id] ?? 0;
export function give(kind: 'boosters' | 'powers', id: string, k = 1) {
  data()[kind][id] = owned(kind, id) + k;
  save();
}
// 부스터 하나를 쓴다. 보유분이 없으면 금화로 산다. 성공하면 true
export function useBooster(id: string) {
  const d = data();
  if (owned('boosters', id) > 0) d.boosters[id]--;
  else {
    const it = BOOSTERS.find((b) => b.id === id)!;
    if (d.gold < it.price) return false;
    d.gold -= it.price;
  }
  save();
  return true;
}
export function spendPower(id: string) {
  if (owned('powers', id) <= 0) return false;
  data().powers[id]--;
  save();
  return true;
}

// ---- 7일 출석: 하루에 한 번, 날을 건너뛰어도 이어진다. 7일째 뒤에는 1일째로 돈다 ----
export interface Reward { icon: string; label: string; give: () => void }
const gold = (g: number) => () => {
  data().gold += g;
  save();
};
export const LOGIN: Reward[] = [
  { icon: '💰', label: '금화 50', give: gold(50) },
  { icon: '🧱', label: '튼튼한 성 1', give: () => give('boosters', 'hp') },
  { icon: '💰', label: '금화 100', give: gold(100) },
  { icon: '☄️', label: '운석 2', give: () => give('powers', 'meteor', 2) },
  { icon: '💰', label: '금화 2배 1', give: () => give('boosters', 'gold2') },
  { icon: '❄️', label: '얼음 2', give: () => give('powers', 'freeze', 2) },
  { icon: '👑', label: '금화 300, 하트 가득', give: () => (gold(300)(), addHearts(HEART_MAX)) },
];
export const loginCanClaim = () => data().login.last !== dayKey();
export const loginIndex = () => data().login.day % LOGIN.length; // 오늘 받을(또는 받은 다음) 칸
export function claimLogin() {
  if (!loginCanClaim()) return null;
  const L = data().login;
  const r = LOGIN[L.day % LOGIN.length];
  r.give();
  L.day++;
  L.last = dayKey();
  bump({ login: 1 });
  return r;
}

// ---- 일일 미션: 날마다 셋, 날짜로 골라 모두 같은 미션 ----
export interface Mission { id: string; text: string; stat: string; goal: number; reward: number; max?: boolean }
const MISSION_POOL: Mission[] = [
  { id: 'throw30', text: '적 30번 던지기', stat: 'throws', goal: 30, reward: 40 },
  { id: 'throw80', text: '적 80번 던지기', stat: 'throws', goal: 80, reward: 70 },
  { id: 'combo10', text: '10 콤보 달성', stat: 'combo', goal: 10, reward: 60, max: true },
  { id: 'combo6', text: '6 콤보 달성', stat: 'combo', goal: 6, reward: 40, max: true },
  { id: 'star3', text: '별 3개로 스테이지 깨기', stat: 'star3', goal: 1, reward: 60 },
  { id: 'kill100', text: '적 100명 처치', stat: 'kills', goal: 100, reward: 50 },
  { id: 'win2', text: '스테이지 2번 깨기', stat: 'wins', goal: 2, reward: 50 },
  { id: 'power2', text: '파워업 2번 쓰기', stat: 'powers', goal: 2, reward: 40 },
  { id: 'ally5', text: '아군 5명 합류시키기', stat: 'allies', goal: 5, reward: 50 },
  { id: 'daily1', text: '일일 도전 한 판', stat: 'daily', goal: 1, reward: 40 },
];
function missionsToday() {
  const M = data().missions, d = dayKey();
  if (M.day !== d) {
    const rnd = seeded(daySeed(d) * 7 + 1);
    const pool = MISSION_POOL.slice();
    const ids: string[] = [];
    while (ids.length < 3) {
      const m = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      if (!ids.some((id) => MISSION_POOL.find((x) => x.id === id)!.stat === m.stat)) ids.push(m.id);
    }
    data().missions = { day: d, ids, prog: {}, claimed: [] };
    save();
  }
  return data().missions;
}
export function missions() {
  const M = missionsToday();
  return M.ids.map((id) => {
    const m = MISSION_POOL.find((x) => x.id === id)!;
    const prog = Math.min(m.goal, M.prog[m.stat] ?? 0);
    return { ...m, prog, done: prog >= m.goal, claimed: M.claimed.includes(id) };
  });
}
export function claimMission(id: string) {
  const m = missions().find((x) => x.id === id);
  if (!m || !m.done || m.claimed) return false;
  data().missions.claimed.push(id);
  data().gold += m.reward;
  save();
  return true;
}

// ---- 업적 ----
export interface Ach { id: string; icon: string; name: string; stat: string; goal: number; reward: number }
export const ACHIEVEMENTS: Ach[] = [
  { id: 'win1', icon: '🏁', name: '첫 승리', stat: 'wins', goal: 1, reward: 30 },
  { id: 'win25', icon: '🎖️', name: '스테이지 25번 승리', stat: 'wins', goal: 25, reward: 150 },
  { id: 'stars30', icon: '⭐', name: '별 30개', stat: 'stars', goal: 30, reward: 150 },
  { id: 'stars60', icon: '🌟', name: '별 60개', stat: 'stars', goal: 60, reward: 300 },
  { id: 'stars90', icon: '💫', name: '별 90개 모두', stat: 'stars', goal: 90, reward: 600 },
  { id: 'boss1', icon: '👹', name: '첫 거인 처치', stat: 'bosses', goal: 1, reward: 100 },
  { id: 'boss3', icon: '👑', name: '거인 셋 모두 처치', stat: 'bosses', goal: 3, reward: 300 },
  { id: 'combo15', icon: '🔥', name: '15 콤보', stat: 'combo', goal: 15, reward: 150 },
  { id: 'kill500', icon: '⚔️', name: '적 500명 처치', stat: 'kills', goal: 500, reward: 100 },
  { id: 'kill3000', icon: '🗡️', name: '적 3000명 처치', stat: 'kills', goal: 3000, reward: 300 },
  { id: 'ally50', icon: '🏹', name: '아군 50명 합류', stat: 'allies', goal: 50, reward: 120 },
  { id: 'throw1000', icon: '💪', name: '1000번 던지기', stat: 'throws', goal: 1000, reward: 150 },
  { id: 'daily7', icon: '📅', name: '일일 도전 7번', stat: 'daily', goal: 7, reward: 150 },
  { id: 'login7', icon: '🎁', name: '출석 7일', stat: 'login', goal: 7, reward: 100 },
];
const statOf = (stat: string) => (stat === 'stars' ? totalStars() : data().stats[stat] ?? 0);
export function achievements() {
  return ACHIEVEMENTS.map((a) => {
    const prog = Math.min(a.goal, statOf(a.stat));
    return { ...a, prog, done: prog >= a.goal, claimed: data().ach.includes(a.id) };
  });
}
export function claimAch(id: string) {
  const a = achievements().find((x) => x.id === id);
  if (!a || !a.done || a.claimed) return false;
  data().ach.push(id);
  data().gold += a.reward;
  save();
  return true;
}

// 판이 끝날 때 기록을 더한다. combo는 최댓값, 나머지는 합. 새로 끝난 미션 수를 돌려준다
export function bump(ev: Record<string, number>) {
  const before = missions().filter((m) => m.done).length;
  const S = data().stats, P = missionsToday().prog;
  for (const [k, v] of Object.entries(ev)) {
    if (!v) continue;
    if (k === 'combo') {
      S[k] = Math.max(S[k] ?? 0, v);
      P[k] = Math.max(P[k] ?? 0, v);
    } else {
      S[k] = (S[k] ?? 0) + v;
      P[k] = (P[k] ?? 0) + v;
    }
  }
  save();
  return missions().filter((m) => m.done).length - before;
}

export const claimableCount = () =>
  missions().filter((m) => m.done && !m.claimed).length + achievements().filter((a) => a.done && !a.claimed).length;

// ---- 일일 도전 기록 ----
export function dailyRecord(score: number) {
  const D = data().daily, d = dayKey();
  if (D.day !== d) Object.assign(D, { day: d, best: 0, plays: 0 });
  D.plays++;
  D.total++;
  const isBest = score > D.best;
  if (isBest) D.best = score;
  save();
  return { best: D.best, isBest };
}
export const dailyToday = () => (data().daily.day === dayKey() ? data().daily : { best: 0, plays: 0 });
