import type { AllyType } from './allies';
import { Game, Enemy, W, H, GROUND, CASTLE_L, CASTLE_R, CASTLE_X, CASTLE_SCALE, SPIKE_W, EFFECT_LIFE, cx, cy, allyOffset } from './game';
import { LINKS, HEAD, NECK, HIP, LH, RH, LF, RF, Pt } from './physics';
import { t as tr } from './content/texts';
import {
  C2, PAL, seed, rr, rnd, mix, rgba, surface, mk, fillJag, blob, glow, line, fog,
  carve, place, Carved, CarveOpt, KR, TOXF, BONE, GOLD, fontVer, onFonts, buildChapter, paintSky, castle, groundFront, STRIP_H, grain, vignette,
} from './art';

const INK = '#0c1020';
const SWAY = 14; // 레이어가 좌우로 흔들릴 여유

let bgScale = 0;
let theme = 0;
let back: HTMLCanvasElement | null = null; // 하늘과 먼 레이어
let midL: HTMLCanvasElement | null = null; // 가까운 골목
let front: HTMLCanvasElement | null = null; // 땅과 성 (흔들리지 않음)
let fogStrip: HTMLCanvasElement | null = null;
let puff: HTMLCanvasElement | null = null;
let glowSpr: HTMLCanvasElement | null = null;

// 장과 스테이지에 따라 다섯 배경 중 하나를 고른다
function themeOf(chapter: number, n: number) {
  const half = n > 0 && (n - 1) % 10 >= 5;
  if (chapter <= 0) return half ? 2 : 0; // 이태원 돌계단, 밥집 골목
  if (chapter === 1) return half ? 3 : 1; // 0마일 나루, 물 찬 아랫골목
  return 4; // 남산 뱃길
}

// 성 좌표(폭 150 기준)로 그리도록 캔버스를 줄인다
function castleSpace(ctx: C2) {
  ctx.translate(CASTLE_X, GROUND);
  ctx.scale(CASTLE_SCALE, CASTLE_SCALE);
  ctx.translate(-CASTLE_X, -GROUND);
}

// 공유 이미지용: 바닥 가운데가 (x, groundY)에 오게 성을 그린다
export function drawCastleAt(ctx: C2, x: number, groundY: number, scale: number) {
  ctx.save();
  ctx.translate(x - CASTLE_X * scale, groundY - GROUND * scale);
  ctx.scale(scale, scale);
  castle(ctx);
  ctx.restore();
}

function buildScene(scale: number) {
  const bw = W + SWAY * 2;
  const ch = buildChapter(theme, bw, scale);
  const top = GROUND - 290; // 띠의 땅선(290)이 게임 땅(690)에 오게
  const b = surface(bw, H, scale);
  seed(5);
  paintSky(b.g, bw, H, ch.sky);
  const m = surface(bw, H, scale);
  for (const l of ch.layers) (l.sp < 0.5 ? b.g : m.g).drawImage(l.c, 0, top, bw, STRIP_H);
  back = b.c;
  midL = m.c;
  const f = surface(W, H, scale);
  groundFront(f.g, W, GROUND, H);
  f.g.save();
  castleSpace(f.g);
  castle(f.g);
  f.g.restore();
  grain(f.g, W, H, 0.08);
  front = f.c;
}

function buildCommon(scale: number) {
  const fs = surface(W * 2, 120, scale);
  seed(3);
  fog(fs.g, 60, 34, W * 2, '#f0a070', 0.35);
  fogStrip = fs.c;
  const p = surface(32, 32, scale);
  const pg = p.g.createRadialGradient(16, 16, 0, 16, 16, 16);
  pg.addColorStop(0, rgba('#c9c4c0', 0.7));
  pg.addColorStop(1, rgba('#c9c4c0', 0));
  p.g.fillStyle = pg;
  p.g.fillRect(0, 0, 32, 32);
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

export function setTheme(chapter: number, n = 0) {
  const t = themeOf(chapter, n);
  if (t === theme) return;
  theme = t;
  if (bgScale) buildScene(bgScale);
}

export function resizeRender(scale: number) {
  if (scale === bgScale) return;
  bgScale = scale;
  buildScene(scale);
  buildCommon(scale);
  skins.clear();
  textCache.clear();
}
onFonts(() => textCache.clear());

// ---------------- 캐릭터: 뼈마다 미리 그린 조각을 붙인다 ----------------
interface Spr { c: HTMLCanvasElement; w: number; h: number; ax: number; ay: number; tint?: Record<string, HTMLCanvasElement> }
interface Cols { b: string; a: string; d: string; bone: string; rim: boolean }
type PartFn = (g: C2, c: Cols) => void;
interface SkinDef { head: PartFn; torso: PartFn; arm: PartFn; leg: PartFn; weapon?: PartFn; wbox?: [number, number, number, number]; tbox?: [number, number, number, number]; hbox?: [number, number, number, number]; noRim?: boolean }
interface Skin { head: Spr; torso: Spr; arm: Spr; leg: Spr; weapon?: Spr }
const skins = new Map<string, Skin>();

function eye(g: C2, x: number, y: number, col: string, r = 1.2) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  glow(g, x, y, r * 4, col, 0.55);
}
// box: [왼쪽, 위, 폭, 높이] (부착점 기준 좌표)
function part(fn: PartFn, box: [number, number, number, number], S: number, sd: number, noRim = false, cols?: Cols): Spr {
  const [l, t, w, h] = box;
  const { c, g } = surface(w, h, S);
  g.translate(-l, -t);
  const rimC = PAL.rim;
  if (!noRim) {
    seed(sd);
    g.save();
    g.translate(-1.1, -1.2);
    fn(g, { b: rimC, a: rimC, d: rimC, bone: rimC, rim: true });
    g.restore();
  }
  seed(sd);
  fn(g, cols || { b: PAL.cb, a: PAL.ca, d: PAL.cd, bone: PAL.bone, rim: false });
  return { c, w, h, ax: -l, ay: -t };
}

