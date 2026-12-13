// 첫 스테이지 안내: 로미, 아이다, 핀이 짧은 대사로 한 가지씩 알려 주고, 플레이어가 해 보면 다음으로 넘어간다.
// 순서: 높이 던지기, 던진 기체로 맞히기(콤보), 마당에 내려놓아 옥상 일꾼 만들기, 핀의 숨.
// 한 번 보면 저장한다(건너뛰어도). 설정 창에서 다시 볼 수 있다. 대사는 texts.ko.json 의 tutorial.
import type { PlayEv } from './game';
import { t } from './content/texts';
import { spriteUrl } from './sprites';

const KEY = 'dc.tutorial';
type Who = 'romi' | 'aida' | 'finn';
type Step = 'high' | 'combo' | 'convert' | 'power';
const STEPS: { id: Step; ask: Who; done: Who }[] = [
  { id: 'high', ask: 'romi', done: 'romi' },
  { id: 'combo', ask: 'aida', done: 'aida' },
  { id: 'convert', ask: 'aida', done: 'finn' },
  { id: 'power', ask: 'finn', done: 'finn' },
];
const DONE_MS = 1900, END_MS = 2400;

export function tutorialSeen() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
function markSeen(v: boolean) {
  try {
    if (v) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // 저장이 막히면 이번 실행 동안만
  }
}
export const resetTutorial = () => markSeen(false);

let box: HTMLElement | null = null;
let idx = -1; // 지금 단계. -1 이면 안내 없음
let waiting = false; // 지금 단계의 동작을 기다리는 중
let hidden = false;
let timer = 0;
const happened = new Set<Step>();
let opts: { root: HTMLElement; powers: HTMLElement; canPower: () => boolean };

export function initTutorial(o: typeof opts) {
  opts = o;
}

function el() {
  if (box) return box;
  box = document.createElement('div');
  box.id = 'tut';
  box.innerHTML = `<img class="tut-face" alt=""><div class="tut-body"><b class="tut-who"></b><p class="tut-line"></p><small class="tut-hint"></small></div><span class="tut-step"></span>`;
  const skip = document.createElement('button');
  skip.className = 'tut-skip';
  skip.type = 'button';
  skip.textContent = t('tutorial.skip');
  skip.addEventListener('click', stop);
  box.append(skip);
  opts.root.append(box);
  return box;
}

function say(who: Who, line: string, hint = '', step = '') {
  const b = el();
  b.querySelector<HTMLImageElement>('.tut-face')!.src = spriteUrl(`face-${who}`);
  b.querySelector('.tut-who')!.textContent = t(`tutorial.who.${who}`);
  b.querySelector('.tut-line')!.innerHTML = line;
  const h = b.querySelector<HTMLElement>('.tut-hint')!;
  h.innerHTML = hint;
  h.style.display = hint ? '' : 'none';
  b.querySelector('.tut-step')!.textContent = step;
  // 설정 같은 창이 열려 있으면 가린 채로 둔다 (main.ts 가 창을 닫을 때 covered 를 뗀다)
  const covered = document.getElementById('modal')?.classList.contains('open');
  b.className = `show who-${who}${hidden ? ' away' : ''}${covered ? ' covered' : ''}`;
  // 말할 때마다 살짝 튀어나온다
  b.style.animation = 'none';
  void b.offsetWidth;
  b.style.animation = '';
}

function glowPower(on: boolean) {
  opts.powers.children[1]?.classList.toggle('tut-glow', on);
}

function show() {
  clearTimeout(timer);
  // 이미 해 본 단계(순서보다 먼저 해 버린 것)와 쓸 수 없는 핀의 숨은 건너뛴다
  while (idx < STEPS.length && (happened.has(STEPS[idx].id) || (STEPS[idx].id === 'power' && !opts.canPower()))) idx++;
  if (idx >= STEPS.length) {
    glowPower(false);
    waiting = false;
    say('romi', t('tutorial.end'));
    markSeen(true);
    timer = window.setTimeout(close, END_MS);
    return;
  }
  const s = STEPS[idx];
  waiting = true;
  say(s.ask, t(`tutorial.${s.id}.line`), t(`tutorial.${s.id}.hint`), `${idx + 1}/${STEPS.length}`);
  glowPower(s.id === 'power');
}

// 시작했으면 true
export function startTutorial(force = false) {
  if (!force && tutorialSeen()) return false;
  happened.clear();
  idx = 0;
  hidden = false;
  show();
  return true;
}

export function tutorialActive() {
  return idx >= 0;
}

// 놀이 이벤트: 지금 기다리는 단계면 칭찬하고 다음으로
export function tutorialEvent(ev: PlayEv) {
  if (idx < 0 || ev === 'land') return;
  happened.add(ev);
  const s = STEPS[idx];
  if (!waiting || !s || s.id !== ev) return;
  waiting = false;
  glowPower(false);
  say(s.done, t(`tutorial.${s.id}.done`), '', `${idx + 1}/${STEPS.length}`);
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    idx++;
    show();
  }, DONE_MS);
}

// 카드 고르기 같은 판 밖 화면에서는 숨기고, 판이 끝나면 닫는다(본 것으로 친다)
export function tutorialPhase(p: string) {
  if (idx < 0) return;
  if (p === 'win' || p === 'over' || p === 'map' || p === 'title') {
    markSeen(true);
    close();
    return;
  }
  hidden = p !== 'play';
  box?.classList.toggle('away', hidden);
  if (!hidden && waiting && STEPS[idx]?.id === 'power') glowPower(true);
}

function close() {
  clearTimeout(timer);
  glowPower(false);
  idx = -1;
  waiting = false;
  box?.remove();
  box = null;
}

function stop() {
  markSeen(true);
  close();
}
