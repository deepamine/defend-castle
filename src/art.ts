// 블루버드(옛 이름 남산지키기) 화풍을 코드로 그리는 도구 모음: 2160년 이태원 돌계단 골목의 저녁 여섯 시, 노을빛 주황과 짙은 남색 바다.
import { t } from './content/texts';

// 모든 큰 그림은 시작할 때 오프스크린 캔버스에 한 번 그려 두고, 매 프레임에는 옮겨 그리기만 한다.

export type C2 = CanvasRenderingContext2D;
type P2 = [number, number];

// ---- 고정 난수: 같은 씨앗이면 같은 그림 ----
let seedV = 1;
export function seed(s: number) { seedV = s >>> 0 || 1; }
export function rnd() {
  seedV |= 0;
  seedV = (seedV + 0x6d2b79f5) | 0;
  let t = Math.imul(seedV ^ (seedV >>> 15), 1 | seedV);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (a: number, b: number) => a + (b - a) * rnd();
export const ri = (a: number, b: number) => Math.floor(rr(a, b + 1));
export const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

const hx = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function mix(a: string, b: string, k: number) {
  const A = hx(a), B = hx(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
export function rgba(h: string, a: number) {
  const [r, g, b] = hx(h);
  return `rgba(${r},${g},${b},${a})`;
}
export function mk(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
// 논리 크기 w x h, 배율 s인 캔버스
export function surface(w: number, h: number, s: number) {
  const c = mk(w * s, h * s);
  const g = c.getContext('2d')!;
  g.scale(s, s);
  return { c, g };
}

export const PAL = {
  sky0: '#f39a52', sky1: '#2b2550', far: '#5a4a78', mid: '#3e3a5e', near: '#2a2740', dark: '#1c1a2e', black: '#0e0d1a',
  ground: '#5a5560', ground2: '#3a3642', fog: '#e8a37a', toxic: '#6cc6ff', orange: '#f0904a', bone: '#f3e6d0', moss: '#7a8a5a',
  cb: '#2a2a3a', ca: '#c9a23a', cd: '#14131f', rim: '#f7b27a', eye: '#ff5a3a', bladder: '#9aa7b8', banner: '#8c3a2a', sand: '#c49a74', stone: '#5e5a62',
  brick: '#a8432e', brickD: '#6e2a1e', gate: '#2f6fd0', gateD: '#1c4592', brass: '#e0a94a', sea: '#1a2348', lamp: '#ffc46b', navy: '#141a3a', cement: '#b9b4ae',
};

// ---- 모양 ----
// 가장자리를 잘게 나눠 흔든 다각형 (붓 자국처럼 고르지 않은 테두리)
export function jag(g: C2, pts: P2[], amp = 1.5, step = 7) {
  g.beginPath();
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, jx = j ? (rnd() - 0.5) * amp * 2 : 0, jy = j ? (rnd() - 0.5) * amp * 2 : 0;
      const x = a[0] + (b[0] - a[0]) * t + jx, y = a[1] + (b[1] - a[1]) * t + jy;
      if (i || j) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
  }
  g.closePath();
}
export function fillJag(g: C2, pts: P2[], col: string | CanvasGradient, amp = 1.2, step = 6) {
  jag(g, pts, amp, step);
  g.fillStyle = col;
  g.fill();
}
export function blobPts(cx: number, cy: number, rx: number, ry: number, n = 18, j = 0.12): P2[] {
  const p: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n, k = 1 + (rnd() - 0.5) * 2 * j;
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return p;
}
export function blob(g: C2, cx: number, cy: number, rx: number, ry: number, col: string, j = 0.12, n = 18) {
  fillJag(g, blobPts(cx, cy, rx, ry, n, j), col, 0.7, 5);
}
export function quad(g: C2, x0: number, y0: number, x1: number, y1: number, j: number, col: string) {
  g.beginPath();
  g.moveTo(x0 + rr(-j, j), y0 + rr(-j, j));
  g.lineTo(x1 + rr(-j, j), y0 + rr(-j, j));
  g.lineTo(x1 + rr(-j, j), y1 + rr(-j, j));
  g.lineTo(x0 + rr(-j, j), y1 + rr(-j, j));
  g.closePath();
  g.fillStyle = col;
  g.fill();
}
export function glow(g: C2, x: number, y: number, r: number, col: string, a = 0.6) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, a));
  gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}
export function line(g: C2, x0: number, y0: number, x1: number, y1: number) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}
export function bricks(g: C2, x: number, y: number, w: number, h: number, base: string, bw: number, bh: number, cv = 0.12, miss = 0.05) {
  g.fillStyle = mix(base, '#000000', 0.4);
  g.fillRect(x, y, w, h);
  for (let r = 0, yy = y; yy < y + h; r++, yy += bh) {
    let xx = x - (r % 2 ? bw * 0.5 : 0) - rr(0, bw * 0.3);
    while (xx < x + w) {
      const ww = bw * rr(0.7, 1.35);
      if (rnd() > miss) {
        const k = rr(-cv, cv);
        quad(g, xx + 0.9, yy + 0.9, xx + ww - 0.9, yy + bh - 0.9, 0.45, k > 0 ? mix(base, '#ffffff', k) : mix(base, '#000000', -k));
        if (rnd() < 0.3) {
          g.fillStyle = mix(base, '#ffffff', cv + 0.1);
          g.fillRect(xx + 1.6, yy + 1.1, ww - 3.2, 0.9);
        }
      }
      xx += ww;
    }
  }
}
export function drips(g: C2, x0: number, x1: number, y: number, col: string, n: number, maxL: number, wMax = 4) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = rr(x0, x1), L = rr(maxL * 0.2, maxL), w = rr(1.2, wMax);
    g.beginPath();
    g.moveTo(x - w, y - 1);
    g.quadraticCurveTo(x - w * 0.3, y + L * 0.5, x - w * 0.4, y + L);
    g.arc(x, y + L, w * 0.42, Math.PI, 0, true);
    g.quadraticCurveTo(x + w * 0.3, y + L * 0.5, x + w, y - 1);
    g.closePath();
    g.fill();
  }
}
export function mossLip(g: C2, x0: number, x1: number, y: number, col: string, th = 3) {
  g.beginPath();
  g.moveTo(x0, y);
  for (let x = x0; x <= x1; x += 4) g.lineTo(x, y - th * 0.4 - rnd() * th * 0.6);
  for (let x = x1; x >= x0; x -= 4) g.lineTo(x, y + rnd() * th);
  g.closePath();
  g.fillStyle = col;
  g.fill();
}
export function fog(g: C2, y: number, h: number, W: number, col: string, a: number) {
  const gr = g.createLinearGradient(0, y - h, 0, y + h);
  gr.addColorStop(0, rgba(col, 0));
  gr.addColorStop(0.5, rgba(col, a));
  gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr;
  g.fillRect(0, y - h, W, h * 2);
  for (let x = -30; x < W + 30; x += rr(26, 60)) {
    const r = rr(h * 0.6, h * 1.5), py = y + rr(-h * 0.5, h * 0.2), pg = g.createRadialGradient(x, py, 0, x, py, r);
    pg.addColorStop(0, rgba(col, a * 0.55));
    pg.addColorStop(1, rgba(col, 0));
    g.fillStyle = pg;
    g.fillRect(x - r, py - r, r * 2, r * 2);
  }
}
export function branch(g: C2, x: number, y: number, ang: number, len: number, w: number, d: number, col: string) {
  const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len, w2 = w * 0.62, nx = -Math.sin(ang), ny = Math.cos(ang);
  const b = rr(-0.22, 0.22) * len, mx = (x + x2) / 2 + nx * b, my = (y + y2) / 2 + ny * b;
  g.beginPath();
  g.moveTo(x + nx * w, y + ny * w);
  g.quadraticCurveTo(mx + nx * w * 0.8, my + ny * w * 0.8, x2 + nx * w2, y2 + ny * w2);
  g.lineTo(x2 - nx * w2, y2 - ny * w2);
  g.quadraticCurveTo(mx - nx * w * 0.8, my - ny * w * 0.8, x - nx * w, y - ny * w);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  if (d <= 0 || w2 < 0.5) return;
  const k = ri(1, 3);
  for (let i = 0; i < k; i++) branch(g, x2, y2, ang + (i === 0 ? rr(-0.25, 0.25) : rr(-1, 1)), len * rr(0.55, 0.82), w2 * (i === 0 ? 1 : rr(0.45, 0.7)), d - 1, col);
}
export function tree(g: C2, x: number, y: number, h: number, w: number, col: string, d = 5) {
  for (let i = 0; i < 3; i++) branch(g, x, y - 2, [Math.PI * 0.95, Math.PI * 0.05, Math.PI * 0.6][i] + rr(-0.1, 0.1), w * rr(1.6, 2.6), w * 0.55, 0, col);
  branch(g, x, y, -Math.PI / 2 + rr(-0.07, 0.07), h * 0.42, w, d, col);
}
export function trunk(g: C2, x: number, base: number, top: number, w: number, col: string, br = 3) {
  const lean = rr(-6, 6);
  fillJag(g, [[x - w / 2 - 2, base], [x + w / 2 + 2, base], [x + w * 0.32 + lean, top], [x - w * 0.32 + lean, top]], col, 1.2, 9);
  for (let i = 0; i < br; i++) {
    const yy = rr(top, base - (base - top) * 0.35), s = rnd() < 0.5 ? -1 : 1;
    branch(g, x + s * w * 0.3 + (lean * (base - yy)) / (base - top), yy, (s > 0 ? -0.45 : -2.7) + rr(-0.3, 0.3), rr(18, 48), w * 0.16, 2, col);
  }
}