// 베스퍼의 대리 기체: 원래는 하역, 배식, 안내를 하던 생활 로봇. 칠이 벗겨지고 사람 대신 기체만 부서진다
const ROBO: Record<string, Cols> = {
  hauler: { b: '#d9a33a', a: '#2a2838', d: '#3a3848', bone: '#f3e6d0', rim: false },
  server: { b: '#d8d0c0', a: '#c8452e', d: '#4a4858', bone: '#f3e6d0', rim: false },
  guide: { b: '#7a9ab8', a: '#e0a94a', d: '#2e3a4e', bone: '#f3e6d0', rim: false },
  guard: { b: '#6a7488', a: '#3a4256', d: '#22283a', bone: '#c9cfd8', rim: false },
  crane: { b: '#e08a2a', a: '#2a2838', d: '#3a3040', bone: '#f3e6d0', rim: false },
};
// 벗겨진 칠과 녹
function chips(g: C2, c: Cols, x0: number, y0: number, x1: number, y1: number, n: number) {
  if (c.rim) return;
  for (let i = 0; i < n; i++) blob(g, rr(x0, x1), rr(y0, y1), rr(0.8, 2.2), rr(0.6, 1.6), rnd() < 0.5 ? '#7a4a2a' : mix(c.b, '#000000', 0.35), 0.3, 7);
}
function visor(g: C2, c: Cols, x: number, y: number, w: number, h: number, col = PAL.eye) {
  if (c.rim) return;
  g.fillStyle = '#101018';
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.fill();
  g.fillStyle = col;
  g.fillRect(x + w * 0.55, y + h * 0.25, w * 0.3, h * 0.5);
  glow(g, x + w * 0.7, y + h / 2, h * 3, col, 0.6);
}
const pistonLeg = (w: number, L: number) => (g: C2, c: Cols) => {
  fillJag(g, [[-w, 0], [w, 0], [w * 0.8, L * 0.55], [-w * 0.8, L * 0.55]], c.d, 0.3, 6);
  fillJag(g, [[-w * 0.55, L * 0.5], [w * 0.55, L * 0.5], [w * 0.55, L], [-w * 0.55, L]], c.rim ? c.b : '#9aa7b8', 0.2, 6);
  fillJag(g, [[-w * 1.1, L - 1], [w * 1.8, L - 1], [w * 1.8, L + 3], [-w * 1.1, L + 3]], c.d, 0.3, 6);
};
const robotArm = (w: number) => (g: C2, c: Cols) => {
  fillJag(g, [[-w, 0], [w, 0], [w * 0.8, 14], [-w * 0.8, 14]], c.b, 0.3, 6);
  blob(g, 0, 7, w * 0.9, w * 0.9, c.d, 0.1, 10);
  fillJag(g, [[-w * 1.1, 13], [w * 1.1, 13], [w * 0.4, 18], [-w * 0.4, 18]], c.d, 0.3, 6);
};
const SKINS: Record<string, SkinDef> = {
  // 하역 기체: 네모난 노란 몸, 넓은 눈 한 줄, 집게
  hauler: {
    hbox: [-12, -14, 24, 24],
    head(g, c) {
      fillJag(g, [[-7, -7], [7, -7], [7.5, 6], [-7.5, 6]], c.b, 0.4, 6);
      g.fillStyle = c.d;
      g.fillRect(-1, -11, 2, 4);
      visor(g, c, -5, -3, 12, 4.4);
      chips(g, c, -6, -6, 6, 5, 3);
    },
    tbox: [-14, -4, 28, 30],
    torso(g, c) {
      fillJag(g, [[-9, -1], [9, -1], [8, 19], [-8, 19]], c.b, 0.4, 6);
      if (!c.rim) {
        g.save();
        g.beginPath();
        g.rect(-8, 13, 16, 5);
        g.clip();
        g.fillStyle = '#1a1820';
        g.fillRect(-8, 13, 16, 5);
        g.fillStyle = '#e0a94a';
        for (let x = -12; x < 10; x += 5) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x + 2.5, 18); g.lineTo(x + 7.5, 13); g.lineTo(x + 5, 13); g.fill(); }
        g.restore();
        g.fillStyle = c.d;
        g.fillRect(-5, 3, 10, 6);
        g.fillStyle = '#7ccf6a';
        g.fillRect(-3.5, 5, 2, 2);
      }
      chips(g, c, -8, 0, 8, 12, 4);
    },
    arm: robotArm(2.6),
    leg: pistonLeg(2.8, 18),
    wbox: [-6, -10, 16, 20],
    weapon(g, c) { fillJag(g, [[-1, -1], [10, -1], [10, 1.6], [-1, 1.6]], c.d, 0.2, 40); fillJag(g, [[-1, 3], [10, 3], [10, 5.6], [-1, 5.6]], c.d, 0.2, 40); },
  },
  // 배식 기체: 둥근 머리 화면, 쟁반
  server: {
    hbox: [-12, -14, 24, 24],
    head(g, c) {
      blob(g, 0, -1, 7.5, 7, c.b, 0.06, 16);
      if (!c.rim) {
        g.fillStyle = '#101018';
        g.beginPath();
        g.roundRect(-4, -4, 10, 7, 2);
        g.fill();
        eye(g, -0.5, -0.5, PAL.eye, 1);
        eye(g, 3, -0.5, PAL.eye, 1);
        g.fillStyle = c.a;
        g.fillRect(-7, -6, 14, 2);
      }
      chips(g, c, -6, -6, 6, 5, 2);
    },
    tbox: [-14, -4, 28, 30],
    torso(g, c) {
      blob(g, 0, 9, 8.5, 10.5, c.b, 0.06, 18);
      if (!c.rim) {
        fillJag(g, [[-8, 10], [8, 10], [8, 13], [-8, 13]], c.a, 0.3, 6);
        g.fillStyle = c.d;
        g.fillRect(-2, 2, 4, 4);
      }
      chips(g, c, -7, 0, 7, 18, 4);
    },
    arm: robotArm(2.2),
    leg: pistonLeg(2.4, 18),
    wbox: [-12, -14, 24, 20],
    weapon(g, c) {
      fillJag(g, [[-10, -1], [10, -1], [9, 2], [-9, 2]], c.rim ? c.b : '#9aa7b8', 0.2, 40);
      if (!c.rim) { blob(g, -3, -4, 4, 3, '#f3e6d0', 0.1, 10); blob(g, 4, -3.5, 3, 2.6, c.a, 0.1, 10); }
    },
  },
  // 안내 기체: 화면 얼굴, 안내 깃대
  guide: {
    hbox: [-12, -16, 24, 26],
    head(g, c) {
      fillJag(g, [[-6, -8], [6, -8], [7, 6], [-7, 6]], c.b, 0.4, 6);
      if (!c.rim) {
        g.fillStyle = '#101018';
        g.fillRect(-5, -6, 10, 9);
        g.strokeStyle = PAL.eye;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(-2, -4);
        g.lineTo(2, -1.5);
        g.lineTo(-2, 1);
        g.stroke();
        glow(g, 0, -1.5, 8, PAL.eye, 0.5);
      }
      g.fillStyle = c.d;
      g.fillRect(-0.8, -13, 1.6, 5);
    },
    tbox: [-14, -4, 28, 32],
    torso(g, c) {
      fillJag(g, [[-7, -1], [7, -1], [9, 20], [-9, 20]], c.b, 0.4, 6);
      if (!c.rim) { g.fillStyle = c.a; g.fillRect(-7, 6, 14, 3); }
      chips(g, c, -7, 0, 7, 18, 4);
    },
    arm: robotArm(2.2),
    leg: pistonLeg(2.4, 18),
    wbox: [-4, -40, 22, 50],
    weapon(g, c) {
      g.strokeStyle = c.d;
      g.lineWidth = 1.8;
      line(g, 0, 8, 0, -34);
      fillJag(g, [[1, -34], [15, -34], [18, -29], [15, -24], [1, -24]], c.rim ? c.b : '#e0a94a', 0.3, 40);
    },
  },
  // 경비 기체: 두꺼운 철판, 좁은 눈, 전기봉
  guard: {
    hbox: [-14, -16, 28, 28],
    head(g, c) {
      fillJag(g, [[-8, -8], [8, -8], [9, 7], [-9, 7]], c.b, 0.4, 6);
      if (!c.rim) {
        g.fillStyle = '#0c0c14';
        g.fillRect(-6, -2, 13, 2.6);
        eye(g, 3, -0.7, PAL.eye, 1);
        eye(g, 6, -0.7, PAL.eye, 1);
        g.fillStyle = c.a;
        g.fillRect(-8, 3, 17, 2);
      }
    },
    tbox: [-22, -10, 44, 34],
    torso(g, c) {
      fillJag(g, [[-12, -1], [12, -1], [10, 19], [-10, 19]], c.b, 0.6, 6);
      fillJag(g, [[-17, -4], [-6, -4], [-7, 6], [-16, 5]], c.a, 0.4, 6);
      fillJag(g, [[17, -4], [6, -4], [7, 6], [16, 5]], c.a, 0.4, 6);
      if (!c.rim) {
        g.fillStyle = rgba(PAL.bone, 0.55);
        for (const [x, y] of [[-8, 3], [8, 3], [-8, 15], [8, 15], [0, 9]]) { g.beginPath(); g.arc(x, y, 0.9, 0, 7); g.fill(); }
        g.fillStyle = '#c8452e';
        g.fillRect(-3, 6, 6, 2.4);
      }
      chips(g, c, -10, 0, 10, 18, 3);
    },
    arm(g, c) { fillJag(g, [[-3.6, 0], [3.6, 0], [3.2, 14], [-3.2, 14]], c.b, 0.4, 6); blob(g, 0, 15, 3.6, 3.4, c.a); },
    leg: pistonLeg(3.8, 18),
    wbox: [-6, -30, 12, 38],
    weapon(g, c) {
      g.strokeStyle = c.d;
      g.lineWidth = 3;
      line(g, 0, 6, 0, -22);
      if (!c.rim) { g.fillStyle = PAL.toxic; g.fillRect(-1.6, -27, 3.2, 5); glow(g, 0, -25, 9, PAL.toxic, 0.7); }
    },
  },
  // 크레인 기체: 부두 크레인을 개조한 큰 몸, 운전석 머리, 갈고리 팔
  crane: {
    hbox: [-14, -16, 30, 28],
    head(g, c) {
      fillJag(g, [[-8, -7], [9, -7], [9, 7], [-8, 7]], c.b, 0.4, 6);
      if (!c.rim) {
        g.fillStyle = '#101018';
        g.fillRect(-1, -5, 9, 7);
        eye(g, 5, -1.5, PAL.eye, 1.3);
        g.fillStyle = c.a;
        g.fillRect(-8, 4, 17, 2);
      }
      chips(g, c, -7, -6, 8, 6, 3);
    },
    tbox: [-24, -14, 46, 44],
    torso(g, c) {
      fillJag(g, [[-15, -6], [14, -6], [13, 22], [-14, 22]], c.b, 0.6, 8);
      if (!c.rim) {
        g.save();
        g.beginPath();
        g.rect(-14, 14, 27, 7);
        g.clip();
        g.fillStyle = '#1a1820';
        g.fillRect(-14, 14, 27, 7);
        g.fillStyle = '#e0a94a';
        for (let x = -22; x < 16; x += 6) { g.beginPath(); g.moveTo(x, 21); g.lineTo(x + 3, 21); g.lineTo(x + 10, 14); g.lineTo(x + 7, 14); g.fill(); }
        g.restore();
        g.strokeStyle = c.d;
        g.lineWidth = 1.2;
        for (let x = -11; x < 12; x += 6) { line(g, x, -4, x + 5, 12); line(g, x + 5, -4, x, 12); }
      }
      chips(g, c, -13, -4, 12, 12, 6);
    },
    arm(g, c) { fillJag(g, [[-4, 0], [4, 0], [3.4, 13], [-3.4, 13]], c.d, 0.5, 6); blob(g, 0, 15, 4.4, 4, c.b); },
    leg: pistonLeg(5, 19),
    wbox: [-14, -50, 34, 62],
    weapon(g, c) {
      g.strokeStyle = c.rim ? c.b : '#c9a23a';
      g.lineWidth = 3.6;
      line(g, 0, 6, 0, -40);
      line(g, 0, -40, 14, -40);
      g.lineWidth = 0.9;
      line(g, 13, -40, 13, -22);
      g.strokeStyle = c.d;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(13, -18, 3.5, -Math.PI * 0.5, Math.PI * 0.9);
      g.stroke();
    },
  },
};
const SKIN_MAX: Record<string, number> = { hauler: 1, server: 1, guide: 1, guard: 1.35, crane: 2.3 };
function getSkin(name: string): Skin {
  let s = skins.get(name);
  if (s) return s;
  const d = SKINS[name], S = bgScale * SKIN_MAX[name], nr = !!d.noRim, cols = ROBO[name];
  s = {
    head: part(d.head, d.hbox!, S, 11, nr, cols),
    torso: part(d.torso, d.tbox!, S, 12, nr, cols),
    arm: part(d.arm, [-7, -4, 14, 26], S, 13, nr, cols),
    leg: part(d.leg, [-8, -4, 18, 30], S, 14, nr, cols),
    weapon: d.weapon ? part(d.weapon, d.wbox!, S, 15, nr, cols) : undefined,
  };
  skins.set(name, s);
  return s;
}
// 맞았을 때(빨강), 얼었을 때(파랑) 색을 입힌 조각
function tinted(sp: Spr, kind: string) {
  sp.tint ??= {};
  let c = sp.tint[kind];
  if (!c) {
    c = mk(sp.c.width, sp.c.height);
    const g = c.getContext('2d')!;
    g.drawImage(sp.c, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = kind === 'hurt' ? 'rgba(220,40,30,0.55)' : 'rgba(120,190,255,0.5)';
    g.fillRect(0, 0, c.width, c.height);
    sp.tint[kind] = c;
  }
  return c;
}
let tintKind = '';
function img(sp: Spr) { return tintKind ? tinted(sp, tintKind) : sp.c; }
// 뼈 a→b를 따라 조각을 붙인다. 조각은 아래(+y)로 L만큼 뻗게 그려져 있다
function bonePart(ctx: C2, sp: Spr, a: Pt, b: Pt, L: number, s: number, dir: number) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
  ctx.scale(dir * s, Math.max(0.6, Math.min(1.6, len / (L * s))) * s);
  ctx.drawImage(img(sp), -sp.ax, -sp.ay, sp.w, sp.h);
  ctx.restore();
}
function rotPart(ctx: C2, sp: Spr, p: Pt, ang: number, s: number, dir: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.scale(dir * s, s);
  ctx.drawImage(img(sp), -sp.ax, -sp.ay, sp.w, sp.h);
  ctx.restore();
}
function skinName(e: Enemy) {
  if (e.kind === 'giant') return 'crane';
  if (e.kind === 'heavy') return 'guard';
  if (e.kind === 'balloon') return 'guide';
  return ['hauler', 'server', 'hauler', 'guide'][e.id % 4];
}

