import './fonts/fonts.css';
import './style.css';
import { Game, Phase, W, H, POWER_IDS, PowerId, StartOpts } from './game';
import { SHOP, TREE, ShopItem } from './shop';
import { ALLIES } from './allies';
import { STAGES, CHAPTERS, PER_CHAPTER, STAGE_COUNT, StageDef, makeDaily, dailyMod, dailyLevel, dailyTierScores, DAILY_TIERS } from './stages';
import * as meta from './meta';
import { onFonts } from './art';
onFonts(() => {
  const logo = document.querySelector<HTMLCanvasElement>('.logo-cv');
  if (logo) drawLogo(logo);
});
import * as ads from './ads';
import * as share from './share';
import type { ShareInfo } from './share';
import * as save from './save';
import { draw, resizeRender, setTheme, chapterArt, drawLogo } from './render';
import { play, unlockAudio, isMuted, setMuted, setMusic, setMusicAct, PACKS, getPack, setPack, isVibeOn, setVibe, buzz, getVol, setVol, type VolKey } from './audio';
import { initTutorial, startTutorial, tutorialEvent, tutorialPhase, resetTutorial } from './tutorial';
import { showStory } from './story';
import { t, fillStatic } from './content/texts';
import { icon } from './icons';
import { spriteUrl, SpriteName, battleReady, battleProgress, onBattleReady } from './sprites';

fillStatic();
document.querySelectorAll<HTMLElement>('[data-ic]').forEach((el) => (el.innerHTML = icon(el.dataset.ic!)));
document.getElementById('gear')!.innerHTML = icon('wrench');
const game = new Game();
// 주소에 ?debug 가 있으면 콘솔에서 game 을 만질 수 있다 (화면 확인용)
if (new URLSearchParams(location.search).has('debug')) (window as unknown as { game: Game }).game = game;
const root = document.getElementById('game')!;
const cv = document.getElementById('cv') as HTMLCanvasElement;
const ctx = cv.getContext('2d')!;
const overlay = document.getElementById('overlay')!;
const hud = document.getElementById('hud')!;
const $ = (id: string) => document.getElementById(id)!;
const hpFill = $('hpfill'), hpNum = $('hpnum'), stageEl = $('stage'), waveEl = $('wave'), scoreEl = $('score'), goldEl = $('gold'), goalEl = $('goals');
const modal = $('modal'), powersEl = $('powers'), toastEl = $('toast');

let viewScale = 1;

function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  viewScale = Math.min(vw / W, vh / H);
  root.style.transform = `scale(${viewScale})`;
  root.style.left = `${(vw - W * viewScale) / 2}px`;
  root.style.top = `${(vh - H * viewScale) / 2}px`;
  const scale = viewScale * Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * scale);
  cv.height = Math.round(H * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  resizeRender(scale);
}
window.addEventListener('resize', resize);
resize();

// ---- 입력: 포인터 이벤트로 터치와 마우스를 같이 받는다 ----
function toLogical(ev: PointerEvent) {
  const r = cv.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
}
cv.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  // 첫 손가락이 새로 닿았다면 다른 손가락은 떨어져 있어야 한다. 남은 잡기는 놓친 떼기 이벤트다
  if (ev.isPrimary) game.releaseAll();
  try {
    cv.setPointerCapture(ev.pointerId);
  } catch {
    // 합성 이벤트에서는 캡처가 안 될 수 있다
  }
  const p = toLogical(ev);
  game.pointerDown(ev.pointerId, p.x, p.y);
});
// 손가락이 게임 영역 밖(위아래 여백)으로 나가도 놓치지 않게 window에서 받는다
window.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  game.pointerMove(ev.pointerId, p.x, p.y);
});
const up = (ev: PointerEvent) => game.pointerUp(ev.pointerId);
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);
cv.addEventListener('lostpointercapture', up);
window.addEventListener('blur', () => game.releaseAll());
document.addEventListener('visibilitychange', () => game.releaseAll());
document.addEventListener('contextmenu', (ev) => ev.preventDefault());

