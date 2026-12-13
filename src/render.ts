import type { AllyType } from './allies';
import { Game, Enemy, W, H, GROUND, CASTLE_L, CASTLE_R, CASTLE_X, CASTLE_SCALE, SPIKE_W, EFFECT_LIFE, cx, cy } from './game';
import { LINKS, HEAD, NECK, HIP, LH, RH, LF, RF, Pt } from './physics';
import { t as tr } from './content/texts';
import {
  C2, PAL, seed, rr, mix, rgba, surface, mk, jag, fillJag, blob, glow, line, drips, mossLip, fog, branch, skull,
  carve, place, Carved, CarveOpt, KR, TOXF, BONE, GOLD, fontVer, onFonts, buildChapter, paintSky, castle, groundFront, king, STRIP_H, grain, vignette, tornBanner,
} from './art';

const INK = '#0d110a';
const SWAY = 14; // 레이어가 좌우로 흔들릴 여유

let bgScale = 0;
let theme = 0;
let back: HTMLCanvasElement | null = null; // 하늘과 먼 레이어
let midL: HTMLCanvasElement | null = null; // 가까운 폐허
let front: HTMLCanvasElement | null = null; // 땅과 성 (흔들리지 않음)
let fogStrip: HTMLCanvasElement | null = null;
let puff: HTMLCanvasElement | null = null;
let glowSpr: HTMLCanvasElement | null = null;

// 장과 스테이지에 따라 다섯 배경 중 하나를 고른다
function themeOf(chapter: number, n: number) {
  const half = n > 0 && (n - 1) % 10 >= 5;
  if (chapter <= 0) return half ? 2 : 0; // 무너진 마을, 이끼 마을
  if (chapter === 1) return half ? 3 : 1; // 황무지, 죽은 숲
  return 4; // 무너진 회랑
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
  king(ctx, 225, 468, 0.85);
  ctx.restore();
}

function buildScene(scale: number) {
  const bw = W + SWAY * 2;
  const ch = buildChapter(theme, bw, scale);
  const top = GROUND - 290; // 띠의 땅선(290)이 게임 땅(690)에 오게
  const b = surface(bw, H, scale);
  seed(5);
  paintSky(b.g, bw, H, ch.warm);
  const m = surface(bw, H, scale);
  for (const l of ch.layers) (l.sp < 0.5 ? b.g : m.g).drawImage(l.c, 0, top, bw, STRIP_H);
  back = b.c;
  midL = m.c;
  const f = surface(W, H, scale);
  groundFront(f.g, W, GROUND, H);
  f.g.save();
  castleSpace(f.g);
  castle(f.g);
  king(f.g, 225, 468, 0.85);
  f.g.restore();
  grain(f.g, W, H, 0.1);
  front = f.c;
}

