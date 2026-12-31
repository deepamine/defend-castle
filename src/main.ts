import './style.css';
import { Game, Phase, W, H, POWER_IDS, PowerId, StartOpts } from './game';
import { SHOP, TREE } from './shop';
import { STAGES, CHAPTERS, PER_CHAPTER, STAGE_COUNT, StageDef, makeDaily } from './stages';
import * as meta from './meta';
import { onFonts, fontVer, carve, DISP, GOLD } from './art';
onFonts(() => {
  const logo = document.querySelector<HTMLCanvasElement>('.logo-cv');
  if (logo) drawLogo(logo);
});
import * as ads from './ads';
import * as share from './share';
import type { ShareInfo } from './share';
import * as save from './save';
import { draw, resizeRender, setTheme, chapterArt, drawLogo } from './render';
import { separateFeedback, vibrationEnabled, setVibration, play, unlockAudio, isMuted, setMuted, PACKS, getPack, setPack } from './audio';
import { t, fillStatic } from './content/texts';

fillStatic();
const game = new Game();
const tutorial = import.meta.env.DEV && new URLSearchParams(location.search).get('tutorial') === '1'
  ? createTutorial() : undefined;

function createTutorial() {
  const seen = new Set<string>();
  let step = 0, reminder = -1, hint = '';
  function reset() {
    step = 0;
    reminder = -1;
    hint = '';
  }
  function once(key: string) {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }
  function update() {
    if (modalOpen || game.phase !== 'play') return;
    if (game.stage?.n === 3 && once('rush')) return toast('돌진병을 잡아요!');
    if (game.stage?.n === 1 && !game.stage.daily) {
      if (game.time < 30) {
        const live = game.enemies.filter(e => e.state !== 'dead');
        if (!live.length) return;
        const held = live.some(e => e.held);
        const flying = live.filter(e => !e.held && e.flight?.armed);
        const bounced = flying.some(e => e.flight!.base > 0);
        const next = Math.max(step, bounced ? 4 : flying.length ? 3 : held ? 2 : 1);
        const slot = Math.floor(game.time / 5);
        if (step < 4 && (next > step || slot > reminder)) {
          step = next;
          reminder = slot;
          if (bounced) hint = '연속 성공!';
          else if (held) hint = '위로 쓸고 떼세요.';
          else if (flying.length) hint = flying.some(e => e.rag && e.rag.center().y < -sky)
            ? '내려오는 적을 톡!' : '뜬 적을 톡 누르세요.';
          else hint = step === 1 ? '적을 꾹 누르세요.' : '다시 위로 던지세요.';
          toast(hint);
        }
        return;
      }
      if (hint && toastEl.textContent === hint) toastEl.className = '';
      hint = '';
    }
    if (toastEl.className || game.enemies.some(e => e.held)) return;
    if (save.rank('collision') && once('collision')) return toast('다른 적에게 던지세요.');
    if (game.time > 6 && (['L', 'M', 'R'] as const).some(k => game.allies[k] < game.cap(k)) && once('tower'))
      toast('성에 놓아 보세요.');
  }
  return { once, update, reset };
}
if (import.meta.env.DEV) {
  const params = new URLSearchParams(location.search);
  const extra = params.get('extraReach');
  const rule = params.get('regrab');
  if (rule === 'recent' || rule === 'distance') game.regrab = rule;
  if (extra === '0' || extra === '12' || extra === '24') game.extraReach = Number(extra) as 0 | 12 | 24;
}
const root = document.getElementById('game')!;
const cv = document.getElementById('cv') as HTMLCanvasElement;
const ctx = cv.getContext('2d')!;
const overlay = document.getElementById('overlay')!;
const hud = document.getElementById('hud')!;
const $ = (id: string) => document.getElementById(id)!;
const hpFill = $('hpfill'), hpNum = $('hpnum'), stageEl = $('stage'), waveEl = $('wave'), scoreEl = $('score'), goldEl = $('gold'), goalEl = $('goals');
const modal = $('modal'), powersEl = $('powers'), toastEl = $('toast');

let viewScale = 1, sky = 0;
let landscape = window.innerWidth > window.innerHeight;

function resize() {
  const vv = window.visualViewport;
  const vw = vv?.width ?? window.innerWidth, vh = vv?.height ?? window.innerHeight;
  // 회전 전 좌표와 회전 후 좌표를 하나의 던지기로 계산하지 않는다.
  if (landscape !== (vw > vh)) {
    game.releaseAll();
    landscape = vw > vh;
  }
  viewScale = Math.min(vw / W, vh / H);
  root.style.transform = `scale(${viewScale})`;
  root.style.left = `${(vw - W * viewScale) / 2}px`;
  // 세로로 긴 화면은 땅을 아래에 맞추고 남는 공간까지 하늘을 그린다.
  sky = Math.max(0, vh / viewScale - H);
  root.style.top = '0';
  root.style.height = cv.style.height = `${H + sky}px`;
  const scale = viewScale * Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * scale);
  cv.height = Math.round((H + sky) * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, sky * scale);
  resizeRender(scale, sky);
}
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
resize();

