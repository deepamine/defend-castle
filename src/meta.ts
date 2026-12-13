// 다시 오게 하는 장치: 하트, 부스터, 파워업, 7일 출석, 일일 미션, 업적, 일일 도전 기록.
// 저장은 save.ts의 같은 키. 시각은 기기 시계 기준(서버 없음).

import { data, save, totalStars } from './save';
import { t } from './content/texts';
import { DAILY_TIERS, dailyTierScores } from './stages';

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
  { id: 'hp', icon: 'booster-hp', name: t('boosters.hp.name'), desc: t('boosters.hp.desc'), price: 60 },
  { id: 'ally', icon: 'booster-ally', name: t('boosters.ally.name'), desc: t('boosters.ally.desc'), price: 90 },
  { id: 'gold2', icon: 'booster-gold2', name: t('boosters.gold2.name'), desc: t('boosters.gold2.desc'), price: 120 },
];
// ---- 판 안 파워업: 스테이지마다 하나씩 공짜, 보유분은 더 쓸 수 있다 ----
export const POWERS: Item[] = [
  { id: 'meteor', icon: 'power-meteor', name: t('powers.meteor.name'), desc: t('powers.meteor.desc'), price: 0 },
  { id: 'freeze', icon: 'power-freeze', name: t('powers.freeze.name'), desc: t('powers.freeze.desc'), price: 0 },
  { id: 'slow', icon: 'power-slow', name: t('powers.slow.name'), desc: t('powers.slow.desc'), price: 0 },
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
  { icon: 'reward-nuts', label: t('login.rewards.day1'), give: gold(50) },
  { icon: 'reward-gate', label: t('login.rewards.day2'), give: () => give('boosters', 'hp') },
  { icon: 'reward-sack', label: t('login.rewards.day3'), give: gold(100) },
  { icon: 'fx-crate', label: t('login.rewards.day4'), give: () => give('powers', 'meteor', 2) },
  { icon: 'reward-gears', label: t('login.rewards.day5'), give: () => give('boosters', 'gold2') },
  { icon: 'badge-7', label: t('login.rewards.day6'), give: () => give('powers', 'freeze', 2) },
  { icon: 'reward-gift', label: t('login.rewards.day7'), give: () => (gold(300)(), addHearts(HEART_MAX)) },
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
  { id: 'throw30', text: t('missions.list.throw30.text'), stat: 'throws', goal: 30, reward: 40 },
  { id: 'throw80', text: t('missions.list.throw80.text'), stat: 'throws', goal: 80, reward: 70 },
  { id: 'combo10', text: t('missions.list.combo10.text'), stat: 'combo', goal: 10, reward: 60, max: true },
  { id: 'combo6', text: t('missions.list.combo6.text'), stat: 'combo', goal: 6, reward: 40, max: true },
  { id: 'star3', text: t('missions.list.star3.text'), stat: 'star3', goal: 1, reward: 60 },
  { id: 'kill100', text: t('missions.list.kill100.text'), stat: 'kills', goal: 100, reward: 50 },
  { id: 'win2', text: t('missions.list.win2.text'), stat: 'wins', goal: 2, reward: 50 },
  { id: 'power2', text: t('missions.list.power2.text'), stat: 'powers', goal: 2, reward: 40 },
  { id: 'ally5', text: t('missions.list.ally5.text'), stat: 'allies', goal: 5, reward: 50 },
  { id: 'daily1', text: t('missions.list.daily1.text'), stat: 'daily', goal: 1, reward: 40 },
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
// 배지 그림 (art/bluebird-paint/bright/ui/badges.png): 1 장갑, 2 흑조 깃털, 3 도시락, 4 파란 대문, 5 돌계단, 6 공구와 부품,
// 7 숨 참는 핀(콤보를 숨 한 번에 잇기), 8 아이다의 파란 귀, 9 등대, 10 지원선 둥근 창(지금은 안 씀), 11 별, 12 남산. 같은 그림은 같은 기록의 단계에만 다시 쓴다
export interface Ach { id: string; icon: string; name: string; desc: string; stat: string; goal: number; reward: number }
export const ACHIEVEMENTS: Ach[] = [
  { id: 'win1', icon: 'badge-4', name: t('achievements.list.win1.name'), desc: t('achievements.list.win1.desc'), stat: 'wins', goal: 1, reward: 30 },
  { id: 'win25', icon: 'badge-5', name: t('achievements.list.win25.name'), desc: t('achievements.list.win25.desc'), stat: 'wins', goal: 25, reward: 150 },
  { id: 'stars30', icon: 'badge-11', name: t('achievements.list.stars30.name'), desc: t('achievements.list.stars30.desc'), stat: 'stars', goal: 30, reward: 150 },
  { id: 'stars60', icon: 'badge-11', name: t('achievements.list.stars60.name'), desc: t('achievements.list.stars60.desc'), stat: 'stars', goal: 60, reward: 300 },
  { id: 'stars90', icon: 'badge-11', name: t('achievements.list.stars90.name'), desc: t('achievements.list.stars90.desc'), stat: 'stars', goal: 90, reward: 600 },
  { id: 'boss1', icon: 'badge-2', name: t('achievements.list.boss1.name'), desc: t('achievements.list.boss1.desc'), stat: 'bosses', goal: 1, reward: 100 },
  { id: 'boss3', icon: 'badge-12', name: t('achievements.list.boss3.name'), desc: t('achievements.list.boss3.desc'), stat: 'bosses', goal: 3, reward: 300 },
  { id: 'combo15', icon: 'badge-7', name: t('achievements.list.combo15.name'), desc: t('achievements.list.combo15.desc'), stat: 'combo', goal: 15, reward: 150 },
  { id: 'kill500', icon: 'badge-6', name: t('achievements.list.kill500.name'), desc: t('achievements.list.kill500.desc'), stat: 'kills', goal: 500, reward: 100 },
  { id: 'kill3000', icon: 'badge-6', name: t('achievements.list.kill3000.name'), desc: t('achievements.list.kill3000.desc'), stat: 'kills', goal: 3000, reward: 300 },
  { id: 'ally50', icon: 'badge-8', name: t('achievements.list.ally50.name'), desc: t('achievements.list.ally50.desc'), stat: 'allies', goal: 50, reward: 120 },
  { id: 'throw1000', icon: 'badge-1', name: t('achievements.list.throw1000.name'), desc: t('achievements.list.throw1000.desc'), stat: 'throws', goal: 1000, reward: 150 },
  { id: 'daily7', icon: 'badge-9', name: t('achievements.list.daily7.name'), desc: t('achievements.list.daily7.desc'), stat: 'daily', goal: 7, reward: 150 },
  { id: 'login7', icon: 'badge-3', name: t('achievements.list.login7.name'), desc: t('achievements.list.login7.desc'), stat: 'login', goal: 7, reward: 100 },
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
// tier: 오늘 넘은 점수 사다리 칸 수. 칸을 처음 넘을 때마다 부품을 준다 (같은 날 다시 넘어도 또 주지 않는다)
export function dailyRecord(score: number, level: number, modId?: string) {
  const D = data().daily, d = dayKey();
  if (D.day !== d) Object.assign(D, { day: d, best: 0, plays: 0, tier: 0 });
  D.plays++;
  D.total++;
  const isBest = score > D.best;
  if (isBest) D.best = score;
  const lines = dailyTierScores(level, modId);
  const reached = lines.filter((v) => score >= v).length;
  let gold = 0;
  const from = D.tier ?? 0;
  for (let k = from; k < reached; k++) gold += DAILY_TIERS[k].gold;
  if (reached > from) D.tier = reached;
  data().gold += gold;
  save();
  return { best: D.best, isBest, tier: reached, newTiers: Math.max(0, reached - from), gold, lines };
}
export const dailyToday = () => (data().daily.day === dayKey() ? data().daily : { best: 0, plays: 0, tier: 0 });