function buildCommon(scale: number) {
  const fs = surface(W * 2, 120, scale);
  seed(3);
  fog(fs.g, 60, 34, W * 2, PAL.fog, 0.55);
  fogStrip = fs.c;
  const p = surface(32, 32, scale);
  const pg = p.g.createRadialGradient(16, 16, 0, 16, 16, 16);
  pg.addColorStop(0, rgba(PAL.fog, 0.7));
  pg.addColorStop(1, rgba(PAL.fog, 0));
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
function part(fn: PartFn, box: [number, number, number, number], S: number, sd: number, noRim = false): Spr {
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
  fn(g, { b: PAL.cb, a: PAL.ca, d: PAL.cd, bone: PAL.bone, rim: false });
  return { c, w, h, ax: -l, ay: -t };
}
const limb = (w0: number, w1: number, L: number) => (g: C2, c: Cols) => fillJag(g, [[-w0, 0], [w0, 0], [w1, L], [-w1, L]], c.d, 0.4, 6);

const SKINS: Record<string, SkinDef> = {
  goblin: {
    hbox: [-20, -16, 36, 26],
    head(g, c) {
      fillJag(g, [[-3, -3], [-17, -11], [-5, 2]], c.b, 0.5, 5);
      fillJag(g, [[3, -4], [12, -13], [7, 1]], c.b, 0.5, 5);
      blob(g, 0, 0, 7.5, 7, c.b, 0.1);
      fillJag(g, [[6, -1], [11, 2], [6, 3]], c.b, 0.2, 40);
      if (!c.rim) { eye(g, 2, -1.5, PAL.eye); eye(g, 5.5, -1, PAL.eye); }
    },
    tbox: [-14, -4, 28, 30],
    torso(g, c) {
      blob(g, 1, 9, 9, 10.5, c.b, 0.1);
      fillJag(g, [[-8, 13], [8, 13], [7, 20], [3, 17], [0, 22], [-3, 17], [-7, 20]], c.a, 0.4, 4);
    },
    arm(g, c) { fillJag(g, [[-2, 0], [2, 0], [1.6, 14], [-1.6, 14]], c.b, 0.4, 6); blob(g, 0, 15, 2.4, 2.4, c.b); },
    leg(g, c) { fillJag(g, [[-2.8, 0], [2.8, 0], [2.2, 18], [-2.2, 18]], c.d, 0.4, 6); fillJag(g, [[-2.5, 17], [5, 17.5], [5, 21], [-2.5, 21]], c.d, 0.3, 6); },
    wbox: [-6, -22, 12, 28],
    weapon(g, c) { g.fillStyle = c.d; g.fillRect(-1, -2, 2, 6); fillJag(g, [[-1.4, -2], [1.4, -2], [0.6, -18], [-0.8, -17]], c.bone, 0.2, 40); },
  },
  skeleton: {
    noRim: true,
    hbox: [-12, -14, 24, 24],
    head(g, c) {
      skull(g, 0, 0, 1.6, c.bone, c.d);
      fillJag(g, [[-7, -3], [8, -3], [6, -8], [-5, -8]], mix(c.d, PAL.stone, 0.3), 0.5, 5);
      if (!c.rim) { eye(g, -1.3, 0, PAL.eye, 0.8); eye(g, 2.3, 0, PAL.eye, 0.8); }
    },
    tbox: [-12, -4, 24, 28],
    torso(g, c) {
      g.strokeStyle = c.bone;
      g.lineCap = 'round';
      g.lineWidth = 2.2;
      line(g, 0, 0, 0, 18);
      g.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0, 3 + i * 3.5, 6.5 - i * 0.7, 1.8, 0, 0, Math.PI * 2); g.stroke(); }
      fillJag(g, [[-8, 15], [8, 15], [9, 24], [5, 20], [2, 25], [-2, 20], [-6, 24], [-9, 19]], c.d, 0.6, 4);
    },
    arm(g, c) { g.strokeStyle = c.bone; g.lineCap = 'round'; g.lineWidth = 2; line(g, 0, 0, 0, 14); },
    leg(g, c) { g.strokeStyle = c.bone; g.lineCap = 'round'; g.lineWidth = 2.5; line(g, 0, 0, 0, 19); line(g, 0, 19, 3.5, 19.5); },
    wbox: [-4, -50, 24, 62],
    weapon(g, c) {
      g.strokeStyle = c.d;
      g.lineWidth = 2;
      line(g, 0, 10, 0, -40);
      fillJag(g, [[-2, -40], [2, -40], [0.5, -49]], c.bone, 0.2, 20);
      fillJag(g, [[1, -38], [14, -34], [9, -28], [15, -22], [1, -26]], mix(PAL.banner, c.d, 0.3), 0.6, 4);
    },
  },
  cultist: {
    hbox: [-10, -16, 22, 26],
    head(g, c) {
      fillJag(g, [[-7, 7], [7, 7], [6, -3], [-1, -13], [-7, -2]], c.b, 0.5, 5);
      if (!c.rim) { blob(g, 2, 1, 3.6, 4.4, c.d, 0.1); eye(g, 0.8, 1, PAL.toxic, 0.9); eye(g, 3.6, 1, PAL.toxic, 0.9); }
    },
    tbox: [-14, -4, 28, 40],
    torso(g, c) {
      fillJag(g, [[-6, 0], [6, 0], [9, 20], [11, 31], [6, 28], [2, 32], [-3, 28], [-8, 31], [-10, 20]], c.b, 0.6, 5);
      fillJag(g, [[-7, 13], [7, 13], [7, 15.5], [-7, 15.5]], c.a, 0.3, 6);
    },
    arm(g, c) { fillJag(g, [[-2.6, 0], [2.6, 0], [3, 14], [-3, 14]], c.b, 0.4, 6); },
    leg: limb(2.2, 1.8, 18),
    wbox: [-14, -66, 28, 82],
    weapon(g, c) {
      g.strokeStyle = c.d;
      g.lineWidth = 2;
      line(g, 0, 12, 0, -48);
      if (!c.rim) {
        const gr = g.createRadialGradient(0, -52, 0, 0, -52, 13);
        gr.addColorStop(0, rgba(PAL.toxic, 0.8));
        gr.addColorStop(1, rgba(PAL.toxic, 0));
        g.fillStyle = gr;
        g.fillRect(-13, -65, 26, 26);
        g.fillStyle = c.d;
        g.fillRect(-3, -56, 6, 7);
        g.fillStyle = PAL.toxic;
        g.fillRect(-1.5, -54.5, 3, 4);
      }
    },
  },
  brute: {
    hbox: [-16, -20, 32, 30],
    head(g, c) {
      fillJag(g, [[-4, -5], [-12, -15], [-1, -8]], c.bone, 0.4, 5);
      fillJag(g, [[4, -5], [12, -15], [1, -8]], c.bone, 0.4, 5);
      blob(g, 0, 0, 8, 8, c.a, 0.08);
      if (!c.rim) { g.fillStyle = c.d; g.fillRect(-1, -1.5, 9, 2.6); eye(g, 3, -0.2, PAL.eye, 1); eye(g, 6.5, -0.2, PAL.eye, 1); }
    },
    tbox: [-22, -10, 44, 34],
    torso(g, c) {
      fillJag(g, [[-12, -1], [12, -1], [9, 19], [-9, 19]], c.b, 0.8, 6);
      fillJag(g, [[-10, 13], [10, 13], [10, 17], [-10, 17]], c.a, 0.4, 6);
      blob(g, -11, 1, 9, 6.5, c.a, 0.1);
      blob(g, 11, 1, 9, 6.5, c.a, 0.1);
      if (!c.rim) {
        g.strokeStyle = rgba(PAL.bone, 0.5);
        g.lineWidth = 1.1;
        for (const x of [-11, 11]) { g.beginPath(); g.arc(x, 1, 6, 3.6, 4.8); g.stroke(); }
        g.fillStyle = rgba(PAL.bone, 0.6);
        for (const x of [-6, -2, 2, 6]) { g.beginPath(); g.arc(x, 15, 0.8, 0, 7); g.fill(); }
      }
    },
    arm(g, c) { fillJag(g, [[-3.4, 0], [3.4, 0], [3, 14], [-3, 14]], c.b, 0.5, 6); blob(g, 0, 15, 3.6, 3.4, c.a); },
    leg(g, c) { fillJag(g, [[-4, 0], [4, 0], [3.6, 17], [-3.6, 17]], c.d, 0.5, 6); fillJag(g, [[-4.5, 16], [6, 16], [6, 21], [-4.5, 21]], c.a, 0.4, 6); },
    wbox: [-12, -40, 24, 50],
    weapon(g, c) {
      g.strokeStyle = c.d;
      g.lineWidth = 2.6;
      line(g, 0, 6, 0, -24);
      const sp: [number, number][] = [];
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 8 : 5; sp.push([Math.cos(a) * r, -28 + Math.sin(a) * r]); }
      fillJag(g, sp, c.d, 0.3, 40);
    },
  },
  giant: {
    hbox: [-14, -16, 30, 28],
    head(g, c) {
      blob(g, 1, 0, 8, 7, c.b, 0.08);
      if (!c.rim) {
        blob(g, -1, -6, 7, 2.6, mix(PAL.moss, c.b, 0.4), 0.25, 12);
        eye(g, 2, -1, PAL.eye, 1.2);
        eye(g, 6, -0.6, PAL.eye, 1.2);
        fillJag(g, [[0, 3], [9, 3], [8, 5.5], [1, 5.5]], c.d, 0.3, 6);
        fillJag(g, [[2, 3], [3.5, 3], [2.7, 0.5]], c.bone, 0.1, 20);
        fillJag(g, [[6, 3], [7.5, 3], [6.7, 0.5]], c.bone, 0.1, 20);
      }
    },
    tbox: [-24, -14, 46, 44],
    torso(g, c) {
      blob(g, -1, 8, 16, 16, c.b, 0.08, 22);
      for (let i = 0; i < 4; i++) { const x = -14 + i * 4, y = -2 + i * 2; fillJag(g, [[x - 2.5, y + 3], [x + 2.5, y + 3], [x - 3, y - 5]], c.d, 0.3, 5); }
      fillJag(g, [[-14, 2], [-2, -6], [4, 0], [-8, 6]], c.a, 0.5, 5);
      if (!c.rim) {
        mossLip(g, -15, 12, -5, mix(PAL.moss, c.b, 0.4), 3);
        drips(g, -15, 12, -4, mix(PAL.moss, c.b, 0.4), 7, 14, 1.6);
        g.strokeStyle = rgba(PAL.bone, 0.4);
        g.lineWidth = 0.9;
        g.setLineDash([1.6, 1.2]);
        g.beginPath();
        g.moveTo(-12, 2);
        g.quadraticCurveTo(0, 16, 12, 4);
        g.stroke();
        g.setLineDash([]);
      }
    },
    arm(g, c) { fillJag(g, [[-4, 0], [4, 0], [3.4, 13], [-3.4, 13]], c.b, 0.5, 6); blob(g, 0, 15, 4.4, 4, c.b); },
    leg(g, c) { fillJag(g, [[-5, 0], [5, 0], [4.6, 19], [-4.6, 19]], c.d, 0.5, 6); },
    wbox: [-12, -46, 26, 56],
    weapon(g, c) { seed(8); branch(g, 0, 6, -Math.PI / 2 - 0.1, 44, 3.6, 0, c.d); },
  },
};
const SKIN_MAX: Record<string, number> = { goblin: 1, skeleton: 1, cultist: 1, brute: 1.35, giant: 2.3 };
function getSkin(name: string): Skin {
  let s = skins.get(name);
  if (s) return s;
  const d = SKINS[name], S = bgScale * SKIN_MAX[name], nr = !!d.noRim;
  s = {
    head: part(d.head, d.hbox!, S, 11, nr),
    torso: part(d.torso, d.tbox!, S, 12, nr),
    arm: part(d.arm, [-7, -4, 14, 26], S, 13, nr),
    leg: part(d.leg, [-8, -4, 18, 30], S, 14, nr),
    weapon: d.weapon ? part(d.weapon, d.wbox!, S, 15, nr) : undefined,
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
  if (e.kind === 'giant') return 'giant';
  if (e.kind === 'heavy') return 'brute';
  if (e.kind === 'balloon') return 'goblin';
  return ['goblin', 'skeleton', 'cultist'][e.id % 3];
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

// 부레 기구 (풍선 적)
let bladder: Spr | null = null;
function getBladder() {
  if (bladder) return bladder;
  bladder = part((g, c) => {
    blob(g, 0, -24, 15, 16, c.rim ? c.b : PAL.bladder, 0.07, 22);
    if (!c.rim) {
      g.save();
      jag(g, [[-16, -16], [16, -16], [16, -2], [-16, -2]], 0, 999);
      g.clip();
      blob(g, 3, -14, 16, 9, 'rgba(0,0,0,.25)', 0.1);
      g.restore();
      g.strokeStyle = rgba(PAL.cd, 0.7);
      g.lineWidth = 0.7;
      g.beginPath();
      for (let i = 0; i < 5; i++) { g.moveTo(2 + i * 2, -36); g.lineTo(3 + i * 2, -33); }
      g.moveTo(1, -34.5);
      g.lineTo(13, -34.5);
      g.stroke();
      blob(g, -6, -32, 4, 2.4, rgba(PAL.bone, 0.4));
      fillJag(g, [[-9, -26], [-4, -26], [-4, -22], [-9, -22]], rgba(PAL.cd, 0.55), 0.4, 20);
    }
    fillJag(g, [[-2, -8], [2, -8], [0, -4]], c.rim ? c.b : PAL.cd, 0.2, 20);
  }, [-20, -44, 40, 46], bgScale * 1.1, 31);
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
    ctx.fillStyle = 'rgba(10,14,8,0.75)';
    ctx.fillRect(head.x - w / 2 - 1, y - 1, w + 2, 6);
    ctx.fillStyle = e.hp / e.maxHp > 0.4 ? PAL.toxic : '#ff6a3a';
    ctx.fillRect(head.x - w / 2, y, (w * Math.max(0, e.hp)) / e.maxHp, 4);
  }
}

// 아군: 양쪽 탑의 궁수와 석궁병, 망루의 마법사와 화염술사, 서리술사
const FROST = '#cfe9ef', FROST_ROBE = '#4f6670';
let allySpr: Record<AllyType, Spr> | null = null;
function getAllies() {
  if (allySpr) return allySpr;
  const S = bgScale / CASTLE_SCALE;
  const archer = part((g, c) => {
    fillJag(g, [[-8, 0], [8, 0], [5, -22], [0, -31], [-5, -22]], c.b, 0.6, 5);
    fillJag(g, [[-2, -30], [-8, -36], [0, -34]], c.b, 0.4, 5);
    g.strokeStyle = c.a;
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(6, -16, 11, -1.2, 1.2);
    g.stroke();
    if (!c.rim) {
      blob(g, 1, -24, 3, 3.4, c.d);
      eye(g, 2, -24, PAL.eye, 0.8);
      g.fillStyle = c.d;
      g.fillRect(-12, -16, 4, 5);
      glow(g, -10, -13, 14, PAL.orange, 0.6);
      g.fillStyle = PAL.orange;
      g.fillRect(-11, -15, 2, 3);
    }
  }, [-24, -42, 44, 46], S, 41);
  // 석궁병: 넓은 어깨와 투구, 앞으로 내민 쇠뇌
  const crossbow = part((g, c) => {
    fillJag(g, [[-10, 0], [10, 0], [9, -18], [4, -24], [-5, -24], [-9, -18]], c.b, 0.6, 5);
    blob(g, 0, -27, 6.5, 5.5, c.rim ? c.b : mix(c.d, PAL.stone, 0.45), 0.08);
    fillJag(g, [[-8, -27], [8, -27], [6, -31], [-6, -31]], c.rim ? c.b : PAL.stone, 0.4, 5);
    g.strokeStyle = c.rim ? c.b : PAL.cd;
    g.lineWidth = 3;
    line(g, -2, -15, 17, -15);
    g.strokeStyle = c.a;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(12, -15, 8, -1.3, 1.3);
    g.stroke();
    if (!c.rim) {
      g.fillStyle = PAL.cd;
      g.fillRect(-3, -28, 8, 2);
      eye(g, 2.5, -27, PAL.eye, 0.8);
      g.strokeStyle = PAL.bone;
      g.lineWidth = 1;
      line(g, 4, -15, 21, -15);
    }
  }, [-24, -42, 50, 46], S, 43);
  const mage = part((g, c) => {
    fillJag(g, [[-9, 0], [9, 0], [6, -20], [0, -34], [-6, -20]], c.rim ? c.b : PAL.banner, 0.6, 5);
    if (!c.rim) {
      blob(g, 1, -21, 3.4, 3.8, c.d);
      eye(g, 2, -21, PAL.toxic, 0.9);
      g.strokeStyle = c.d;
      g.lineWidth = 1.6;
      line(g, 10, 2, 12, -30);
      glow(g, 12, -32, 14, PAL.toxic, 0.7);
    }
  }, [-24, -48, 48, 52], S, 42);
  // 화염술사: 그을린 두건과 손바닥 위 불
  const pyro = part((g, c) => {
    fillJag(g, [[-10, 0], [10, 0], [7, -18], [2, -32], [-3, -36], [-6, -20]], c.rim ? c.b : mix(PAL.banner, PAL.orange, 0.25), 0.7, 5);
    if (!c.rim) {
      fillJag(g, [[-10, 0], [10, 0], [9, -5], [-9, -5]], mix(PAL.cd, PAL.banner, 0.4), 0.5, 5);
      blob(g, 1, -21, 3.4, 3.8, c.d);
      eye(g, 2, -21, PAL.orange, 0.9);
      glow(g, 12, -18, 16, PAL.orange, 0.85);
      fillJag(g, [[9, -14], [15, -14], [13, -20], [12, -25], [10, -19]], '#ffd27a', 0.6, 3);
    }
  }, [-24, -48, 48, 52], S, 44);
  // 서리술사: 빛바랜 청회색 옷과 얼음 지팡이
  const frost = part((g, c) => {
    fillJag(g, [[-9, 0], [9, 0], [6, -20], [0, -34], [-6, -20]], c.rim ? c.b : FROST_ROBE, 0.6, 5);
    if (!c.rim) {
      blob(g, 1, -21, 3.4, 3.8, c.d);
      eye(g, 2, -21, FROST, 0.9);
      g.strokeStyle = c.d;
      g.lineWidth = 1.6;
      line(g, 11, 2, 11, -28);
      glow(g, 11, -32, 14, FROST, 0.8);
      fillJag(g, [[11, -38], [14, -32], [11, -26], [8, -32]], FROST, 0.3, 3);
    }
  }, [-24, -48, 48, 52], S, 45);
  allySpr = { archer, crossbow, wizard: mage, pyro, frost };
  return allySpr;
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
// 하늘에서 탑으로 내려오는 독성 초록 빛기둥. 0.1초 동안 펼쳐지고 나머지 동안 가늘어지며 사라진다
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
  core.addColorStop(0.5, `rgba(240,255,210,${0.9 * a})`);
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
  ctx.fillStyle = `rgba(234,255,176,${a})`;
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
  ctx.strokeStyle = 'rgba(244,255,216,0.8)';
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
  ctx.fillStyle = mix(PAL.stone, PAL.fog, 0.2);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = size * (0.3 + 1.1 * k), px = x + Math.cos(a) * r, py = y + Math.sin(a) * r + 60 * k * k;
    ctx.fillRect(px - 2, py - 2, 3 + (i % 3), 3 + ((i + 1) % 3));
  }
  ctx.restore();
}

