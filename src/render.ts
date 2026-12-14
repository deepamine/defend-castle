import type { AllyType } from './allies';
import { Game, Enemy, Kind, W, H, GROUND, CASTLE_L, CASTLE_R, CASTLE_X, SPIKE_W, EFFECT_LIFE, HOUSE, TOWER_X, SMOKE_R, allySlot } from './game';
import { NECK, HIP } from './physics';
import { t as tr } from './content/texts';
import { C2, PAL, seed, rr, rgba, mix, surface, mk, glow, line, carve, place, Carved, CarveOpt, KR, BONE, GOLD, fontVer, onFonts } from './art';
import { sprite, spriteUrl, onSprites, SpriteName } from './sprites';

const INK = '#0c1020';

let bgScale = 0;
let theme = 0;
let back: HTMLCanvasElement | null = null; // 배경 그림과 파란집을 합쳐 둔 것 (흔들리지 않음)
let puff: HTMLCanvasElement | null = null;
let glowSpr: HTMLCanvasElement | null = null;

// 막마다 배경 하나: 이태원 골목, 공원 언덕, 남산 지원선
function themeOf(chapter: number) {
  return Math.max(0, Math.min(2, chapter));
}

// ---------------- 배경과 파란집 ----------------
// 배경 그림(752x1344)에서 걷는 바닥이 있는 높이. 이 줄이 게임 땅(GROUND)에 오게 늘려 화면을 덮는다
const BG_GROUND = [900, 1000, 1010];
const BG_K = 1; // 배경 배율 (땅 위쪽이 길게 보이게 크게 잘라 하늘을 줄인다)
// 파란집 그림(house.webp, 411x720 기준)의 자리: 벽 왼쪽과 오른쪽, 영어 간판, 옥탑 문 창
const HOUSE_ART = { w: 422, h: 720, bodyL: 10, bodyR: 400, sign: [170, 557, 215, 612], win: [276, 60, 314, 110] }; // 밝은 버전 house (422x720). 평면 포스터풍 house(423x720)도 같은 자리: 옥탑 문 창이 win, sign 은 대문과 가게 사이 빈 벽
const HS = (HOUSE.r - HOUSE.l) / (HOUSE_ART.bodyR - HOUSE_ART.bodyL); // 집 그림 1px 이 게임에서 몇 px 인지
const hx = (x: number) => HOUSE.l + (x - HOUSE_ART.bodyL) * HS;
const hy = (y: number) => GROUND - (HOUSE_ART.h - y) * HS;

function drawBg(g: C2, chapter: number, w = W, h = H, ground = GROUND) {
  const bg = sprite(`bg-c${chapter + 1}` as SpriteName);
  if (!bg) {
    g.fillStyle = '#2a3040';
    g.fillRect(0, 0, w, h);
    return;
  }
  const k = Math.max(BG_K * (ground / GROUND), w / bg.naturalWidth, h / bg.naturalHeight);
  const dw = bg.naturalWidth * k;
  g.drawImage(bg, (w - dw) / 2, ground - BG_GROUND[chapter] * k, dw, bg.naturalHeight * k);
  if (chapter === 2) {
    // 3막 밤: 땅 바로 위 부두 건물이 어두워 같은 어두운 올리브 기체가 묻힌다. 물안개 띠를 깔아 기체 뒤를 한 단계 밝힌다
    const fog = g.createLinearGradient(0, ground - 190 * (ground / GROUND), 0, ground);
    fog.addColorStop(0, 'rgba(120,140,178,0)');
    fog.addColorStop(0.55, 'rgba(120,140,178,0.5)');
    fog.addColorStop(1, 'rgba(132,152,188,0.62)');
    g.fillStyle = fog;
    g.fillRect(0, ground - 190 * (ground / GROUND), w, 190 * (ground / GROUND));
  }
}

