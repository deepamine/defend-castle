import './style.css';
import { Game, Phase, W, H, WAVE_COUNT } from './game';
import { SHOP, TREE } from './shop';
import { draw, resizeRender } from './render';
import { play, unlockAudio, isMuted, setMuted, PACKS, getPack, setPack } from './audio';

const game = new Game();
const root = document.getElementById('game')!;
const cv = document.getElementById('cv') as HTMLCanvasElement;
const ctx = cv.getContext('2d')!;
const overlay = document.getElementById('overlay')!;
const hud = document.getElementById('hud')!;
const $ = (id: string) => document.getElementById(id)!;
const hpFill = $('hpfill'), hpNum = $('hpnum'), waveEl = $('wave'), scoreEl = $('score'), killsEl = $('kills'), goldEl = $('gold');
const modal = $('modal');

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
      <p class="sub">다가오는 적을 손가락으로 집어<br>높이 던지고 떨어뜨려 성을 지키세요.<br>던진 적으로 다른 적을 쓰러뜨리면 콤보!<br>성 안에 떨어뜨리면 아군이 됩니다.</p>`;
    overlay.append(button('시작하기', () => game.start()));
    const s = button('⚙️ 소리 설정', openSettings);
    s.classList.add('small');
    overlay.append(s);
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
  } else if (p === 'shop') {
    overlay.className = 'dim scroll';
    renderShop();
  } else if (p === 'over' || p === 'win') {
    overlay.className = 'dim';
    const head = p === 'win' ? '성을 지켜냈습니다!' : '성이 함락됐습니다';
    overlay.innerHTML = `
      <p class="title" style="font-size:40px">${head}</p>
      <p class="result">점수 ${game.score}<br>처치 ${game.kills}명<br>최대 콤보 ${game.maxCombo}<br>${p === 'win' ? `${WAVE_COUNT}웨이브 모두 방어` : `웨이브 ${game.wave}에서 패배`}</p>`;
    overlay.append(button('다시 하기', () => game.start()));
  }
}
// ---- 상점과 기술 트리 ----
let shopTab: 'shop' | 'tree' = 'shop';
function renderShop() {
  overlay.innerHTML = `
    <div class="shop">
      <div class="shop-head"><b>정비 시간</b><span class="gold">💰 ${game.gold}</span></div>
      <p class="hint">웨이브 보너스 +${game.waveBonus}G 포함. 남은 금화는 다음 웨이브로 이월됩니다.</p>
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
    const hp = `${Math.ceil(game.castleHp)}/${game.maxHp()}`;
    const tw = `${game.cap('L')}명씩`;
    for (const it of SHOP) {
      const cost = game.shopCost(it.id);
      const lv = game.upg(it.id);
      const state = it.id === 'repair' ? `체력 ${hp}` : it.id === 'cap' ? `지금 ${tw}` : `${lv}/${it.max}단계`;
      const b = document.createElement('button');
      b.className = 'item';
      b.disabled = cost === null || cost > game.gold;
      b.innerHTML = `<span class="ic">${it.icon}</span><span class="tx"><b>${it.name}</b><small>${it.desc}</small><small class="st">${state}</small></span><span class="price">${cost === null ? '완료' : `${cost}G`}</span>`;
      b.addEventListener('click', () => {
        if (game.buy(it.id)) renderShop();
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
        const st = game.skillState(n.id);
        const b = document.createElement('button');
        b.className = `node ${st}`;
        b.disabled = st !== 'next' || n.cost > game.gold;
        b.innerHTML = `<span class="ic">${n.icon}</span><b>${n.name}</b><small>${n.desc}</small><span class="price">${st === 'owned' ? '배움' : `${n.cost}G`}</span>`;
        b.addEventListener('click', () => {
          if (game.learn(n.id)) renderShop();
        });
        col.append(b);
      }
      pane.append(col);
    }
  }
  const go = button(`웨이브 ${game.wave + 1} 시작`, () => game.nextWave());
  go.classList.add('go');
  overlay.querySelector('.shop')!.append(go);
}

// ---- 설정 (소리 스타일, 음소거). 열려 있는 동안 게임을 멈춘다 ----
let settingsOpen = false;
function openSettings() {
  settingsOpen = true;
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
  const close = button('닫기', closeSettings);
  modal.querySelector('.sheet')!.append(close);
}
function closeSettings() {
  settingsOpen = false;
  modal.className = '';
  modal.innerHTML = '';
}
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
const last = { hp: -1, wave: -1, score: -1, kills: -1, gold: -1 };
function updateHud() {
  const hp = Math.ceil(game.castleHp);
  if (hp * 1000 + game.maxHp() !== last.hp) {
    last.hp = hp * 1000 + game.maxHp();
    hpFill.style.width = `${Math.min(100, (hp / game.maxHp()) * 100)}%`;
    hpFill.classList.toggle('low', hp <= 30);
    hpNum.textContent = String(hp);
  }
  if (game.wave !== last.wave) waveEl.textContent = String((last.wave = game.wave));
  if (game.score !== last.score) scoreEl.textContent = String((last.score = game.score));
  if (game.kills !== last.kills) killsEl.textContent = String((last.kills = game.kills));
  if (game.gold !== last.gold) goldEl.textContent = String((last.gold = game.gold));
}

let prev = performance.now();
function frame(now: number) {
  if (!settingsOpen) game.update((now - prev) / 1000);
  prev = now;
  draw(ctx, game, now);
  updateHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = game;