export interface BOpt {
  col: string; det?: number; lean?: number; roof?: string; roofCol?: string; moss?: string | 0; win?: number; lit?: number; orange?: string;
  ws?: number; sign?: boolean | number; bone?: string; banner?: string | 0; chim?: number; timber?: boolean; bw?: number; bh?: number;
  cren?: number; spire?: boolean; cs?: number;
}
export function house(g: C2, x: number, by: number, w: number, h: number, o: BOpt) {
  g.save();
  g.translate(x, by);
  g.transform(1, 0, o.lean || 0, 1, 0, 0);
  const pts: P2[] = [[0, 0], [w, 0], [w + rr(-1.5, 1.5), -h], [rr(-1.5, 1.5), -h]];
  jag(g, pts, 1, 7);
  g.fillStyle = o.col;
  g.fill();
  if ((o.det || 0) > 0.5) {
    g.save();
    jag(g, pts, 0, 999);
    g.clip();
    bricks(g, 0, -h, w, h, o.col, o.bw || 11, o.bh || 6.5, 0.09, 0.05);
    if (o.timber) {
      g.fillStyle = mix(o.col, '#000000', 0.5);
      g.fillRect(0, -h * 0.52, w, 3);
      g.fillRect(w * 0.3, -h, 2.6, h);
      g.fillRect(w * 0.7, -h, 2.6, h);
    }
    const sg = g.createLinearGradient(0, 0, w, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = sg;
    g.fillRect(0, -h, w, h);
    g.restore();
  }
  const rc = o.roofCol || mix(o.col, '#000000', 0.22);
  if (o.roof === 'peak') {
    const rh = h * rr(0.45, 0.75), ov = w * 0.14, tip = w / 2 + rr(-w * 0.15, w * 0.15);
    const rp: P2[] = [[-ov, -h + 2], [tip, -h - rh], [w + ov, -h + 2]];
    fillJag(g, rp, rc, 1.4, 6);
    if (o.roofCol) {
      g.save();
      jag(g, rp, 0, 999);
      g.clip();
      for (let i = 0; i < 14; i++) blob(g, rr(-ov, w + ov), -h - rr(0, rh), rr(3, 8), rr(2, 5), mix(rc, '#ffffff', rr(0.05, 0.2)));
      g.restore();
    }
    if (o.moss) drips(g, -ov, w + ov, -h + 2, o.moss, Math.max(2, Math.round(w / 7)), h * 0.22, 2.4);
    if (rnd() < 0.45) {
      const hx2 = tip + rr(-w * 0.25, w * 0.1), hy = -h - rh * 0.45;
      fillJag(g, [[hx2, hy], [hx2 + w * 0.18, hy + rh * 0.12], [hx2 + w * 0.08, hy + rh * 0.38]], mix(rc, '#000000', 0.55), 1.4, 4);
    }
    if (o.chim && rnd() < 0.6) {
      const cx = tip + w * 0.16;
      fillJag(g, [[cx, -h - rh * 0.3], [cx + w * 0.11, -h - rh * 0.36], [cx + w * 0.11, -h - rh * 0.95], [cx, -h - rh * 0.95]], rc, 0.8, 5);
    }
  } else {
    const p: P2[] = [[w, -h + 1], [0, -h + 1]];
    const n = ri(3, 6);
    for (let i = 0; i <= n; i++) p.push([(w * i) / n, -h - rr(0, h * 0.16)]);
    fillJag(g, p, o.col, 1, 5);
    if (o.moss) drips(g, 0, w, -h + 1, o.moss, Math.round(w / 9), h * 0.18, 2.2);
  }
  for (let i = 0; i < (o.win || 0); i++) {
    const ww = rr(3, 5.2) * (o.ws || 1), wh = ww * rr(1.3, 1.8), wx = rr(0.12, 0.8) * w, wy = -rr(0.32, 0.86) * h, lit = rnd() < (o.lit ?? 0.35);
    quad(g, wx, wy, wx + ww, wy + wh, 0.4, lit ? o.orange || PAL.orange : mix(o.col, '#000000', 0.62));
    if (lit) glow(g, wx + ww / 2, wy + wh / 2, ww * 3.4, o.orange || PAL.orange, 0.32);
  }
  if (o.sign) {
    const sx = w * rr(0.45, 0.7), sy = -h * rr(0.55, 0.75), sw = Math.max(14, w * 0.5), sh = sw * 0.55, dc = mix(o.col, '#000000', 0.5);
    g.fillStyle = dc;
    g.fillRect(sx - 4, sy - 3, sw * 0.4, 2);
    fillJag(g, [[sx, sy], [sx + sw, sy + rr(-2, 2)], [sx + sw, sy + sh], [sx, sy + sh]], dc, 0.9, 6);
    g.strokeStyle = rgba(o.bone || PAL.bone, 0.5);
    g.lineWidth = Math.max(0.8, sw / 22);
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const gx = sx + sw * (0.2 + k * 0.27);
      g.moveTo(gx, sy + sh * 0.25);
      g.lineTo(gx + rr(-2, 2), sy + sh * 0.78);
      g.moveTo(gx - sw * 0.06, sy + sh * 0.45);
      g.lineTo(gx + sw * 0.08, sy + sh * 0.4);
    }
    g.stroke();
  }
  if (o.banner) {
    const bx = w * rr(0.15, 0.55), bw = Math.max(7, w * 0.2), bh = h * rr(0.35, 0.6), y0 = -h + 3;
    const p: P2[] = [[bx, y0], [bx + bw, y0], [bx + bw, y0 + bh * 0.9]];
    for (let k = 1; k < 5; k++) p.push([bx + bw * (1 - k / 5), y0 + bh * (k % 2 ? 0.72 : 1) + rr(-2, 2)]);
    p.push([bx, y0 + bh * 0.85]);
    fillJag(g, p, o.banner, 0.7, 6);
  }
  g.restore();
}
export function tower(g: C2, x: number, by: number, w: number, h: number, o: BOpt) {
  g.save();
  g.translate(x, by);
  g.transform(1, 0, o.lean || 0, 1, 0, 0);
  const tw = w * 0.86, pts: P2[] = [[-w / 2, 0], [w / 2, 0], [tw / 2, -h], [-tw / 2, -h]];
  jag(g, pts, 1.1, 8);
  g.fillStyle = o.col;
  g.fill();
  if ((o.det || 0) > 0.5) {
    g.save();
    jag(g, pts, 0, 999);
    g.clip();
    bricks(g, -w / 2, -h, w, h, o.col, o.bw || 13, o.bh || 7.5, 0.12, 0.06);
    const sg = g.createLinearGradient(-w / 2, 0, w / 2, 0);
    sg.addColorStop(0, 'rgba(255,255,255,.07)');
    sg.addColorStop(0.55, 'rgba(0,0,0,0)');
    sg.addColorStop(1, 'rgba(0,0,0,.38)');
    g.fillStyle = sg;
    g.fillRect(-w / 2, -h, w, h);
    g.restore();
  }
  const lw = w * 1.1, ly = -h;
  fillJag(g, [[-lw / 2, ly + 6], [lw / 2, ly + 6], [lw / 2, ly - 4], [-lw / 2, ly - 4]], mix(o.col, '#000000', 0.18), 1, 6);
  const n = o.cren || 4;
  for (let i = 0; i < n; i++) {
    if (rnd() < 0.22) continue;
    const cw = lw / (n * 2 - 1), cx = -lw / 2 + i * cw * 2, ch = rr(6, 13) * (o.cs || 1);
    fillJag(g, [[cx, ly - 3], [cx + cw, ly - 3], [cx + cw, ly - 3 - ch * rr(0.6, 1)], [cx, ly - 3 - ch]], o.col, 0.8, 5);
  }
  if (o.moss) drips(g, -lw / 2, lw / 2, ly + 6, o.moss, ri(4, 9), Math.min(40, h * 0.22), 3);
  if (o.spire) {
    const sh = h * rr(0.35, 0.55);
    fillJag(g, [[-lw / 2 + 2, ly - 3], [rr(-5, 5), ly - 3 - sh], [lw / 2 - 2, ly - 3]], mix(o.col, '#000000', 0.28), 1.4, 6);
  }
  for (let i = 0; i < (o.win || 0); i++) {
    const wy = -h * rr(0.18, 0.85), wx = rr(-0.26, 0.2) * w, ws = o.ws || 1, lit = rnd() < (o.lit ?? 0.5);
    quad(g, wx, wy, wx + 2.6 * ws, wy + 8 * ws, 0.3, lit ? o.orange || PAL.orange : '#0b0f08');
    if (lit) glow(g, wx + 1.3 * ws, wy + 4 * ws, 10 * ws, o.orange || PAL.orange, 0.35);
  }
  g.restore();
  return { topX: x - (o.lean || 0) * h, topY: by - h };
}
export function ropes(g: C2, x0: number, y0: number, x1: number, y1: number, col: string) {
  g.strokeStyle = col;
  g.lineWidth = 0.8;
  const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + rr(6, 14);
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
  for (let t = 0.15; t < 0.9; t += rr(0.1, 0.18)) {
    const u = 1 - t, x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = u * u * y0 + 2 * u * t * my + t * t * y1;
    fillJag(g, [[x - 2.2, y], [x + 2.2, y], [x + rr(-1, 1), y + rr(5, 8)]], rnd() < 0.4 ? mix(PAL.banner, col, 0.3) : col, 0.4, 20);
  }
}
export function rock(g: C2, x: number, y: number, s: number, dk = PAL.dark) {
  blob(g, x, y, s * 1.2, s * 0.75, dk, 0.18, 12);
  blob(g, x - s * 0.2, y - s * 0.25, s * 0.85, s * 0.45, mix(dk, PAL.fog, 0.25), 0.2, 10);
}
export function tuft(g: C2, x: number, y: number, s: number, col: string) {
  g.strokeStyle = col;
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    g.moveTo(x + i * 1.2 - 2, y);
    g.lineTo(x + i * 1.2 - 2 + rr(-3, 3), y - rr(3, 7) * s);
  }
  g.stroke();
}
export function bone(g: C2, x: number, y: number, s: number, col: string, a = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = col;
  g.fillRect(-5 * s, -0.8 * s, 10 * s, 1.6 * s);
  for (const e of [-5, 5]) {
    g.beginPath();
    g.arc(e * s, -1 * s, 1.3 * s, 0, 7);
    g.arc(e * s, 1 * s, 1.3 * s, 0, 7);
    g.fill();
  }
  g.restore();
}
export function skull(g: C2, x: number, y: number, s: number, col: string, dk: string) {
  blob(g, x, y, 4 * s, 3.6 * s, col, 0.06, 12);
  g.fillStyle = dk;
  g.beginPath();
  g.arc(x - 1.4 * s, y, 1 * s, 0, 7);
  g.arc(x + 1.4 * s, y, 1 * s, 0, 7);
  g.fill();
  g.fillStyle = col;
  g.fillRect(x - 2 * s, y + 2.4 * s, 4 * s, 1.6 * s);
}
let NT: HTMLCanvasElement | null = null;
export function noiseTile() {
  if (NT) return NT;
  NT = mk(160, 160);
  const x = NT.getContext('2d')!, d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return NT;
}
export function grain(g: C2, W: number, H: number, a = 0.13) {
  g.save();
  g.globalAlpha = a;
  g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(noiseTile(), 'repeat')!;
  g.fillRect(0, 0, W, H);
  g.restore();
}
export function vignette(g: C2, W: number, H: number, a = 0.35) {
  const v = g.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}