// 파란집: 그림을 놓고, 영어 간판은 한글 수리 판으로 가린다
function drawHouse(g: C2) {
  const im = sprite('house');
  if (!im) return;
  // 바닥 그림자
  const sh = g.createRadialGradient(CASTLE_X, GROUND, 10, CASTLE_X, GROUND, 110);
  sh.addColorStop(0, 'rgba(10,8,20,0.45)');
  sh.addColorStop(1, 'rgba(10,8,20,0)');
  g.fillStyle = sh;
  g.fillRect(CASTLE_X - 110, GROUND - 14, 220, 28);
  g.drawImage(im, hx(0), hy(0), HOUSE_ART.w * HS, HOUSE_ART.h * HS);
  const [x0, y0, x1, y1] = HOUSE_ART.sign;
  const sx = hx(x0), sy = hy(y0), sw = (x1 - x0) * HS, shh = (y1 - y0) * HS;
  // 평면 포스터풍 집(art/flat)은 이 자리가 빈 벽이다: 먹 테두리 종이 판에 먹 글자
  g.fillStyle = '#26302a';
  g.fillRect(sx - 0.5, sy - 0.5, sw + 1, shh + 1);
  g.fillStyle = '#efe6d0';
  g.fillRect(sx + 0.8, sy + 0.8, sw - 1.6, shh - 1.6);
  g.fillStyle = '#26302a';
  g.font = `800 ${Math.round(sw * 0.42)}px ${KR}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('수', sx + sw / 2, sy + shh * 0.32);
  g.fillText('리', sx + sw / 2, sy + shh * 0.7);
}

function buildScene(scale: number) {
  const b = surface(W, H, scale);
  b.g.imageSmoothingQuality = 'high';
  drawBg(b.g, theme);
  drawHouse(b.g);
  back = b.c;
}
onSprites(() => {
  if (bgScale) buildScene(bgScale);
  // 색 입힌 그림을 미리 만들어 둬서 처음 맞을 때 끊기지 않게
  for (const a of Object.values(ENEMY_ART).concat([{ name: 'enemy-giant', h: 0 }])) {
    if (!sprite(a.name)) continue;
    tinted(a.name, 'hurt');
    tinted(a.name, 'frozen');
  }
  if (sprite('enemy-basic')) tinted('enemy-basic', 'freed');
});

function buildCommon(scale: number) {
  const p = surface(64, 64, scale);
  const pg = p.g.createRadialGradient(32, 32, 0, 32, 32, 32);
  pg.addColorStop(0, rgba('#c9c4c0', 0.7));
  pg.addColorStop(1, rgba('#c9c4c0', 0));
  p.g.fillStyle = pg;
  p.g.fillRect(0, 0, 64, 64);
  puff = p.c;
  const gs = surface(64, 64, scale);
  const gg = gs.g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gg.addColorStop(0, 'rgba(255,255,255,0.95)');
  gg.addColorStop(0.25, rgba(PAL.toxic, 0.8));
  gg.addColorStop(1, rgba(PAL.toxic, 0));
  gs.g.fillStyle = gg;
  gs.g.fillRect(0, 0, 64, 64);
  glowSpr = gs.c;
}

export function setTheme(chapter: number) {
  const t = themeOf(chapter);
  if (t === theme) return;
  theme = t;
  if (bgScale) buildScene(bgScale);
}

export function resizeRender(scale: number) {
  if (scale === bgScale) return;
  bgScale = scale;
  buildScene(scale);
  buildCommon(scale);
  textCache.clear();
  fitted.clear();
}
onFonts(() => {
  textCache.clear();
  if (bgScale) buildScene(bgScale);
});

// 공유 이미지용: 배경과 파란집을 (w, h) 캔버스에 땅이 groundY 에 오게 그린다
export function drawSceneAt(ctx: C2, chapter: number, w: number, h: number, groundY: number, houseK = 1) {
  drawBg(ctx, themeOf(chapter), w, h, groundY);
  const k = houseK;
  ctx.save();
  ctx.translate(w / 2 - CASTLE_X * k, groundY - GROUND * k);
  ctx.scale(k, k);
  drawHouse(ctx);
  ctx.restore();
}

// ---------------- 기체와 일꾼 그림 ----------------
// 그림은 모두 왼쪽을 본다(기체) / 오른쪽을 본다(일꾼). h 는 화면에서의 키(px)
const ENEMY_ART: Record<Kind, { name: SpriteName; h: number }> = {
  basic: { name: 'enemy-basic', h: 92 },
  balloon: { name: 'enemy-drone', h: 112 },
  heavy: { name: 'enemy-heavy', h: 124 },
  giant: { name: 'enemy-boss', h: 210 },
  crab: { name: 'enemy-crab', h: 80 },
  shield: { name: 'enemy-shield', h: 108 },
  bomber: { name: 'enemy-bomber', h: 70 },
  hook: { name: 'enemy-hook', h: 112 },
  smoke: { name: 'enemy-smoke', h: 118 },
};
const ALLY_H = 54; // 옥상 자리를 다 채워도 덜 겹치게 조금 줄임
const FROST = '#cfe9ff';
const FREED_H = 48;

// 방패 기체는 징발 기체와 같은 노랑이라 방패를 놓치면 헷갈린다. 그림을 새로 그리지 않고 칠만 바꾼다:
// 노란 몸통은 올리브색, 앞 어깨는 방패와 같은 노랑검정 사선 줄무늬. 방패(0, 1장의 왼쪽)와 머리 등불은 그대로
// SHIELD_CUT: 방패가 덮는 칸 (x, y 보다 왼쪽 위는 방패), SHIELD_PAD: 어깨 타원 (가운데 x, y, 반지름 x, y). 원본 그림 px
const SHIELD_CUT: Record<number, [number, number]> = { 0: [97, 262], 1: [93, 262] };
const SHIELD_PAD: Record<number, [number, number, number, number]> = { 0: [121, 91, 22, 24], 1: [119, 90, 22, 24], 2: [110, 92, 26, 24], 3: [163, 110, 22, 20] };
const paintedCache = new Map<string, HTMLCanvasElement | null>();
// 평면 포스터풍(art/flat)은 방패 기체를 처음부터 올리브 몸에 다른 실루엣으로 그렸으므로 칠을 바꾸지 않는다.
// 회화풍(art/bluebird-paint)으로 돌아가면 RECOLOR_SHIELD 를 true 로
const RECOLOR_SHIELD = false;
function painted(name: SpriteName): HTMLCanvasElement | null {
  if (!RECOLOR_SHIELD) return null;
  const m = /^pose-shield-(\d)$/.exec(name);
  if (!m) return null;
  if (paintedCache.has(name)) return paintedCache.get(name)!;
  const im = sprite(name);
  if (!im) return null;
  const n = Number(m[1]);
  const c = mk(im.naturalWidth, im.naturalHeight);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0);
  let d: ImageData;
  try {
    d = g.getImageData(0, 0, c.width, c.height);
  } catch {
    paintedCache.set(name, null); // 그림을 읽지 못하면 원본 그대로
    return null;
  }
  const px = d.data, cut = SHIELD_CUT[n], pad = SHIELD_PAD[n];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (px[i + 3] < 8 || (cut && x < cut[0] && y < cut[1])) continue;
      const [h, sat, v] = hsv(px[i], px[i + 1], px[i + 2]);
      // 노란 칠 (녹슨 노랑 포함, 밝은 주황 등불은 뺀다)
      if (!((h > 0.105 && h < 0.19 && sat > 0.35) || (h > 0.07 && h <= 0.105 && sat > 0.45 && v < 0.8))) continue;
      let rgb: [number, number, number];
      const dx = pad ? (x - pad[0]) / pad[2] : 9, dy = pad ? (y - pad[1]) / pad[3] : 9;
      if (dx * dx + dy * dy < 1) rgb = Math.floor((x + y) / 9) % 2 ? rgbOf(0.14, 0.85, Math.min(1, v * 1.05)) : rgbOf(0.08, 0.3, v * 0.22);
      else rgb = rgbOf(0.2, sat * 0.5, v * 0.62);
      px[i] = rgb[0];
      px[i + 1] = rgb[1];
      px[i + 2] = rgb[2];
    }
  }
  g.putImageData(d, 0, 0);
  paintedCache.set(name, c);
  return c;
}
function hsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
  let h = 0;
  if (dl) h = mx === r ? ((g - b) / dl + 6) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4;
  return [h / 6, mx ? dl / mx : 0, mx / 255];
}
function rgbOf(h: number, s: number, v: number): [number, number, number] {
  const f = (k: number) => {
    const kk = (k + h * 6) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(kk, 4 - kk, 1))));
  };
  return [f(5), f(3), f(1)];
}

// 맞았을 때(빨강), 얼었을 때(파랑), 풀려난 기체(아이다의 파란 신호) 색을 입힌 그림
const tints = new Map<string, HTMLCanvasElement>();
function tinted(name: SpriteName, kind: 'hurt' | 'frozen' | 'freed') {
  const key = name + kind;
  let c = tints.get(key);
  if (c) return c;
  const im = sprite(name)!;
  c = mk(im.naturalWidth, im.naturalHeight);
  const g = c.getContext('2d')!;
  g.drawImage(painted(name) ?? im, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = kind === 'hurt' ? 'rgba(220,60,40,0.3)' : kind === 'frozen' ? 'rgba(130,195,255,0.45)' : 'rgba(60,130,230,0.32)';
  g.fillRect(0, 0, c.width, c.height);
  if (kind === 'freed') {
    // 가슴께에 두른 파란 띠
    g.fillStyle = '#4a8fe0';
    g.fillRect(0, c.height * 0.52, c.width, c.height * 0.07);
  }
  tints.set(key, c);
  return c;
}

// 화면 크기로 미리 줄여 둔 그림 (매 프레임 큰 그림을 줄여 그리지 않게). 화면 배율이 바뀌면 비운다
const fitted = new Map<string, HTMLCanvasElement>();
function fit(key: string, src: CanvasImageSource, iw: number, ih: number, h: number) {
  const k = `${key}|${h}`;
  let c = fitted.get(k);
  if (c) return c;
  const s = (h * (bgScale || 1)) / ih;
  if (s >= 0.9) return src; // 거의 그대로면 원본
  c = mk(Math.max(1, Math.round(iw * s)), Math.max(1, Math.round(ih * s)));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  // 한 번에 많이 줄이면 거칠어지니 반씩 줄인다
  let cur: CanvasImageSource = src, cw = iw, chh = ih;
  while (cw * 0.5 > c.width * 1.05) {
    const t = mk(Math.round(cw * 0.5), Math.round(chh * 0.5));
    const tg = t.getContext('2d')!;
    tg.imageSmoothingQuality = 'high';
    tg.drawImage(cur, 0, 0, t.width, t.height);
    cur = t;
    cw = t.width;
    chh = t.height;
  }
  g.drawImage(cur, 0, 0, c.width, c.height);
  fitted.set(k, c);
  return c;
}

// 그림을 발(아래 가운데) 기준으로 그린다. flip: 좌우 뒤집기, rot: 발 기준 기울기
function drawFoot(ctx: C2, src: CanvasImageSource, iw: number, ih: number, x: number, y: number, h: number, flip: boolean, rot = 0) {
  const w = (iw / ih) * h;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(src, -w / 2, -h, w, h);
  ctx.restore();
}

function enemyArt(e: Enemy, g: Game) {
  const a = ENEMY_ART[e.kind];
  // 1막 보스는 징발 크레인 기체에 탄 선봉대장
  if (e.kind === 'giant' && (g.stage?.chapter ?? 0) === 0) return { name: 'enemy-giant' as SpriteName, h: 215 };
  // 2막 보스는 블랙스완 포격선 (다리 달린 배)
  if (e.kind === 'giant' && g.stage?.chapter === 1 && sprite('enemy-boss2')) return { name: 'enemy-boss2' as SpriteName, h: 140 };
  return a;
}

// 기체 동작 그림 (poses/<id> 를 자른 pose-<id>-<n>). 걷기 3장을 돌려 쓰고, 던져지면 마지막 장
const POSE_SET: Partial<Record<Kind, string>> = { basic: 'basic', balloon: 'balloon', heavy: 'heavy', crab: 'amphib', bomber: 'bomber', hook: 'hook', shield: 'shield', smoke: 'smoke' };
function poseOf(e: Enemy, g: Game): { set: string; n: number } | null {
  let set = POSE_SET[e.kind];
  if (e.kind === 'giant') {
    const ch = g.stage?.chapter ?? 0;
    set = ch === 0 ? 'giant' : ch === 2 ? 'boss-c1' : undefined; // 1막 크레인, 3막 보행포대 (2막 포격선은 한 장)
  }
  if (!set || !sprite(`pose-${set}-0` as SpriteName)) return null;
  const walking = e.state === 'walk' && g.freezeT <= 0 && e.emerge >= 1;
  const cyc = (frames: number[]) => (walking ? frames[Math.floor(e.walkT * (3 + e.speed / 6)) % frames.length] : frames[0]);
  if (e.rag) {
    if (set === 'shield') return { set, n: e.shieldUp ? 0 : 3 };
    if (set === 'giant' || set === 'boss-c1') return { set, n: 0 };
    return { set, n: 3 };
  }
  if (set === 'shield') return { set, n: e.shieldUp ? cyc([0, 1]) : 2 };
  if (set === 'hook') return { set, n: e.climb > 0 && e.climb < 1 ? 2 : cyc([0, 1]) };
  if (set === 'bomber') return { set, n: Math.min(Math.abs(e.x - CASTLE_L), Math.abs(e.x - CASTLE_R)) < 70 ? 3 : cyc([0, 1, 2]) };
  if (set === 'boss-c1') return { set, n: e.state === 'attack' && Math.sin(g.time * 3) > 0.3 ? 2 : cyc([0, 1]) };
  return { set, n: cyc([0, 1, 2]) };
}

function drawEnemy(ctx: C2, e: Enemy, g: Game) {
  const art = enemyArt(e, g);
  const pose = poseOf(e, g);
  const name = (pose ? `pose-${pose.set}-${pose.n}` : art.name) as SpriteName;
  const im = sprite(name) ?? sprite(art.name);
  if (!im) return;
  const ref = pose ? sprite(`pose-${pose.set}-0` as SpriteName) ?? im : im;
  const frozen = g.freezeT > 0 || e.slowT > 0;
  const tk = e.hurtT > 0 ? 'hurt' : frozen && !e.rag ? 'frozen' : '';
  // 장마다 키가 다르다 (같은 배율로 잘라 둠): 첫 장 키를 art.h 에 맞춘다
  const h = art.h * (im.naturalHeight / ref.naturalHeight);
  const src: CanvasImageSource = fit(name + tk, tk ? tinted(name, tk) : painted(name) ?? im, im.naturalWidth, im.naturalHeight, Math.round(h));
  const flip = e.dir > 0; // 그림은 왼쪽을 본다. 왼쪽에서 오는 기체는 뒤집는다
  const w = (im.naturalWidth / im.naturalHeight) * h;

  if (e.charged) glow(ctx, g.center(e).x, g.center(e).y, 30 * e.s, PAL.toxic, 0.6);

  if (e.rag) {
    // 들리거나 날아가는 동안: 몸통 방향대로 그림을 돌린다
    const p = e.rag.pts, c = e.rag.center();
    const ang = Math.atan2(p[NECK].x - p[HIP].x, p[HIP].y - p[NECK].y);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(ang);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(src, -w / 2, -h * 0.55, w, h);
    ctx.restore();
  } else {
    const fy = g.footY(e);
    const t = e.walkT * (e.kind === 'giant' ? 3 : e.kind === 'heavy' ? 5 : 8);
    const moving = e.state === 'walk' && g.freezeT <= 0 && e.emerge >= 1;
    const bob = moving ? -Math.abs(Math.sin(t)) * (pose ? 0.6 : 1.6) : 0;
    const rot = moving ? Math.sin(t) * (pose ? 0.01 : 0.035) : e.state === 'attack' ? Math.sin(g.time * 9 + e.id) * 0.07 * (flip ? 1 : -1) : 0;
    if (e.climb <= 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(e.x, GROUND, w * 0.38, 3.5 * e.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.kind === 'hook' && e.climb > 0) {
      // 옥상 난간에 건 갈고리 줄
      const rx = e.dir > 0 ? CASTLE_L + 4 : CASTLE_R - 4;
      ctx.strokeStyle = '#8a7a5a';
      ctx.lineWidth = 1.2;
      line(ctx, rx, HOUSE.deck - 8, e.x, fy - h * 0.8);
    }
    if (e.emerge < 1) {
      // 물에서 올라오는 중: 땅 아래는 가린다
      ctx.save();
      ctx.beginPath();
      ctx.rect(e.x - w, fy - h * 2, w * 2, h * 2 + 2);
      ctx.clip();
      drawFoot(ctx, src, im.naturalWidth, im.naturalHeight, e.x, fy + (1 - e.emerge) * h, h, flip);
      ctx.restore();
    } else {
      const x = e.climb >= 1 ? e.x + e.dir * 12 : e.x;
      drawFoot(ctx, src, im.naturalWidth, im.naturalHeight, x, fy + bob, h, flip, rot);
    }
    if (e.shieldUp && e.state !== 'dead') {
      // 방패 앞에 옅은 쇳빛
      ctx.strokeStyle = 'rgba(220,230,245,0.35)';
      ctx.lineWidth = 2;
      const sx = e.x - e.dir * w * 0.34;
      line(ctx, sx, fy - h * 0.15, sx, fy - h * 0.8);
    }
  }

  if (e.state !== 'dead' && e.hp < e.maxHp && e.kind !== 'giant') {
    const c = g.center(e);
    const bw = Math.min(64, 22 * e.s), y = c.y - h * 0.6 - 6;
    // 평면 포스터풍: 먹 테두리에 종이색 막대, 얼마 안 남으면 주홍
    ctx.fillStyle = 'rgba(28,30,28,0.9)';
    ctx.fillRect(c.x - bw / 2 - 2, y - 2, bw + 4, 10);
    ctx.fillStyle = 'rgba(239,230,208,0.22)';
    ctx.fillRect(c.x - bw / 2, y, bw, 6);
    ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#efe6d0' : '#d8482e';
    ctx.fillRect(c.x - bw / 2, y, (bw * Math.max(0, e.hp)) / e.maxHp, 6);
  }
}

// ---------------- 효과 그림 (fx/fx1, fx2 를 자른 fx-*) ----------------
// 짧게 커졌다 사라진다: k 는 0..1 진행, size 는 다 커졌을 때 긴 변(px)
function fx(ctx: C2, name: string, x: number, y: number, size: number, k: number, rot = 0, a0 = 1) {
  const im = sprite(name as SpriteName);
  if (!im) return false;
  const grow = 0.55 + 0.55 * (1 - Math.pow(1 - Math.min(1, k * 1.4), 3));
  const a = (k < 0.12 ? k / 0.12 : 1 - Math.pow((k - 0.12) / 0.88, 1.6)) * a0;
  if (a <= 0) return true;
  const sc = (size * grow) / Math.max(im.naturalWidth, im.naturalHeight);
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(x, y);
  if (rot || k) ctx.rotate(rot + k * 0.25);
  ctx.drawImage(fit(name, im, im.naturalWidth, im.naturalHeight, Math.round(im.naturalHeight * size / Math.max(im.naturalWidth, im.naturalHeight))), (-im.naturalWidth * sc) / 2, (-im.naturalHeight * sc) / 2, im.naturalWidth * sc, im.naturalHeight * sc);
  ctx.restore();
  return true;
}
// 날아가는 탄: 진행 방향으로 돌린 그림 (크기 고정)
function shot(ctx: C2, name: string, x: number, y: number, len: number, ang: number) {
  const im = sprite(name as SpriteName);
  if (!im) return false;
  const h = (len * im.naturalHeight) / im.naturalWidth;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.drawImage(fit(name, im, im.naturalWidth, im.naturalHeight, Math.max(4, Math.round(h))), -len * 0.7, -h / 2, len, h);
  ctx.restore();
  return true;
}

// 연막 기체 둘레의 연기
function drawSmoke(ctx: C2, g: Game) {
  const sm = sprite('fx-smoke' as SpriteName);
  if (sm) {
    for (const e of g.enemies) {
      if (e.kind !== 'smoke' || e.state === 'dead') continue;
      const c = g.center(e);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.25 + g.time * 0.2 + e.id, r = SMOKE_R * (0.3 + 0.12 * i);
        const k = ((g.time * 0.25 + i * 0.2) % 1);
        fx(ctx, 'fx-smoke', c.x + Math.cos(a) * r, c.y - 20 + Math.sin(a) * r * 0.5 - k * 20, 120, 0.3 + k * 0.6, i, 0.55);
      }
    }
    return;
  }
  if (!puff) return;
  for (const e of g.enemies) {
    if (e.kind !== 'smoke' || e.state === 'dead') continue;
    const c = g.center(e);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + g.time * 0.25 + e.id, r = SMOKE_R * (0.35 + 0.45 * ((i * 37) % 10) / 10);
      const px = c.x + Math.cos(a) * r, py = c.y - 10 + Math.sin(a) * r * 0.55, s = 34 + (i % 3) * 12;
      ctx.globalAlpha = 0.32;
      ctx.drawImage(puff, px - s, py - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
  }
}

// 옥상 일꾼: 그림은 오른쪽을 본다. 왼쪽 옥상은 왼쪽, 오른쪽 옥상은 오른쪽, 옥탑은 번갈아
const ALLY_ART: Record<AllyType, SpriteName> = { archer: 'ally-archer', crossbow: 'ally-crossbow', wizard: 'ally-wizard', pyro: 'ally-pyro', frost: 'ally-frost' };
// 일꾼 쏘는 동작 그림에서 몸 가운데가 상자 폭의 몇 할인지 (scripts/slice-sprites.py 가 쓰는 ally-poses.json 값)
const ALLY_BODY: Record<AllyType, number> = { archer: 0.411, crossbow: 0.312, wizard: 0.385, pyro: 0.314, frost: 0.265 };
function drawAlly(ctx: C2, u: { type: AllyType; freed?: boolean; shotAt?: number }, x: number, y: number, faceLeft: boolean, time: number, now: number) {
  if (u.freed) {
    const im = sprite('enemy-basic');
    if (!im) return;
    // 풀려난 징발 기체: 파란 띠를 두르고 같은 일을 한다 (기체 그림은 왼쪽을 본다)
    drawFoot(ctx, fit('freed', tinted('enemy-basic', 'freed'), im.naturalWidth, im.naturalHeight, FREED_H), im.naturalWidth, im.naturalHeight, x, y, FREED_H, !faceLeft);
    if (u.type === 'wizard') glow(ctx, x + (faceLeft ? -12 : 12), y - 16, 9, PAL.toxic, 0.5 + 0.3 * Math.sin(time * 9));
    return;
  }
  // 쏘는 동작 3장(겨누기, 쏘기, 되돌리기). 세 장은 같은 상자라 몸 가운데(ALLY_BODY)를 발 자리에 맞춘다
  const since = u.shotAt === undefined ? 9 : now - u.shotAt;
  const fr = since < 0.14 ? 1 : since < 0.4 ? 2 : 0;
  const pn = `ally-${u.type}-${fr}` as SpriteName, pim = sprite(pn);
  if (pim) {
    const iw = pim.naturalWidth, ih = pim.naturalHeight, h = ALLY_H * 1.04, w = (iw / ih) * h;
    ctx.save();
    ctx.translate(x, y);
    if (faceLeft) ctx.scale(-1, 1);
    ctx.drawImage(fit(pn, pim, iw, ih, h), -w * ALLY_BODY[u.type], -h, w, h);
    ctx.restore();
    return;
  }
  const name = ALLY_ART[u.type], im = sprite(name);
  if (!im) return;
  drawFoot(ctx, fit(name, im, im.naturalWidth, im.naturalHeight, ALLY_H), im.naturalWidth, im.naturalHeight, x, y, ALLY_H, faceLeft);
}

// 로미의 하역 장갑: 잡은 자리에 손가락이 아래로 기체를 움켜쥔다. 놓으면 짧은 바람 줄
const lastGrab = new Map<number, { x: number; y: number; px: number; py: number; e: Enemy }>();
const whooshes: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
function drawGlove(ctx: C2, x: number, y: number, tilt: number, open: number) {
  const im = sprite('hero-glove');
  if (!im) return;
  // 기체의 회색 몸과 섞이지 않게 크게, 노을빛 테두리를 둘러 그린다
  const h = 66, w = (im.naturalWidth / im.naturalHeight) * h, src = fit('hero-glove', im, im.naturalWidth, im.naturalHeight, h);
  ctx.save();
  ctx.translate(x, y + 14);
  ctx.rotate(tilt);
  ctx.globalAlpha *= 1 - open;
  ctx.shadowColor = 'rgba(255,214,140,0.95)';
  ctx.shadowBlur = 7;
  ctx.drawImage(src, -w / 2, -h - open * 10, w, h);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.drawImage(src, -w / 2, -h - open * 10, w, h);
  ctx.restore();
}
function drawGrabs(ctx: C2, g: Game) {
  const t = g.time;
  for (const [id, gr] of g.grabs) {
    const p = gr.e.rag ? gr.e.rag.pts[gr.idx] : { x: gr.tx, y: gr.ty };
    const prev = lastGrab.get(id);
    const vx = prev ? p.x - prev.x : 0;
    lastGrab.set(id, { x: p.x, y: p.y, px: prev?.x ?? p.x, py: prev?.y ?? p.y, e: gr.e });
    drawGlove(ctx, p.x, p.y, Math.max(-0.5, Math.min(0.5, vx * 0.04)), 0);
  }
  for (const [id, lg] of lastGrab) {
    if (g.grabs.has(id)) continue;
    lastGrab.delete(id);
    const v = lg.e.rag ? lg.e.rag.vel(HIP) : { x: 0, y: 0 };
    if (Math.hypot(v.x, v.y) > 300) whooshes.push({ x: lg.x, y: lg.y, vx: v.x, vy: v.y, t });
  }
  // 바람 줄: 던진 쪽 반대로 휘어 나가는 흰 선 세 가닥이 0.3초 동안 사라진다. 손도 펴지며 흐려진다
  for (let i = whooshes.length - 1; i >= 0; i--) {
    const w = whooshes[i], k = (t - w.t) / 0.3;
    if (k >= 1 || k < 0) {
      whooshes.splice(i, 1);
      continue;
    }
    const sp = Math.hypot(w.vx, w.vy), ux = w.vx / sp, uy = w.vy / sp, nx = -uy, ny = ux;
    const L = Math.min(70, 25 + sp * 0.025);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    drawGlove(ctx, w.x, w.y, 0, Math.min(1, k * 1.6));
    ctx.lineCap = 'round';
    for (const [o, lw] of [[-9, 2], [0, 3.2], [9, 2]] as [number, number][]) {
      const sx = w.x + nx * o + ux * L * k * 0.6, sy = w.y + ny * o + uy * L * k * 0.6;
      ctx.strokeStyle = 'rgba(255,250,235,0.9)';
      ctx.lineWidth = lw * (1 - k * 0.6);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - ux * L * 0.5 + nx * o * 0.4, sy - uy * L * 0.5 + ny * o * 0.4, sx - ux * L, sy - uy * L);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// 옥탑 창의 핀
function drawFinn(ctx: C2, g: Game, time: number) {
  const im = sprite('hero-finn');
  if (!im) return;
  const [x0, y0, x1, y1] = HOUSE_ART.win;
  const wx = hx(x0), wy = hy(y0), ww = (x1 - x0) * HS, wh = (y1 - y0) * HS;
  ctx.save();
  ctx.beginPath();
  ctx.rect(wx, wy, ww, wh);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,190,110,0.55)';
  ctx.fillRect(wx, wy, ww, wh);
  const fh = wh * 3.6, fw = (im.naturalWidth / im.naturalHeight) * fh;
  ctx.drawImage(im, wx + ww / 2 - fw / 2, wy + wh * 0.12 + Math.sin(time * 1.3) * 0.4, fw, fh);
  ctx.restore();
  if (g.freezeT > 0) glow(ctx, wx + ww / 2, wy + wh / 2, 30, '#bfe3ff', 0.5);
}

// ---------------- 글자 ----------------
const textCache = new Map<string, Carved>();
// 깎은 글자에 그림자와 빛을 미리 구워 둔다 (매 프레임 shadowBlur를 쓰지 않으려고)
function baked(key: string, str: string, o: Omit<CarveOpt, 'S'>, glowCol?: string, gb = 20): Carved {
  const k = `${fontVer}|${key}|${str}`;
  let t = textCache.get(k);
  if (t) return t;
  if (textCache.size > 120) textCache.clear();
  const S = bgScale || 1;
  seed(str.length * 31 + 7);
  const T = carve(str, { ...o, S });
  const pad = gb + 16;
  const { c, g } = surface(T.W + pad * 2, T.H + pad * 2, S);
  place(g, T, T.W / 2 + pad, T.H / 2 + pad, { glow: glowCol, gb, px: S, sb: 12, so: 6 });
  t = { c, W: T.W + pad * 2, H: T.H + pad * 2 };
  textCache.set(k, t);
  return t;
}
function drawBaked(ctx: C2, t: Carved, x: number, y: number, s = 1, alpha = 1, rot = 0) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(t.c, (-t.W / 2) * s, (-t.H / 2) * s, t.W * s, t.H * s);
  ctx.restore();
}
// 자주 바뀌는 작은 글자는 깎지 않고 굵은 글꼴과 얇은 테두리로
function outlinedText(ctx: C2, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `800 ${size}px ${KR}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 9);
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---------------- 효과 ----------------
// 하늘에서 옥상으로 내려오는 파란 빛기둥 (지휘 회로가 끊기고 일꾼이 된다). 0.1초 동안 펼쳐지고 나머지 동안 가늘어지며 사라진다
function drawPillar(ctx: C2, x: number, baseY: number, t: number) {
  const k = t / EFFECT_LIFE.pillar;
  const a = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9;
  const w = 30 * (k < 0.1 ? 0.4 + 6 * k : 1 - 0.5 * (k - 0.1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gl = ctx.createLinearGradient(x - w * 1.6, 0, x + w * 1.6, 0);
  gl.addColorStop(0, rgba(PAL.toxic, 0));
  gl.addColorStop(0.5, rgba(PAL.toxic, 0.5 * a));
  gl.addColorStop(1, rgba(PAL.toxic, 0));
  ctx.fillStyle = gl;
  ctx.fillRect(x - w * 1.6, 0, w * 3.2, baseY);
  const core = ctx.createLinearGradient(x - w * 0.3, 0, x + w * 0.3, 0);
  core.addColorStop(0, 'rgba(240,255,210,0)');
  core.addColorStop(0.5, `rgba(230,245,255,${0.9 * a})`);
  core.addColorStop(1, 'rgba(240,255,210,0)');
  ctx.fillStyle = core;
  ctx.fillRect(x - w * 0.3, 0, w * 0.6, baseY);
  // 불꽃 혀와 불티
  ctx.fillStyle = rgba(PAL.toxic, 0.28 * a);
  for (let i = 0; i < 14; i++) {
    const fx = x + Math.sin(i * 12.9 + t * 3) * w * 0.8, fy = baseY - ((t * (220 + (i % 4) * 70) + i * 61) % baseY), fl = 18 + (i % 3) * 10;
    ctx.beginPath();
    ctx.moveTo(fx - 4, fy);
    ctx.lineTo(fx + 4, fy);
    ctx.lineTo(fx + Math.sin(i + t * 9) * 3, fy - fl);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(214,236,255,${a})`;
  for (let i = 0; i < 16; i++) {
    const sx = x + Math.sin(i * 37.7) * w * 1.1, sy = baseY - ((t * (160 + (i % 5) * 60) + ((i * 53) % 220)) % baseY);
    ctx.fillRect(sx - 1, sy - 2, 2, 4);
  }
  ctx.strokeStyle = rgba(PAL.toxic, 0.8 * a);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, baseY, 26 + 20 * k, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (glowSpr) ctx.drawImage(glowSpr, x - 50, baseY - 50, 100, 100);
  ctx.restore();
}
function burst(ctx: C2, x: number, y: number, k: number, size: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 - k;
  if (glowSpr) ctx.drawImage(glowSpr, x - size, y - size, size * 2, size * 2);
  ctx.strokeStyle = rgba(PAL.toxic, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, size * (0.4 + k), 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,236,210,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + i, r0 = size * (0.25 + 0.4 * k), r1 = size * (0.6 + 0.6 * k);
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
  }
  ctx.stroke();
  ctx.restore();
  // 돌 부스러기
  ctx.save();
  ctx.globalAlpha = 1 - k;
  ctx.fillStyle = mix(PAL.bladder, '#ffffff', 0.1);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = size * (0.3 + 1.1 * k), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r + 60 * k * k;
    ctx.fillRect(px - 2, py - 2, 3 + (i % 3), 3 + ((i + 1) % 3));
  }
  ctx.restore();
}

// 던진 기체가 남기는 연기와 노을빛 줄기
const trails = new Map<number, { x: number; y: number }[]>();
function updateTrails(g: Game) {
  const alive = new Set<number>();
  for (const e of g.enemies) {
    if (!(e.thrown && e.rag)) continue;
    alive.add(e.id);
    let tr = trails.get(e.id);
    if (!tr) trails.set(e.id, (tr = []));
    const n = e.rag.pts[NECK];
    tr.push({ x: n.x, y: n.y });
    if (tr.length > 16) tr.shift();
  }
  for (const id of trails.keys()) if (!alive.has(id)) trails.delete(id);
}
function drawTrails(ctx: C2) {
  for (const tr of trails.values()) {
    if (tr.length < 3) continue;
    if (puff) for (let i = 0; i < tr.length; i += 2) {
      const k = i / tr.length, r = 6 + 14 * k;
      ctx.globalAlpha = 0.15 + 0.35 * k;
      ctx.drawImage(puff, tr[i].x - r, tr[i].y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [w, a] of [[9, 0.18], [3, 0.7]] as [number, number][]) {
      ctx.strokeStyle = rgba(PAL.orange, a);
      ctx.lineWidth = w;
      ctx.beginPath();
      tr.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function draw(ctx: CanvasRenderingContext2D, g: Game, now: number) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  const time = now / 1000;
  if (back) ctx.drawImage(back, 0, 0, W, H);
  drawFinn(ctx, g, time);

  // 옥상 일꾼: 자리마다 하나씩 (난간 위, 처마, 옥탑방 지붕, 물탱크 위). 위에 선 일꾼부터 그린다
  const spots: [number, number, { type: AllyType; freed?: boolean; shotAt?: number }, boolean][] = [];
  for (const tw of ['M', 'L', 'R'] as const) {
    g.allies[tw].forEach((u, i) => {
      const [x, y] = allySlot(tw, i);
      spots.push([x, y, u, tw === 'L' ? true : tw === 'R' ? false : i % 2 === 1]);
    });
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, u, face] of spots) drawAlly(ctx, u, x, y, face, time, g.time);
  // 옥상마다 현재/정원: 안전모 그림과 숫자
  const count = (n: number, cap: number, x: number, y: number) => {
    const s = `${n}/${cap}`;
    ctx.font = `800 12px ${KR}`;
    const tw = ctx.measureText(s).width, hx0 = x - tw / 2 - 6;
    ctx.fillStyle = 'rgba(12,16,32,0.62)';
    ctx.beginPath();
    ctx.roundRect(hx0 - 9, y - 8.5, tw + 24, 17, 6);
    ctx.fill();
    ctx.fillStyle = PAL.orange;
    ctx.beginPath();
    ctx.arc(hx0, y + 2, 5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(hx0 - 6.5, y + 1.5, 13, 2);
    outlinedText(ctx, s, x + 6, y + 0.5, 12, n >= cap ? '#ffb3a7' : PAL.bone);
  };
  if (g.phase !== 'title') {
    count(g.allies.L.length, g.cap('L'), TOWER_X.L - 10, HOUSE.deck + 18);
    count(g.allies.R.length, g.cap('R'), TOWER_X.R + 6, HOUSE.deck + 18);
    count(g.allies.M.length, g.cap('M'), TOWER_X.M, HOUSE.room.t - 76);
  }

  // 가시
  if (g.has('spikes')) {
    // 철조망: 말뚝 사이에 가시 철사
    for (const l of [CASTLE_L - SPIKE_W, CASTLE_R]) {
      ctx.fillStyle = '#4a3a30';
      for (let x = l + 2; x < l + SPIKE_W; x += 22) ctx.fillRect(x, GROUND - 16, 3, 18);
      ctx.strokeStyle = '#9aa7b8';
      ctx.lineWidth = 1.2;
      for (const yy of [GROUND - 13, GROUND - 6]) {
        ctx.beginPath();
        for (let x = l; x <= l + SPIKE_W; x += 4) ctx.lineTo(x, yy + (x / 4) % 2 * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
      for (let x = l + 4; x < l + SPIKE_W; x += 8) line(ctx, x - 2, GROUND - 15, x + 2, GROUND - 11);
    }
  }

  // 적
  updateTrails(g);
  drawTrails(ctx);
  for (const e of g.enemies) {
    const fade = e.state === 'dead' ? Math.max(0, Math.min(1, 1 - (e.deadT - 1.6))) : 1;
    if (fade <= 0) continue;
    ctx.globalAlpha = fade;
    drawEnemy(ctx, e, g);
    // 타는 적: 몸 위에 흔들리는 불빛
    if (e.burnT > 0 && e.state !== 'dead') {
      const c = g.center(e);
      glow(ctx, c.x + Math.sin(g.time * 13 + e.id) * 3, c.y - 6 * e.s, 16 * e.s, PAL.orange, 0.55 + 0.2 * Math.sin(g.time * 17 + e.id));
    }
  }
  ctx.globalAlpha = 1;
  drawSmoke(ctx, g);
  drawGrabs(ctx, g);

  // 남산 보급 낙하: 지원 상자가 하늘에서 비스듬히 떨어진다
  for (const m of g.meteors) {
    const k = m.t / 0.45;
    const x = m.x + (1 - k) * 160, y = -40 + (GROUND - 20 + 40) * k;
    const crate = sprite('fx-crate' as SpriteName);
    if (crate) {
      const hh = 110, ww = (crate.naturalWidth / crate.naturalHeight) * hh;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(k * 9) * 0.12 - 0.15);
      ctx.drawImage(fit('fx-crate', crate, crate.naturalWidth, crate.naturalHeight, hh), -ww / 2, -hh * 0.8, ww, hh);
      ctx.restore();
      continue;
    }
    ctx.strokeStyle = 'rgba(243,230,208,0.35)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    line(ctx, x, y, x + 70, y - 120);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillStyle = INK;
    ctx.fillRect(-19, -19, 38, 38);
    ctx.fillStyle = PAL.brass;
    ctx.fillRect(-17, -17, 34, 34);
    ctx.strokeStyle = '#8a5a1a';
    ctx.lineWidth = 3;
    line(ctx, -15, -15, 15, 15);
    ctx.strokeRect(-14, -14, 28, 28);
    ctx.fillStyle = PAL.gate;
    ctx.fillRect(-17, -3, 34, 6);
    ctx.restore();
    glow(ctx, x, y, 34, PAL.orange, 0.5);
  }

  // 화살과 쇠뇌 살
  // 못과 작살
  // 못과 작살 그림 (없으면 선)
  const nailPic = !!sprite('fx-nail' as SpriteName);
  if (nailPic) for (const a of g.arrows) {
    if (a.kind === 'arrow') shot(ctx, 'fx-nail', a.x, a.y, 22, Math.atan2(a.vy, a.vx));
    else if (a.kind === 'bolt') shot(ctx, 'fx-harpoon', a.x, a.y, 40, Math.atan2(a.vy, a.vx));
  }
  if (!nailPic) for (const [kind, w, len, col] of [['arrow', 2, 9, '#c9cfd8'], ['bolt', 2.8, 20, '#9aa7b8']] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (const a of g.arrows) {
      if (a.kind !== kind) continue;
      const sp = Math.hypot(a.vx, a.vy) || 1;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x - (a.vx / sp) * len, a.y - (a.vy / sp) * len);
    }
    ctx.stroke();
  }
  // 불덩이와 얼음 조각
  for (const a of g.arrows) {
    const ang = Math.atan2(a.vy, a.vx);
    if (a.kind === 'fire' && shot(ctx, 'fx-torch', a.x, a.y, 40, ang)) continue;
    if (a.kind === 'ice' && shot(ctx, 'fx-foam', a.x, a.y, 34, ang)) continue;
    if (a.kind === 'fire') {
      glow(ctx, a.x, a.y, 20, PAL.orange, 0.8);
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'ice') {
      glow(ctx, a.x, a.y, 14, FROST, 0.6);
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(ang);
      ctx.fillStyle = FROST;
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(0, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 효과
  for (const f of g.effects) {
    // 그림 효과 (있으면 이것으로 그리고 넘어간다)
    const life = EFFECT_LIFE[f.kind], k = f.t / life, sd = (f.t * 0 + ('x' in f ? f.x : 0)) % 7;
    if (f.kind === 'boom' && sprite('fx-explode' as SpriteName)) {
      fx(ctx, 'fx-smoke', f.x, f.y - 30 * k, 150, Math.min(1, k * 0.8 + 0.1), sd, 0.7);
      fx(ctx, 'fx-explode', f.x, f.y, 140, k, sd * 0.1);
      fx(ctx, 'fx-debris', f.x, f.y - 10, 120, k, sd);
      continue;
    }
    if (f.kind === 'spark' && fx(ctx, 'fx-spark', f.x, f.y, 70, k, sd)) continue;
    if (f.kind === 'pop' && fx(ctx, 'fx-debris', f.x, f.y, 70, k, sd)) continue;
    if (f.kind === 'flame' && sprite('fx-explode' as SpriteName)) {
      fx(ctx, 'fx-explode', f.x, f.y - 10, 110, k, sd * 0.1);
      continue;
    }
    if (f.kind === 'frost' && fx(ctx, 'fx-frost', f.x, f.y - 14, 100, k)) continue;
    if (f.kind === 'magic' && fx(ctx, 'fx-ring', f.x, f.y, 130, k)) continue;
    if (f.kind === 'splash' && fx(ctx, 'fx-splash', f.x, f.y - 30, 110, k)) continue;
    if (f.kind === 'dust' && fx(ctx, 'fx-dust', f.x, f.y - 16, 110, k)) continue;
    if (f.kind === 'debris' && fx(ctx, 'fx-debris', f.x, f.y, 90, k, sd)) continue;
    if (f.kind === 'wave' && fx(ctx, 'fx-wave', f.x, f.y - 60, 220, k)) continue;
    if (f.kind === 'bolt' && sprite('fx-elec' as SpriteName)) {
      // 전기: 마디마다 전기 그림을 늘여 붙이고 끝에 용접 섬광
      const im = sprite('fx-elec' as SpriteName)!;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - k;
      for (let i = 2; i < f.pts.length; i += 2) {
        const x0 = f.pts[i - 2], y0 = f.pts[i - 1], x1 = f.pts[i], y1 = f.pts[i + 1];
        const len = Math.hypot(x1 - x0, y1 - y0);
        ctx.save();
        ctx.translate(x0, y0);
        ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
        ctx.drawImage(im, 0, -22, len, 44);
        ctx.restore();
      }
      ctx.restore();
      fx(ctx, 'fx-weld', f.pts[f.pts.length - 2], f.pts[f.pts.length - 1], 70, k);
      continue;
    }
    if (f.kind === 'boom') burst(ctx, f.x, f.y, f.t / 0.45, 54);
    else if (f.kind === 'bolt') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - f.t / 0.3;
      for (const [w, c] of [[7, rgba(PAL.toxic, 0.5)], [2, '#eef8ff']] as [number, string][]) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(f.pts[0], f.pts[1]);
        for (let i = 2; i < f.pts.length; i += 2) {
          const x0 = f.pts[i - 2], y0 = f.pts[i - 1], x1 = f.pts[i], y1 = f.pts[i + 1];
          for (let k = 1; k <= 4; k++) {
            const t = k / 5;
            ctx.lineTo(x0 + (x1 - x0) * t + Math.sin(i * 7 + k * 13) * 8, y0 + (y1 - y0) * t + Math.cos(i * 5 + k * 11) * 8);
          }
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (f.kind === 'magic') {
      const k = f.t / EFFECT_LIFE.magic;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 12 + 45 * k, 0, Math.PI * 2);
      ctx.fillStyle = rgba(PAL.toxic, 0.25);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PAL.toxic;
      ctx.stroke();
    } else if (f.kind === 'pillar') {
      drawPillar(ctx, f.x, f.y, f.t);
    } else if (f.kind === 'pop') {
      const k = f.t / 0.3;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = PAL.bladder;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = 8 + 26 * k;
        ctx.fillRect(f.x + Math.cos(a) * r - 2, f.y + Math.sin(a) * r - 2, 5, 3);
      }
    } else if (f.kind === 'flame') {
      const k = f.t / EFFECT_LIFE.flame;
      ctx.globalAlpha = 1 - k;
      glow(ctx, f.x, f.y, 30 + 50 * k, PAL.orange, 0.9);
      ctx.beginPath();
      ctx.arc(f.x, f.y, 14 + 56 * k, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd27a';
      ctx.stroke();
    } else if (f.kind === 'frost') {
      const k = f.t / EFFECT_LIFE.frost;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 10 + 42 * k, 0, Math.PI * 2);
      ctx.fillStyle = rgba(FROST, 0.3);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = FROST;
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3, r = 10 + 40 * k;
        line(ctx, f.x + Math.cos(a) * r * 0.5, f.y + Math.sin(a) * r * 0.5, f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
      }
    } else if (f.kind === 'splash') {
      // 수중 기체가 올라오는 물보라
      const k = f.t / EFFECT_LIFE.splash;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = 'rgba(200,235,240,0.85)';
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (0.1 + 0.8 * (i / 9)), r = 8 + 30 * k;
        ctx.fillRect(f.x - Math.cos(a) * r - 1.5, f.y - Math.sin(a) * r * 1.4 + 40 * k * k, 3, 4);
      }
      ctx.strokeStyle = 'rgba(200,235,240,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, 14 + 26 * k, 4 + 3 * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else burst(ctx, f.x, f.y, f.t / 0.3, 22);
  }
  ctx.globalAlpha = 1;

  for (const p of g.popups) {
    ctx.globalAlpha = Math.min(1, 2 * (1 - p.t / p.life));
    outlinedText(ctx, p.text, p.x, p.y - p.t * 40, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // 아군 합류 순간 화면이 잠깐 밝아진다
  for (const f of g.effects) {
    if (f.kind !== 'pillar' || f.t > 0.18) continue;
    ctx.fillStyle = `rgba(200,230,255,${0.3 * (1 - f.t / 0.18)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.freezeT > 0) {
    ctx.fillStyle = `rgba(170,220,255,${0.18 * Math.min(1, g.freezeT)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.combo >= 2 && g.phase === 'play') {
    // 콤보가 오르면 1.3배로 튀었다가 제 크기로 돌아온다
    const since = 1.5 - g.comboT;
    const pop = since < 0.08 ? 0.7 + (since / 0.08) * 0.6 : since < 0.2 ? 1.3 - ((since - 0.08) / 0.12) * 0.3 : 1;
    const big = g.combo >= 10;
    const t = baked('combo', tr('play.combo', { n: g.combo }), { font: `800 ${big ? 40 : 34}px ${KR}`, size: big ? 40 : 34, fill: big ? GOLD : BONE, hi: '#ffffff', dk: '#0c1020', bevel: 2, jit: 0.04 }, big ? PAL.orange : PAL.toxic, big ? 24 : 14);
    // 130 에 두면 위 HUD 의 별 목표 줄에 겹친다
    drawBaked(ctx, t, CASTLE_X, 188, pop * (1 + Math.min(0.3, g.combo * 0.01)), 1, -0.04);
  }
  if (g.bannerT > 0 && g.phase === 'play' && g.bossBannerT <= 0) {
    const a = Math.min(1, g.bannerT * 2);
    const t = baked('wave', g.wave === g.waveCount ? tr('play.lastWave') : tr('play.wave', { wave: g.wave, total: g.waveCount }), { font: `800 44px ${KR}`, size: 44, fill: BONE, bevel: 2 }, PAL.orange, 14);
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    const bgW = Math.min(W - 20, t.W * 0.8);
    ctx.fillStyle = 'rgba(28,30,28,0.55)';
    ctx.fillRect(CASTLE_X - bgW / 2, 266, bgW, 68);
    ctx.restore();
    drawBaked(ctx, t, CASTLE_X, 300, 1, a);
  }
  const boss = g.boss;
  if (boss && g.phase === 'play') {
    // 보스 체력 막대
    const w = 300, x = CASTLE_X - w / 2, y = 196; // HUD 나무 판 아래
    // 평면 포스터풍: 먹 바탕에 주홍 한 색, 위에 종이색 가는 선
    ctx.fillStyle = '#1c1e1c';
    ctx.fillRect(x - 5, y - 5, w + 10, 24);
    ctx.fillStyle = '#3e3a32';
    ctx.fillRect(x, y, w, 14);
    ctx.fillStyle = '#d8482e';
    ctx.fillRect(x, y, (w * Math.max(0, boss.hp)) / boss.maxHp, 14);
    ctx.fillStyle = 'rgba(239,230,208,0.9)';
    ctx.fillRect(x - 5, y - 6, w + 10, 2);
    outlinedText(ctx, g.stage!.name, CASTLE_X, y - 16, 16, PAL.bone);
  }
  if (g.bossBannerT > 0 && g.phase === 'play') {
    // 보스 등장: 띠가 옆에서 들어왔다가 나간다
    const k = 2.6 - g.bossBannerT;
    const slide = k < 0.3 ? (1 - k / 0.3) * W : g.bossBannerT < 0.3 ? -(1 - g.bossBannerT / 0.3) * W : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillRect(0, 0, W, 60 * Math.min(1, k / 0.3));
    ctx.fillRect(0, H - 60 * Math.min(1, k / 0.3), W, 60);
    ctx.translate(slide, 0);
    const band = ctx.createLinearGradient(0, 0, W, 0);
    band.addColorStop(0, 'rgba(10,12,32,0.92)');
    band.addColorStop(1, 'rgba(10,12,32,0.6)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 250, W, 130);
    ctx.fillStyle = rgba(PAL.eye, 0.85);
    ctx.fillRect(0, 250, W, 3);
    ctx.fillRect(0, 377, W, 3);
    const t1 = baked('bossT', tr('play.bossAppears'), { font: `800 22px ${KR}`, size: 22, track: 4, fill: ['#ffe0d0', '#ff7a5a', '#8a2a1a'], hi: '#ffffff', bevel: 1.4 }, PAL.eye, 12);
    const t2 = baked('bossN', g.stage!.name, { font: `800 46px ${KR}`, size: 46, track: 2, jit: 0.02, fill: ['#e8eef8', '#9aa7b8', '#3a4256'], crack: 3, chip: 6 }, PAL.eye, 22);
    drawBaked(ctx, t1, CASTLE_X, 285);
    drawBaked(ctx, t2, CASTLE_X, 333, Math.min(1, (W - 20) / t2.W));
    ctx.restore();
  }
}

// ---------------- 메뉴에서 쓰는 그림 ----------------
// 지도 막 배경: 막마다 배경 그림
export function chapterArt(chapter: number) {
  return spriteUrl(`bg-c${themeOf(chapter) + 1}` as SpriteName);
}
export { drawLogo } from './art';
// 남는 도구 (다른 파일에서 쓸 수 있게)
export const artTools = { GOLD, rr, line };