// 던진 적이 남기는 연기와 초록 줄기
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
      ctx.strokeStyle = rgba(PAL.toxic, a);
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
    ctx.globalAlpha = 0.7;
    ctx.drawImage(fogStrip, fx, 470, W * 2, 120);
    ctx.globalAlpha = 1;
  }
  if (midL) ctx.drawImage(midL, -SWAY + sway * 11, 0, W + SWAY * 2, H);
  if (fogStrip) {
    const fx = -((time * 11 + 200) % W);
    ctx.globalAlpha = 0.45;
    ctx.drawImage(fogStrip, fx, 580, W * 2, 120);
    ctx.globalAlpha = 1;
  }
  if (front) ctx.drawImage(front, 0, 0, W, H);

  // 깃발
  ctx.save();
  castleSpace(ctx);
  const fx = 236, fy = 380;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(fx, 452);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  for (let i = 0; i <= 6; i++) ctx.lineTo(fx + i * 5, fy + 2 + Math.sin(time * 5 - i * 0.8) * 2.5 * (i / 6));
  for (let i = 6; i >= 0; i--) ctx.lineTo(fx + i * 5 - (i === 6 ? 4 : 0), fy + 20 + (i % 2 ? -4 : 0) + Math.sin(time * 5 - i * 0.8) * 2.5 * (i / 6));
  ctx.closePath();
  ctx.fillStyle = PAL.banner;
  ctx.fill();
  // 게으른 왕의 손끝
  const pulse = 0.55 + 0.25 * Math.sin(time * 3);
  glow(ctx, 225 + 3.5 * 0.85, 468 - 44 * 0.85, 16, PAL.toxic, pulse);

  // 탑 위 아군
  const al = getAllies();
  const ally = (sp: Spr, x: number, y: number, flip: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip, 1);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    ctx.restore();
  };
  // 탑 폭 안에 나란히 선다 (쏘는 자리와 같은 간격)
  const row = (list: { type: AllyType }[], x0: number, y: number, flip: number) =>
    list.forEach((u, i) => ally(al[u.type], x0 + (i - (list.length - 1) / 2) * 10, y, flip));
  row(g.allies.L, 172, 494, 1);
  row(g.allies.R, 278, 494, -1);
  row(g.allies.M, 225, 530, 1);
  ctx.restore();
  // 탑마다 현재/정원
  const nL = g.allies.L.length, nR = g.allies.R.length, nM = g.allies.M.length;
  outlinedText(ctx, `🏹${nL}/${g.cap('L')}`, cx(172), cy(590), 13, nL >= g.cap('L') ? '#ffb3a7' : PAL.bone);
  outlinedText(ctx, `🏹${nR}/${g.cap('R')}`, cx(278), cy(590), 13, nR >= g.cap('R') ? '#ffb3a7' : PAL.bone);
  outlinedText(ctx, `🔮${nM}/${g.cap('M')}`, CASTLE_X, cy(535), 12, nM >= g.cap('M') ? '#ffb3a7' : '#e8ffc0');

  // 가시
  if (g.has('spikes')) {
    ctx.fillStyle = '#3a4033';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    for (const l of [CASTLE_L - SPIKE_W, CASTLE_R]) {
      ctx.beginPath();
      for (let x = l; x < l + SPIKE_W; x += 8) {
        ctx.moveTo(x, GROUND + 2);
        ctx.lineTo(x + 4, GROUND - 12);
        ctx.lineTo(x + 8, GROUND + 2);
      }
      ctx.fill();
      ctx.stroke();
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

  // 운석: 하늘에서 비스듬히 떨어진다
  for (const m of g.meteors) {
    const k = m.t / 0.45;
    const x = m.x + (1 - k) * 160, y = -40 + (GROUND - 20 + 40) * k;
    ctx.strokeStyle = 'rgba(255,170,60,0.55)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 70, y - 120);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3a2a';
    ctx.fill();
    glow(ctx, x, y, 34, PAL.orange, 0.7);
  }

  // 화살과 쇠뇌 살
  for (const [kind, w, len, col] of [['arrow', 1.8, 12, PAL.bone], ['bolt', 3, 16, '#d8d2b0']] as const) {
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
      for (const [w, c] of [[7, rgba(PAL.toxic, 0.5)], [2, '#f4ffd8']] as [number, string][]) {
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
    ctx.fillStyle = `rgba(232,255,200,${0.35 * (1 - f.t / 0.18)})`;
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
    const t = baked('combo', tr('play.combo', { n: g.combo }), { font: `800 ${big ? 40 : 34}px ${KR}`, size: big ? 40 : 34, fill: big ? TOXF : BONE, hi: '#ffffff', dk: '#0a1205', bevel: 2, jit: 0.04 }, PAL.toxic, big ? 24 : 14);
    drawBaked(ctx, t, CASTLE_X, 130, pop * (1 + Math.min(0.3, g.combo * 0.01)), 1, -0.04);
  }
  if (g.bannerT > 0 && g.phase === 'play' && g.bossBannerT <= 0) {
    const a = Math.min(1, g.bannerT * 2);
    const t = baked('wave', g.wave === g.waveCount ? tr('play.lastWave') : tr('play.wave', { wave: g.wave, total: g.waveCount }), { font: `800 44px ${KR}`, size: 44, fill: BONE, bevel: 2, drips: 0.15, dripCol: '#7a2a1a', moss: 0.3 }, PAL.orange, 14);
    ctx.save();
    ctx.globalAlpha = a * 0.85;
    const bgW = Math.min(W - 20, t.W * 0.8);
    ctx.fillStyle = 'rgba(20,26,16,0.55)';
    ctx.fillRect(CASTLE_X - bgW / 2, 266, bgW, 68);
    ctx.restore();
    drawBaked(ctx, t, CASTLE_X, 300, 1, a);
  }
  const boss = g.boss;
  if (boss && g.phase === 'play') {
    // 보스 체력 막대
    const w = 300, x = CASTLE_X - w / 2, y = 168;
    ctx.fillStyle = '#141a10';
    ctx.fillRect(x - 5, y - 5, w + 10, 24);
    ctx.fillStyle = '#3a1a14';
    ctx.fillRect(x, y, w, 14);
    const hg = ctx.createLinearGradient(x, 0, x + w, 0);
    hg.addColorStop(0, '#b8401f');
    hg.addColorStop(1, '#ffb35a');
    ctx.fillStyle = hg;
    ctx.fillRect(x, y, (w * Math.max(0, boss.hp)) / boss.maxHp, 14);
    ctx.fillStyle = rgba(PAL.moss, 0.9);
    ctx.fillRect(x - 5, y - 6, w + 10, 2);
    outlinedText(ctx, `👹 ${g.stage!.name}`, CASTLE_X, y - 16, 16, PAL.bone);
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
    band.addColorStop(0, 'rgba(8,14,8,0.92)');
    band.addColorStop(1, 'rgba(8,14,8,0.6)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 250, W, 130);
    ctx.fillStyle = rgba(PAL.toxic, 0.8);
    ctx.fillRect(0, 250, W, 3);
    ctx.fillRect(0, 377, W, 3);
    const t1 = baked('bossT', tr('play.bossAppears'), { font: `800 22px ${KR}`, size: 22, track: 4, fill: TOXF, hi: '#ffffff', bevel: 1.4 }, PAL.toxic, 12);
    const t2 = baked('bossN', g.stage!.name, { font: `800 46px ${KR}`, size: 46, track: 2, jit: 0.03, fill: ['#c9d6b0', '#6f8458', '#2c3a22'], crack: 6, chip: 8, moss: 0.5, drips: 0.3 }, PAL.toxic, 22);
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
  paintSky(g, w, h, ch.warm);
  for (const l of ch.layers) g.drawImage(l.c, 0, h - STRIP_H, w, STRIP_H);
  vignette(g, w, h, 0.35);
  grain(g, w, h, 0.1);
  u = c.toDataURL('image/jpeg', 0.8);
  chapterBg.set(chapter, u);
  return u;
}
export { drawLogo } from './art';
// 남는 도구 (다른 파일에서 쓸 수 있게)
export const artTools = { tornBanner, GOLD, rr, line };