// 걷는 적의 관절 위치를 만든다 (래그돌과 같은 순서)
function walkPose(e: Enemy, time: number): Pt[] {
  const s = e.s, x = e.x;
  const t = e.walkT * (e.kind === 'giant' ? 3.5 : e.kind === 'heavy' ? 6 : 9);
  const sw = e.state === 'walk' ? Math.sin(t) * 7 * s : 0;
  const bob = e.state === 'walk' ? -Math.abs(Math.cos(t)) * 1.5 : 0;
  const p = (px: number, py: number): Pt => ({ x: px, y: py, px, py });
  const head = p(x + e.dir * 1.5 * s, GROUND - 46 * s + bob);
  const neck = p(x, GROUND - 38 * s + bob);
  const hip = p(x, GROUND - 20 * s + bob);
  let lh: Pt, rh: Pt;
  if (e.state === 'attack') {
    const a = Math.sin(time * 9 + e.id) * 0.9;
    lh = p(x + e.dir * Math.cos(a) * 15 * s, neck.y - Math.sin(a) * 12 * s);
    rh = p(x + e.dir * Math.cos(a + 0.6) * 14 * s, neck.y - Math.sin(a + 0.6) * 10 * s);
  } else {
    lh = p(x - sw * 0.9 + e.dir * 2, GROUND - 25 * s + bob);
    rh = p(x + sw * 0.9 + e.dir * 2, GROUND - 25 * s + bob);
  }
  return [head, neck, hip, lh, rh, p(x + sw, GROUND), p(x - sw, GROUND)];
}

