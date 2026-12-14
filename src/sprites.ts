// 그림 파일(배경, 파란집, 기체, 일꾼, 인물)을 불러 둔다.
// 그림 묶음은 아래 glob 경로 한 곳에서 고른다. 지금은 평면 포스터풍(art/flat, 2026-12-15).
// 회화풍으로 돌아가려면 경로의 flat 을 bluebird-paint 로, 픽셀아트는 bluebird 로 바꾼다 (scripts/slice-sprites.py 로 잘라 둔 sprites/ 폴더).
// 새 시트를 넣으면: python3 scripts/slice-sprites.py art/flat 로 sprites/ 를 다시 만든다.
// style.css 의 아트 v5 묶음도 같은 sprites/ 폴더를 가리킨다.

const FILES = import.meta.glob('../art/flat/sprites/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export type SpriteName =
  | 'house' | 'bg-c1' | 'bg-c2' | 'bg-c3'
  | 'enemy-basic' | 'enemy-drone' | 'enemy-heavy' | 'enemy-giant' | 'enemy-boss'
  | 'enemy-crab' | 'enemy-shield' | 'enemy-bomber' | 'enemy-hook' | 'enemy-smoke'
  | 'ally-archer' | 'ally-crossbow' | 'ally-wizard' | 'ally-pyro' | 'ally-frost'
  | 'hero-romi' | 'hero-finn' | 'hero-aida'
  | 'map-c1' | 'map-c2' | 'map-c3' | 'enemy-boss2' | `ui-${string}` | `card-${string}` | `tree-${string}` | `shop-${string}`
  | `booster-${string}` | `power-${string}` | `screen-${string}`
  | 'hero-glove' | `face-${string}` | `story-${string}` | `ally-${string}`;

const urls: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) urls[path.split('/').pop()!.replace('.webp', '')] = url;

const imgs = new Map<string, HTMLImageElement>();
const watchers: (() => void)[] = [];
let pending = 0;

// 받는 순서 (첫 화면을 빨리 띄우려고 한꺼번에 받지 않는다)
// 0 제목 그림, 1 UI 조각, 2 1막 지도, 3 판에 쓰는 그림(1막 배경, 집, 기체, 일꾼, 인물, 효과),
// 4 카드, 부스터, 파워업, 2막과 3막 배경, 5 나머지(결과, 보상, 배지, 상점, 성장 나무)
// 이야기 그림(story-*)은 미리 받지 않고 이야기 장면이 열릴 때 받는다
function tier(n: string) {
  if (n === 'screen-title') return 0;
  if (n.startsWith('ui-')) return 1;
  if (n === 'map-c1') return 2; // 다른 막 지도는 지도 화면이 열 때 바로 받으므로 뒤로
  if (n === 'bg-c1' || /^(house|enemy-|pose-|ally-|hero-|fx-|face-)/.test(n)) return 3;
  if (/^(bg-|power-|booster-|card-)/.test(n)) return 4;
  return 5;
}
const BATTLE = 3;
const queue = Object.keys(urls)
  .filter((n) => !n.startsWith('story-'))
  .sort((a, b) => tier(a) - tier(b) || a.localeCompare(b));
let battleLeft = queue.filter((n) => tier(n) <= BATTLE).length;
const battleTotal = battleLeft;
const battleWatchers: (() => void)[] = [];
let active = 0;
const PARALLEL = 4; // 한 번에 받는 수: 앞 순서 그림이 뒤 그림에 대역폭을 뺏기지 않게
// 제목 그림이 올 때까지는 다른 그림을 받지 않는다 (제목 그림이 늦게 와도 2.5초 뒤에는 연다)
let gate = true;
const openGate = () => {
  if (!gate) return;
  gate = false;
  pump();
};
setTimeout(openGate, 2500);

// 다 불러오면 한 번 부른다 (배경을 미리 합쳐 두는 쪽에서 쓴다)
export function onSprites(f: () => void) {
  watchers.push(f);
}

export function spriteUrl(name: SpriteName) {
  return urls[name] ?? '';
}

function pump() {
  while (active < (gate ? 1 : PARALLEL) && queue.length) {
    const name = queue.shift()!;
    const im = new Image();
    im.decoding = 'async';
    if (tier(name) >= BATTLE) (im as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'low';
    active++;
    im.onload = im.onerror = () => {
      active--;
      pending--;
      if (name === 'screen-title') openGate();
      if (tier(name) <= BATTLE) battleLeft--;
      if (battleLeft === 0) battleWatchers.splice(0).forEach((f) => f());
      if (pending === 0) for (const f of watchers) f();
      pump();
    };
    im.src = urls[name];
    imgs.set(name, im);
  }
}
pending = queue.length;
pump();

// 불러오기 전이면 null
export function sprite(name: SpriteName): HTMLImageElement | null {
  const im = imgs.get(name);
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

export const spritesReady = () => pending === 0;
// 판을 시작할 그림이 다 왔는지, 얼마나 왔는지 (0..1). chapter: 0부터, 그 막 배경도 있어야 한다
const bgName = (chapter: number) => `bg-c${chapter + 1}`;
const bgDone = (chapter: number) => {
  const im = imgs.get(bgName(chapter));
  return !urls[bgName(chapter)] || (!!im && im.complete);
};
export const battleReady = (chapter = 0) => battleLeft === 0 && bgDone(chapter);
export const battleProgress = () => (battleTotal ? 1 - battleLeft / battleTotal : 1);
export function onBattleReady(chapter: number, f: () => void) {
  // 그 막 배경을 아직 안 받기 시작했으면 줄 맨 앞으로
  const i = queue.indexOf(bgName(chapter));
  if (i > 0) queue.unshift(...queue.splice(i, 1));
  const check = () => {
    if (battleReady(chapter)) return f();
    battleWatchers.push(check);
  };
  check();
}