export function tornBanner(g: C2, x: number, y: number, w: number, h: number, col: string, o: { n?: number; holes?: number; rod?: boolean } = {}) {
  const p: P2[] = [[x, y], [x + w, y], [x + w + rr(-2, 2), y + h * 0.86]], n = o.n || 7;
  for (let k = 1; k < n; k++) p.push([x + w * (1 - k / n), y + h * (k % 2 ? rr(0.76, 0.88) : rr(0.97, 1.06))]);
  p.push([x + rr(-2, 2), y + h * 0.9]);
  fillJag(g, p, col, 1.3, 8);
  g.save();
  jag(g, p, 0, 999);
  g.clip();
  for (let i = 0; i < 5; i++) {
    g.fillStyle = `rgba(0,0,0,${rr(0.08, 0.2)})`;
    g.fillRect(x + w * rr(0.05, 0.95), y, rr(3, 9), h * 1.1);
  }
  const sh = g.createLinearGradient(0, y, 0, y + h);
  sh.addColorStop(0, 'rgba(0,0,0,.35)');
  sh.addColorStop(0.25, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.3)');
  g.fillStyle = sh;
  g.fillRect(x - 4, y, w + 8, h * 1.1);
  g.strokeStyle = 'rgba(235,232,204,.22)';
  g.lineWidth = 1;
  g.setLineDash([4, 4]);
  g.strokeRect(x + 5, y + 5, w - 10, h * 0.7);
  g.setLineDash([]);
  for (let i = 0; i < (o.holes ?? 2); i++) blob(g, x + w * rr(0.15, 0.85), y + h * rr(0.25, 0.75), rr(2, 5), rr(2, 4), 'rgba(10,12,8,.85)', 0.3, 8);
  g.restore();
  if (o.rod !== false) {
    fillJag(g, [[x - 10, y - 5], [x + w + 10, y - 5], [x + w + 10, y + 3], [x - 10, y + 3]], '#3a2a1a', 0.6, 10);
    g.fillStyle = '#2a1d12';
    g.beginPath();
    g.arc(x - 10, y - 1, 4.5, 0, 7);
    g.arc(x + w + 10, y - 1, 4.5, 0, 7);
    g.fill();
  }
}

