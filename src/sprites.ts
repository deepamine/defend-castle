// 그림 파일(배경, 파란집, 기체, 일꾼, 인물)을 불러 둔다.
// 그림 묶음은 아래 glob 경로 한 곳에서 고른다. 지금은 회화풍(art/bluebird-paint).
// 픽셀아트로 돌아가려면 경로의 bluebird-paint 를 bluebird 로 바꾼다 (scripts/slice-sprites.py 로 잘라 둔 sprites/ 폴더).
// 새 시트를 넣으면: python3 scripts/slice-sprites.py art/bluebird-paint 로 sprites/ 를 다시 만든다.

const FILES = import.meta.glob('../art/bluebird-paint/sprites/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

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

// 다 불러오면 한 번 부른다 (배경을 미리 합쳐 두는 쪽에서 쓴다)
export function onSprites(f: () => void) {
  watchers.push(f);
}

export function spriteUrl(name: SpriteName) {
  return urls[name] ?? '';
}

for (const [name, url] of Object.entries(urls)) {
  const im = new Image();
  im.decoding = 'async';
  pending++;
  im.onload = im.onerror = () => {
    pending--;
    if (pending === 0) for (const f of watchers) f();
  };
  im.src = url;
  imgs.set(name, im);
}

// 불러오기 전이면 null
export function sprite(name: SpriteName): HTMLImageElement | null {
  const im = imgs.get(name);
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

export const spritesReady = () => pending === 0;
