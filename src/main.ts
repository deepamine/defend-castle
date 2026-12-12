import './style.css';
import { Game, Phase, W, H, MAX_HP, WAVE_COUNT } from './game';
import { draw, resizeRender } from './render';
import { play, unlockAudio, isMuted, setMuted } from './audio';

const game = new Game();
const root = document.getElementById('game')!;
const cv = document.getElementById('cv') as HTMLCanvasElement;
const ctx = cv.getContext('2d')!;
const overlay = document.getElementById('overlay')!;
const hud = document.getElementById('hud')!;
const $ = (id: string) => document.getElementById(id)!;
const hpFill = $('hpfill'), hpNum = $('hpnum'), waveEl = $('wave'), scoreEl = $('score'), killsEl = $('kills');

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
  try {
    cv.setPointerCapture(ev.pointerId);
  } catch {
    // 합성 이벤트에서는 캡처가 안 될 수 있다
  }
  const p = toLogical(ev);
  game.pointerDown(ev.pointerId, p.x, p.y);
});
cv.addEventListener('pointermove', (ev) => {
  const p = toLogical(ev);
  game.pointerMove(ev.pointerId, p.x, p.y);
});
const up = (ev: PointerEvent) => game.pointerUp(ev.pointerId);
cv.addEventListener('pointerup', up);
cv.addEventListener('pointercancel', up);
document.addEventListener('contextmenu', (ev) => ev.preventDefault());

// ---- 화면 ----
function button(label: string, onClick: () => void) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

function showOverlay(p: Phase) {
  overlay.innerHTML = '';
  overlay.className = '';
  hud.classList.toggle('hidden', p === 'title');
  if (p === 'title') {
    overlay.className = 'top';
    overlay.innerHTML = `
      <h1 class="title">집어던져!<br>성주<small>(가제)</small></h1>
      <p class="sub">다가오는 적을 손가락으로 집어<br>높이 던지고 떨어뜨려 성을 지키세요.<br>던진 적으로 다른 적을 쓰러뜨리면 콤보!</p>`;
    overlay.append(button('시작하기', () => game.start()));
  } else if (p === 'pick') {
    overlay.className = 'dim';
    overlay.innerHTML = `<p class="title" style="font-size:36px">웨이브 ${game.wave} 클리어!</p><p class="sub">카드 한 장을 고르세요</p>`;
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
  } else if (p === 'over' || p === 'win') {
    overlay.className = 'dim';
    const head = p === 'win' ? '성을 지켜냈습니다!' : '성이 함락됐습니다';
    overlay.innerHTML = `
      <p class="title" style="font-size:40px">${head}</p>
      <p class="result">점수 ${game.score}<br>처치 ${game.kills}명<br>최대 콤보 ${game.maxCombo}<br>${p === 'win' ? `${WAVE_COUNT}웨이브 모두 방어` : `웨이브 ${game.wave}에서 패배`}</p>`;
    overlay.append(button('다시 하기', () => game.start()));
  }
}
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
const last = { hp: -1, wave: -1, score: -1, kills: -1 };
function updateHud() {
  const hp = Math.ceil(game.castleHp);
  if (hp !== last.hp) {
    last.hp = hp;
    hpFill.style.width = `${(hp / MAX_HP) * 100}%`;
    hpFill.classList.toggle('low', hp <= 30);
    hpNum.textContent = String(hp);
  }
  if (game.wave !== last.wave) waveEl.textContent = String((last.wave = game.wave));
  if (game.score !== last.score) scoreEl.textContent = String((last.score = game.score));
  if (game.kills !== last.kills) killsEl.textContent = String((last.kills = game.kills));
}

let prev = performance.now();
function frame(now: number) {
  game.update((now - prev) / 1000);
  prev = now;
  draw(ctx, game, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