// ---- 입력: 포인터 이벤트로 터치와 마우스를 같이 받는다 ----
function toLogical(ev: PointerEvent) {
  const r = cv.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * (H + sky) - sky };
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
  game.pointerDown(ev.pointerId, p.x, p.y, ev.pointerType === 'touch', -sky, viewScale);
});
// 손가락이 게임 영역 밖(위아래 여백)으로 나가도 놓치지 않게 window에서 받는다
window.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  game.pointerMove(ev.pointerId, p.x, p.y);
});
const up = (ev: PointerEvent) => game.pointerUp(ev.pointerId);
window.addEventListener('pointerup', up);
const cancelGrab = (ev: PointerEvent) => game.pointerCancel(ev.pointerId);
window.addEventListener('pointercancel', cancelGrab);
cv.addEventListener('lostpointercapture', cancelGrab);
window.addEventListener('blur', () => game.releaseAll());
document.addEventListener('visibilitychange', () => game.releaseAll());
document.addEventListener('contextmenu', (ev) => ev.preventDefault());

// ---- 화면 ----
function button(label: string, onClick: () => void, cls = '') {
  const b = document.createElement('button');
  b.className = `btn ${cls}`.trim();
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
const starRow = (n: number, cls = '') => `<div class="stars ${cls}">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</div>`;
const goalTexts = (st: StageDef) => [t('goals.survive'), t('goals.hp', { pct: Math.round(st.hpGoal * 100) }), t('goals.combo', { n: st.comboGoal })];
const kindsOf = (st: StageDef) => {
  const k = new Set<string>();
  for (const w of st.waves) for (const [id, f] of Object.entries(w.mix)) if (f) k.add(id);
  return [...k].map((id) => t(`enemies.${id}`)).concat(st.boss ? [t('enemies.giant')] : []).join(', ');
};

// 안내가 20px 위에서 내려오는 동안에도 목표를 가리지 않는다.
new ResizeObserver(() => {
  toastEl.style.setProperty('--hud-bottom', (hud.offsetHeight + 28) + 'px');
}).observe(hud);

let toastT = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.className = 'show';
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (toastEl.className = ''), 1800);
}

function wallet(initial: number, left: number, gold: boolean) {
  const unit = (amount: number) => gold ? t('common.price', { g: amount }) : t('supply.cost', { cost: amount });
  return `<div class="wallet ${gold ? 'coins' : ''}" aria-live="polite">
    <span>${t('supply.initial')}<b>${unit(initial)}</b></span>
    <span>${t('supply.spent')}<b>${initial > left ? "−" : ""}${unit(initial - left)}</b></span>
    <span>${t('supply.left')}<b>${unit(left)}</b></span>
    <i style="--spent:${initial ? 100 * (initial-left) / initial : 0}%"></i></div>`;
}

function upgrade(icon: string, name: string, lv: number, max: number, effect: string, price: string) {
  const bars = Array.from({length:max}, (_, i) => `<i class="${i < lv ? 'filled' : ''}"></i>`).join('');
  return `<span class="ic">${icon}</span><span class="tx"><b>${name} <em>${lv}/${max}</em></b>
    <small>${effect}</small></span><span class="price">${price}<span class="levels">${bars}</span></span>`;
}