// ---- 깎은 돌 글자 ----
// 글씨는 여기와 style.css 맨 위 --f-head, --f-body 에서만 정한다 (src/fonts/fonts.css)
// 본문: BB Body (IBM Plex Sans KR 을 줄인 것), 제목: 검은고딕 (Black Han Sans). 둘 다 숫자 너비가 고정이다
export const KR = "'BB Body', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
export const HEAD = "'Black Han Sans', 'BB Body', 'Apple SD Gothic Neo', sans-serif";
// 영어 게임 이름(BLUEBIRD) 전용: Big Shoulders Display Black. 부두 창고 간판 같은 좁고 높은 글자 (docs/art/ui-2026-12-15/fonts2.jpg)
export const TITLE = "'Big Shoulders Display', 'Black Han Sans', 'Arial Narrow', sans-serif";
// 로고 아래 영문 부제 (예전 Cinzel 자리). 본문 글씨를 자간 넓혀 쓴다
export const CIN = KR;
export const GOLD = ['#fff1c8', '#e0a94a', '#8a5a1a'], BONE = ['#ffffff', '#f3e6d0', '#a8987e'], TOXF = ['#e2f3ff', '#6cc6ff', '#1c4592'];
export interface Carved { c: HTMLCanvasElement; W: number; H: number }
export interface CarveOpt {
  font: string; size: number; S: number; fill?: string[]; hi?: string; dk?: string; bevel?: number; jit?: number; jy?: number; track?: number;
  crack?: number; chip?: number; moss?: number; drips?: number; dripCol?: string; pad?: number;
}
// 글자를 겹쳐 그려 깎은 돌처럼: 어두운 바탕, 왼쪽 위 밝은 테, 가운데 그라디언트 면, 균열, 이끼, 진액
export function carve(str: string, o: CarveOpt): Carved {
  const S = o.S, pad = o.pad ?? Math.round(o.size * 0.5), tm = mk(4, 4).getContext('2d')!;
  tm.font = o.font;
  const ch = [...str], tr = o.track || 0, ws = ch.map((c) => tm.measureText(c).width + tr), tw = ws.reduce((a, b) => a + b, 0) - tr;
  const W = Math.ceil(tw + pad * 2), H = Math.ceil(o.size * 1.25 + pad * 2), base = pad + o.size * 0.98;
  const J = ch.map(() => [rr(-(o.jit || 0), o.jit || 0), rr(-(o.jy || 0), o.jy || 0)]);
  const glyphs = (c: C2, dx: number, dy: number, fill: string | CanvasGradient) => {
    c.font = o.font;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = fill;
    let x = pad;
    ch.forEach((k, i) => {
      const w = ws[i];
      if (k !== ' ') {
        c.save();
        c.translate(x + w / 2 + dx, base + J[i][1] + dy);
        c.rotate(J[i][0]);
        c.fillText(k, 0, 0);
        c.restore();
      }
      x += w;
    });
  };
  const { c: T, g: t } = surface(W, H, S);
  const b = o.bevel ?? Math.max(1.4, o.size * 0.035);
  glyphs(t, 0, 0, o.dk || '#0c1020');
  t.globalCompositeOperation = 'source-atop';
  glyphs(t, -b, -b, o.hi || '#fff1dc');
  const { c: K, g: kx } = surface(W, H, S);
  glyphs(kx, -b * 0.5, -b * 0.5, '#000');
  const { c: M, g: m } = surface(W, H, S);
  const gr = m.createLinearGradient(0, base - o.size * 0.8, 0, base + o.size * 0.05);
  (o.fill || ['#f3e6d0', '#c9a27a', '#6e4a2e']).forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
  glyphs(m, b * 0.5, b * 0.5, gr);
  m.globalCompositeOperation = 'destination-in';
  m.drawImage(K, 0, 0, W, H);
  t.drawImage(M, 0, 0, W, H);
  if (o.crack) {
    t.strokeStyle = 'rgba(12,10,20,.55)';
    t.lineWidth = Math.max(0.8, o.size * 0.014);
    for (let i = 0; i < o.crack; i++) {
      let x = rr(pad, W - pad), y = rr(base - o.size * 0.75, base - o.size * 0.1);
      t.beginPath();
      t.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += rr(-o.size * 0.07, o.size * 0.07);
        y += rr(0, o.size * 0.11);
        t.lineTo(x, y);
      }
      t.stroke();
    }
  }
  t.globalAlpha = 0.07;
  t.fillStyle = t.createPattern(noiseTile(), 'repeat')!;
  t.fillRect(0, 0, W, H);
  t.globalAlpha = 1;
  if (o.chip) {
    t.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < o.chip; i++) blob(t, rr(pad, W - pad), rr(base - o.size * 0.78, base + 1), rr(0.6, o.size * 0.035), rr(0.6, o.size * 0.03), '#000', 0.3, 7);
  }
  t.globalCompositeOperation = 'source-over';
  if (o.moss || o.drips) {
    const id = t.getImageData(0, 0, T.width, T.height).data, TW = T.width;
    const y0 = Math.max(0, Math.round((base - o.size * 1.1) * S)), y1 = Math.min(T.height, Math.round((base + o.size * 0.2) * S)), st = Math.max(2, Math.round(o.size * 0.045 * S));
    for (let px = Math.round(pad * 0.6 * S); px < (W - pad * 0.6) * S; px += st) {
      let top = -1, bot = -1;
      for (let py = y0; py < y1; py++) {
        if (id[(py * TW + px) * 4 + 3] > 150) {
          if (top < 0) top = py;
          bot = py;
        }
      }
      if (o.moss && top >= 0 && rnd() < o.moss) blob(t, px / S, top / S + 0.5, rr(0.04, 0.08) * o.size, rr(0.02, 0.045) * o.size, mix(PAL.moss, '#26331a', rr(0.1, 0.5)), 0.25, 10);
      if (o.drips && bot >= 0 && rnd() < o.drips) drips(t, px / S - 0.5, px / S + 0.5, bot / S - 2, o.dripCol || mix(PAL.toxic, '#26331a', 0.15), 1, rr(0.12, 0.45) * o.size, Math.max(1.4, o.size * 0.032));
    }
  }
  return { c: T, W, H };
}
// 포스터 글자: 평면 색 면, 굵은 먹 테두리, 아래로 어긋난 먹 판 하나 (그라디언트, 빛, 흐린 그림자 없음)
export function flatText(str: string, o: { font: string; size: number; S: number; fill?: string; ink?: string; track?: number; drop?: number }): Carved {
  const tm = mk(4, 4).getContext('2d')!;
  tm.font = o.font;
  const tr = o.track || 0, ch = [...str], ws = ch.map((c) => tm.measureText(c).width + tr), tw = ws.reduce((a, b) => a + b, 0) - tr;
  const sw = Math.max(3, o.size * 0.16), drop = o.drop ?? Math.max(2, o.size * 0.08), pad = Math.ceil(sw + drop + 4);
  const W = Math.ceil(tw + pad * 2), H = Math.ceil(o.size * 1.3 + pad * 2), base = pad + o.size * 1.02;
  const { c: T, g: t } = surface(W, H, o.S);
  const run = (dx: number, dy: number, f: (k: string, x: number, y: number) => void) => {
    let x = pad;
    ch.forEach((k, i) => {
      if (k !== ' ') f(k, x + ws[i] / 2 + dx, base + dy);
      x += ws[i];
    });
  };
  t.font = o.font;
  t.textAlign = 'center';
  t.textBaseline = 'alphabetic';
  t.lineJoin = 'round';
  t.lineWidth = sw;
  t.strokeStyle = t.fillStyle = o.ink || '#26302a';
  run(0, drop, (k, x, y) => (t.strokeText(k, x, y), t.fillText(k, x, y)));
  run(0, 0, (k, x, y) => t.strokeText(k, x, y));
  t.fillStyle = o.fill || '#efe6d0';
  run(0, 0, (k, x, y) => t.fillText(k, x, y));
  return { c: T, W, H };
}
export function place(g: C2, T: Carved, cx: number, cy: number, o: { s?: number; rot?: number; alpha?: number; shadow?: boolean; sb?: number; so?: number; glow?: string; gb?: number; px?: number } = {}) {
  const s = o.s || 1, w = T.W * s, h = T.H * s, x = cx - w / 2, y = cy - h / 2, px = o.px || 1;
  g.save();
  if (o.rot) {
    g.translate(cx, cy);
    g.rotate(o.rot);
    g.translate(-cx, -cy);
  }
  if (o.alpha != null) g.globalAlpha = o.alpha;
  if (o.shadow !== false) {
    g.shadowColor = 'rgba(0,0,0,.88)';
    g.shadowBlur = (o.sb ?? 14) * s * px;
    g.shadowOffsetY = (o.so ?? 7) * s * px;
    g.drawImage(T.c, x, y, w, h);
    g.shadowColor = 'transparent';
  }
  if (o.glow) {
    g.shadowColor = o.glow;
    g.shadowBlur = (o.gb ?? 26) * s * px;
    g.shadowOffsetY = 0;
    g.drawImage(T.c, x, y, w, h);
    g.shadowColor = 'transparent';
  }
  g.drawImage(T.c, x, y, w, h);
  g.restore();
}
// 글꼴이 늦게 오면 캐시를 버리고 다시 그린다
export let fontVer = 0;
const fontWatchers: (() => void)[] = [];
export function onFonts(f: () => void) { fontWatchers.push(f); }
if (typeof document !== 'undefined' && document.fonts) {
  const bump = () => {
    fontVer++;
    fontWatchers.forEach((f) => f());
  };
  document.fonts.addEventListener?.('loadingdone', bump);
  Promise.all([document.fonts.load(`400 40px 'Black Han Sans'`, '블루버드남산지키기웨이브콤보기체등장스테이지골목을지켰다0123456789'), document.fonts.load(`700 40px 'BB Body'`, '블루버드 MILE ZERO 0123456789'), document.fonts.load(`900 40px 'Big Shoulders Display'`, 'BLUEBIRD')]).then(bump, () => 0);
}


// ---- 장 배경 다섯 가지: 이태원 돌계단, 밥집 골목, 0마일 나루 둘, 남산 뱃길 ----
// 띠 그림(높이 300)을 장면 아래쪽에 깐다. sp가 작을수록 멀리 있는 레이어
type Add = (sp: number, fn: (x: C2, w: number) => void, haze?: number, fade?: [number, number, number] | 0, post?: (x: C2, w: number) => void) => void;
export const STRIP_H = 300;
const P = PAL;
const SIGN_FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const SIGNS = ['밥집', '국수', '수리', '분식', '약국', '세탁', '백반', '선구점', '부품'];
const SIGN_COLS = ['#d8452e', '#2f6fd0', '#e0a94a', '#2f8a6a', '#f0904a', '#c9cfd8'];

