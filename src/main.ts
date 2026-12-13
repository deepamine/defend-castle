import './style.css';
import { Game, Phase, W, H, POWER_IDS, PowerId, StartOpts } from './game';
import { SHOP, TREE } from './shop';
import { STAGES, CHAPTERS, PER_CHAPTER, STAGE_COUNT, StageDef, makeDaily } from './stages';
import * as meta from './meta';
import * as ads from './ads';
import * as share from './share';
import type { ShareInfo } from './share';
import * as save from './save';
import { draw, resizeRender, setTheme } from './render';
import { play, unlockAudio, isMuted, setMuted, PACKS, getPack, setPack } from './audio';

const game = new Game();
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
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}
const starRow = (n: number, cls = '') => `<div class="stars ${cls}">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</div>`;
const goalTexts = (st: StageDef) => ['성 지키기', `성 체력 ${Math.round(st.hpGoal * 100)}% 이상`, `최대 콤보 ${st.comboGoal} 이상`];
const kindsOf = (st: StageDef) => {
  const k = new Set<string>();
  for (const w of st.waves) for (const [id, f] of Object.entries(w.mix)) if (f) k.add(id);
  const icon: Record<string, string> = { basic: '🧍 졸개', balloon: '🎈 풍선병', heavy: '🛡️ 중갑병' };
  return [...k].map((id) => icon[id]).concat(st.boss ? ['👹 거인'] : []).join(', ');
};

let toastT = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.className = 'show';
  clearTimeout(toastT);
  toastT = window.setTimeout(() => (toastEl.className = ''), 1800);
}