// 정찰 드론: 프로펠러 넷 달린 틀에 기체를 매달고 온다
let bladder: Spr | null = null;
function getBladder() {
  if (bladder) return bladder;
  bladder = part((g, c) => {
    const body = c.rim ? c.b : '#3a4256', arm = c.rim ? c.b : '#22283a';
    g.strokeStyle = arm;
    g.lineWidth = 2.4;
    line(g, -15, -30, 15, -30);
    line(g, -10, -26, -15, -30);
    line(g, 10, -26, 15, -30);
    for (const x of [-15, 15]) fillJag(g, [[x - 1.6, -34], [x + 1.6, -34], [x + 1.6, -29], [x - 1.6, -29]], arm, 0.2, 20);
    fillJag(g, [[-8, -30], [8, -30], [6, -20], [-6, -20]], body, 0.4, 6);
    if (!c.rim) {
      g.fillStyle = '#101018';
      g.fillRect(-4, -27, 8, 3);
      eye(g, 1.5, -25.5, PAL.eye, 1);
      g.fillStyle = '#e0a94a';
      g.fillRect(-6, -21.5, 12, 1.5);
    }
    fillJag(g, [[-1.4, -20], [1.4, -20], [1.4, -6], [-1.4, -6]], arm, 0.2, 40);
  }, [-20, -40, 40, 42], bgScale * 1.1, 31);
  return bladder;
}