// 창문: 저녁이라 불 켜진 창이 많다
function windows(g: C2, x: number, y: number, w: number, h: number, cols: number, rows: number, lit: number, base: string) {
  const ww = (w / cols) * 0.5, wh = (h / rows) * 0.5;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (rnd() < 0.12) continue;
      const wx = x + (w / cols) * (c + 0.25), wy = y + (h / rows) * (r + 0.22), on = rnd() < lit;
      quad(g, wx, wy, wx + ww, wy + wh, 0.3, on ? mix(P.lamp, '#ffffff', rr(0, 0.25)) : mix(base, '#000000', 0.55));
      if (on) glow(g, wx + ww / 2, wy + wh / 2, ww * 2.6, P.lamp, 0.22);
    }
}
// 간판: 글자를 쓴 판에 불빛
function sign(g: C2, x: number, y: number, vertical: boolean, s = 1) {
  const txt = pick(SIGNS), col = pick(SIGN_COLS), n = [...txt].length;
  const fs = 8.5 * s, w = vertical ? fs * 1.5 : fs * (n + 0.9), h = vertical ? fs * (n + 0.7) : fs * 1.6;
  g.fillStyle = P.cd;
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  glow(g, x + w / 2, y + h / 2, Math.max(w, h) * 0.9, col, 0.35);
  g.fillStyle = col === '#c9cfd8' || col === '#e0a94a' ? P.cd : '#fff6e6';
  g.font = `800 ${fs}px ${SIGN_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (vertical) [...txt].forEach((ch, i) => g.fillText(ch, x + w / 2, y + fs * (0.85 + i)));
  else g.fillText(txt, x + w / 2, y + h / 2 + 0.5);
}
interface BldOpt { col: string; det?: boolean; lit?: number; roof?: 'flat' | 'tank' | 'gable' | 'rail'; sign?: number; laundry?: boolean; ac?: boolean; win?: [number, number] }
// 붉은 벽돌이나 시멘트로 지은 골목 집
function building(g: C2, x: number, base: number, w: number, h: number, o: BldOpt) {
  const pts: P2[] = [[x, base], [x + w, base], [x + w, base - h], [x, base - h]];
  fillJag(g, pts, o.col, 0.5, 9);
  if (o.det) {
    g.save();
    jag(g, pts, 0, 999);
    g.clip();
    bricks(g, x, base - h, w, h, o.col, 9, 4.6, 0.08, 0.02);
    g.restore();
  }
  const sg = g.createLinearGradient(x, 0, x + w, 0);
  sg.addColorStop(0, 'rgba(255,170,110,.12)');
  sg.addColorStop(1, 'rgba(10,8,30,.35)');
  g.fillStyle = sg;
  g.fillRect(x, base - h, w, h);
  g.fillStyle = mix(o.col, '#000000', 0.35);
  g.fillRect(x - 1.5, base - h - 2.5, w + 3, 3);
  const [c, r] = o.win || [Math.max(1, Math.round(w / 16)), Math.max(1, Math.round(h / 22))];
  windows(g, x + 2, base - h + 4, w - 4, h - 8, c, r, o.lit ?? 0.55, o.col);
  if (o.ac) for (let i = 0; i < 2; i++) quad(g, x + rr(2, w - 12), base - rr(10, h - 10), x + rr(2, w - 12) + 9, base - rr(10, h - 10) + 6, 0.3, P.cement);
  const top = base - h - 2.5;
  if (o.roof === 'tank') {
    const tx = x + rr(4, w - 18);
    g.fillStyle = mix(P.cement, P.dark, 0.35);
    g.fillRect(tx + 2, top - 6, 2, 6);
    g.fillRect(tx + 10, top - 6, 2, 6);
    fillJag(g, [[tx, top - 6], [tx + 14, top - 6], [tx + 14, top - 17], [tx, top - 17]], mix('#4f7fb8', P.dark, 0.3), 0.4, 6);
    g.strokeStyle = P.cd;
    g.lineWidth = 0.8;
    line(g, x + w - 6, top, x + w - 6, top - 22);
    line(g, x + w - 10, top - 18, x + w - 2, top - 18);
  } else if (o.roof === 'gable') {
    fillJag(g, [[x - 3, top + 1], [x + w / 2, top - h * 0.3], [x + w + 3, top + 1]], mix(o.col, '#000000', 0.3), 0.8, 6);
  } else if (o.roof === 'rail') {
    g.strokeStyle = mix(o.col, '#000000', 0.5);
    g.lineWidth = 0.9;
    line(g, x, top - 6, x + w, top - 6);
    for (let k = x; k <= x + w; k += 5) line(g, k, top, k, top - 6);
  }
  if (o.laundry) {
    const y = base - h * rr(0.35, 0.6);
    g.strokeStyle = 'rgba(20,18,30,.7)';
    g.lineWidth = 0.6;
    line(g, x, y, x + w, y + 3);
    for (let k = x + 4; k < x + w - 4; k += rr(5, 9)) quad(g, k, y + 1, k + rr(3, 5), y + rr(5, 9), 0.4, pick(['#f3e6d0', '#4a8fe0', '#d8452e', '#e0a94a']));
  }
  for (let i = 0; i < (o.sign || 0); i++) {
    const v = rnd() < 0.5;
    sign(g, v ? (rnd() < 0.5 ? x - 6 : x + w - 6) : x + rr(2, w * 0.35), base - h * rr(0.25, 0.75), v, rr(0.9, 1.15));
  }
}
// 돌계단: (x0, y0)에서 (x1, y1)로 오르는 계단
function stairs(g: C2, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
  const n = Math.max(3, Math.round(Math.abs(y0 - y1) / 4));
  for (let i = 0; i < n; i++) {
    const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k, sh = (y0 - y1) / n;
    quad(g, x - w / 2, y - sh, x + w / 2, y, 0.3, mix(col, '#ffffff', i % 2 ? 0.08 : 0));
    g.fillStyle = mix(col, '#000000', 0.45);
    g.fillRect(x - w / 2, y - 1, w, 1);
  }
}
function stringLights(g: C2, x0: number, y0: number, x1: number, y1: number) {
  const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + rr(8, 16);
  g.strokeStyle = 'rgba(20,18,30,.8)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(mx, my, x1, y1);
  g.stroke();
  for (let t = 0.08; t < 0.95; t += 0.09) {
    const u = 1 - t, x = u * u * x0 + 2 * u * t * mx + t * t * x1, y = u * u * y0 + 2 * u * t * my + t * t * y1;
    g.fillStyle = P.lamp;
    g.beginPath();
    g.arc(x, y + 1.5, 1.1, 0, 7);
    g.fill();
    glow(g, x, y + 1.5, 5, P.lamp, 0.5);
  }
}
function boat(g: C2, x: number, y: number, s: number, col: string, lamp = true) {
  fillJag(g, [[x - 18 * s, y - 5 * s], [x + 20 * s, y - 6 * s], [x + 14 * s, y + 2 * s], [x - 13 * s, y + 2 * s]], col, 0.5, 6);
  fillJag(g, [[x - 6 * s, y - 5 * s], [x + 6 * s, y - 5 * s], [x + 6 * s, y - 13 * s], [x - 6 * s, y - 13 * s]], mix(col, P.cement, 0.4), 0.4, 6);
  if (lamp) {
    g.fillStyle = P.lamp;
    g.fillRect(x - 3 * s, y - 11 * s, 2.5 * s, 3 * s);
    glow(g, x, y - 9 * s, 10 * s, P.lamp, 0.4);
  }
}
// 0마일: 나루 기둥에 걸린 놋쇠 숫자 0
export function brassZero(g: C2, x: number, y: number, r: number) {
  g.fillStyle = P.cd;
  g.beginPath();
  g.ellipse(x, y, r * 0.78 + 1.5, r + 1.5, 0, 0, 7);
  g.fill();
  const gr = g.createLinearGradient(x - r, y - r, x + r, y + r);
  gr.addColorStop(0, '#fff1c8');
  gr.addColorStop(0.45, P.brass);
  gr.addColorStop(1, '#7a4e16');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, r * 0.78, r, 0, 0, 7);
  g.ellipse(x, y, r * 0.38, r * 0.62, 0, 0, 7, true);
  g.fill('evenodd');
  glow(g, x, y, r * 2.2, P.brass, 0.25);
}
function water(x: C2, w: number, y0: number, y1: number, col = P.sea) {
  const gr = x.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, mix(col, P.orange, 0.18));
  gr.addColorStop(1, col);
  x.fillStyle = gr;
  x.fillRect(-5, y0, w + 10, y1 - y0);
  for (let i = 0; i < w / 6; i++) {
    x.fillStyle = rgba(rnd() < 0.6 ? P.orange : P.lamp, rr(0.15, 0.45));
    x.fillRect(rr(0, w), rr(y0 + 1, y1 - 1), rr(4, 18), 0.9);
  }
}
function pavers(x: C2, w: number, y0: number, h: number, col1: string, col2: string, wet = false) {
  const gr = x.createLinearGradient(0, y0, 0, h);
  gr.addColorStop(0, col1);
  gr.addColorStop(1, col2);
  fillJag(x, [[-5, y0], [w + 5, y0], [w + 5, h], [-5, h]], gr, 0.6, 12);
  x.fillStyle = mix(col1, '#ffffff', 0.18);
  x.fillRect(-5, y0, w + 10, 1.4);
  x.strokeStyle = rgba(P.cd, 0.35);
  x.lineWidth = 0.7;
  for (let y = y0 + 4, r = 0; y < h; y += 5 + r, r++) {
    line(x, 0, y, w, y);
    for (let xx = rr(0, 14); xx < w; xx += rr(12, 20)) line(x, xx, y, xx, y + 5 + r);
  }
  if (wet) for (let i = 0; i < w / 40; i++) blob(x, rr(0, w), rr(y0 + 4, h - 2), rr(8, 22), rr(1, 2.5), rgba(P.orange, rr(0.2, 0.4)), 0.3, 10);
}
// 멀리 있는 골목 언덕: 다닥다닥 붙은 집과 불빛
function hillTown(x: C2, w: number, base: number, hMin: number, hMax: number, col: string, lit: number) {
  let xx = -10;
  while (xx < w) {
    const bw = rr(12, 26), h = rr(hMin, hMax);
    fillJag(x, [[xx, base], [xx + bw, base], [xx + bw, base - h], [xx, base - h]], mix(col, '#000000', rr(0, 0.12)), 0.4, 8);
    for (let k = 0; k < 3; k++) if (rnd() < lit) {
      const wx = xx + rr(2, bw - 4), wy = base - rr(4, h - 3);
      x.fillStyle = mix(P.lamp, P.orange, rr(0, 0.5));
      x.fillRect(wx, wy, 1.8, 2.2);
    }
    if (rnd() < 0.3) { x.fillStyle = col; x.fillRect(xx + bw * 0.6, base - h - 5, 4, 5); }
    xx += bw * rr(0.7, 1.05);
  }
}
export const CHAPTER_ART: { name: string; sky: number; haze: string; build: (add: Add) => void }[] = [
  {
    name: '이태원 돌계단',
    sky: 0,
    haze: '#e8a37a',
    build(add) {
      add(0.1, (x, w) => hillTown(x, w, 215, 20, 70, '#5a4a78', 0.5), 0.25, [150, 215, 0.35]);
      add(0.3, (x, w) => {
        let xx = -20;
        const tops: P2[] = [];
        while (xx < w) {
          const bw = rr(40, 64), h = rr(40, 85);
          building(x, xx, 252, bw, h, { col: pick([mix(P.brick, P.mid, 0.55), mix(P.cement, P.mid, 0.6), mix('#8a6a5a', P.mid, 0.5)]), det: rnd() < 0.5, roof: pick(['flat', 'tank', 'rail', 'gable']), lit: 0.5, laundry: rnd() < 0.3, sign: rnd() < 0.3 ? 1 : 0 });
          tops.push([xx + bw * 0.5, 252 - h]);
          xx += bw + rr(-4, 6);
        }
        stairs(x, w * 0.18, 252, w * 0.3, 196, 14, mix(P.stone, P.mid, 0.3));
        stairs(x, w * 0.78, 252, w * 0.68, 200, 14, mix(P.stone, P.mid, 0.3));
        for (let i = 0; i < tops.length - 1; i++) if (rnd() < 0.35) stringLights(x, tops[i][0], tops[i][1] + 6, tops[i + 1][0], tops[i + 1][1] + 6);
      }, 0.1, [205, 252, 0.3]);
      add(0.62, (x, w) => {
        for (const side of [0, 1]) {
          let xx = side ? w * 0.72 : rr(-30, -10);
          const end = side ? w + 20 : w * 0.3;
          while (xx < end) {
            const bw = rr(56, 84), h = rr(100, 150);
            building(x, xx, 292, bw, h, { col: pick([P.brick, mix(P.brick, '#5a3a3a', 0.4), mix(P.cement, P.near, 0.3)]), det: true, roof: pick(['tank', 'rail', 'flat']), lit: 0.6, sign: 2, ac: true, laundry: rnd() < 0.4 });
            xx += bw + rr(2, 10);
          }
        }
      }, 0, [250, 292, 0.15]);
      add(1, (x, w) => pavers(x, w, 282, 300, '#6a6470', '#4a4650'));
    },
  },
  {
    name: '0마일 나루',
    sky: 1,
    haze: '#d88a6a',
    build(add) {
      add(0.08, (x, w) => {
        for (let i = 0; i < 4; i++) {
          const cx0 = rr(0, w), ww = rr(60, 140);
          fillJag(x, [[cx0 - ww / 2, 214], [cx0 - ww * 0.2, 214 - rr(12, 30)], [cx0 + ww * 0.15, 214 - rr(16, 36)], [cx0 + ww / 2, 214]], mix(P.far, P.sea, 0.4), 1, 8);
          hillTown(x, w, 214, 4, 12, mix(P.far, P.sea, 0.3), 0.2);
        }
      }, 0.15, 0);
      add(0.3, (x, w) => {
        water(x, w, 236, 262);
        let xx = rr(-20, 0);
        while (xx < w) {
          const bw = rr(40, 70), h = rr(50, 90);
          building(x, xx, 246, bw, h, { col: pick([mix(P.brick, P.mid, 0.45), mix(P.cement, P.mid, 0.5)]), det: rnd() < 0.5, roof: pick(['tank', 'flat', 'rail']), lit: 0.45, sign: rnd() < 0.3 ? 1 : 0 });
          xx += bw + rr(30, 90);
        }
        water(x, w, 244, 262);
        for (let i = 0; i < w / 120; i++) boat(x, rr(20, w - 20), rr(250, 258), rr(0.7, 1), pick(['#3a4a6a', '#6a3a2a', '#c9cfd8']));
      }, 0.08, 0);
      add(0.62, (x, w) => {
        // 나루: 기둥과 밧줄, 놋쇠 0
        x.fillStyle = mix('#5a4030', P.near, 0.3);
        x.fillRect(-5, 270, w + 10, 8);
        for (let px = rr(0, 30); px < w; px += rr(50, 80)) {
          x.fillStyle = mix('#4a3428', P.near, 0.2);
          x.fillRect(px, 240, 6, 50);
          x.fillStyle = P.cd;
          x.fillRect(px, 240, 6, 2);
        }
        const zx = w * 0.16;
        x.fillStyle = '#3a2a20';
        x.fillRect(zx - 2, 180, 4, 110);
        brassZero(x, zx, 196, 13);
        let xx = w * 0.74;
        while (xx < w + 20) {
          const bw = rr(56, 80);
          building(x, xx, 272, bw, rr(70, 110), { col: pick([P.brick, mix(P.cement, P.near, 0.3)]), det: true, roof: pick(['tank', 'rail']), lit: 0.55, sign: 1, ac: true });
          xx += bw + 4;
        }
        building(x, -20, 272, 70, 90, { col: mix(P.brick, '#5a3a3a', 0.3), det: true, roof: 'tank', lit: 0.5, sign: 1 });
      }, 0, [252, 292, 0.12]);
      add(1, (x, w) => pavers(x, w, 282, 300, '#5a5865', '#3a3848', true));
    },
  },
  {
    name: '밥집 골목',
    sky: 0,
    haze: '#f0a070',
    build(add) {
      add(0.1, (x, w) => hillTown(x, w, 222, 30, 90, '#56456e', 0.65), 0.22, [160, 222, 0.3]);
      add(0.35, (x, w) => {
        let xx = -10;
        const tops: P2[] = [];
        while (xx < w) {
          const bw = rr(46, 70), h = rr(60, 110);
          building(x, xx, 262, bw, h, { col: pick([mix(P.brick, P.mid, 0.4), mix('#8a6a5a', P.mid, 0.4)]), det: true, roof: pick(['tank', 'rail', 'flat']), lit: 0.65, sign: 2, laundry: rnd() < 0.3 });
          tops.push([xx + bw * 0.5, 262 - h]);
          xx += bw + rr(0, 6);
        }
        for (let i = 0; i < tops.length - 1; i++) if (rnd() < 0.6) stringLights(x, tops[i][0], tops[i][1] + 8, tops[i + 1][0], tops[i + 1][1] + 8);
      }, 0.06, [220, 262, 0.25]);
      add(0.68, (x, w) => {
        // 셔터 내린 가게들
        for (const [x0, x1] of [[-20, w * 0.3], [w * 0.7, w + 20]]) {
          let xx = x0;
          while (xx < x1) {
            const bw = rr(60, 80);
            building(x, xx, 292, bw, rr(90, 130), { col: P.brick, det: true, roof: 'rail', lit: 0.5, sign: 2, ac: true });
            x.fillStyle = mix(P.cement, P.dark, 0.35);
            x.fillRect(xx + 6, 262, bw - 12, 30);
            x.strokeStyle = rgba(P.cd, 0.5);
            x.lineWidth = 0.6;
            for (let y = 264; y < 292; y += 3) line(x, xx + 6, y, xx + bw - 6, y);
            xx += bw + 2;
          }
        }
      }, 0, [260, 292, 0.1]);
      add(1, (x, w) => pavers(x, w, 282, 300, '#6e6470', '#4a4650'));
    },
  },
  {
    name: '물 찬 아랫골목',
    sky: 1,
    haze: '#c98070',
    build(add) {
      add(0.1, (x, w) => {
        // 부두 크레인
        for (let i = 0; i < 3; i++) {
          const cx0 = rr(20, w - 20), hh = rr(60, 100);
          x.strokeStyle = mix(P.far, P.sea, 0.2);
          x.lineWidth = 2;
          line(x, cx0, 220, cx0, 220 - hh);
          line(x, cx0 - 30, 220 - hh, cx0 + 40, 220 - hh);
          x.lineWidth = 0.7;
          line(x, cx0 + 30, 220 - hh, cx0 + 30, 220 - hh + 30);
          x.fillStyle = P.eye;
          x.fillRect(cx0 - 1, 220 - hh - 3, 2, 2);
        }
        hillTown(x, w, 222, 8, 22, mix(P.far, P.sea, 0.3), 0.3);
      }, 0.2, 0);
      add(0.32, (x, w) => {
        water(x, w, 226, 266);
        let xx = rr(-10, 10);
        while (xx < w) {
          const bw = rr(44, 70), h = rr(60, 100);
          building(x, xx, 268, bw, h, { col: pick([mix(P.brick, P.mid, 0.4), mix(P.cement, P.mid, 0.5)]), det: true, roof: pick(['tank', 'rail']), lit: 0.5, sign: rnd() < 0.5 ? 1 : 0, laundry: rnd() < 0.3 });
          xx += bw + rr(16, 40);
        }
        water(x, w, 252, 270);
        for (let i = 0; i < w / 90; i++) boat(x, rr(10, w - 10), rr(258, 266), rr(0.8, 1.1), pick(['#3a4a6a', '#6a3a2a', '#2f6fd0']));
      }, 0.06, 0);
      add(0.7, (x, w) => {
        x.fillStyle = mix('#4a3428', P.near, 0.2);
        for (let px = rr(0, 30); px < w; px += rr(70, 110)) x.fillRect(px, 236, 7, 56);
        const zx = w * 0.84;
        x.fillStyle = '#3a2a20';
        x.fillRect(zx - 2, 190, 4, 100);
        brassZero(x, zx, 206, 11);
      }, 0);
      add(1, (x, w) => {
        pavers(x, w, 282, 300, '#585565', '#383646', true);
        water(x, w, 296, 300);
      });
    },
  },
  {
    name: '남산 뱃길',
    sky: 2,
    haze: '#3a4a80',
    build(add) {
      add(0.08, (x, w) => {
        for (let i = 0; i < 5; i++) {
          const cx0 = rr(0, w), ww = rr(50, 120);
          fillJag(x, [[cx0 - ww / 2, 226], [cx0 - ww * 0.15, 226 - rr(10, 24)], [cx0 + ww / 2, 226]], '#141a3a', 1, 8);
          for (let k = 0; k < 6; k++) { x.fillStyle = mix(P.lamp, P.orange, rnd()); x.fillRect(cx0 + rr(-ww / 3, ww / 3), 226 - rr(2, 10), 1.5, 1.5); }
        }
      }, 0, 0);
      add(0.3, (x, w) => {
        water(x, w, 226, 280, '#0e1430');
        for (let i = 0; i < w / 70; i++) {
          const bx = rr(10, w - 10), by = rr(246, 272);
          boat(x, bx, by, rr(0.8, 1.2), pick(['#2a3458', '#5a3a2a']));
          for (let k = 0; k < 4; k++) { x.fillStyle = rgba(P.lamp, 0.35); x.fillRect(bx - 3, by + 2 + k * 3, 6 - k, 1); }
        }
      }, 0, 0);
      add(0.68, (x, w) => {
        // 나루 끝 기둥과 등불
        x.fillStyle = '#2a2030';
        for (let px = rr(0, 40); px < w; px += rr(80, 130)) {
          x.fillRect(px, 230, 6, 62);
          x.fillStyle = P.lamp;
          x.fillRect(px - 1, 226, 8, 5);
          glow(x, px + 3, 228, 18, P.lamp, 0.45);
          x.fillStyle = '#2a2030';
        }
      }, 0);
      add(1, (x, w) => {
        x.fillStyle = '#3a2e30';
        x.fillRect(-5, 282, w + 10, 18);
        x.strokeStyle = rgba(P.cd, 0.6);
        x.lineWidth = 0.8;
        for (let xx = rr(0, 18); xx < w; xx += rr(16, 24)) line(x, xx, 282, xx, 300);
        x.fillStyle = 'rgba(255,196,107,.2)';
        x.fillRect(-5, 282, w + 10, 1.2);
      });
    },
  },
];

// 장 배경을 레이어별 캔버스로 그린다. w는 흔들림 여유를 포함한 폭
export function buildChapter(i: number, w: number, S: number) {
  const T = CHAPTER_ART[i];
  seed(i * 101 + 7);
  const L: { sp: number; c: HTMLCanvasElement }[] = [];
  const add: Add = (sp, fn, haze, fade, post) => {
    const { c, g: x } = surface(w, STRIP_H, S);
    fn(x, w);
    x.globalCompositeOperation = 'source-atop';
    if (haze) {
      x.fillStyle = rgba(T.haze, haze);
      x.fillRect(0, 0, w, STRIP_H);
    }
    if (fade) {
      const gr = x.createLinearGradient(0, fade[0], 0, fade[1]);
      gr.addColorStop(0, rgba(T.haze, 0));
      gr.addColorStop(1, rgba(T.haze, fade[2]));
      x.fillStyle = gr;
      x.fillRect(0, 0, w, STRIP_H);
    }
    x.globalCompositeOperation = 'source-over';
    if (post) post(x, w);
    L.push({ sp, c });
  };
  T.build(add);
  return { layers: L, sky: T.sky };
}
// 남산 섬: 언덕 위 탑과 불빛
function namsan(g: C2, x: number, base: number, s: number, night: boolean) {
  const col = night ? '#10153a' : '#3a2f58';
  fillJag(g, [[x - 120 * s, base], [x - 60 * s, base - 30 * s], [x - 20 * s, base - 52 * s], [x + 25 * s, base - 56 * s], [x + 70 * s, base - 34 * s], [x + 130 * s, base]], col, 1.2, 8);
  g.fillStyle = col;
  g.fillRect(x - 1.5 * s, base - 100 * s, 3 * s, 46 * s);
  g.beginPath();
  g.ellipse(x, base - 82 * s, 6 * s, 3 * s, 0, 0, 7);
  g.fill();
  g.fillRect(x - 0.6 * s, base - 118 * s, 1.2 * s, 18 * s);
  g.fillStyle = P.eye;
  g.fillRect(x - 1 * s, base - 119 * s, 2 * s, 2 * s);
  glow(g, x, base - 118 * s, 8 * s, P.eye, 0.6);
  for (let i = 0; i < 40; i++) {
    const lx = x + rr(-90, 100) * s, ly = base - rr(2, 40) * s;
    g.fillStyle = mix(P.lamp, P.orange, rnd());
    g.fillRect(lx, ly, 1.4 * s, 1.4 * s);
  }
  glow(g, x, base - 30 * s, 90 * s, P.lamp, night ? 0.18 : 0.1);
}
// 하늘과 먼 바다. sky 0: 노을, 1: 해 진 뒤, 2: 밤
export function paintSky(g: C2, w: number, h: number, sky: number) {
  const hz = h * 0.6;
  const st = [
    ['#2b2550', '#8a4a6a', '#f39a52'],
    ['#1d2450', '#6a3a5e', '#e0784a'],
    ['#060a20', '#121a44', '#2a3468'],
  ][sky];
  const gr = g.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, st[0]);
  gr.addColorStop(0.6, st[1]);
  gr.addColorStop(1, st[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  if (sky === 2) {
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,248,230,${rr(0.2, 0.8)})`;
      g.fillRect(rr(0, w), rr(0, hz * 0.8), rr(0.8, 1.6), rr(0.8, 1.6));
    }
    g.fillStyle = '#f3e6d0';
    g.beginPath();
    g.arc(w * 0.22, h * 0.14, 14, 0, 7);
    g.fill();
    glow(g, w * 0.22, h * 0.14, 60, '#f3e6d0', 0.25);
  } else {
    glow(g, w * 0.3, hz - 6, 150, sky ? '#ff7a4a' : '#ffb060', 0.55);
    g.fillStyle = sky ? '#ff9a6a' : '#ffd08a';
    g.beginPath();
    g.arc(w * 0.3, hz + 2, 20, Math.PI, 0);
    g.fill();
    for (let i = 0; i < 12; i++) blob(g, rr(0, w), rr(h * 0.1, hz * 0.85), rr(50, 130), rr(2.5, 6), rgba(sky ? '#e07a8a' : '#ffb27a', rr(0.2, 0.45)), 0.2, 14);
  }
  // 짙은 남색 바다
  const sg = g.createLinearGradient(0, hz, 0, h);
  sg.addColorStop(0, sky === 2 ? '#141c44' : mix(P.sea, P.orange, 0.25));
  sg.addColorStop(0.3, P.sea);
  sg.addColorStop(1, '#0c1028');
  g.fillStyle = sg;
  g.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 60; i++) {
    const y = hz + rr(2, 110), k = 1 - (y - hz) / 120;
    g.fillStyle = rgba(sky === 2 ? P.lamp : P.orange, rr(0.15, 0.5) * k);
    g.fillRect(w * 0.3 + rr(-60, 60) * (1.2 - k), y, rr(6, 26), 1);
  }
  namsan(g, w * 0.78, hz + 2, sky === 2 ? 1.25 : 0.9, sky === 2);
  for (let i = 0; i < 3; i++) {
    const ix = rr(0, w * 0.6), iw = rr(30, 70);
    fillJag(g, [[ix - iw, hz + 2], [ix, hz - rr(6, 14)], [ix + iw, hz + 2]], sky === 2 ? '#0e1336' : '#3a2f58', 0.8, 8);
  }
}

