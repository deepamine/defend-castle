// 옛 저장 불러오기 확인: 이름을 바꾸기 전 빌드의 저장 모양(localStorage 'dc.save.v1')을 넣고 지금 코드가 읽고, 지도 숫자를 계산하고, 한 판을 도는지 본다.
// ENTRY=oldsave.ts node scripts/sim/run.mjs
// 87d3f57(첫 지도 빌드): v, stars, best, gold, ups, skills 만 있다. 22b10b2(블루버드 이름 직전): 지금과 같은 칸에 daily.tier 가 없다.
const OLD: Record<string, unknown> = {
  '87d3f57': { v: 1, stars: { 1: 3, 2: 2, 3: 1 }, best: { 1: 900, 2: 700, 3: 500 }, gold: 340, ups: { wall: 2, cap: 1 }, skills: ['t1', 'd1'] },
  '22b10b2': {
    v: 1, stars: Object.fromEntries(Array.from({ length: 22 }, (_, i) => [i + 1, 1 + (i % 3)])), best: { 1: 1200, 22: 9000 }, gold: 1820,
    ups: { wall: 4, cap: 3, capM: 1, arrow: 2, greedy: 1, 'hire.archer': 3, 'hire.pyro': 1, 'hire.frost': 2 }, skills: ['t1', 't2', 'd1', 'a1', 'a2'],
    hearts: { n: 3, t: Date.now() - 50 * 60_000 }, boosters: { hp: 1, ally: 2 }, powers: { meteor: 1 },
    login: { last: '2026-12-01', day: 9 }, missions: { day: '2026-12-01', ids: ['throw30', 'combo6', 'kill100'], prog: { throws: 12 }, claimed: [] },
    stats: { wins: 30, kills: 2100, throws: 800, combo: 14, bosses: 2, allies: 40, daily: 5, login: 9 }, ach: ['win1', 'boss1'],
    daily: { day: new Date().toISOString().slice(0, 10), best: 15000, plays: 2, total: 5 },
    ads: { day: '2026-12-01', used: { gold2: 1 }, finished: 3, lastInter: 0 },
  },
};
const key = process.env.OLD ?? '22b10b2';
const store: Record<string, string> = { 'dc.save.v1': JSON.stringify(OLD[key]), pack: 'chip', muted: '0' };
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => (store[k] = v), removeItem: (k: string) => delete store[k] };
const save = await import('../../src/save');
const meta = await import('../../src/meta');
const ST = await import('../../src/stages');
const { ALLIES } = await import('../../src/allies');
const { playStage, NORMAL } = await import('./bot');
const out: Record<string, unknown> = {
  top: save.topCleared(), current: save.currentStage(), stars: save.totalStars(), caps: save.towerCaps(), slots: save.slotTotal(),
  hired: ALLIES.map((a) => `${a.id}:${save.hired(a.id)}`).join(','), hearts: meta.hearts(), login: meta.loginCanClaim(),
  missions: meta.missions().map((m) => `${m.id}:${m.prog}/${m.goal}`).join(','), claimable: meta.claimableCount(),
  daily: meta.dailyToday(), tiers: ST.dailyTierScores(save.topCleared()),
};
const r = meta.dailyRecord(60000, save.topCleared());
out.dailyRecord = { tier: r.tier, gold: r.gold };
const st = ST.makeDaily(meta.daySeed(), meta.seeded(meta.daySeed()), save.topCleared());
const p = playStage(0, meta.seeded(1), NORMAL, st) as any;
out.dailyPlay = { win: p.win, score: p.score, err: p.error };
const s = playStage(save.currentStage(), meta.seeded(2), NORMAL) as any;
out.stagePlay = { n: save.currentStage(), win: s.win, err: s.error };
JSON.parse(store['dc.save.v1']);
console.log(key, JSON.stringify(out));