// 하트가 있어야 시작한다 (앞쪽 스테이지는 공짜). 부스터는 고른 것만 쓴다
function startStage(n: number, boosters: string[] = []) {
  if (!meta.heartFree(n) && meta.hearts() <= 0) {
    openHearts();
    return;
  }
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
  if (p === 'play') renderPowers();
  if (p === 'title') {
    overlay.className = 'top';
    overlay.innerHTML = `
      <h1 class="title">집어던져!<br>성주<small>(가제)</small></h1>
      <p class="sub">다가오는 적을 손가락으로 집어<br>높이 던지고 떨어뜨려 성을 지키세요.<br>던진 적으로 다른 적을 쓰러뜨리면 콤보!<br>성 안에 떨어뜨리면 아군이 됩니다.</p>`;
    overlay.append(button(save.totalStars() ? '이어하기' : '시작하기', () => game.toMap()));
    overlay.append(button('⚙️ 소리 설정', openSettings, 'small'));
  } else if (p === 'map') {
    renderMap();
    // 오늘 출석 보상이 남았으면 지도에 들어올 때 바로 보여 준다
    if (meta.loginCanClaim()) openLogin();
  } else if (p === 'pick') {
    overlay.className = 'dim';
    overlay.innerHTML = `<p class="title" style="font-size:36px">웨이브 ${game.wave}/${game.waveCount} 클리어!</p><p class="sub">카드 한 장을 고르면 바로 다음 웨이브</p>`;
    const list = document.createElement('div');
    list.className = 'cards';
    for (const c of game.choices) {
      const b = document.createElement('button');
      b.className = 'card';
      const lv = game.lvl(c.id);
      b.innerHTML = `<div class="ic">${c.icon}</div><div><b>${c.name}${lv ? ` <span class="lv">Lv.${lv + 1}</span>` : ''}</b><span>${c.desc}</span></div>`;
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
  return done > 0 ? `<p class="sub">📋 미션 ${done}개 완료! 지도에서 보상을 받으세요</p>` : '';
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
  button(share.shareRewardReady() ? `📤 공유 +${share.SHARE_GOLD}G` : '📤 공유', () => openShare(info()), 'small');

function renderDailyEnd(win: boolean) {
  save.addGold(game.gold);
  const { best, isBest } = meta.dailyRecord(game.score);
  const msg = bumpStats(win, 0);
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `
    <p class="title" style="font-size:40px">${win ? '오늘의 도전 성공!' : '오늘의 도전 끝'}</p>
    <p class="result">점수 ${game.score}${isBest ? ' (오늘 최고!)' : ''}<br>오늘 최고 ${best}<br>최대 콤보 ${game.maxCombo}<br>💰 +${game.gold}</p>${msg}`;
  overlay.append(button('한 번 더', startDaily, 'go'));
  overlay.append(row(
    shareBtn(() => ({ title: `${meta.dayKey().slice(5).replace('-', '월 ')}일 도전`, sub: win ? '성공!' : `웨이브 ${game.wave}/4`, stars: null, score: game.score, combo: game.maxCombo, chapter: game.stage!.chapter })),
    button('지도', () => game.toMap(), 'small'),
  ));
}

// 아깝게 놓친 별 안내
function nearMiss(st: StageDef, goals: boolean[]) {
  const out: string[] = [];
  const max = game.maxHp(), need = Math.ceil(st.hpGoal * max - game.castleHp);
  if (!goals[1] && need <= max * 0.15) out.push(`성 체력 ${need}만 더 지켰으면 별 하나 더!`);
  if (!goals[2] && st.comboGoal - game.maxCombo <= 2) out.push(`콤보 ${st.comboGoal - game.maxCombo}만 더 이었으면 별 하나 더!`);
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
  const opened = chapterDone && next <= STAGE_COUNT && save.unlocked(next) ? `<p class="unlock">🔓 ${CHAPTERS[st.chapter + 1].name} 열림!</p>` : '';
  overlay.innerHTML = `
    <p class="title ${chapterDone ? 'big-win' : ''}" style="font-size:40px">${chapterDone ? `${st.chapter + 1}장 정복!` : `스테이지 ${st.n} 클리어!`}</p>${opened}
    ${starRow(stars, 'big fly')}
    <ul class="goals">${goalTexts(st).map((t, i) => `<li class="${goals[i] ? 'ok' : ''}">${goals[i] ? '✅' : '❌'} ${t}</li>`).join('')}</ul>
    ${nearMiss(st, goals)}
    <p class="result">점수 ${game.score}${isBest ? ' (최고 기록!)' : ''}, 최대 콤보 ${game.maxCombo}<br><span id="goldLine">💰 +${game.gold}</span></p>${msg}`;
  // 별이 하나씩 날아와 박힌다
  for (let i = 0; i < stars; i++) window.setTimeout(() => play('card'), 350 + i * 350);
  if (chapterDone) {
    confetti();
    window.setTimeout(() => play('win'), 300);
  }
  // 광고 보고 금화 2배: 이번 판에서 번 만큼 한 번 더
  if (game.gold > 0 && ads.rewardedLeft('gold2') > 0) {
    const b = button(`📺 광고 보고 금화 +${game.gold}`, async () => {
      b.disabled = true;
      if (await ads.showRewarded('gold2')) {
        save.addGold(game.gold);
        document.getElementById('goldLine')!.textContent = `💰 +${game.gold * 2} (2배!)`;
        b.remove();
        play('clear');
      } else b.disabled = false;
    }, 'small ad');
    overlay.append(b);
  }
  const shareInfo = () => ({ title: chapterDone ? `${st.chapter + 1}장 정복!` : `스테이지 ${st.n} 클리어`, sub: `${CHAPTERS[st.chapter].name}, ${st.name}`, stars, score: game.score, combo: game.maxCombo, chapter: st.chapter });
  if (next > STAGE_COUNT) {
    overlay.insertAdjacentHTML('beforeend', '<p class="sub">모든 스테이지를 깼습니다! 별을 더 모아 보세요.</p>');
    overlay.append(button('지도로', leave(() => game.toMap()), 'go'));
    overlay.append(row(button('다시 하기', leave(retry), 'small'), shareBtn(shareInfo)));
  } else if (save.unlocked(next)) {
    overlay.append(button(`다음 스테이지 ${next} ▶`, leave(() => startStage(next)), 'go pulse'));
    overlay.append(row(button('다시 하기', leave(retry), 'small'), button('지도', leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  } else {
    overlay.insertAdjacentHTML('beforeend', `<p class="sub">다음 장을 열려면 ${save.lockReason(next)}</p>`);
    overlay.append(button('다시 해서 별 모으기', leave(retry), 'go'));
    overlay.append(row(button('지도', leave(() => game.toMap()), 'small'), shareBtn(shareInfo)));
  }
}

function renderOver() {
  const st = game.stage!;
  // 부활 제안: 판마다 한 번, 일일 도전은 빼고
  if (!st.daily && !game.revived) {
    overlay.className = 'dim result-screen';
    overlay.innerHTML = `
      <p class="title" style="font-size:40px">성이 무너지기 직전!</p>
      <p class="sub">광고를 보면 체력 절반으로 다시 일어납니다.<br>성에 붙은 적은 튕겨 나갑니다.</p>
      ${game.wave === game.waveCount ? `<p class="near">😣 마지막 웨이브, 적 ${game.remaining}명 남았습니다!</p>` : ''}`;
    const b = button('📺 광고 보고 부활', async () => {
      b.disabled = true;
      if (await ads.showRewarded('revive')) game.revive();
      else b.disabled = false;
    }, 'go ad');
    overlay.append(b, row(button('포기하기', finishOver, 'small')));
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
  const near = game.wave === game.waveCount && rem <= 8 ? `<p class="near">😣 아깝다! 적 ${rem}명만 더 막으면 클리어였어요</p>` : '';
  overlay.className = 'dim result-screen';
  overlay.innerHTML = `
    <p class="title" style="font-size:40px">성이 함락됐습니다</p>${near}
    <p class="result">스테이지 ${st.n}, 웨이브 ${game.wave}/${game.waveCount}에서 패배<br>점수 ${game.score}, 최대 콤보 ${game.maxCombo}<br>💰 +${game.gold} (번 금화는 그대로 받습니다)</p>
    <p class="sub">${free ? '1~5스테이지는 하트가 줄지 않습니다.' : `❤️ 하트 1개를 잃었습니다 (남은 하트 ${meta.hearts()}/${meta.HEART_MAX})`}</p>${msg}`;
  overlay.append(button('다시 도전', leave(retry), 'go'));
  const btns = [button('🛒 정비하러 지도로', leave(() => game.toMap()), 'small')];
  // 큰 콤보를 냈으면 진 판이어도 공유할 수 있다
  if (game.maxCombo >= 10) btns.push(shareBtn(() => ({ title: `${game.maxCombo} 콤보!`, sub: `스테이지 ${st.n}`, stars: null, score: game.score, combo: game.maxCombo, chapter: st.chapter })));
  overlay.append(row(...btns));
}

function openShare(info: ShareInfo) {
  const c = share.resultImage(info);
  const el = sheet(`
    <p class="sheet-title">결과 공유</p>
    <img class="share-img" alt="결과 이미지" src="${c.toDataURL('image/png')}">
    <p class="meta">${share.shareRewardReady() ? `오늘 처음 공유하면 💰 ${share.SHARE_GOLD}` : '오늘 공유 보상은 받았습니다'}</p>`);
  const msg = `집어던져! 성주 ${info.title}${info.stars !== null ? ` ${'⭐'.repeat(info.stars)}` : ''} 점수 ${info.score}, 최대 콤보 ${info.combo}`;
  el.append(button('📤 공유하기', async () => {
    const r = await share.shareResult(c, msg);
    if (r === 'shared' || r === 'copied') {
      const g = share.claimShareReward();
      toast(`${r === 'copied' ? '링크를 복사했습니다' : '공유했습니다'}${g ? `, 💰 +${g}` : ''}`);
      closeModal();
    } else if (r === 'failed') toast('공유할 수 없는 브라우저입니다');
  }, 'go'));
  el.append(button('닫기', closeModal, 'small'));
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
      nodes += `<button class="${cls}" data-n="${n}" style="left:${x}px;top:${y}px" aria-label="스테이지 ${n}">
        <span class="num">${open ? (st.boss ? '👹' : n) : '🔒'}</span>${open && save.cleared(n) ? starRow(d.stars[n], 'xs') : ''}</button>`;
    }
    html += `<section class="chapter ch${c}">
      <div class="ch-head"><b>${c + 1}장 ${ch.name}</b><span>${locked ? `🔒 별 ${ch.need}개 필요` : `⭐ ${chStars}/${PER_CHAPTER * 3}`}</span></div>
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
        <button class="icon-btn" data-act="gear" aria-label="설정">⚙️</button>
      </div>
      <div class="map-row quick">
        <button data-act="login"><span>🎁</span>출석${meta.loginCanClaim() ? '<i class="dot"></i>' : ''}</button>
        <button data-act="missions"><span>📋</span>미션${meta.missions().some((m) => m.done && !m.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="ach"><span>🏆</span>업적${meta.achievements().some((a) => a.done && !a.claimed) ? '<i class="dot"></i>' : ''}</button>
        <button data-act="daily"><span>📅</span>일일 도전${meta.dailyToday().plays ? '' : '<i class="dot"></i>'}</button>
      </div>
    </div>
    <div class="map-scroll">${html}</div>
    <div class="map-bottom">
      <button class="mb" data-act="shop"><span>🛒</span>상점</button>
      <button class="btn go" data-act="play">▶ 스테이지 ${cur}</button>
      <button class="mb" data-act="tree"><span>🌳</span>기술</button>
    </div>`;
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
  el.textContent = ms ? ` ${meta.mmss(ms)}` : ' 가득';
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
    <p class="sheet-title">하트</p>
    <p class="hearts-row">${'❤️'.repeat(n)}${'🤍'.repeat(meta.HEART_MAX - n)}</p>
    <p class="meta">지면 하트 1개가 줄고, ${meta.HEART_MIN}분마다 1개씩 찹니다.<br>1~${meta.FREE_UNTIL}스테이지와 일일 도전은 하트 없이 할 수 있습니다.</p>
    <p class="meta"><b>${ms ? `다음 하트까지 ${meta.mmss(ms)}` : '하트가 가득 찼습니다'}</b></p>`);
  const left = ads.rewardedLeft('hearts');
  if (n < meta.HEART_MAX && left > 0) {
    el.append(button(`📺 광고 보고 하트 가득 (오늘 ${left}번)`, async () => {
      if (await ads.showRewarded('hearts')) {
        meta.addHearts(meta.HEART_MAX);
        toast('❤️ 하트가 가득 찼습니다');
        if (game.phase === 'map') renderMap();
        openHearts();
      }
    }, 'go ad'));
  }
  el.append(button('닫기', closeModal, 'small'));
}

function openLogin() {
  const can = meta.loginCanClaim(), idx = meta.loginIndex();
  const cells = meta.LOGIN.map((r, i) => {
    const st = i < idx ? 'got' : i === idx && can ? 'today' : '';
    return `<div class="day ${st}"><small>${i + 1}일</small><span>${r.icon}</span><b>${r.label}</b></div>`;
  }).join('');
  const el = sheet(`
    <p class="sheet-title">7일 출석 보상</p>
    <div class="days">${cells}</div>
    <p class="meta">하루에 한 번 받습니다. 하루를 건너뛰어도 이어집니다.</p>`);
  if (can) {
    el.append(button('받기', () => {
      const r = meta.claimLogin();
      if (r) toast(`${r.icon} ${r.label} 받았습니다!`);
      play('clear');
      closeModal();
      renderMap();
    }, 'go'));
  } else el.append(button('닫기', closeModal, 'small'));
}

function openList(kind: 'missions' | 'ach') {
  const rows = kind === 'missions' ? meta.missions().map((m) => ({ id: m.id, icon: '📋', name: m.text, prog: m.prog, goal: m.goal, reward: m.reward, done: m.done, claimed: m.claimed }))
    : meta.achievements();
  const el = sheet(`
    <p class="sheet-title">${kind === 'missions' ? '오늘의 미션' : '업적'}</p>
    ${kind === 'missions' ? '<p class="meta">자정에 새 미션 3개로 바뀝니다.</p>' : ''}
    <div class="list"></div>`);
  const list = el.querySelector('.list')!;
  for (const r of rows) {
    const b = document.createElement('button');
    b.className = `row-item ${r.claimed ? 'claimed' : r.done ? 'ready' : ''}`;
    b.disabled = !r.done || r.claimed;
    b.innerHTML = `<span class="ic">${r.icon}</span><span class="tx"><b>${r.name}</b><span class="bar"><i style="width:${(r.prog / r.goal) * 100}%"></i></span><small>${r.prog}/${r.goal}</small></span><span class="price">${r.claimed ? '받음' : r.done ? `받기 ${r.reward}G` : `${r.reward}G`}</span>`;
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
  el.append(button('닫기', closeModal, 'small'));
}

function openDaily() {
  const D = meta.dailyToday();
  const el = sheet(`
    <p class="sheet-title">📅 오늘의 도전</p>
    <p class="meta">오늘 날짜로 정해진 한 판입니다. 같은 날이면 누구나 같은 적이 같은 순서로 나옵니다. 마지막 웨이브에는 거인이 나옵니다.<br>하트 없이 몇 번이든 할 수 있고, 가장 높은 점수가 남습니다.</p>
    <p class="meta"><b>오늘 최고 ${D.best}점, ${D.plays}번 도전</b></p>`);
  el.append(button('▶ 도전', startDaily, 'go'));
  el.append(button('닫기', closeModal, 'small'));
}

function openStage(n: number) {
  const st = STAGES[n - 1];
  const why = save.lockReason(n);
  const stars = save.data().stars[n] ?? 0;
  const best = save.data().best[n];
  modal.innerHTML = `
    <div class="sheet">
      <p class="sheet-title">${st.boss ? '👹 보스 ' : ''}스테이지 ${n}</p>
      <p class="stage-name">${CHAPTERS[st.chapter].name}, ${st.name}</p>
      ${starRow(stars, 'mid')}
      <ul class="goals dark">${goalTexts(st).map((t, i) => `<li class="${i < stars ? 'ok' : ''}">⭐ ${t}</li>`).join('')}</ul>
      <p class="meta">웨이브 ${st.waves.length}개${best ? `, 최고 점수 ${best}` : ''}<br>${kindsOf(st)}</p>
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
      box.innerHTML = '<p class="bname dark">시작 부스터</p>';
      let spend = 0;
      for (const id of picked) if (!meta.owned('boosters', id)) spend += meta.BOOSTERS.find((x) => x.id === id)!.price;
      for (const it of meta.BOOSTERS) {
        const own = meta.owned('boosters', it.id);
        const b = document.createElement('button');
        const on = picked.has(it.id);
        b.className = `boost ${on ? 'on' : ''}`;
        b.disabled = !on && !own && save.data().gold - spend < it.price;
        b.innerHTML = `<span class="ic">${it.icon}</span><b>${it.name}</b><small>${it.desc}</small><span class="price">${own ? `보유 ${own}` : `${it.price}G`}</span>`;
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
      const ab = button(`📺 광고 보고 무료 부스터 (오늘 ${ads.rewardedLeft('booster')}번)`, async () => {
        if (!(await ads.showRewarded('booster'))) return;
        const it = meta.BOOSTERS[Math.floor(Math.random() * meta.BOOSTERS.length)];
        meta.give('boosters', it.id);
        toast(`${it.icon} ${it.name} 1개를 받았습니다`);
        picked.add(it.id);
        drawBoosters();
        if (ads.rewardedLeft('booster') <= 0) ab.remove();
        else ab.textContent = `📺 광고 보고 무료 부스터 (오늘 ${ads.rewardedLeft('booster')}번)`;
      }, 'small ad');
      sheet.append(ab);
    }
    const free = meta.heartFree(n);
    if (!free && meta.hearts() <= 0) {
      sheet.insertAdjacentHTML('beforeend', `<p class="meta lock">❤️ 하트가 없습니다. 다음 하트까지 ${meta.mmss(meta.nextHeartMs())}</p>`);
    } else {
      sheet.append(button(free ? '▶ 시작' : `▶ 시작 (❤️ ${meta.hearts()})`, () => startStage(n, [...picked]), 'go'));
    }
  }
  sheet.append(button('닫기', closeModal, 'small'));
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
let shopTab: 'shop' | 'tree' = 'shop';
function openShop(tab: 'shop' | 'tree') {
  shopTab = tab;
  overlay.className = 'dim scroll';
  renderShop();
}
function renderShop() {
  const gold = save.data().gold;
  overlay.innerHTML = `
    <div class="shop">
      <div class="shop-head"><b>정비</b><span class="gold">💰 ${gold}</span></div>
      <p class="hint">산 것은 모든 스테이지에 이어집니다. 금화는 스테이지에서 모읍니다.</p>
      <div class="tabs">
        <button data-tab="shop" class="${shopTab === 'shop' ? 'on' : ''}">🛒 상점</button>
        <button data-tab="tree" class="${shopTab === 'tree' ? 'on' : ''}">🌳 기술</button>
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
      const state = it.id === 'cap' ? `지금 탑마다 ${1 + lv}명, ${lv}/${it.max}단계` : `${lv}/${it.max}단계`;
      const b = document.createElement('button');
      b.className = 'item';
      b.disabled = cost === null || cost > gold;
      b.innerHTML = `<span class="ic">${it.icon}</span><span class="tx"><b>${it.name}</b><small>${it.desc}</small><small class="st">${state}</small></span><span class="price">${cost === null ? '완료' : `${cost}G`}</span>`;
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
        b.innerHTML = `<span class="ic">${n.icon}</span><b>${n.name}</b><small>${n.desc}</small><span class="price">${st === 'owned' ? '배움' : `${n.cost}G`}</span>`;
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
  overlay.querySelector('.shop')!.append(button('지도로', () => showOverlay('map'), 'go'));
}

// ---- 설정 (소리 스타일, 음소거). 창이 열려 있는 동안 게임을 멈춘다 ----
let modalOpen = false;
function openSettings() {
  const packs = PACKS.map(
    (p) => `<button class="pack ${getPack() === p.id ? 'on' : ''}" data-pack="${p.id}"><b>${p.name}</b><small>${p.desc}</small></button>`,
  ).join('');
  modal.innerHTML = `
    <div class="sheet">
      <p class="sheet-title">소리 스타일</p>
      <div class="packs">${packs}</div>
      <button class="pack" data-mute><b>${isMuted() ? '🔇 소리와 진동 꺼짐' : '🔊 소리와 진동 켜짐'}</b><small>눌러서 바꾸기</small></button>
    </div>`;
  modal.className = 'open';
  modal.querySelectorAll<HTMLButtonElement>('[data-pack]').forEach((b) =>
    b.addEventListener('click', () => {
      setPack(b.dataset.pack as Parameters<typeof setPack>[0]);
      openSettings();
    }),
  );
  modal.querySelector('[data-mute]')!.addEventListener('click', () => {
    setMuted(!isMuted());
    syncMute();
    openSettings();
  });
  modal.querySelector('.sheet')!.append(button('닫기', closeModal));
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
  muteBtn.setAttribute('aria-label', isMuted() ? '소리와 진동 켜기' : '소리와 진동 끄기');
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
  const txt = `<span class="${g[1] ? 'ok' : 'no'}">⭐ 체력 ${Math.round(st.hpGoal * 100)}%↑</span><span class="${g[2] ? 'ok' : ''}">⭐ 콤보 ${Math.min(game.maxCombo, st.comboGoal)}/${st.comboGoal}</span>`;
  if (txt !== last.goals) goalEl.innerHTML = last.goals = txt;
}

let prev = performance.now();
function frame(now: number) {
  if (!modalOpen) game.update((now - prev) / 1000);
  prev = now;
  // 지도는 화면을 다 덮으니 판을 그리지 않는다
  if (game.phase !== 'map') draw(ctx, game, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window as object, { __game: game, __save: save, __meta: meta, __start: startStage, __daily: startDaily });