function drawEnemy(ctx: C2, e: Enemy, pts: Pt[], time: number, frozen: boolean) {
  const s = e.s, dir = e.dir || 1, sk = getSkin(skinName(e));
  const head = pts[HEAD], neck = pts[NECK], hip = pts[HIP];
  const back = dir > 0 ? [LH, LF] : [RH, RF], frontJ = dir > 0 ? [RH, RF] : [LH, LF];
  tintKind = e.hurtT > 0 ? 'hurt' : frozen && !e.rag ? 'frozen' : '';

  if (!e.rag && e.state !== 'dead') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(e.x, GROUND, 12 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.balloon) {
    const b = getBladder();
    const bx = head.x + Math.sin(time * 2 + e.id) * 3 * s, by = head.y - 22 * s;
    const hand = e.rag ? neck : pts[dir > 0 ? RH : LH];
    ctx.strokeStyle = PAL.cd;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.drawImage(b.c, bx - b.ax * s, by - b.ay * s, b.w * s, b.h * s);
    // 도는 프로펠러
    ctx.fillStyle = 'rgba(220,226,240,0.45)';
    for (const px of [-15, 15]) {
      const w = (7 + 5 * Math.abs(Math.sin(time * 40 + e.id + px))) * s;
      ctx.beginPath();
      ctx.ellipse(bx + px * s, by - 34.5 * s, w, 1.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (e.charged) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba(PAL.toxic, 0.55);
    ctx.lineWidth = 10 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [a, b] of LINKS) { ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y); }
    ctx.stroke();
    ctx.restore();
  }
  bonePart(ctx, sk.leg, hip, pts[back[1]], 20, s, dir);
  bonePart(ctx, sk.arm, neck, pts[back[0]], 15, s, dir);
  bonePart(ctx, sk.torso, neck, hip, 18, s, dir);
  bonePart(ctx, sk.leg, hip, pts[frontJ[1]], 20, s, dir);
  rotPart(ctx, sk.head, head, Math.atan2(head.y - neck.y, head.x - neck.x) + Math.PI / 2, s, dir);
  const hand = pts[frontJ[0]];
  if (sk.weapon) {
    const armAng = Math.atan2(hand.y - neck.y, hand.x - neck.x) - Math.PI / 2;
    rotPart(ctx, sk.weapon, hand, armAng * 0.5 + dir * 0.45, s, dir);
  }
  bonePart(ctx, sk.arm, neck, hand, 15, s, dir);
  tintKind = '';

  if (e.state !== 'dead' && e.hp < e.maxHp && e.kind !== 'giant') {
    const w = 24 * s, y = head.y - (e.balloon ? 66 : 16) * s;
    ctx.fillStyle = 'rgba(12,16,32,0.75)';
    ctx.fillRect(head.x - w / 2 - 1, y - 1, w + 2, 6);
    ctx.fillStyle = e.hp / e.maxHp > 0.4 ? PAL.brass : '#ff6a3a';
    ctx.fillRect(head.x - w / 2, y, (w * Math.max(0, e.hp)) / e.maxHp, 4);
  }
}