// ---- 핀: 옥탑 창문에서 밖을 내다본다 ----
export function finn(g: C2, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  seed(99);
  const skin = '#e6b48e';
  blob(g, 0, 8, 9, 6, '#4a8fe0', 0.08); // 파란 줄무늬 옷
  g.fillStyle = '#f3e6d0';
  g.fillRect(-8, 6, 16, 1.6);
  blob(g, 0, -2, 7, 7.2, skin, 0.05);
  fillJag(g, [[-7.5, -3], [-6, -9], [0, -11], [6, -9], [7.5, -3], [4, -6], [0, -5], [-4, -6]], '#2a1d18', 0.4, 4);
  g.fillStyle = '#1a1420';
  g.beginPath();
  g.arc(-2.4, -1, 1, 0, 7);
  g.arc(2.6, -1, 1, 0, 7);
  g.fill();
  g.strokeStyle = '#8a4a3a';
  g.lineWidth = 0.9;
  line(g, -1.5, 3, 1.5, 3); // 숨을 참는 입
  blob(g, -9, 3, 2.6, 2.2, skin, 0.1); // 창틀을 잡은 손
  blob(g, 9, 3, 2.6, 2.2, skin, 0.1);
  g.restore();
}

// ---- 파란집: 성 좌표(폭 150, 바닥 690) 기준. 충돌 상자(벽 150~300/560, 양쪽 옥상 500, 가운데 옥탑 200~250/470)에 맞춘다 ----
export function castle(g: C2) {
  seed(14);
  const br = P.brick, brD = mix(P.brick, '#000000', 0.25);
  // 옥탑방: 시멘트 벽과 비스듬한 함석 지붕
  const tw: P2[] = [[200, 700], [250, 700], [250, 474], [200, 474]];
  fillJag(g, tw, mix(P.cement, '#8a7a90', 0.25), 0.6, 8);
  g.save();
  jag(g, tw, 0, 999);
  g.clip();
  const tg = g.createLinearGradient(200, 0, 250, 0);
  tg.addColorStop(0, 'rgba(255,170,110,.25)');
  tg.addColorStop(1, 'rgba(10,8,30,.35)');
  g.fillStyle = tg;
  g.fillRect(200, 470, 50, 230);
  g.restore();
  fillJag(g, [[195, 476], [255, 468], [255, 474], [195, 482]], '#4a5a7a', 0.4, 6);
  // 옥탑 창문과 핀
  quad(g, 210, 494, 240, 520, 0.4, P.cd);
  quad(g, 212, 496, 238, 518, 0.3, mix(P.lamp, P.orange, 0.3));
  glow(g, 225, 507, 34, P.lamp, 0.45);
  finn(g, 225, 510, 0.95);
  g.fillStyle = P.cd;
  g.fillRect(209, 518, 32, 3);
  // 양쪽 2층 (로미와 핀의 집)
  for (const [x0, x1] of [[150, 197], [253, 300]]) {
    const p: P2[] = [[x0, 700], [x1, 700], [x1, 500], [x0, 500]];
    fillJag(g, p, br, 0.6, 8);
    g.save();
    jag(g, p, 0, 999);
    g.clip();
    bricks(g, x0, 498, x1 - x0, 202, br, 12, 6, 0.1, 0.02);
    g.restore();
    fillJag(g, [[x0 - 3, 504], [x1 + 3, 504], [x1 + 3, 498], [x0 - 3, 498]], mix(P.cement, P.dark, 0.2), 0.4, 6);
    // 옥상 난간
    g.strokeStyle = '#2a2838';
    g.lineWidth = 1.6;
    line(g, x0, 486, x1, 486);
    for (let x = x0 + 1; x <= x1; x += 7.5) line(g, x, 498, x, 486);
    // 2층 창문
    const wx = (x0 + x1) / 2 - 10;
    quad(g, wx, 520, wx + 20, 544, 0.4, P.cd);
    quad(g, wx + 2, 522, wx + 18, 542, 0.3, P.lamp);
    glow(g, wx + 10, 532, 22, P.lamp, 0.35);
    g.fillStyle = P.cd;
    g.fillRect(wx + 9, 522, 2, 20);
    fillJag(g, [[wx - 3, 520], [wx + 23, 520], [wx + 23, 516], [wx - 3, 516]], P.gate, 0.3, 6); // 파란 차양
  }
  // 아래층: 에이드리언의 수리점
  const wp: P2[] = [[150, 560], [300, 560], [300, 700], [150, 700]];
  fillJag(g, wp, brD, 0.8, 8);
  g.save();
  jag(g, wp, 0, 999);
  g.clip();
  bricks(g, 150, 558, 150, 142, br, 13, 6.5, 0.12, 0.03);
  const sg = g.createLinearGradient(150, 0, 300, 0);
  sg.addColorStop(0, 'rgba(255,170,110,.18)');
  sg.addColorStop(1, 'rgba(10,8,30,.3)');
  g.fillStyle = sg;
  g.fillRect(150, 558, 150, 142);
  g.restore();
  fillJag(g, [[146, 564], [304, 564], [304, 557], [146, 557]], mix(P.cement, P.dark, 0.15), 0.4, 6);
  // 수리점 간판
  g.fillStyle = P.cd;
  g.fillRect(158, 574, 40, 15);
  g.fillStyle = P.brass;
  g.fillRect(159, 575, 38, 13);
  g.fillStyle = P.cd;
  g.font = `800 10px ${SIGN_FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('수리', 178, 582);
  // 오른쪽 창과 실외기
  quad(g, 262, 600, 290, 624, 0.4, P.cd);
  quad(g, 264, 602, 288, 622, 0.3, mix(P.lamp, P.orange, 0.4));
  glow(g, 276, 612, 26, P.lamp, 0.3);
  quad(g, 160, 610, 182, 626, 0.4, P.cement);
  g.strokeStyle = rgba(P.cd, 0.6);
  g.lineWidth = 1;
  g.beginPath();
  g.arc(171, 618, 5, 0, 7);
  g.stroke();
  // 파란 철대문
  g.fillStyle = P.cd;
  g.fillRect(201, 628, 48, 64);
  const gg = g.createLinearGradient(203, 0, 247, 0);
  gg.addColorStop(0, '#4a8fe0');
  gg.addColorStop(1, P.gateD);
  g.fillStyle = gg;
  g.fillRect(203, 630, 44, 62);
  g.strokeStyle = P.gateD;
  g.lineWidth = 2;
  line(g, 225, 630, 225, 692);
  for (let x = 208; x < 246; x += 6) line(g, x, 636, x, 660);
  line(g, 203, 662, 247, 662);
  line(g, 203, 636, 247, 636);
  g.strokeStyle = 'rgba(255,255,255,.25)';
  g.lineWidth = 1;
  line(g, 205, 664, 223, 664);
  g.fillStyle = P.brass;
  g.beginPath();
  g.arc(220, 670, 2, 0, 7);
  g.arc(230, 670, 2, 0, 7);
  g.fill();
  // 대문 위 지붕과 전등
  fillJag(g, [[196, 628], [254, 628], [250, 620], [200, 620]], '#3a3a52', 0.4, 6);
  g.fillStyle = P.lamp;
  g.fillRect(223, 622, 4, 4);
  glow(g, 225, 626, 30, P.lamp, 0.5);
  glow(g, 225, 690, 46, P.toxic, 0.12);
}
// 성 앞 땅 (화면 폭 전체): 돌계단 골목의 바닥돌
export function groundFront(g: C2, W: number, y0: number, H: number) {
  seed(23);
  const gr = g.createLinearGradient(0, y0, 0, H);
  gr.addColorStop(0, '#6a6470');
  gr.addColorStop(1, '#2e2a36');
  g.fillStyle = gr;
  g.fillRect(-10, y0, W + 20, H - y0 + 10);
  g.fillStyle = 'rgba(255,190,130,.25)';
  g.fillRect(-10, y0, W + 20, 2);
  // 바닥돌 줄눈과 돌계단 단
  g.strokeStyle = 'rgba(14,12,26,.45)';
  g.lineWidth = 1;
  for (let y = y0 + 6, k = 0; y < H; y += 9 + k * 2, k++) {
    line(g, -10, y, W + 10, y);
    for (let x = rr(0, 20); x < W; x += rr(20, 34)) line(g, x, y, x + rr(-2, 2), y + 9 + k * 2);
    g.fillStyle = `rgba(255,190,130,${0.1 - k * 0.012})`;
    g.fillRect(-10, y + 1, W + 20, 1);
  }
  for (let i = 0; i < 14; i++) blob(g, rr(0, W), rr(y0 + 10, H), rr(10, 30), rr(1.5, 3), rgba(P.orange, rr(0.06, 0.16)), 0.3, 10);
  // 나사와 부품 조각
  for (let i = 0; i < 10; i++) {
    g.fillStyle = rgba(P.bladder, 0.5);
    g.fillRect(rr(10, W - 10), rr(y0 + 10, H - 6), rr(2, 4), rr(1, 2));
  }
}

// ---- 타이틀 로고 (시작 화면): BLUEBIRD, 아래 먹 판에 MILE ZERO ----
// 실크스크린 포스터 제목: 올리브 판이 오른쪽 아래로 어긋나 찍히고(인쇄 어긋남), 먹 테두리, 종이색 면에 잉크가 덜 묻은 자국
export function posterTitle(g: CanvasRenderingContext2D & { letterSpacing?: string }, str: string, x: number, y: number, size: number, maxW: number) {
  const INKC = '#26302a', PAPER = '#efe6d0', OLIVE = '#6b6f4a', WORN = '#d9ccaa';
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.letterSpacing = `${Math.round(size * 0.03)}px`;
  g.font = `900 ${size}px ${TITLE}`;
  const w = g.measureText(str).width;
  if (w > maxW) {
    size = Math.floor((size * maxW) / w);
    g.font = `900 ${size}px ${TITLE}`;
  }
  const sw = size * 0.085, mx = size * 0.05, my = size * 0.06;
  // 어긋난 올리브 판
  g.fillStyle = g.strokeStyle = OLIVE;
  g.lineWidth = sw;
  g.strokeText(str, x + mx, y + my);
  g.fillText(str, x + mx, y + my);
  // 먹 테두리와 종이색 면
  g.strokeStyle = INKC;
  g.strokeText(str, x, y);
  g.fillStyle = PAPER;
  g.fillText(str, x, y);
  // 잉크가 덜 묻은 자국: 글자 면 위에만(source-atop) 옅은 점과 가로 긁힘
  let r = 9301;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const hw = Math.min(w, maxW) / 2 + sw, hh = size * 0.5;
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = WORN;
  for (let i = 0; i < 260; i++) {
    const px = x - hw + rnd() * hw * 2, py = y - hh + rnd() * hh * 2, rr = 0.6 + rnd() * 2.2;
    g.beginPath();
    g.arc(px, py, rr, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 14; i++) g.fillRect(x - hw + rnd() * hw * 2, y - hh + rnd() * hh * 2, 10 + rnd() * 40, 1.2);
  g.restore();
}
export function drawLogo(cv: HTMLCanvasElement) {
  // 평면 포스터풍 로고 (2026-12-15): 놋쇠 0, 빛 번짐, 깎은 글자 대신 종이색 글자에 먹 테두리와 평면 그림자, 먹 판에 종이색 부제
  const W = 700, H = 360, S = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * S;
  cv.height = H * S;
  const g = cv.getContext('2d')! as CanvasRenderingContext2D & { letterSpacing?: string };
  g.scale(S, S);
  g.clearRect(0, 0, W, H);
  const INKC = '#26302a', PAPER = '#efe6d0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const text = (str: string, font: string, x: number, y: number, line: number, track = '0px', drop = 0) => {
    g.font = font;
    g.letterSpacing = track;
    if (drop) {
      g.fillStyle = INKC;
      g.lineWidth = line;
      g.strokeStyle = INKC;
      g.strokeText(str, x, y + drop);
      g.fillText(str, x, y + drop);
    }
    g.lineWidth = line;
    g.strokeStyle = INKC;
    g.strokeText(str, x, y);
    g.fillStyle = PAPER;
    g.fillText(str, x, y);
  };
  text(t('title.artThe'), `700 22px ${KR}`, 350, 40, 5, '6px');
  posterTitle(g, t('title.artMain'), 350, 168, 150, 640);
  // 부제 판: 먹 판, 안쪽 가는 종이색 선
  const pw = 270, ph = 50, px0 = 350 - pw / 2, py0 = 262;
  g.fillStyle = INKC;
  g.fillRect(px0, py0, pw, ph);
  g.strokeStyle = PAPER;
  g.lineWidth = 1.5;
  g.strokeRect(px0 + 5, py0 + 5, pw - 10, ph - 10);
  g.font = `700 26px ${CIN}`;
  g.letterSpacing = '8px';
  g.fillStyle = PAPER;
  g.fillText(t('title.artSub'), 350 + 4, py0 + ph / 2 + 1);
  g.letterSpacing = '0px';
}