function prepare(n: number, boosters: string[], initial = save.data().supply) {
  const d = save.data();
  const icons = { bow:'🏹', magic:'🔮', gun:'💣', cap:'🏰', bounce:'💪', collision:'💥', repairKit:'🔧' };
  const el = sheet(`<p class="sheet-title">📦 ${t('supply.title', { n, points: d.supply })}</p>
    ${wallet(initial, d.supply, false)}`);
  el.classList.add('supply');
  if (tutorial && d.supply >= 2 && save.trainingCost('bow') === 2 && tutorial.once('bow'))
    el.querySelector('.sheet-title')!.append(' 궁수 훈련은 2점!');
  const effect = (id: save.Training, lv: number) => {
    const seats = 1 + save.upg('cap');
    const count = Math.min(lv, seats + (id === 'magic' && save.sk('a4') ? 1 : 0));
    switch (id) {
      case 'bow': return t('supply.bowStat', { count, power: 100 + 15 * lv });
      case 'magic': return t('supply.magicStat', { count, power: (30 + 6 * lv) * (save.sk('a4') ? 1.5 : 1) });
      case 'gun': return t('supply.gunStat', { count, power: 36 + 8 * lv });
      case 'cap': return t('supply.seats', { count: lv + 1 });
      case 'bounce': return String(205 + lv * 41);
      case 'collision': return lv ? t('supply.active') : t('supply.locked');
      case 'repairKit': return lv ? '+40' : '0';
    }
  };
  for (const id of save.training) {
    const cost = save.trainingCost(id), lv = save.rank(id);
    const b = document.createElement('button');
    b.className = 'item';
    b.disabled = cost === null || cost > d.supply;
    const next = cost === null ? '' : ' → ' + effect(id, lv + 1);
    const name = t('supply.' + id).split('/')[0].trim();
    b.innerHTML = upgrade(icons[id], name, lv, save.trainingMax[id], effect(id, lv) + next,
      cost === null ? t('shop.maxed') : t('supply.cost', { cost }));
    b.onclick = () => { if (save.train(id)) prepare(n, boosters, initial); };
    el.append(b);
  }
  const notes = save.training.map(id => t('supply.' + id)).filter(text => text.includes('/'));
  el.insertAdjacentHTML('beforeend', `<details><summary>${t('supply.details')}</summary>${t('supply.hint')}<br>${notes.join('<br>')}<br>${t('supply.unlocked')}</details>`);
  el.append(button(t('supply.go', { points: d.supply }), () => startStage(n, boosters, true), 'go'));
}

function startStage(n: number, boosters: string[] = [], ready = false) {
  if (!meta.heartFree(n) && meta.hearts() <= 0) {
    openHearts();
    return;
  }
  if (!ready && save.data().supply > 0) return prepare(n, boosters);
  closeModal();
  const st = STAGES[n - 1];
  const o: StartOpts = {};
  if (save.upg('repairKit')) {
    o.repairKit = true;
    save.data().ups.repairKit = 0;
    save.save();
  }
  for (const id of boosters) {
    if (!meta.useBooster(id)) continue;
    if (id === 'hp') o.hpBonus = 30;
    if (id === 'ally') o.allyStart = true;
    if (id === 'gold2') o.goldMul = 2;
  }
  setTheme(st.chapter, st.n);
  tutorial?.reset();
  game.startStage(st, o);
}
function startDaily() {
  closeModal();
  const seed = meta.daySeed();
  const rnd = meta.seeded(seed);
  const st = makeDaily(seed, rnd);
  setTheme(st.chapter);
  game.startStage(st, { rand: rnd });
}
const retry = () => (game.stage!.daily ? startDaily() : startStage(game.stage!.n));