// 옥상 일꾼: 양쪽 옥상의 못총 이웃과 작살 선원, 옥탑의 용접공과 토치 선원, 냉각 소방수.
// 마당에 떨어져 풀려난 작업 기체는 아이다의 파란 띠를 두르고 같은 일을 한다
const FROST = '#cfe9ff';
const ALLY_K = 1.5; // 옥상 일꾼을 예전보다 크게 그린다
const SKIN = '#e6b48e';
const k = (c: Cols, col: string) => (c.rim ? c.b : col);
// 사람 몸: 다리, 몸통, 머리. 오른쪽(+x)을 본다
function person(g: C2, c: Cols, coat: string, pants: string) {
  fillJag(g, [[-5, 0], [-1, 0], [-1.5, -13], [-5.5, -13]], k(c, pants), 0.3, 6);
  fillJag(g, [[1, 0], [5, 0], [5.5, -13], [1.5, -13]], k(c, pants), 0.3, 6);
  fillJag(g, [[-7, -12], [7, -12], [6, -27], [-6, -27]], k(c, coat), 0.4, 6);
  blob(g, 0.5, -31.5, 5, 5.2, k(c, SKIN), 0.05, 14);
  if (!c.rim) {
    g.fillStyle = '#1a1420';
    g.beginPath();
    g.arc(3, -32, 0.8, 0, 7);
    g.fill();
  }
}
// 풀려난 작업 기체: 노란 몸에 파란 띠
function freedBot(g: C2, c: Cols) {
  fillJag(g, [[-5, 0], [-1, 0], [-1.5, -12], [-5.5, -12]], k(c, '#3a3848'), 0.3, 6);
  fillJag(g, [[1, 0], [5, 0], [5.5, -12], [1.5, -12]], k(c, '#3a3848'), 0.3, 6);
  fillJag(g, [[-7, -11], [7, -11], [6.5, -27], [-6.5, -27]], k(c, '#d9a33a'), 0.4, 6);
  fillJag(g, [[-5.5, -36], [6.5, -36], [7, -27], [-6, -27]], k(c, '#d9a33a'), 0.4, 6);
  if (!c.rim) {
    g.fillStyle = '#101018';
    g.beginPath();
    g.roundRect(-3, -33.5, 9, 3.6, 1.8);
    g.fill();
    eye(g, 3.5, -31.7, PAL.toxic, 0.9);
    g.fillStyle = '#4a8fe0';
    g.fillRect(-7, -20, 14, 3);
    chips(g, c, -6, -26, 6, -12, 3);
  }
}
const nailgun = (g: C2, c: Cols) => {
  fillJag(g, [[2, -22], [14, -22], [15, -19], [6, -19], [5, -15], [2, -15]], k(c, '#f0904a'), 0.3, 6);
  if (!c.rim) { g.fillStyle = '#2a2838'; g.fillRect(14, -21.5, 3, 2); }
};
const welder = (g: C2, c: Cols) => {
  g.strokeStyle = k(c, '#2a2838');
  g.lineWidth = 2;
  line(g, 4, -18, 14, -24);
  if (!c.rim) { glow(g, 15, -25, 12, PAL.toxic, 0.9); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(15, -25, 1.4, 0, 7); g.fill(); }
};
function getAllies() {
  if (allySpr) return allySpr;
  const S = (bgScale / CASTLE_SCALE) * ALLY_K, box: [number, number, number, number] = [-16, -46, 40, 50];
  // 못총 이웃: 모자와 작업복, 주황 못총
  const archer = part((g, c) => {
    person(g, c, '#5a6a4a', '#3a3848');
    fillJag(g, [[-5.5, -34], [6, -34], [6, -37], [-5, -38]], k(c, '#c8452e'), 0.3, 6);
    fillJag(g, [[4, -34], [10, -34], [10, -32.6], [4, -32.6]], k(c, '#c8452e'), 0.2, 20);
    nailgun(g, c);
  }, box, S, 41);
  // 작살 선원: 남색 털모자, 줄무늬 옷, 긴 작살총
  const crossbow = part((g, c) => {
    person(g, c, '#f3e6d0', '#2a3458');
    if (!c.rim) { g.fillStyle = '#2a3458'; for (let y = -25; y < -13; y += 3.5) g.fillRect(-6.5, y, 13, 1.5); }
    blob(g, 0.5, -35, 5.4, 3.4, k(c, '#2a3458'), 0.06, 12);
    g.strokeStyle = k(c, '#5a4030');
    g.lineWidth = 2.4;
    line(g, -4, -17, 20, -21);
    fillJag(g, [[20, -23.5], [25, -21], [20, -18.5]], k(c, '#c9cfd8'), 0.2, 20);
  }, box, S, 43);
  // 용접공: 가죽 앞치마, 어두운 용접 가면, 아크 불꽃
  const mage = part((g, c) => {
    person(g, c, '#8a5a3a', '#3a3848');
    fillJag(g, [[-5.5, -36.5], [6.5, -36.5], [7, -27], [-5, -27]], k(c, '#2a2838'), 0.3, 6);
    if (!c.rim) { g.fillStyle = PAL.toxic; g.fillRect(1, -33.5, 5, 2); }
    welder(g, c);
  }, box, S, 42);
  // 토치 선원: 주황 비옷과 두건, 토치 불
  const pyro = part((g, c) => {
    person(g, c, '#e07a2a', '#2a2838');
    fillJag(g, [[-6, -28], [-5.5, -37.5], [1, -39], [6.5, -36], [6, -31], [3, -33], [-2, -33]], k(c, '#e07a2a'), 0.4, 6);
    g.strokeStyle = k(c, '#3a3848');
    g.lineWidth = 2.4;
    line(g, 3, -18, 12, -21);
    if (!c.rim) {
      glow(g, 15, -22, 14, PAL.orange, 0.9);
      fillJag(g, [[12, -20], [19, -21], [16, -24], [17, -28], [13, -23]], '#ffd27a', 0.5, 3);
    }
  }, box, S, 44);
  // 냉각 소방수: 남색 방화복에 노란 띠, 냉각 분사구
  const frost = part((g, c) => {
    person(g, c, '#2a3458', '#2a3458');
    if (!c.rim) { g.fillStyle = '#e0a94a'; g.fillRect(-6.5, -18, 13, 1.6); g.fillRect(-6.5, -24, 13, 1.6); }
    blob(g, 0.5, -35.5, 6.4, 3.6, k(c, '#c8452e'), 0.06, 12);
    fillJag(g, [[-7, -34], [8, -34], [8, -32.5], [-7, -32.5]], k(c, '#c8452e'), 0.2, 20);
    g.strokeStyle = k(c, '#9aa7b8');
    g.lineWidth = 2.6;
    line(g, 3, -18, 14, -19);
    if (!c.rim) glow(g, 16, -19, 11, FROST, 0.8);
  }, box, S, 45);
  // 풀려난 작업 기체 둘: 못총을 든 것과 용접 팔을 단 것
  const freedArcher = part((g, c) => { freedBot(g, c); nailgun(g, c); }, box, S, 46);
  const freedWizard = part((g, c) => { freedBot(g, c); welder(g, c); }, box, S, 47);
  allySpr = { archer, crossbow, wizard: mage, pyro, frost, freedArcher, freedWizard };
  return allySpr;
}
let allySpr: Record<AllyType | 'freedArcher' | 'freedWizard', Spr> | null = null;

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
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  const time = now / 1000;
  const sway = Math.sin(time * 0.15);
  if (back) ctx.drawImage(back, -SWAY + sway * 5, 0, W + SWAY * 2, H);
  if (fogStrip) {
    const fx = -((time * 6) % W);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(fogStrip, fx, 470, W * 2, 120);
    ctx.globalAlpha = 1;
  }
  if (midL) ctx.drawImage(midL, -SWAY + sway * 11, 0, W + SWAY * 2, H);
  if (fogStrip) {
    const fx = -((time * 11 + 200) % W);
    ctx.globalAlpha = 0.18;
    ctx.drawImage(fogStrip, fx, 580, W * 2, 120);
    ctx.globalAlpha = 1;
  }
  if (front) ctx.drawImage(front, 0, 0, W, H);

  // 옥탑 안테나와 파란 수건
  ctx.save();
  castleSpace(ctx);
  const fx = 247, fy = 402;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  line(ctx, fx, 470, fx, fy);
  line(ctx, fx - 7, fy + 8, fx + 7, fy + 8);
  line(ctx, fx - 5, fy + 16, fx + 5, fy + 16);
  ctx.beginPath();
  ctx.moveTo(fx, fy + 20);
  for (let i = 0; i <= 5; i++) ctx.lineTo(fx + i * 4.5, fy + 21 + Math.sin(time * 4 - i * 0.8) * 2 * (i / 5));
  for (let i = 5; i >= 0; i--) ctx.lineTo(fx + i * 4.5, fy + 35 + Math.sin(time * 4 - i * 0.8) * 2 * (i / 5));
  ctx.closePath();
  ctx.fillStyle = PAL.gate;
  ctx.fill();
  ctx.fillStyle = PAL.eye;
  ctx.fillRect(fx - 1.2, fy - 3, 2.4, 2.4);
  // 핀이 있는 옥탑 창의 불빛
  glow(ctx, 225, 507, 26, PAL.lamp, 0.25 + 0.12 * Math.sin(time * 2.2));

  // 옥상 일꾼: 옥상 폭 안에 나란히 서고, 하나 걸러 조금 뒤에 서서 겹치지 않게 (쏘는 자리와 같은 간격)
  const al = getAllies();
  const ally = (sp: Spr, x: number, y: number, flip: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * ALLY_K, ALLY_K);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    ctx.restore();
  };
  const sprOf = (u: { type: AllyType; freed?: boolean }) => (u.freed ? (u.type === 'wizard' ? al.freedWizard : al.freedArcher) : al[u.type]);
  const row = (list: { type: AllyType; freed?: boolean }[], x0: number, y: number, flip: number) => {
    const n = list.length;
    for (const back of [1, 0]) list.forEach((u, i) => (i % 2 === back ? ally(sprOf(u), x0 + allyOffset(i, n), y - back * 4, flip) : 0));
  };
  row(g.allies.L, 173, 497, 1);
  row(g.allies.R, 277, 497, -1);
  row(g.allies.M, 225, 472, 1);
  ctx.restore();
  // 옥상마다 현재/정원: 안전모 그림과 숫자
  const nL = g.allies.L.length, nR = g.allies.R.length, nM = g.allies.M.length;
  const count = (n: number, cap: number, x: number, y: number) => {
    const s = `${n}/${cap}`;
    ctx.font = `800 13px ${KR}`;
    const tw = ctx.measureText(s).width, hx = x - tw / 2 - 6;
    ctx.fillStyle = 'rgba(12,16,32,0.7)';
    ctx.beginPath();
    ctx.roundRect(hx - 9, y - 9, tw + 24, 18, 6);
    ctx.fill();
    ctx.fillStyle = PAL.orange;
    ctx.beginPath();
    ctx.arc(hx, y + 2, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(hx - 7, y + 1.5, 14, 2.2);
    outlinedText(ctx, s, x + 6, y + 0.5, 13, n >= cap ? '#ffb3a7' : PAL.bone);
  };
  count(nL, g.cap('L'), cx(173), cy(561));
  count(nR, g.cap('R'), cx(277), cy(561));
  count(nM, g.cap('M'), CASTLE_X, cy(538));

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
    drawEnemy(ctx, e, e.rag ? e.rag.pts : walkPose(e, g.time), g.time, g.freezeT > 0 || e.slowT > 0);
    // 타는 적: 몸 위에 흔들리는 불빛
    if (e.burnT > 0 && e.state !== 'dead') {
      const c = g.center(e);
      glow(ctx, c.x + Math.sin(g.time * 13 + e.id) * 3, c.y - 6 * e.s, 16 * e.s, PAL.orange, 0.55 + 0.2 * Math.sin(g.time * 17 + e.id));
    }
  }
  ctx.globalAlpha = 1;

  // 남산 보급 낙하: 지원 상자가 하늘에서 비스듬히 떨어진다
  for (const m of g.meteors) {
    const k = m.t / 0.45;
    const x = m.x + (1 - k) * 160, y = -40 + (GROUND - 20 + 40) * k;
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
  for (const [kind, w, len, col] of [['arrow', 2, 9, '#c9cfd8'], ['bolt', 2.8, 20, '#9aa7b8']] as const) {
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
    if (a.kind === 'fire') {
      glow(ctx, a.x, a.y, 20, PAL.orange, 0.8);
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(a.x, a.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (a.kind === 'ice') {
      glow(ctx, a.x, a.y, 14, FROST, 0.6);
      const ang = Math.atan2(a.vy, a.vx);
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
    drawBaked(ctx, t, CASTLE_X, 130, pop * (1 + Math.min(0.3, g.combo * 0.01)), 1, -0.04);
  }
  if (g.bannerT > 0 && g.phase === 'play' && g.bossBannerT <= 0) {
    const a = Math.min(1, g.bannerT * 2);
    const t = baked('wave', g.wave === g.waveCount ? tr('play.lastWave') : tr('play.wave', { wave: g.wave, total: g.waveCount }), { font: `800 44px ${KR}`, size: 44, fill: BONE, bevel: 2 }, PAL.orange, 14);
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    const bgW = Math.min(W - 20, t.W * 0.8);
    ctx.fillStyle = 'rgba(12,16,40,0.55)';
    ctx.fillRect(CASTLE_X - bgW / 2, 266, bgW, 68);
    ctx.restore();
    drawBaked(ctx, t, CASTLE_X, 300, 1, a);
  }
  const boss = g.boss;
  if (boss && g.phase === 'play') {
    // 보스 체력 막대
    const w = 300, x = CASTLE_X - w / 2, y = 168;
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(x - 5, y - 5, w + 10, 24);
    ctx.fillStyle = '#3a1a14';
    ctx.fillRect(x, y, w, 14);
    const hg = ctx.createLinearGradient(x, 0, x + w, 0);
    hg.addColorStop(0, '#b8401f');
    hg.addColorStop(1, '#ffb35a');
    ctx.fillStyle = hg;
    ctx.fillRect(x, y, (w * Math.max(0, boss.hp)) / boss.maxHp, 14);
    ctx.fillStyle = rgba(PAL.brass, 0.9);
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
const chapterBg = new Map<number, string>();
// 지도 장 배경: 장마다 대표 배경을 작게 그려 이미지 주소로
export function chapterArt(chapter: number) {
  let u = chapterBg.get(chapter);
  if (u) return u;
  const t = themeOf(chapter, 1), w = 450, h = 520, S = 1;
  const ch = buildChapter(t, w, S);
  const { c, g } = surface(w, h, S);
  seed(9);
  paintSky(g, w, h, ch.sky);
  for (const l of ch.layers) g.drawImage(l.c, 0, h - STRIP_H, w, STRIP_H);
  vignette(g, w, h, 0.35);
  grain(g, w, h, 0.1);
  u = c.toDataURL('image/jpeg', 0.8);
  chapterBg.set(chapter, u);
  return u;
}
export { drawLogo } from './art';
// 남는 도구 (다른 파일에서 쓸 수 있게)
export const artTools = { GOLD, rr, line };