// ---- 화면 ----
function button(label: string, onClick: () => void, cls = '') {
  const b = document.createElement('button');
  b.className = `btn ${cls}`.trim();
  b.innerHTML = label;
  b.addEventListener('click', onClick);
  return b;
}
// 별은 먹 도장 그림 (CSS). 글자는 화면 읽기용으로만
const starRow = (n: number, cls = '') => `<div class="stars ${cls}" role="img" aria-label="${t('common.starsOf', { n })}">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
// 별 목표 세 줄: 줄 긋은 표, 오른쪽 칸에 도장
const goalTable = (st: StageDef, ok: boolean[]) =>
  `<table class="goal-t">${goalTexts(st).map((g, i) => `<tr class="${ok[i] ? 'ok' : ''}"><td>${g}</td><td><i class="stamp"></i></td></tr>`).join('')}</table>`;
const fmt = (n: number) => n.toLocaleString('ko-KR');
// 창 오른쪽 위 닫기 (아래 닫기 버튼을 따로 두지 않는다)
const closeX = () => `<button class="x" type="button" aria-label="${t('common.close')}"></button>`;
const goalTexts = (st: StageDef) => [t('goals.survive'), t('goals.hp', { pct: Math.round(st.hpGoal * 100) }), t('goals.combo', { n: st.comboGoal })];
const kindsOf = (st: StageDef) => {
  const k = new Set<string>();
  for (const w of st.waves) for (const [id, f] of Object.entries(w.mix)) if (f) k.add(id);
  return [...k].map((id) => t(`enemies.${id}`)).concat(st.boss ? [t('enemies.giant')] : []).join(', ');
};

let toastT = 0;
function toast(msg: string) {
  toastEl.innerHTML = msg;
  toastEl.className = 'show';
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (toastEl.className = ''), 1800);
}

// 판 그림이 아직 덜 왔으면 작은 막대를 보여 주고, 다 오면 그때 시작한다
function whenArtReady(chapter: number, go: () => void) {
  if (battleReady(chapter)) return go();
  modal.innerHTML = `<div class="sheet loading"><p class="wordmark">${t('game.name')}</p><p class="sheet-title">${t('loading.title')}</p><div class="load-bar"><i></i></div></div>`;
  modal.className = 'open';
  const bar = modal.querySelector<HTMLElement>('.load-bar i')!;
  const tick = window.setInterval(() => (bar.style.width = `${Math.round(battleProgress() * 100)}%`), 100);
  bar.style.width = `${Math.round(battleProgress() * 100)}%`;
  onBattleReady(chapter, () => {
    window.clearInterval(tick);
    closeModal();
    go();
  });
}

// 하트가 있어야 시작한다 (앞쪽 스테이지는 공짜). 부스터는 고른 것만 쓴다
function startStage(n: number, boosters: string[] = []) {
  if (!meta.heartFree(n) && meta.hearts() <= 0) {
    openHearts();
    return;
  }
  if (!battleReady(STAGES[n - 1].chapter)) return whenArtReady(STAGES[n - 1].chapter, () => startStage(n, boosters));
  closeModal();
  const st = STAGES[n - 1];
  const o: StartOpts = {};
  for (const id of boosters) {
    if (!meta.useBooster(id)) continue;
    if (id === 'hp') o.hpBonus = 30;
    if (id === 'ally') o.allyStart = true;
    if (id === 'gold2') o.goldMul = 2;
  }
  setTheme(st.chapter);
  setMusicAct(st.chapter);
  game.startStage(st, o);
  // 처음 하는 사람: 1스테이지에서 로미, 아이다, 핀이 하나씩 알려 준다
  if (n === 1 && startTutorial()) game.ease = 0.5;
}
function startDaily() {
  // 일일 도전 막은 날짜 시드로 정해진다 (같은 시드면 같은 결과라 미리 한 번 만들어 본다)
  const ch = makeDaily(meta.daySeed(), meta.seeded(meta.daySeed()), save.topCleared()).chapter;
  if (!battleReady(ch)) return whenArtReady(ch, startDaily);
  closeModal();
  const seed = meta.daySeed();
  const rnd = meta.seeded(seed);
  const st = makeDaily(seed, rnd, save.topCleared());
  setTheme(st.chapter);
  setMusicAct(st.chapter);
  game.startStage(st, { rand: rnd });
}
const retry = () => (game.stage!.daily ? startDaily() : startStage(game.stage!.n));

function showOverlay(p: Phase) {
  overlay.innerHTML = '';
  overlay.className = '';
  overlay.style.backgroundImage = '';
  hud.classList.toggle('hidden', p === 'title' || p === 'map' || p === 'win' || p === 'over');
  powersEl.classList.toggle('hidden', p !== 'play');
  if (p === 'play') renderPowers();
  if (p === 'title') {
    overlay.className = 'top';
    overlay.innerHTML = `
      <h1 class="title">${t('title.logo')}<small>${t('title.tag')}</small></h1>
      <p class="sub">${t('title.howTo')}</p>`;
    // 깎은 돌 로고를 제목 글 대신 보여 준다 (제목 글은 화면 읽기용으로 남긴다)
    const logo = document.createElement('canvas');
    logo.className = 'logo-cv';
    drawLogo(logo);
    overlay.prepend(logo);
    // 제목 그림(세 아이가 나루를 내려다보는 장면)을 배경으로, 위쪽 빈 하늘에 로고
    overlay.classList.add('title-screen');
    overlay.style.backgroundImage = `url(${spriteUrl('screen-title')})`;
    overlay.append(button(save.totalStars() ? t('title.continue') : t('title.start'), () => game.toMap(), 'go'));
    const gear = button(icon('wrench'), openSettings, 'corner');
    gear.className = 'icon-btn corner';
    gear.setAttribute('aria-label', t('title.soundSettings'));
    overlay.append(gear);
  } else if (p === 'map') {
    renderMap();
    // 오늘 출석 보상이 남았으면 지도에 들어올 때 바로 보여 준다
    if (meta.loginCanClaim()) openLogin();
  } else if (p === 'pick') {
    overlay.className = 'dim';
    overlay.innerHTML = `<p class="title" style="font-size:36px">${t('cardPick.title', { wave: game.wave, total: game.waveCount })}</p><p class="sub">${t('cardPick.sub')}</p>`;
    const list = document.createElement('div');
    list.className = 'cards';
    for (const c of game.choices) {
      const b = document.createElement('button');
      b.className = 'card';
      const lv = game.lvl(c.id);
      const art = spriteUrl(`card-${c.id}`);
      b.innerHTML = `${art ? `<img class="card-art" src="${art}" alt="">` : `<div class="ic">${icon(c.icon)}</div>`}<b>${c.name}${lv ? ` <span class="lv">${t('cardPick.level', { n: lv + 1 })}</span>` : ''}</b><span>${c.desc}</span>`;
      b.addEventListener('click', () => game.chooseCard(c.id));
      list.append(b);
    }
    overlay.append(list);
  } else if (p === 'win') {
    renderWin();
  } else if (p === 'over') {
    renderOver();
  }
}

// 판 기록을 미션과 업적에 넘긴다
function bumpStats(win: boolean, stars: number) {
  const done = meta.bump({
    throws: game.throws, kills: game.kills, combo: game.maxCombo, allies: game.converts, powers: game.powersUsed,
    bosses: game.stage!.daily ? 0 : game.bossKills, wins: win && !game.stage!.daily ? 1 : 0, star3: stars === 3 && !game.stage!.daily ? 1 : 0,
    daily: game.stage!.daily ? 1 : 0,
  });
  return done > 0 ? `<p class="meta">${t('result.missionsDone', { n: done })}</p>` : '';
}

// 결과 화면을 떠날 때 전면 광고 차례면 먼저 보여 준다 (일일 도전은 세지 않는다)
const leave = (f: () => void) => async () => {
  const st = game.stage;
  if (st && !st.daily) await ads.stageFinished(st.n);
  f();
};
function row(...btns: HTMLElement[]) {
  const r = document.createElement('div');
  r.className = 'row';
  r.append(...btns);
  return r;
}
// 작은 정사각 아이콘 버튼: 아이콘 아래 짧은 숫자 한 줄 (결과 화면의 광고, 공유). 뜻은 aria-label 과 title 로
function iconButton(ic: string, caption: string, label: string, onClick: () => void) {
  const b = document.createElement('button');
  b.className = 'icon-btn cap';
  b.innerHTML = `${icon(ic)}${caption ? `<small>${caption}</small>` : ''}`;
  b.setAttribute('aria-label', label);
  b.title = label;
  b.addEventListener('click', onClick);
  return b;
}
// 공유 버튼: 오늘 공유 보상이 남았으면 +부품 숫자를 단다
const shareBtn = (info: () => ShareInfo) =>
  iconButton('share', share.shareRewardReady() ? `+${share.SHARE_GOLD}` : '', share.shareRewardReady() ? t('share.buttonReward', { g: share.SHARE_GOLD }).replace(/\[\[\w+\]\]\s?/g, '') : t('share.button').replace(/\[\[\w+\]\]\s?/g, ''), () => openShare(info()));

function renderDailyEnd(win: boolean) {
  save.addGold(game.gold);
  const rec = meta.dailyRecord(game.score, game.stage!.level ?? save.topCleared(), game.stage!.mod);
  const { best, isBest } = rec;
  const msg = bumpStats(win, 0);
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `<div class="result-card">
    <p class="res-title">${win ? t('daily.win') : t('daily.end')}</p>
    <div class="score-block"><small>${t('clear.scoreLabel')}</small><b class="bignum">${fmt(game.score)}</b>${isBest ? `<i class="seal">${t('clear.bestSeal')}</i>` : ''}</div>
    <p class="meta">${t('daily.result', { score: game.score, bestMark: isBest ? t('daily.bestMark') : '', best, combo: game.maxCombo, gold: game.gold })}</p>
    ${dailyLadder(rec.lines, Math.max(rec.tier, meta.dailyToday().tier ?? 0), game.score)}
    ${rec.gold ? `<p class="meta">${t('daily.tierGot', { g: rec.gold })}</p>` : ''}${msg}</div>`;
  overlay.append(button(t('daily.again'), startDaily, 'go'));
  overlay.append(row(
    shareBtn(() => ({ title: t('daily.shareTitle', { month: meta.dayKey().slice(5, 7), day: meta.dayKey().slice(8) }), sub: win ? t('daily.shareWin') : t('daily.shareWave', { wave: game.wave }), stars: null, score: game.score, combo: game.maxCombo, chapter: game.stage!.chapter })),
    button(t('common.map'), () => game.toMap(), 'small'),
  ));
}

// 아깝게 놓친 별 안내
function nearMiss(st: StageDef, goals: boolean[]) {
  const out: string[] = [];
  const max = game.maxHp(), need = Math.ceil(st.hpGoal * max - game.castleHp);
  if (!goals[1] && need <= max * 0.15) out.push(t('result.nearHp', { n: need }));
  if (!goals[2] && st.comboGoal - game.maxCombo <= 2) out.push(t('result.nearCombo', { n: st.comboGoal - game.maxCombo }));
  return out.length ? `<p class="near">${out.join('<br>')}</p>` : '';
}

// 장 정복 축하: 색종이
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  // 종이 조각: 종이색, 그늘, 먹, 주홍 하나
  const colors = ['#efe6d0', '#e2d6b8', '#26302a', '#efe6d0', '#d8482e'];
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.style.left = `${(i * 37) % 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${(i % 9) * 0.12}s`;
    p.style.animationDuration = `${1.8 + (i % 5) * 0.3}s`;
    box.append(p);
  }
  overlay.append(box);
}

function renderWin(afterStory = false) {
  const st = game.stage!;
  if (st.daily) return renderDailyEnd(true);
  // 막의 마지막 스테이지를 처음 깼으면 이야기 장면 먼저
  if (!afterStory && st.boss && !save.cleared(st.n)) return showStory(root, st.chapter, () => renderWin(true));
  const goals = game.starGoals();
  const stars = goals.filter(Boolean).length;
  const { prev, isBest } = save.recordStage(st.n, stars, game.score, game.gold);
  const msg = bumpStats(true, stars);
  overlay.className = 'dim result-screen';
  const chapterDone = st.boss && prev === 0;
  const next = st.n + 1;
  const opened = chapterDone && next <= STAGE_COUNT && save.unlocked(next) ? `<p class="unlock">${t('clear.unlocked', { chapter: CHAPTERS[st.chapter + 1].name })}</p>` : '';
  // 종이 한 장: 그림, 제목, 별 도장, 목표 표, 큰 숫자 하나(점수), 작은 줄
  overlay.innerHTML = `<div class="result-card">
    <img class="result-art" src="${spriteUrl('screen-victory')}" alt="">
    <p class="kicker">${t('stageSheet.title', { n: st.n })}</p>
    <p class="res-title ${chapterDone ? 'big-win' : ''}">${chapterDone ? t('clear.chapterHead', { n: st.chapter + 1 }) : t('clear.stageHead')}</p>${opened}
    ${starRow(stars, 'big fly')}
    ${goalTable(st, goals)}
    <div class="score-block"><small>${t('clear.scoreLabel')}</small><b class="bignum">${fmt(game.score)}</b>${isBest ? `<i class="seal">${t('clear.bestSeal')}</i>` : ''}</div>
    <p class="meta" id="goldLine">${t('clear.metaLine', { combo: game.maxCombo, gold: game.gold })}</p>
    ${nearMiss(st, goals)}${msg}</div>`;
  // 별이 하나씩 날아와 박힌다
  for (let i = 0; i < stars; i++) window.setTimeout(() => play('card'), 350 + i * 350);
  if (chapterDone) {
    confetti();
    window.setTimeout(() => play('win'), 300);
  }
  // 광고 보고 금화 2배: 이번 판에서 번 만큼 한 번 더
  if (game.gold > 0 && ads.rewardedLeft('gold2') > 0) {
    const b = iconButton('ad', `+${game.gold}`, t('clear.adGold', { gold: game.gold }).replace(/\[\[\w+\]\]\s?/g, ''), async () => {
      b.disabled = true;
      if (await ads.showRewarded('gold2')) {
        save.addGold(game.gold);
        document.getElementById('goldLine')!.innerHTML = t('clear.goldDoubled', { gold: game.gold * 2 });
        b.remove();
        play('clear');
      } else b.disabled = false;
    });
    // 광고 버튼은 주요 버튼 아래 줄 끝의 작은 아이콘 (꼬리표는 다시 하기, 지도 둘만)
    window.setTimeout(() => overlay.querySelector('.row')?.append(b));
  }
  const shareInfo = () => ({ title: chapterDone ? t('clear.shareChapter', { n: st.chapter + 1 }) : t('clear.shareStage', { n: st.n }), sub: t('clear.shareSub', { chapter: CHAPTERS[st.chapter].name, stage: st.name }), stars, score: game.score, combo: game.maxCombo, chapter: st.chapter });
  if (next > STAGE_COUNT) {
    overlay.querySelector('.result-card')!.insertAdjacentHTML('beforeend', `<p class="meta">${t('clear.allDone')}</p>`);
    overlay.append(button(t('common.toMap'), leave(() => game.toMap()), 'go'));
    overlay.append(row(button(`${icon('retry')} ${t('common.retry')}`, leave(retry), 'small'), shareBtn(shareInfo)));
  } else if (save.unlocked(next)) {
    overlay.append(button(t('clear.next', { n: next }), leave(() => startStage(next)), 'go pulse'));
    overlay.append(row(button(`${icon('retry')} ${t('common.retry')}`, leave(retry), 'small'), button(t('common.map'), leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  } else {
    overlay.querySelector('.result-card')!.insertAdjacentHTML('beforeend', `<p class="meta">${t('clear.nextLocked', { reason: save.lockReason(next) ?? '' })}</p>`);
    overlay.append(button(t('clear.replayForStars'), leave(retry), 'go'));
    overlay.append(row(button(t('common.map'), leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  }
}

function renderOver() {
  const st = game.stage!;
  // 부활 제안: 판마다 한 번, 일일 도전은 빼고
  if (!st.daily && !game.revived) {
    overlay.className = 'dim result-screen';
    overlay.innerHTML = `<div class="result-card">
      <p class="res-title">${t('revive.title')}</p>
      <p class="meta">${t('revive.sub')}</p>
      ${game.wave === game.waveCount ? `<p class="near">${t('revive.near', { n: game.remaining })}</p>` : ''}</div>`;
    const b = button(t('revive.ad'), async () => {
      b.disabled = true;
      if (await ads.showRewarded('revive')) game.revive();
      else b.disabled = false;
    }, 'go ad');
    overlay.append(b, row(button(t('revive.giveUp'), finishOver, 'small')));
    return;
  }
  finishOver();
}

function finishOver() {
  const st = game.stage!;
  if (st.daily) return renderDailyEnd(false);
  save.addGold(game.gold);
  const free = meta.heartFree(st.n);
  if (!free) meta.loseHeart();
  const msg = bumpStats(false, 0);
  const rem = game.remaining;
  const near = game.wave === game.waveCount && rem <= 8 ? `<p class="near">${t('over.near', { n: rem })}</p>` : '';
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `<div class="result-card">
    <img class="result-art" src="${spriteUrl('screen-defeat')}" alt="">
    <p class="kicker">${t('over.where', { stage: st.n, wave: game.wave, total: game.waveCount })}</p>
    <p class="res-title">${t('over.title')}</p>${near}
    <div class="score-block"><small>${t('clear.scoreLabel')}</small><b class="bignum">${fmt(game.score)}</b></div>
    <p class="meta">${t('over.metaLine', { combo: game.maxCombo, gold: game.gold })}<br>${free ? t('over.freeHeart') : t('over.lostHeart', { hearts: meta.hearts(), max: meta.HEART_MAX })}</p>${msg}</div>`;
  overlay.append(button(t('over.retry'), leave(retry), 'go'));
  const btns = [button(t('over.toShop'), leave(() => game.toMap()), 'small')];
  // 큰 콤보를 냈으면 진 판이어도 공유할 수 있다
  if (game.maxCombo >= 10) btns.push(shareBtn(() => ({ title: t('over.shareTitle', { n: game.maxCombo }), sub: t('over.shareSub', { n: st.n }), stars: null, score: game.score, combo: game.maxCombo, chapter: st.chapter })));
  overlay.append(row(...btns));
}

function openShare(info: ShareInfo) {
  const c = share.resultImage(info);
  const el = openSheet(`
    <p class="sheet-title">${t('share.title')}</p>
    <img class="share-img" alt="${t('share.imageAlt')}" src="${c.toDataURL('image/png')}">
    <p class="meta">${share.shareRewardReady() ? t('share.rewardReady', { g: share.SHARE_GOLD }) : t('share.rewardTaken')}</p>`);
  const msg = t('share.message', { title: info.title, stars: info.stars !== null ? ` ${'★'.repeat(info.stars)}` : '', score: info.score, combo: info.combo });
  el.append(button(t('share.now'), async () => {
    const r = await share.shareResult(c, msg);
    if (r === 'shared' || r === 'copied') {
      const g = share.claimShareReward();
      toast(`${r === 'copied' ? t('share.copied') : t('share.shared')}${g ? t('share.rewardGot', { g }) : ''}`);
      closeModal();
    } else if (r === 'failed') toast(t('share.failed'));
  }, 'go'));
}

// ---- 지도: 아래에서 위로 올라가는 길. 장마다 열 칸, 마지막 칸은 보스 ----
const ROW = 86;
// 막마다 지도 그림(map-c1~c3, 450x804로 보임)의 길을 따라 놓은 스테이지 자리. 아래 나루에서 위로, 열 번째가 보스
const MAP_PTS: [number, number][][] = [
  [[238, 650], [172, 592], [168, 532], [234, 470], [186, 416], [150, 372], [228, 322], [156, 262], [212, 205], [160, 118]],
  [[235, 700], [232, 628], [196, 560], [296, 512], [184, 455], [196, 386], [278, 344], [190, 290], [262, 200], [232, 140]],
  [[190, 690], [180, 610], [255, 548], [158, 480], [240, 425], [262, 362], [176, 318], [290, 262], [336, 192], [352, 112]],
];
const MAP_H = 804;
// 지난번 지도에서 열려 있던 마지막 칸 (새로 열린 칸을 알아보려고). 저장 파일과 따로 둔다
const SEEN_KEY = 'dc.mapSeen';
let seenBefore = -1;
function renderMap() {
  const fresh = !overlay.querySelector('.map-top');
  overlay.className = fresh ? 'mapview' : 'mapview still';
  const d = save.data();
  const cur = save.currentStage();
  let topOpen = 0;
  for (let n = 1; n <= STAGE_COUNT; n++) if (save.unlocked(n)) topOpen = n;
  if (fresh) {
    let seen = topOpen;
    try {
      const v = localStorage.getItem(SEEN_KEY);
      // 처음(옛 저장 포함)에는 지금 칸만 새 칸으로 보지 않고 넘어간다
      if (v !== null) seen = Number(v) || 0;
      localStorage.setItem(SEEN_KEY, String(topOpen));
    } catch {
      // 저장소를 못 쓰면 새 칸 표시만 빠진다
    }
    seenBefore = seen;
  }
  let html = '';
  for (let c = CHAPTERS.length - 1; c >= 0; c--) {
    const ch = CHAPTERS[c];
    const first = c * PER_CHAPTER + 1;
    let chStars = 0;
    for (let n = first; n < first + PER_CHAPTER; n++) chStars += d.stars[n] ?? 0;
    const locked = !save.unlocked(first) && !save.cleared(first);
    const pts: string[] = [];
    let nodes = '';
    for (let i = PER_CHAPTER - 1; i >= 0; i--) {
      const n = first + i;
      const st = STAGES[n - 1];
      const [x, y] = MAP_PTS[c][i];
      pts.push(`${x},${y}`);
      const open = save.unlocked(n);
      const isNew = open && !save.cleared(n) && seenBefore >= 0 && n > seenBefore;
      const cls = ['node-st', st.boss ? 'boss' : '', open ? 'open' : 'locked', n === cur ? 'cur' : '', save.cleared(n) ? 'done' : '', isNew ? 'fresh' : ''].join(' ');
      nodes += `<button class="${cls}" data-n="${n}"${isNew ? ` data-new="${t('map.newNode')}"` : ''} style="left:${x}px;top:${y}px" aria-label="${t('map.stageLabel', { n })}">
        <span class="num">${open && !st.boss ? n : ''}</span>${open && save.cleared(n) ? starRow(d.stars[n], 'xs') : ''}</button>`;
    }
    html += `<section class="chapter ch${c}">
      <div class="ch-head"><b>${t('map.chapter', { n: c + 1, name: ch.name })}</b><span>${locked ? t('map.chapterLocked', { need: ch.need }) : t('map.chapterStars', { have: chStars, max: PER_CHAPTER * 3 })}</span></div>
      <div class="path" style="height:${MAP_H}px">
        ${nodes}
      </div>
    </section>`;
  }
  overlay.innerHTML = `
    <div class="map-top">
      <div class="map-row">
        <span class="chip">${icon('star')}<b class="val">${save.totalStars()}/${STAGE_COUNT * 3}</b></span>
        <span class="chip gold">${icon('parts')}<b class="val">${d.gold}</b></span>
        <button class="chip heart" data-act="hearts">${icon('box')}<b class="val">${meta.hearts()}<small id="heartT"></small></b></button>
        <button class="icon-btn" data-act="gear" aria-label="${t('common.settings')}">${icon('wrench')}</button>
      </div>
      <div class="map-row quick">
        <button data-act="login"><span>${icon('gift')}</span>${t('map.login')}${meta.loginCanClaim() ? '<i class="dot"></i>' : ''}</button>
        <button data-act="missions"><span>${icon('clipboard')}</span>${t('map.missions')}${meta.missions().some((m) => m.done && !m.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="ach"><span>${icon('trophy')}</span>${t('map.achievements')}${meta.achievements().some((a) => a.done && !a.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="daily"><span>${icon('calendar')}</span>${t('map.daily')}${meta.dailyToday().plays ? '' : '<i class="dot"></i>'}</button>
      </div>
    </div>
    <div class="map-scroll">${html}</div>
    <div class="map-bottom">
      <button class="mb" data-act="shop"><span>${icon('shop')}</span>${t('map.shop')}</button>
      <button class="btn go" data-act="play">${t('map.play', { n: cur })}</button>
      <button class="mb" data-act="tree"><span>${icon('tree')}</span>${t('map.tree')}</button>
    </div>`;
  // 막마다 지도 그림 (위에서부터 3막, 2막, 1막 순서로 놓인다)
  overlay.querySelectorAll<HTMLElement>('.chapter .path').forEach((el, k) => {
    const c = CHAPTERS.length - 1 - k;
    el.style.backgroundImage = `url(${spriteUrl(`map-c${c + 1}` as SpriteName) || chapterArt(c)})`;
  });
  overlay.querySelectorAll<HTMLButtonElement>('.node-st').forEach((b) => b.addEventListener('click', () => openStage(Number(b.dataset.n))));
  overlay.querySelector('[data-act=gear]')!.addEventListener('click', openSettings);
  const on = (act: string, f: () => void) => overlay.querySelector(`[data-act=${act}]`)!.addEventListener('click', f);
  on('hearts', openHearts);
  on('login', openLogin);
  on('missions', () => openList('missions'));
  on('ach', () => openList('ach'));
  on('daily', openDaily);
  tickHearts();
  overlay.querySelector('[data-act=play]')!.addEventListener('click', () => openStage(cur));
  overlay.querySelector('[data-act=shop]')!.addEventListener('click', () => openShop('shop'));
  overlay.querySelector('[data-act=tree]')!.addEventListener('click', () => openShop('tree'));
  // 지금 스테이지가 화면 가운데 오게 스크롤
  const sc = overlay.querySelector<HTMLElement>('.map-scroll')!;
  const node = overlay.querySelector<HTMLElement>('.node-st.cur');
  if (node) {
    let y = 0;
    for (let el: HTMLElement | null = node; el && el !== sc; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
    sc.scrollTop = y - sc.clientHeight / 2;
  }
}

// 지도 위 하트 칩의 다음 하트까지 남은 시간
function tickHearts() {
  const el = document.getElementById('heartT');
  if (!el) return;
  const ms = meta.nextHeartMs();
  el.textContent = ms ? meta.mmss(ms) : t('map.heartsFull');
}
setInterval(tickHearts, 1000);

function openSheet(html: string, cls = '') {
  // 이미 열린 창을 다시 그릴 때(받기 뒤 목록 등)는 등장 움직임을 다시 하지 않는다
  if (modal.className === 'open') cls += ' no-in';
  modal.innerHTML = `<div class="sheet ${cls}">${closeX()}${html}</div>`;
  modal.className = 'open';
  modal.querySelector('.x')!.addEventListener('click', closeModal);
  return modal.querySelector<HTMLElement>('.sheet')!;
}

function openHearts() {
  const n = meta.hearts(), ms = meta.nextHeartMs();
  const el = openSheet(`
    <p class="sheet-title">${t('hearts.title')}</p>
    <p class="hearts-row">${icon('box').repeat(n)}${icon('box', 'off').repeat(meta.HEART_MAX - n)}</p>
    <p class="meta">${t('hearts.desc', { min: meta.HEART_MIN, free: meta.FREE_UNTIL })}</p>
    <p class="meta"><b>${ms ? t('hearts.next', { time: meta.mmss(ms) }) : t('hearts.full')}</b></p>`);
  const left = ads.rewardedLeft('hearts');
  if (n < meta.HEART_MAX && left > 0) {
    el.append(button(t('hearts.ad', { n: left }), async () => {
      if (await ads.showRewarded('hearts')) {
        meta.addHearts(meta.HEART_MAX);
        toast(t('hearts.filled'));
        if (game.phase === 'map') renderMap();
        openHearts();
      }
    }, 'go ad'));
  }
}

function openLogin() {
  const can = meta.loginCanClaim(), idx = meta.loginIndex();
  const cells = meta.LOGIN.map((r, i) => {
    const st = i < idx ? 'got' : i === idx && can ? 'today' : '';
    return `<div class="day ${st}"><small>${t('login.day', { n: i + 1 })}</small><span>${icon(r.icon)}</span><b>${r.label}</b></div>`;
  }).join('');
  const el = openSheet(`
    <p class="sheet-title">${t('login.title')}</p>
    <div class="days">${cells}</div>
    <p class="meta">${t('login.desc')}</p>`);
  if (can) {
    el.append(button(t('login.claim'), () => {
      const r = meta.claimLogin();
      if (r) toast(t('login.claimed', { icon: icon(r.icon), label: r.label }));
      play('clear');
      closeModal();
      renderMap();
    }, 'go'));
  }
}

function openList(kind: 'missions' | 'ach') {
  const rows = kind === 'missions' ? meta.missions().map((m) => ({ id: m.id, icon: 'clipboard', name: m.text, prog: m.prog, goal: m.goal, reward: m.reward, done: m.done, claimed: m.claimed }))
    : meta.achievements();
  const el = openSheet(`
    <p class="sheet-title">${kind === 'missions' ? t('missions.title') : t('achievements.title')}</p>
    ${kind === 'missions' ? `<p class="meta">${t('missions.desc')}</p>` : ''}
    <div class="list"></div>`);
  const list = el.querySelector('.list')!;
  for (const r of rows) {
    const b = document.createElement('button');
    b.className = `row-item ${r.claimed ? 'claimed' : r.done ? 'ready' : ''}`;
    b.disabled = !r.done || r.claimed;
    b.innerHTML = `<span class="ic">${icon(r.icon, kind === 'ach' ? 'badge' : '')}</span><span class="tx"><b>${r.name}</b>${'desc' in r ? `<small class="desc">${r.desc}</small>` : ''}<span class="prog"><span class="ruler"><i style="width:${Math.min(100, (r.prog / r.goal) * 100)}%"></i></span><em>${fmt(r.prog)}/${fmt(r.goal)}</em></span></span><span class="price">${r.claimed ? `<i class="stamp"></i>${t('missions.claimed')}` : `<span class="tagnum">${icon('parts')}${r.reward}</span>${r.done ? `<i class="seal">${t('login.claim')}</i>` : ''}`}</span>`;
    b.addEventListener('click', () => {
      if (kind === 'missions' ? meta.claimMission(r.id) : meta.claimAch(r.id)) {
        play('card');
        toast(`${icon('parts')} +${r.reward}`);
        renderMap();
        openList(kind);
      }
    });
    list.append(b);
  }
}

// 선단 습격 점수 사다리: 세 칸(갈매기, 등대, 흑조 깃털). 넘은 칸은 채우고, 칸마다 점수와 보상
function dailyLadder(lines: number[], tier: number, score?: number) {
  return `<div class="ladder">${DAILY_TIERS.map((tr, k) => `<span class="rung ${k < tier ? 'on' : ''} ${score !== undefined && score >= lines[k] ? 'now' : ''}"><b>${t(`daily.tiers.${tr.id}`)}</b><small>${t('daily.tierLine', { s: lines[k] })}</small><em>${k < tier ? t('daily.tierDone') : t('common.price', { g: tr.gold })}</em></span>`).join('')}</div>`;
}
function openDaily() {
  const D = meta.dailyToday();
  const mod = dailyMod(meta.daySeed());
  const level = dailyLevel(save.topCleared());
  const el = openSheet(`
    <p class="sheet-title">${t('daily.title')}</p>
    <p class="meta">${t('daily.desc', { mod: t(`daily.mods.${mod.id}.name`), modDesc: t(`daily.mods.${mod.id}.desc`) })}</p>
    <p class="meta">${t('daily.level', { n: level })}</p>
    ${dailyLadder(dailyTierScores(level, mod.id), D.tier ?? 0)}
    <p class="meta"><b>${t('daily.record', { best: D.best, plays: D.plays })}</b></p>`);
  el.append(button(t('daily.go'), startDaily, 'go'));
}

function openStage(n: number) {
  const st = STAGES[n - 1];
  const why = save.lockReason(n);
  const stars = save.data().stars[n] ?? 0;
  const best = save.data().best[n];
  // 머리: 작은 글 스테이지, 큰 숫자 하나, 막과 장소 이름, 별 도장. 아래로 목표 표, 한 줄 정보, 부스터, 시작
  const sheet = openSheet(`
      <div class="sheet-head"><b class="bignum">${n}</b><div><p class="kicker">${t(st.boss ? 'stageSheet.bossKicker' : 'stageSheet.kicker')}</p><p class="stage-name">${CHAPTERS[st.chapter].name}<br>${st.name}</p></div>${starRow(stars, 'mid')}</div>
      ${goalTable(st, [0, 1, 2].map((i) => i < stars))}
      <p class="meta">${t('stageSheet.waves', { n: st.waves.length })}${best ? t('stageSheet.best', { best: fmt(best) }) : ''}<br>${kindsOf(st)}</p>
      ${why ? `<p class="meta lock">${icon('lock')} ${why}</p>` : ''}`, 'stage-sheet');
  if (!why) {
    // 부스터: 누르면 켜고 끈다. 보유분이 먼저 쓰이고 없으면 금화로 산다
    const picked = new Set<string>();
    const box = document.createElement('div');
    box.className = 'boosters';
    const drawBoosters = () => {
      box.innerHTML = `<p class="bname dark">${t('stageSheet.boosters')}</p>`;
      let spend = 0;
      for (const id of picked) if (!meta.owned('boosters', id)) spend += meta.BOOSTERS.find((x) => x.id === id)!.price;
      for (const it of meta.BOOSTERS) {
        const own = meta.owned('boosters', it.id);
        const b = document.createElement('button');
        const on = picked.has(it.id);
        b.className = `boost ${on ? 'on' : ''}`;
        b.disabled = !on && !own && save.data().gold - spend < it.price;
        b.innerHTML = `<span class="ic">${icon(it.icon)}</span><b>${it.name}</b><small>${it.desc}</small><span class="price">${own ? t('stageSheet.owned', { n: own }) : `<span class="tagnum">${icon('parts')}${fmt(it.price)}</span>`}</span>`;
        b.addEventListener('click', () => {
          if (on) picked.delete(it.id);
          else picked.add(it.id);
          drawBoosters();
        });
        box.append(b);
      }
    };
    drawBoosters();
    sheet.append(box);
    if (ads.rewardedLeft('booster') > 0) {
      const ab = button(t('stageSheet.adBooster', { n: ads.rewardedLeft('booster') }), async () => {
        if (!(await ads.showRewarded('booster'))) return;
        const it = meta.BOOSTERS[Math.floor(Math.random() * meta.BOOSTERS.length)];
        meta.give('boosters', it.id);
        toast(t('stageSheet.boosterGot', { icon: icon(it.icon), name: it.name }));
        picked.add(it.id);
        drawBoosters();
        if (ads.rewardedLeft('booster') <= 0) ab.remove();
        else ab.innerHTML = t('stageSheet.adBooster', { n: ads.rewardedLeft('booster') });
      }, 'small ad');
      sheet.append(ab);
    }
    const free = meta.heartFree(n);
    if (!free && meta.hearts() <= 0) {
      sheet.insertAdjacentHTML('beforeend', `<p class="meta lock">${t('stageSheet.noHearts', { time: meta.mmss(meta.nextHeartMs()) })}</p>`);
    } else {
      sheet.append(button(free ? t('stageSheet.start') : t('stageSheet.startHearts', { n: meta.hearts() }), () => startStage(n, [...picked]), 'go'));
    }
  }
}

// ---- 판 안 파워업 버튼 ----
function renderPowers() {
  powersEl.innerHTML = '';
  for (const id of POWER_IDS) {
    const it = meta.POWERS.find((p) => p.id === id)!;
    const left = game.powerFree[id] + meta.owned('powers', id);
    const b = document.createElement('button');
    b.className = 'pw';
    b.disabled = left <= 0;
    b.setAttribute('aria-label', it.name);
    b.innerHTML = `${icon(it.icon)}<i>${left}</i>`;
    b.addEventListener('click', () => usePower(id));
    powersEl.append(b);
  }
}
function usePower(id: PowerId) {
  const free = game.powerFree[id] > 0;
  if (!free && !meta.spendPower(id)) return;
  if (game.usePower(id, !free)) {
    renderPowers();
    // 쓸 때 그림을 잠깐 크게 보여 준다
    const url = spriteUrl(`power-${id}`);
    if (url) {
      const f = document.createElement('div');
      f.className = 'power-flash';
      f.innerHTML = `<img src="${url}" alt=""><b>${meta.POWERS.find((p) => p.id === id)!.name}</b>`;
      root.append(f);
      window.setTimeout(() => f.remove(), 1100);
    }
  }
}

// ---- 상점과 기술 트리 (지도에서만) ----
type ShopTab = 'shop' | 'army' | 'tree';
let shopTab: ShopTab = 'shop';
let shopEnter = false;
function openShop(tab: ShopTab) {
  shopTab = tab;
  shopEnter = true;
  overlay.className = 'dim scroll';
  renderShop();
}
function renderShop() {
  const gold = save.data().gold;
  overlay.innerHTML = `
    <div class="shop${shopEnter ? '' : ' no-in'}">
      <div class="shop-head"><b class="h">${t('shop.title')}</b><span class="purse"><small>${t('shop.purse')}</small><b class="bignum">${fmt(gold)}</b></span></div>
      <p class="hint">${t('shop.hint')}</p>
      <div class="tabs">
        <button data-tab="shop" class="${shopTab === 'shop' ? 'on' : ''}">${t('shop.tabShop')}</button>
        <button data-tab="army" class="${shopTab === 'army' ? 'on' : ''}">${t('shop.tabArmy')}</button>
        <button data-tab="tree" class="${shopTab === 'tree' ? 'on' : ''}">${t('shop.tabTree')}</button>
      </div>
      <div class="pane"></div>
    </div>`;
  shopEnter = false;
  overlay.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      shopTab = b.dataset.tab as ShopTab;
      renderShop();
    }),
  );
  const pane = overlay.querySelector('.pane')!;
  // 단계는 펀치 구멍 줄(●●○○○○), 값은 꼬리표. 다 산 것은 도장
  const pips = (lv: number, max: number) => `<span class="pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span>`;
  const item = (ic: string, name: string, desc: string, state: string, cost: number | null, buy: () => boolean, lv = 0, max = 0) => {
    const b = document.createElement('button');
    b.className = `item ${cost === null ? 'maxed' : ''}`;
    b.disabled = cost === null || cost > gold;
    b.innerHTML = `<span class="ic">${icon(ic)}</span><span class="tx"><b>${name}</b><small>${desc}</small><small class="st">${max ? pips(lv, max) : ''}${state}</small></span><span class="price">${cost === null ? `<i class="stamp"></i>${t('shop.maxed')}` : `<span class="tagnum">${icon('parts')}${fmt(cost)}</span>`}</span>`;
    b.addEventListener('click', () => {
      if (buy()) {
        play('card');
        renderShop();
      }
    });
    pane.append(b);
  };
  const shopItem = (it: ShopItem) => {
    const lv = save.upg(it.id), caps = save.towerCaps();
    const state =
      it.id === 'cap' ? t('shop.capLevel', { n: caps.side, lv, max: it.max }) : it.id === 'capM' ? t('shop.capMLevel', { n: caps.mid, lv, max: it.max }) : t('shop.level', { lv, max: it.max });
    item(it.icon, it.name, it.desc, state, save.shopCost(it.id), () => save.buy(it.id), lv, it.max);
  };
  if (shopTab === 'shop') {
    pane.className = 'pane items';
    for (const it of SHOP) if (!it.army) shopItem(it);
  } else if (shopTab === 'army') {
    // 병사: 고용한 병사는 모든 스테이지를 탑 위에서 시작한다. 탑 자리보다 많으면 남는 병사는 못 나온다
    pane.className = 'pane items';
    const slots = save.slotTotal(), n = save.hiredTotal();
    const note = document.createElement('p');
    note.className = 'hint army-note';
    note.innerHTML = t(n > slots ? 'shop.armyOver' : 'shop.armySlots', { n, slots });
    pane.append(note);
    for (const it of SHOP) if (it.army) shopItem(it);
    for (const d of ALLIES) {
      const lv = save.hired(d.id);
      item(d.icon, d.name, d.desc, t('shop.hired', { lv, max: d.max }), save.hireCost(d.id), () => save.hire(d.id), lv, d.max);
    }
  } else {
    pane.className = 'pane tree';
    for (const br of TREE) {
      const col = document.createElement('div');
      col.className = 'branch';
      col.style.setProperty('--c', br.color);
      col.innerHTML = `<p class="bname">${br.name}</p>`;
      for (const n of br.nodes) {
        const st = save.skillState(n.id);
        const b = document.createElement('button');
        b.className = `node ${st}`;
        b.disabled = st !== 'next' || n.cost > gold;
        b.innerHTML = `<span class="ic">${icon(n.icon)}</span><b>${n.name}</b><small>${n.desc}</small><span class="price">${st === 'owned' ? `<i class="stamp"></i>${t('tree.learned')}` : `<span class="tagnum">${icon('parts')}${fmt(n.cost)}</span>`}</span>`;
        b.addEventListener('click', () => {
          if (save.learn(n.id)) {
            play('convert');
            renderShop();
          }
        });
        col.append(b);
      }
      pane.append(col);
    }
  }
  overlay.querySelector('.shop')!.append(button(t('common.toMap'), () => showOverlay('map'), 'go'));
}

// ---- 설정 (소리 스타일, 음소거). 창이 열려 있는 동안 게임을 멈춘다 ----
let modalOpen = false;
function openSettings() {
  const packs = PACKS.map(
    (p) => `<button class="pack ${getPack() === p.id ? 'on' : ''}" data-pack="${p.id}"><b>${p.name}</b><small>${p.desc}</small></button>`,
  ).join('');
  const again = modal.className === 'open' ? ' no-in' : '';
  modal.innerHTML = `
    <div class="sheet settings${again}">${closeX()}
      <p class="sheet-title">${t('settings.title')}</p>
      <div class="mixer">${(['master', 'music', 'fx'] as VolKey[])
        .map((k) => `<label><span>${t('settings.vol.' + k)}</span><input type="range" min="0" max="100" step="5" value="${Math.round(getVol(k) * 100)}" data-vol="${k}"></label>`)
        .join('')}</div>
      <div class="packs">${packs}</div>
      <div class="toggles">
        <button class="pack" data-mute><b>${isMuted() ? t('settings.soundOff') : t('settings.soundOn')}</b><small>${t('settings.tapToToggle')}</small></button>
        <button class="pack" data-vibe><b>${isVibeOn() ? t('settings.vibeOn') : t('settings.vibeOff')}</b><small>${t('settings.tapToToggle')}</small></button>
      </div>
      <button class="pack" data-tut><b>${t('settings.tutorial')}</b><small>${t('settings.tutorialSub')}</small></button>
    </div>`;
  modal.className = 'open';
  modal.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((b) =>
    b.addEventListener('click', () => {
      setPack(b.dataset.pack as Parameters<typeof setPack>[0]);
      openSettings();
    }),
  );
  modal.querySelectorAll<HTMLInputElement>('[data-vol]').forEach((inp) => {
    const k = inp.dataset.vol as VolKey;
    inp.addEventListener('input', () => setVol(k, Number(inp.value) / 100));
    // 손을 떼면 바뀐 크기로 짧게 들려준다
    inp.addEventListener('change', () => (k === 'fx' || k === 'master' ? play('hit', 3) : undefined));
  });
  modal.querySelector('[data-mute]')!.addEventListener('click', () => {
    setMuted(!isMuted());
    syncMute();
    openSettings();
  });
  modal.querySelector('[data-vibe]')!.addEventListener('click', () => {
    setVibe(!isVibeOn());
    if (isVibeOn()) buzz(15);
    openSettings();
  });
  modal.querySelector('[data-tut]')!.addEventListener('click', () => {
    resetTutorial();
    closeModal();
    // 지도나 제목 화면이면 바로 1스테이지로, 판 중이면 다음 1스테이지에서
    if (game.phase === 'map' || game.phase === 'title') startStage(1);
    else toast(t('settings.tutorialLater'));
  });
  modal.querySelector('.x')!.addEventListener('click', closeModal);
}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
function closeModal() {
  // 닫힘: 창 내용을 바로 비우고(다음 창이 곧바로 열려도 안전), 같은 모양의 그림자 판을 잠깐 가라앉힌다
  if (modal.className === 'open' && modal.firstElementChild && !reduceMotion.matches) {
    document.getElementById('modal-ghost')?.remove();
    const ghost = document.createElement('div');
    ghost.id = 'modal-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.innerHTML = modal.innerHTML;
    root.append(ghost);
    window.setTimeout(() => ghost.remove(), 160);
  }
  modal.className = '';
  modal.innerHTML = '';
}
// 창이 열려 있으면 첫 스테이지 안내 말풍선을 숨긴다 (말풍선이 창 위로 올라오지 않게)
new MutationObserver(() => {
  modalOpen = modal.className === 'open';
  document.getElementById('tut')?.classList.toggle('covered', modalOpen);
}).observe(modal, { attributes: true });
$('gear').addEventListener('click', openSettings);

game.onPhase = (p) => {
  setMusic(p === 'play' || p === 'pick');
  if (p === 'pick') play('clear');
  else if (p === 'over' || p === 'win') play(p);
  showOverlay(p);
  tutorialPhase(p);
};
game.sfx = (n, v, tag) => play(n, v, tag);
// 세게 떨어지면 짧게 떨린다 (설정에서 끌 수 있다). 안내 단계도 같은 이벤트로 넘어간다
game.onEvent = (ev) => {
  if (ev === 'land') buzz(15);
  tutorialEvent(ev);
};
initTutorial({ root, powers: powersEl, canPower: () => game.powerFree.freeze + meta.owned('powers', 'freeze') > 0 });

document.addEventListener('touchstart', () => {}, { passive: true });
// 첫 터치에서 소리를 켠다 (모바일 자동 재생 규칙)
for (const ev of ['pointerdown', 'touchend', 'click']) document.addEventListener(ev, unlockAudio, { capture: true, passive: true });

const muteBtn = $('mute');
const syncMute = () => {
  muteBtn.innerHTML = icon(isMuted() ? 'mute' : 'sound');
  muteBtn.setAttribute('aria-label', isMuted() ? t('settings.turnOn') : t('settings.turnOff'));
};
muteBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  syncMute();
});
syncMute();
showOverlay('title');

// HUD는 값이 바뀔 때만 고친다
const last = { hp: -1, stage: -1, wave: -1, score: -1, gold: -1, goals: '' };
function updateHud() {
  const hp = Math.ceil(game.castleHp);
  if (hp * 1000 + game.maxHp() !== last.hp) {
    last.hp = hp * 1000 + game.maxHp();
    hpFill.style.width = `${Math.min(100, (hp / game.maxHp()) * 100)}%`;
    hpFill.classList.toggle('low', hp <= 30);
    hpNum.textContent = String(hp);
  }
  const st = game.stage;
  if (!st) return;
  // 선단 습격은 스테이지 번호 대신 그날 바다 이름 (오늘 밀물 날)
  const stKey = st.daily ? -2 : st.n;
  if (stKey !== last.stage) {
    last.stage = stKey;
    stageEl.textContent = st.daily ? t(`daily.mods.${st.mod}.name`) : String(st.n);
    stageEl.previousElementSibling!.innerHTML = t(st.daily ? 'daily.hudLabel' : 'play.hudStage');
  }
  const wv = game.wave * 100 + game.waveCount;
  if (wv !== last.wave) {
    last.wave = wv;
    waveEl.textContent = `${game.wave}/${game.waveCount}`;
  }
  if (game.score !== last.score) scoreEl.textContent = String((last.score = game.score));
  if (game.gold !== last.gold) goldEl.textContent = String((last.gold = game.gold));
  // 별 목표: 체력과 콤보를 지금 값으로 보여 준다
  const g = game.starGoals();
  const txt = `<span class="${g[1] ? 'ok' : 'no'}">${t('play.goalHp', { pct: Math.round(st.hpGoal * 100) })}</span><span class="${g[2] ? 'ok' : ''}">${t('play.goalCombo', { now: Math.min(game.maxCombo, st.comboGoal), goal: st.comboGoal })}</span>`;
  if (txt !== last.goals) goalEl.innerHTML = last.goals = txt;
}

let prev = performance.now();
// 휴대폰을 눕히면 세워 달라는 판이 덮는다 (style.css #rotate). 그동안 판을 멈춘다
const sideways = window.matchMedia('(orientation: landscape) and (max-height: 560px)');
function frame(now: number) {
  if (!modalOpen && !sideways.matches) game.update((now - prev) / 1000);
  prev = now;
  // 지도는 화면을 다 덮으니 판을 그리지 않는다
  if (game.phase !== 'map') draw(ctx, game, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window as object, { __game: game, __save: save, __meta: meta, __start: startStage, __daily: startDaily, __shop: openShop, __overlay: showOverlay, __stage: openStage, __settings: openSettings, __list: openList, __login: openLogin, __hearts: openHearts, __dailySheet: openDaily, __story: (c: number) => showStory(root, c, () => {}) });