function showOverlay(p: Phase) {
  overlay.innerHTML = '';
  overlay.className = '';
  hud.classList.toggle('hidden', p === 'title' || p === 'map' || p === 'win' || p === 'over');
  powersEl.classList.toggle('hidden', p !== 'play');
  if (p === 'play') { toastEl.className = ''; renderPowers(); }
  if (p === 'title') {
    overlay.className = 'top';
    overlay.innerHTML = `
      <h1 class="title">${t('title.logo')}<small>${t('title.tag')}</small></h1>
      <p class="sub">${t('title.howTo')}</p>`;
    if (tutorial) {
      overlay.innerHTML = `<h1 class="title">집어던져! 성주</h1>
        <p class="sub">위로 던지세요.<br>뜬 적을 톡 누르세요.</p>`;
      overlay.append(button(save.totalStars() ? '이어하기' : '시작하기', () => game.toMap()));
    } else {
      // 깎은 돌 로고를 제목 글 대신 보여 준다 (제목 글은 화면 읽기용으로 남긴다)
      const logo = document.createElement('canvas');
      logo.className = 'logo-cv';
      // 배경을 먼저 그린다. 그 사이 글꼴이 준비되면 onFonts가 그린 로고를 그대로 쓴다.
      logo.width = 700;
      logo.height = 360;
      overlay.prepend(logo);
      const version = fontVer;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (logo.isConnected && version === fontVer) drawLogo(logo);
      }));
      overlay.append(button(save.totalStars() ? t('title.continue') : t('title.start'), () => game.toMap()));
    }
    overlay.append(button(t('title.soundSettings'), openSettings, 'small'));
  } else if (p === 'map') {
    renderMap();
    // 오늘 출석 보상이 남았으면 지도에 들어올 때 바로 보여 준다
    if (meta.loginCanClaim()) openLogin();
  } else if (p === 'pick') {
    overlay.className = 'dim';
    overlay.innerHTML = `<p class="title" style="font-size:36px">${t('cardPick.title', { wave: game.wave, total: game.waveCount })}</p><p class="sub">${t('cardPick.sub')}</p>`;
    const list = document.createElement('div');
    if (tutorial?.once('pick')) overlay.querySelector('.sub')!.textContent = '한 장 고르세요.';
    list.className = 'cards';
    for (const c of game.choices) {
      const b = document.createElement('button');
      b.className = 'card';
      const lv = game.lvl(c.id);
      b.innerHTML = `<div class="ic">${c.icon}</div><div><b>${c.name}${lv ? ` <span class="lv">${t('cardPick.level', { n: lv + 1 })}</span>` : ''}</b><span>${c.desc}</span></div>`;
      b.addEventListener('click', () => game.chooseCard(c.id));
      list.append(b);
    }
    overlay.append(list);
  } else if (p === 'win') {
    renderWin();
    if (tutorial?.once('win')) toast('성벽 강화해요!');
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
  return done > 0 ? `<p class="sub">${t('result.missionsDone', { n: done })}</p>` : '';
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
// 공유 버튼: 오늘 공유 보상이 남았으면 표시
const shareBtn = (info: () => ShareInfo) =>
  button(share.shareRewardReady() ? t('share.buttonReward', { g: share.SHARE_GOLD }) : t('share.button'), () => openShare(info()), 'small');

function renderDailyEnd(win: boolean) {
  save.addGold(game.gold);
  const { best, isBest } = meta.dailyRecord(game.score);
  const msg = bumpStats(win, 0);
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `
    <p class="title" style="font-size:40px">${win ? t('daily.win') : t('daily.end')}</p>
    <p class="result">${t('daily.result', { score: game.score, bestMark: isBest ? t('daily.bestMark') : '', best, combo: game.maxCombo, gold: game.gold })}</p>${msg}`;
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
  return out.length ? `<p class="near">😣 ${out.join('<br>😣 ')}</p>` : '';
}

// 장 정복 축하: 색종이
function confetti() {
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#ffd23f', '#ff6b6b', '#54a0ff', '#9dff8a', '#e2b8ff'];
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

function renderWin() {
  const st = game.stage!;
  if (st.daily) return renderDailyEnd(true);
  const goals = game.starGoals();
  const stars = goals.filter(Boolean).length;
  const { prev, isBest } = save.recordStage(st.n, stars, game.score, game.gold);
  const msg = bumpStats(true, stars);
  overlay.className = 'dim result-screen';
  const chapterDone = st.boss && prev === 0;
  const next = st.n + 1;
  const opened = chapterDone && next <= STAGE_COUNT && save.unlocked(next) ? `<p class="unlock">${t('clear.unlocked', { chapter: CHAPTERS[st.chapter + 1].name })}</p>` : '';
  overlay.innerHTML = `
    <p class="title ${chapterDone ? 'big-win' : ''}" style="font-size:40px">${chapterDone ? t('clear.chapterTitle', { n: st.chapter + 1 }) : t('clear.stageTitle', { n: st.n })}</p>${opened}
    ${starRow(stars, 'big fly')}
    <ul class="goals">${goalTexts(st).map((t, i) => `<li class="${goals[i] ? 'ok' : ''}">${goals[i] ? '✅' : '❌'} ${t}</li>`).join('')}</ul>
    ${nearMiss(st, goals)}
    <p class="result">${t('clear.result', { score: game.score, bestMark: isBest ? t('clear.bestMark') : '', combo: game.maxCombo })}<br><span id="goldLine">${t('clear.gold', { gold: game.gold })}</span>  ${t('supply.earned', { points: prev ? 1 : 3 })}</p>${msg}`;
  const heading = overlay.querySelector<HTMLElement>('.title')!;
  const label = heading.textContent!;
  const stone = carve(label, { font: `44px ${DISP}`, size: 44, S: 2, fill: GOLD, bevel: 2, chip: 5, moss: 0.25 });
  stone.c.setAttribute('aria-label', label);
  stone.c.style.cssText = 'display:block;width:100%;max-width:400px;height:auto';
  heading.replaceChildren(stone.c);
  // 별이 하나씩 날아와 박힌다
  for (let i = 0; i < stars; i++) window.setTimeout(() => play('card'), 350 + i * 350);
  if (chapterDone) {
    confetti();
    window.setTimeout(() => play('win'), 300);
  }
  // 광고 보고 금화 2배: 이번 판에서 번 만큼 한 번 더
  if (game.gold > 0 && ads.rewardedLeft('gold2') > 0) {
    const b = button(t('clear.adGold', { gold: game.gold }), async () => {
      b.disabled = true;
      if (await ads.showRewarded('gold2')) {
        save.addGold(game.gold);
        document.getElementById('goldLine')!.textContent = t('clear.goldDoubled', { gold: game.gold * 2 });
        b.remove();
        play('clear');
      } else b.disabled = false;
    }, 'small ad');
    overlay.append(b);
  }
  const shareInfo = () => ({ title: chapterDone ? t('clear.shareChapter', { n: st.chapter + 1 }) : t('clear.shareStage', { n: st.n }), sub: t('clear.shareSub', { chapter: CHAPTERS[st.chapter].name, stage: st.name }), stars, score: game.score, combo: game.maxCombo, chapter: st.chapter });
  if (next > STAGE_COUNT) {
    overlay.insertAdjacentHTML('beforeend', `<p class="sub">${t('clear.allDone')}</p>`);
    overlay.append(button(t('common.toMap'), leave(() => game.toMap()), 'go'));
    overlay.append(row(button(t('common.retry'), leave(retry), 'small'), shareBtn(shareInfo)));
  } else if (save.unlocked(next)) {
    overlay.append(button(t('clear.next', { n: next }), leave(() => startStage(next)), 'go pulse'));
    overlay.append(row(button(t('common.retry'), leave(retry), 'small'), button(t('common.map'), leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  } else {
    overlay.insertAdjacentHTML('beforeend', `<p class="sub">${t('clear.nextLocked', { reason: save.lockReason(next) ?? '' })}</p>`);
    overlay.append(button(t('clear.replayForStars'), leave(retry), 'go'));
    overlay.append(row(button(t('common.map'), leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  }
}

function renderOver() {
  const st = game.stage!;
  // 부활 제안: 판마다 한 번, 일일 도전은 빼고
  if (!st.daily && !game.revived) {
    overlay.className = 'dim result-screen';
    overlay.innerHTML = `
      <p class="title" style="font-size:40px">${t('revive.title')}</p>
      <p class="sub">${t('revive.sub')}</p>
      ${game.wave === game.waveCount ? `<p class="near">${t('revive.near', { n: game.remaining })}</p>` : ''}`;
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
  if (game.wave > 1) save.data().supply++;
  save.addGold(game.gold);
  const free = meta.heartFree(st.n);
  if (!free) meta.loseHeart();
  const msg = bumpStats(false, 0);
  const rem = game.remaining;
  const near = game.wave === game.waveCount && rem <= 8 ? `<p class="near">${t('over.near', { n: rem })}</p>` : '';
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `
    <p class="title" style="font-size:40px">${t('over.title')}</p>${near}
    <p class="result">${t('over.result', { stage: st.n, wave: game.wave, total: game.waveCount, score: game.score, combo: game.maxCombo, gold: game.gold })} ${game.wave > 1 ? t('supply.earned', { points: 1 }) : ''}</p>
    <p class="sub">${free ? t('over.freeHeart') : t('over.lostHeart', { hearts: meta.hearts(), max: meta.HEART_MAX })}</p>${msg}`;
  overlay.append(button(t('over.retry'), leave(retry), 'go'));
  const btns = [button(t('over.toShop'), leave(() => game.toMap()), 'small')];
  // 큰 콤보를 냈으면 진 판이어도 공유할 수 있다
  if (game.maxCombo >= 10) btns.push(shareBtn(() => ({ title: t('over.shareTitle', { n: game.maxCombo }), sub: t('over.shareSub', { n: st.n }), stars: null, score: game.score, combo: game.maxCombo, chapter: st.chapter })));
  overlay.append(row(...btns));
}

function openShare(info: ShareInfo) {
  const c = share.resultImage(info);
  const el = sheet(`
    <p class="sheet-title">${t('share.title')}</p>
    <img class="share-img" alt="${t('share.imageAlt')}" src="${c.toDataURL('image/png')}">
    <p class="meta">${share.shareRewardReady() ? t('share.rewardReady', { g: share.SHARE_GOLD }) : t('share.rewardTaken')}</p>`);
  const msg = t('share.message', { title: info.title, stars: info.stars !== null ? ` ${'⭐'.repeat(info.stars)}` : '', score: info.score, combo: info.combo });
  el.append(button(t('share.now'), async () => {
    const r = await share.shareResult(c, msg);
    if (r === 'shared' || r === 'copied') {
      const g = share.claimShareReward();
      toast(`${r === 'copied' ? t('share.copied') : t('share.shared')}${g ? t('share.rewardGot', { g }) : ''}`);
      closeModal();
    } else if (r === 'failed') toast(t('share.failed'));
  }, 'go'));
  el.append(button(t('common.close'), closeModal, 'small'));
}

// ---- 지도: 아래에서 위로 올라가는 길. 장마다 열 칸, 마지막 칸은 보스 ----
const ROW = 86;
function renderMap() {
  overlay.className = 'mapview';
  const d = save.data();
  const cur = save.currentStage();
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
      const y = (PER_CHAPTER - 1 - i) * ROW + 110;
      const x = 225 + 105 * Math.sin(i * 1.15);
      pts.push(`${x},${y}`);
      const open = save.unlocked(n);
      const cls = ['node-st', st.boss ? 'boss' : '', open ? 'open' : 'locked', n === cur ? 'cur' : '', save.cleared(n) ? 'done' : ''].join(' ');
      nodes += `<button class="${cls}" data-n="${n}" style="left:${x}px;top:${y}px" aria-label="${t('map.stageLabel', { n })}">
        <span class="num">${open ? (st.boss ? '👹' : n) : '🔒'}</span>${open && save.cleared(n) ? starRow(d.stars[n], 'xs') : ''}</button>`;
    }
    html += `<section class="chapter ch${c}">
      <div class="ch-head"><b>${t('map.chapter', { n: c + 1, name: ch.name })}</b><span>${locked ? t('map.chapterLocked', { need: ch.need }) : t('map.chapterStars', { have: chStars, max: PER_CHAPTER * 3 })}</span></div>
      <div class="path" style="height:${PER_CHAPTER * ROW + 80}px">
        <svg width="450" height="${PER_CHAPTER * ROW + 80}"><polyline points="${pts.join(' ')}" /></svg>
        ${nodes}
      </div>
    </section>`;
  }
  overlay.innerHTML = `
    <div class="map-top">
      <div class="map-row">
        <span class="chip">⭐ ${save.totalStars()}/${STAGE_COUNT * 3}</span>
        <span class="chip gold">💰 ${d.gold}</span>
        <button class="chip heart" data-act="hearts">❤️ ${meta.hearts()}<small id="heartT"></small></button>
        <button class="icon-btn" data-act="gear" aria-label="${t('common.settings')}">⚙️</button>
      </div>
      <div class="map-row quick">
        <button data-act="login"><span>🎁</span>${t('map.login')}${meta.loginCanClaim() ? '<i class="dot"></i>' : ''}</button>
        <button data-act="missions"><span>📋</span>${t('map.missions')}${meta.missions().some((m) => m.done && !m.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="ach"><span>🏆</span>${t('map.achievements')}${meta.achievements().some((a) => a.done && !a.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="daily"><span>📅</span>${t('map.daily')}${meta.dailyToday().plays ? '' : '<i class="dot"></i>'}</button>
      </div>
    </div>
    <div class="map-scroll">${html}</div>
    <div class="map-bottom">
      <button class="mb" data-act="shop"><span>🛒</span>${t('map.shop')}</button>
      <button class="btn go" data-act="play">${t('map.play', { n: cur })}</button>
      <button class="mb" data-act="tree"><span>🌳</span>${t('map.tree')}</button>
    </div>`;
  overlay.querySelectorAll<HTMLElement>('.chapter').forEach((el, i) => (el.style.backgroundImage = `url(${chapterArt(i)})`));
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
  el.textContent = ms ? ` ${meta.mmss(ms)}` : ` ${t('map.heartsFull')}`;
}
setInterval(tickHearts, 1000);

function sheet(html: string) {
  modal.innerHTML = `<div class="sheet">${html}</div>`;
  modal.className = 'open';
  return modal.querySelector<HTMLElement>('.sheet')!;
}

function openHearts() {
  const n = meta.hearts(), ms = meta.nextHeartMs();
  const el = sheet(`
    <p class="sheet-title">${t('hearts.title')}</p>
    <p class="hearts-row">${'❤️'.repeat(n)}${'🤍'.repeat(meta.HEART_MAX - n)}</p>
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
  el.append(button(t('common.close'), closeModal, 'small'));
}

function openLogin() {
  const can = meta.loginCanClaim(), idx = meta.loginIndex();
  const cells = meta.LOGIN.map((r, i) => {
    const st = i < idx ? 'got' : i === idx && can ? 'today' : '';
    return `<div class="day ${st}"><small>${t('login.day', { n: i + 1 })}</small><span>${r.icon}</span><b>${r.label}</b></div>`;
  }).join('');
  const el = sheet(`
    <p class="sheet-title">${t('login.title')}</p>
    <div class="days">${cells}</div>
    <p class="meta">${t('login.desc')}</p>`);
  if (can) {
    el.append(button(t('login.claim'), () => {
      const r = meta.claimLogin();
      if (r) toast(t('login.claimed', { icon: r.icon, label: r.label }));
      play('clear');
      closeModal();
      renderMap();
    }, 'go'));
  } else el.append(button(t('common.close'), closeModal, 'small'));
}

function openList(kind: 'missions' | 'ach') {
  const rows = kind === 'missions' ? meta.missions().map((m) => ({ id: m.id, icon: '📋', name: m.text, prog: m.prog, goal: m.goal, reward: m.reward, done: m.done, claimed: m.claimed }))
    : meta.achievements();
  const el = sheet(`
    <p class="sheet-title">${kind === 'missions' ? t('missions.title') : t('achievements.title')}</p>
    ${kind === 'missions' ? `<p class="meta">${t('missions.desc')}</p>` : ''}
    <div class="list"></div>`);
  const list = el.querySelector('.list')!;
  for (const r of rows) {
    const b = document.createElement('button');
    b.className = `row-item ${r.claimed ? 'claimed' : r.done ? 'ready' : ''}`;
    b.disabled = !r.done || r.claimed;
    b.innerHTML = `<span class="ic">${r.icon}</span><span class="tx"><b>${r.name}</b><span class="bar"><i style="width:${(r.prog / r.goal) * 100}%"></i></span><small>${r.prog}/${r.goal}</small></span><span class="price">${r.claimed ? t('missions.claimed') : r.done ? t('missions.claim', { g: r.reward }) : t('common.price', { g: r.reward })}</span>`;
    b.addEventListener('click', () => {
      if (kind === 'missions' ? meta.claimMission(r.id) : meta.claimAch(r.id)) {
        play('card');
        toast(`💰 +${r.reward}`);
        renderMap();
        openList(kind);
      }
    });
    list.append(b);
  }
  el.append(button(t('common.close'), closeModal, 'small'));
}

function openDaily() {
  const D = meta.dailyToday();
  const el = sheet(`
    <p class="sheet-title">${t('daily.title')}</p>
    <p class="meta">${t('daily.desc')}</p>
    <p class="meta"><b>${t('daily.record', { best: D.best, plays: D.plays })}</b></p>`);
  el.append(button(t('daily.go'), startDaily, 'go'));
  el.append(button(t('common.close'), closeModal, 'small'));
}

function openStage(n: number) {
  const st = STAGES[n - 1];
  const why = save.lockReason(n);
  const stars = save.data().stars[n] ?? 0;
  const best = save.data().best[n];
  modal.innerHTML = `
    <div class="sheet">
      <p class="sheet-title">${t(st.boss ? 'stageSheet.bossTitle' : 'stageSheet.title', { n })}</p>
      <p class="stage-name">${CHAPTERS[st.chapter].name}, ${st.name}</p>
      ${starRow(stars, 'mid')}
      <ul class="goals dark">${goalTexts(st).map((t, i) => `<li class="${i < stars ? 'ok' : ''}">⭐ ${t}</li>`).join('')}</ul>
      <p class="meta">${t('stageSheet.waves', { n: st.waves.length })}${best ? t('stageSheet.best', { best }) : ''}<br>${kindsOf(st)}</p>
      ${why ? `<p class="meta lock">🔒 ${why}</p>` : ''}
    </div>`;
  modal.className = 'open';
  const sheet = modal.querySelector('.sheet')!;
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
        b.innerHTML = `<span class="ic">${it.icon}</span><b>${it.name}</b><small>${it.desc}</small><span class="price">${own ? t('stageSheet.owned', { n: own }) : t('common.price', { g: it.price })}</span>`;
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
        toast(t('stageSheet.boosterGot', { icon: it.icon, name: it.name }));
        picked.add(it.id);
        drawBoosters();
        if (ads.rewardedLeft('booster') <= 0) ab.remove();
        else ab.textContent = t('stageSheet.adBooster', { n: ads.rewardedLeft('booster') });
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
  sheet.append(button(t('common.close'), closeModal, 'small'));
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
    b.innerHTML = `${it.icon}<i>${left}</i>`;
    b.addEventListener('click', () => usePower(id));
    powersEl.append(b);
  }
}
function usePower(id: PowerId) {
  const free = game.powerFree[id] > 0;
  if (!free && !meta.spendPower(id)) return;
  if (game.usePower(id, !free)) renderPowers();
}

// ---- 상점과 기술 트리 (지도에서만) ----
let initialGold = 0;
let shopTab: 'shop' | 'tree' = 'shop';
function openShop(tab: 'shop' | 'tree') {
  initialGold = save.data().gold;
  shopTab = tab;
  overlay.className = 'dim scroll';
  renderShop();
}
function renderShop() {
  const gold = save.data().gold;
  overlay.innerHTML = `
    <div class="shop">
      <b class="sheet-title">💰 ${t('shop.title')}</b>
      ${wallet(initialGold, gold, true)}
      <div class="tabs">
        <button data-tab="shop" class="${shopTab === 'shop' ? 'on' : ''}">${t('shop.tabShop')}</button>
        <button data-tab="tree" class="${shopTab === 'tree' ? 'on' : ''}">${t('shop.tabTree')}</button>
      </div>
      <div class="pane"></div>
    </div>`;
  overlay.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      shopTab = b.dataset.tab as 'shop' | 'tree';
      renderShop();
    }),
  );
  const pane = overlay.querySelector('.pane')!;
  if (shopTab === 'shop') {
    pane.className = 'pane items';
    for (const it of SHOP) {
      const cost = save.shopCost(it.id);
      const lv = save.upg(it.id);
      const stat = (level: number) => {
        switch (it.id) {
          case 'wall': return String(100 + 20 * level + (save.sk('d4') ? 40 : 0));
          case 'cap': return t('supply.seats', { count: level + 1 });
          case 'bounce': return String(205 + 41 * level);
          case 'arrow': return (100 + 25 * level) + '%';
          default: return (100 + 10 * level) + '%';
        }
      };
      const b = document.createElement('button');
      b.className = 'item';
      b.disabled = cost === null || cost > gold;
      b.innerHTML = upgrade(it.icon, it.name, lv, it.max, stat(lv) + (cost === null ? '' : ' → ' + stat(lv + 1)),
        cost === null ? t('shop.maxed') : t('common.price', { g: cost }));
      b.addEventListener('click', () => {
        if (save.buy(it.id)) {
          play('card');
          renderShop();
        }
      });
      pane.append(b);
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
        b.innerHTML = `<span class="ic">${n.icon}</span><b>${n.name}</b><small>${n.desc}</small><span class="price">${st === 'owned' ? t('tree.learned') : t('common.price', { g: n.cost })}</span>`;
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
  if (shopTab === 'shop') pane.insertAdjacentHTML('afterend', `<details><summary>${t('supply.details')}</summary>
    ${t('shop.hint')}<br>${SHOP.map(it => it.name + ' / ' + it.desc).join('<br>')}</details>`);
  overlay.querySelector('.shop')!.append(button(t('common.toMap'), () => showOverlay('map'), 'go'));
}

// ---- 설정 (소리 스타일, 음소거). 창이 열려 있는 동안 게임을 멈춘다 ----
let modalOpen = false;
function openSettings() {
  const packs = PACKS.map(
    (p) => `<button class="pack ${getPack() === p.id ? 'on' : ''}" data-pack="${p.id}"><b>${p.name}</b><small>${p.desc}</small></button>`,
  ).join('');
  modal.innerHTML = `
    <div class="sheet">
      <p class="sheet-title">${t('settings.title')}</p>
      <div class="packs">${packs}</div>
      <button class="pack" data-mute><b>${isMuted() ? t('settings.soundOff') : t('settings.soundOn')}</b><small>${t('settings.tapToToggle')}</small></button>
    </div>`;
  modal.className = 'open';
  modal.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((b) =>
    b.addEventListener('click', () => {
      setPack(b.dataset.pack as Parameters<typeof setPack>[0]);
      openSettings();
    }),
  );
  if (separateFeedback) {
    const sound = modal.querySelector('[data-mute]')!;
    sound.querySelector('b')!.textContent = isMuted() ? '소리 꺼짐' : '소리 켜짐';
    sound.setAttribute('aria-pressed', String(!isMuted()));
    const supported = typeof navigator.vibrate === 'function';
    const toggle = button(supported ? (vibrationEnabled() ? '진동 켜짐' : '진동 꺼짐') : '진동 미지원 (iOS 등)', () => {
      setVibration(!vibrationEnabled());
      openSettings();
    }, 'pack');
    toggle.disabled = !supported;
    toggle.setAttribute('aria-pressed', String(supported && vibrationEnabled()));
    modal.querySelector('.sheet')!.append(toggle);
  }
  modal.querySelector('[data-mute]')!.addEventListener('click', () => {
    setMuted(!isMuted());
    syncMute();
    openSettings();
  });
  modal.querySelector('.sheet')!.append(button(t('common.close'), closeModal));
}
function closeModal() {
  modal.className = '';
  modal.innerHTML = '';
}
new MutationObserver(() => (modalOpen = modal.className === 'open')).observe(modal, { attributes: true });
$('gear').addEventListener('click', openSettings);

game.onPhase = (p) => {
  if (p === 'pick') play('clear');
  else if (p === 'over' || p === 'win') play(p);
  showOverlay(p);
};
game.sfx = (n, v) => play(n, v);

// 첫 터치에서 소리를 켠다 (모바일 자동 재생 규칙)
for (const ev of ['pointerdown', 'touchend', 'click']) document.addEventListener(ev, unlockAudio, { capture: true, passive: true });

const muteBtn = $('mute');
const syncMute = () => {
  muteBtn.textContent = isMuted() ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', separateFeedback ? (isMuted() ? '소리 켜기' : '소리 끄기') : isMuted() ? t('settings.turnOn') : t('settings.turnOff'));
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
  if (st.n !== last.stage) stageEl.textContent = String((last.stage = st.n));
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
function frame(now: number) {
  if (!modalOpen) game.update((now - prev) / 1000);
  tutorial?.update();
  prev = now;
  // 지도는 화면을 다 덮으니 판을 그리지 않는다
  if (game.phase !== 'map') draw(ctx, game, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window as object, { __game: game, __save: save, __meta: meta, __start: startStage, __daily: startDaily });
