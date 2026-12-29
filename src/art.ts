// 이끼 안개 폐허 화풍을 코드로 그리는 도구 모음 (docs/art/concepts.html의 낮 안개 시안).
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
  sky0: '#c4d4a2', sky1: '#9fb57e', far: '#91a875', mid: '#6f8858', near: '#4a5d3c', dark: '#313e29', black: '#1a2215',
  ground: '#63794c', ground2: '#4f6339', fog: '#cadaab', toxic: '#b8f53c', orange: '#f2a046', bone: '#ebe8cc', moss: '#8fbd3c',
  cb: '#2b3521', ca: '#7a7238', cd: '#1b2216', rim: '#aec289', eye: '#f2a046', bladder: '#a9a87a', banner: '#5e3528', sand: '#c4ab74', stone: '#56684a',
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
export const CIN = "'Cinzel', 'Trajan Pro', Georgia, serif";
// 본문과 HUD는 송명(옛 활자 느낌의 명조), 크게 깎는 제목은 거칠게 그린 Black And White Picture
export const KR = "'Song Myung', 'AppleMyungjo', 'Nanum Myeongjo', serif";
export const DISP = "'Black And White Picture', 'Song Myung', 'AppleMyungjo', serif";
export const GOLD = ['#fff1b8', '#f2c14e', '#a8661a'], BONE = ['#ffffff', '#e6e3c4', '#9a987a'], TOXF = ['#e8ff9a', '#a6f03c', '#3f7a10'];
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
  glyphs(t, 0, 0, o.dk || '#0d110a');
  t.globalCompositeOperation = 'source-atop';
  glyphs(t, -b, -b, o.hi || '#eef0d6');
  const { c: K, g: kx } = surface(W, H, S);
  glyphs(kx, -b * 0.5, -b * 0.5, '#000');
  const { c: M, g: m } = surface(W, H, S);
  const gr = m.createLinearGradient(0, base - o.size * 0.8, 0, base + o.size * 0.05);
  (o.fill || ['#a3b28a', '#6b7b53', '#3c482f']).forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
  glyphs(m, b * 0.5, b * 0.5, gr);
  m.globalCompositeOperation = 'destination-in';
  m.drawImage(K, 0, 0, W, H);
  t.drawImage(M, 0, 0, W, H);
  if (o.crack) {
    t.strokeStyle = 'rgba(8,11,6,.6)';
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
  // 같은 글꼴 로딩 완료를 이벤트와 Promise 양쪽에서 처리하지 않는다.
  const useEvent = 'onloadingdone' in document.fonts;
  if (useEvent) document.fonts.addEventListener('loadingdone', bump);
  Promise.all([document.fonts.load(`900 40px Cinzel`, 'THE LAZY KING'), document.fonts.load(`40px 'Black And White Picture'`, '웨이브콤보보스등장0123456789'), document.fonts.load(`20px 'Song Myung'`, '성점수0123456789')]).then(useEvent ? undefined : bump, () => 0);
}

// ---- 장 배경 다섯 가지 ----
// 띠 그림(높이 300)을 장면 아래쪽에 깐다. sp가 작을수록 멀리 있는 레이어
type Add = (sp: number, fn: (x: C2, w: number) => void, haze?: number, fade?: [number, number, number] | 0, post?: (x: C2, w: number) => void) => void;
export const STRIP_H = 300;
function groundL(x: C2, w: number, y0: number, h: number, col1?: string, col2?: string) {
  const gr = x.createLinearGradient(0, y0, 0, h);
  gr.addColorStop(0, col1 || PAL.ground);
  gr.addColorStop(1, col2 || PAL.ground2);
  fillJag(x, [[-5, y0], [w + 5, y0], [w + 5, h], [-5, h]], gr, 1.6, 10);
  mossLip(x, 0, w, y0 + 1, mix(PAL.moss, PAL.ground, 0.2), 3);
  for (let i = 0; i < w / 14; i++) blob(x, rr(0, w), rr(y0 + 4, h), rr(6, 22), rr(1.5, 4), rgba(rnd() < 0.5 ? PAL.dark : PAL.fog, rr(0.08, 0.2)), 0.3, 10);
  for (let i = 0; i < w / 30; i++) rock(x, rr(0, w), rr(y0 + 4, h - 2), rr(2, 5), mix(PAL.dark, PAL.ground, 0.3));
  for (let i = 0; i < w / 24; i++) tuft(x, rr(0, w), rr(y0 + 3, h), 1, rgba(PAL.dark, 0.7));
}
function pillar(x: C2, cx: number, base: number, w: number, h: number, col: string) {
  let y = base;
  while (y > base - h) {
    const bh = rr(10, 18), off = rr(-3, 3);
    quad(x, cx - w / 2 + off, y - bh, cx + w / 2 + off, y, 1.2, mix(col, '#ffffff', rr(0, 0.08)));
    x.fillStyle = mix(col, '#000000', 0.35);
    x.fillRect(cx - w / 2 + off, y - 1.4, w, 1.4);
    y -= bh;
    cx += rr(-2, 2);
  }
  fillJag(x, [[cx - w / 2, y], [cx + w / 2, y], [cx + w / 2 - rr(0, w * 0.4), y - rr(6, 14)], [cx - w / 2 + rr(0, w * 0.3), y - rr(2, 8)]], col, 1, 5);
}
const P = PAL;
export const CHAPTER_ART: { name: string; warm?: boolean; build: (add: Add) => void }[] = [
  {
    name: '무너진 마을',
    build(add) {
      add(0.1, (x, w) => {
        let xx = -10;
        while (xx < w) {
          const bw = rr(16, 36), h = rr(60, 150);
          if (rnd() < 0.5) tower(x, xx + bw / 2, 212, bw, h, { col: P.far, det: 0, lean: rr(-0.08, 0.08), cren: 3, spire: rnd() < 0.5, win: 2, lit: 0.45, ws: 0.6 });
          else house(x, xx, 212, bw * 1.6, h * 0.45, { col: P.far, det: 0, lean: rr(-0.05, 0.05), roof: pick(['peak', 'flat']), win: 2, lit: 0.3, ws: 0.6, sign: rnd() < 0.3 });
          xx += bw * rr(0.9, 1.5);
        }
      }, 0.3, [140, 212, 0.45], (x, w) => fog(x, 210, 22, w, P.fog, 0.6));
      add(0.3, (x, w) => {
        let xx = -10;
        const tops: P2[] = [];
        while (xx < w) {
          const bw = rr(40, 78), h = rr(50, 110);
          house(x, xx, 250, bw, h, { col: P.mid, det: 0.6, bw: 9, bh: 5.5, lean: rr(-0.1, 0.1), roof: pick(['peak', 'peak', 'flat']), win: ri(2, 4), lit: 0.45, sign: rnd() < 0.35, banner: rnd() < 0.3 ? mix(P.banner, P.mid, 0.35) : 0, chim: 1, moss: rnd() < 0.3 ? mix(P.moss, P.mid, 0.5) : 0 });
          tops.push([xx + bw * 0.5, 250 - h * 0.85]);
          xx += bw * rr(0.8, 1.08);
        }
        for (let i = 0; i < tops.length - 1; i++) if (rnd() < 0.45) ropes(x, tops[i][0], tops[i][1], tops[i + 1][0], tops[i + 1][1], mix(P.dark, P.mid, 0.4));
      }, 0.12, [200, 250, 0.4], (x, w) => fog(x, 248, 18, w, P.fog, 0.5));
      add(0.62, (x, w) => {
        let xx = rr(-30, 10);
        while (xx < w) {
          const bw = rr(60, 100), h = rr(110, 170);
          house(x, xx, 290, bw, h, { col: P.near, det: 1, bw: 12, bh: 7, lean: rr(-0.08, 0.08), roof: pick(['peak', 'flat']), win: ri(3, 5), lit: 0.5, sign: rnd() < 0.5, banner: rnd() < 0.4 ? P.banner : 0, moss: P.moss, timber: rnd() < 0.5, chim: 1 });
          xx += bw + rr(150, 230);
        }
      }, 0, [240, 292, 0.25]);
      add(1, (x, w) => groundL(x, w, 282, 300));
    },
  },
  {
    name: '황무지',
    warm: true,
    build(add) {
      add(0.08, (x, w) => {
        fillJag(x, [[-5, 200], [w * 0.2, 186], [w * 0.35, 196], [w * 0.6, 180], [w * 0.8, 192], [w + 5, 184], [w + 5, 212], [-5, 212]], mix(P.far, P.sand, 0.25), 2, 12);
        let xx = 0;
        while (xx < w) {
          if (rnd() < 0.5) pillar(x, xx, 206, rr(8, 16), rr(20, 60), mix(P.far, P.sand, 0.15));
          xx += rr(40, 120);
        }
      }, 0.25, 0, (x, w) => fog(x, 204, 16, w, P.fog, 0.5));
      add(0.3, (x, w) => {
        let xx = rr(0, 80);
        while (xx < w) {
          const n = ri(1, 4);
          for (let i = 0; i < n; i++) pillar(x, xx + i * rr(14, 24), 232, rr(12, 22), rr(30, 95), P.mid);
          for (let i = 0; i < 3; i++) branch(x, xx + rr(-20, 40), 232, -Math.PI / 2 + rr(-1, 1), rr(14, 30), 2.2, 2, P.mid);
          xx += rr(140, 260);
        }
      }, 0.1, [180, 232, 0.35], (x, w) => fog(x, 232, 12, w, P.fog, 0.35));
      add(0.6, (x, w) => {
        const gr = x.createLinearGradient(0, 226, 0, 300);
        gr.addColorStop(0, mix(P.sand, P.fog, 0.35));
        gr.addColorStop(1, mix(P.sand, P.dark, 0.15));
        fillJag(x, [[-5, 230], [w + 5, 228], [w + 5, 300], [-5, 300]], gr, 1.5, 12);
        for (let i = 0; i < w / 20; i++) blob(x, rr(0, w), rr(236, 298), rr(8, 30), rr(1.2, 3), rgba(mix(P.sand, P.dark, 0.4), rr(0.15, 0.35)), 0.3, 10);
        for (let i = 0; i < w / 40; i++) rock(x, rr(0, w), rr(240, 296), rr(2, 5), mix(P.dark, P.sand, 0.4));
        for (let i = 0; i < w / 90; i++) bone(x, rr(0, w), rr(248, 296), 1.3, rgba(P.bone, 0.6), rr(0, 3));
      }, 0);
      add(1, (x, w) => {
        let xx = rr(10, 60);
        while (xx < w) {
          const k = rnd();
          if (k < 0.4) {
            x.strokeStyle = mix(P.bone, P.fog, 0.1);
            for (let i = 0; i < 5; i++) {
              x.lineWidth = 5 - i * 0.4;
              x.beginPath();
              x.moveTo(xx + i * 16, 300);
              x.quadraticCurveTo(xx + i * 16 - 20, 220 - i * 4, xx + i * 16 + 28, 196 + i * 6);
              x.stroke();
            }
          } else if (k < 0.75) for (let i = 0; i < 5; i++) branch(x, xx, 300, -Math.PI / 2 + rr(-1.2, 1.2), rr(30, 70), 4, 3, P.black);
          else {
            rock(x, xx, 292, 14, P.black);
            skull(x, xx + 18, 286, 2, rgba(P.bone, 0.8), P.black);
          }
          xx += rr(300, 420);
        }
      }, 0);
    },
  },
  {
    name: '이끼 마을',
    build(add) {
      add(0.07, (x, w) => { for (let xx = 0; xx < w; xx += rr(14, 34)) trunk(x, xx, 230, -10, rr(6, 12), P.far, 2); }, 0.3, 0, (x, w) => fog(x, 228, 30, w, P.fog, 0.55));
      add(0.25, (x, w) => { for (let xx = 0; xx < w; xx += rr(40, 90)) trunk(x, xx, 250, -10, rr(10, 18), P.mid, 3); }, 0.12, [160, 250, 0.45], (x, w) => fog(x, 250, 22, w, P.fog, 0.5));
      add(0.55, (x, w) => {
        let xx = rr(0, 30);
        while (xx < w) {
          const bw = rr(46, 80), h = rr(45, 80);
          house(x, xx, 268, bw, h, { col: P.stone, det: 1, bw: 10, bh: 6, lean: rr(-0.09, 0.09), roof: 'peak', roofCol: mix(P.moss, P.mid, 0.18), moss: P.moss, win: ri(1, 3), lit: 0.55, timber: rnd() < 0.6, chim: 1, sign: rnd() < 0.3, banner: rnd() < 0.25 ? P.banner : 0 });
          xx += bw + rr(10, 60);
        }
      }, 0, [230, 270, 0.2]);
      add(1, (x, w) => {
        groundL(x, w, 266, 300, mix(P.moss, P.ground, 0.55), P.ground2);
        for (let i = 0; i < w / 200; i++) skull(x, rr(0, w), rr(276, 292), 1.6, rgba(P.bone, 0.7), P.dark);
      }, 0);
    },
  },
  {
    name: '죽은 숲',
    build(add) {
      add(0.05, (x, w) => { for (let xx = 0; xx < w; xx += rr(10, 26)) trunk(x, xx, 260, -10, rr(5, 10), P.far, 2); }, 0.35, 0, (x, w) => fog(x, 240, 40, w, P.fog, 0.5));
      add(0.2, (x, w) => { for (let xx = 0; xx < w; xx += rr(28, 60)) trunk(x, xx, 268, -10, rr(9, 15), mix(P.far, P.mid, 0.5), 3); }, 0.18, [150, 268, 0.4], (x, w) => fog(x, 262, 26, w, P.fog, 0.45));
      add(0.4, (x, w) => { for (let xx = 0; xx < w; xx += rr(50, 110)) trunk(x, xx, 280, -10, rr(12, 20), P.mid, 3); }, 0.08, [180, 280, 0.35]);
      add(0.68, (x, w) => {
        groundL(x, w, 272, 300, mix(P.ground, P.fog, 0.2), P.ground);
        let xx = rr(20, 120);
        while (xx < w) {
          if (rnd() < 0.55) {
            const s = rr(18, 34);
            blob(x, xx, 272 - s * 0.7, s, s * 0.8, P.near, 0.18, 16);
            blob(x, xx + s * 0.6, 272 - s * 1.2, s * 0.45, s * 0.4, P.near, 0.2, 12);
            blob(x, xx - s * 0.1, 272 - s * 1.05, s * 0.8, s * 0.35, mix(P.moss, P.near, 0.45), 0.25, 14);
            drips(x, xx - s * 0.8, xx + s * 0.7, 272 - s * 0.95, mix(P.moss, P.near, 0.4), 6, s * 0.8, 3);
          } else {
            const L = rr(60, 110);
            branch(x, xx, 272, -rr(0.3, 0.7), L, 7, 1, P.near);
          }
          xx += rr(90, 200);
        }
      }, 0);
    },
  },
  {
    name: '무너진 회랑',
    build(add) {
      add(0.12, (x, w) => {
        let xx = -10;
        while (xx < w) {
          const bw = rr(18, 40), h = rr(70, 170);
          tower(x, xx + bw / 2, 240, bw, h, { col: P.far, det: 0, lean: rr(-0.06, 0.06), cren: 3, spire: rnd() < 0.6, win: 3, lit: 0.6, ws: 0.6 });
          xx += bw * rr(0.9, 1.6);
        }
      }, 0.25, [150, 240, 0.45], (x, w) => fog(x, 236, 24, w, P.fog, 0.55));
      add(0.35, (x, w) => {
        let xx = -20;
        while (xx < w) {
          const bw = rr(70, 140), h = rr(40, 90);
          fillJag(x, [[xx, 262], [xx + bw, 262], [xx + bw, 262 - h * rr(0.5, 1)], [xx + bw * 0.7, 262 - h], [xx + bw * 0.5, 262 - h * rr(0.4, 0.8)], [xx + bw * 0.2, 262 - h * rr(0.7, 1)], [xx, 262 - h * 0.6]], P.mid, 1.4, 6);
          xx += bw + rr(20, 70);
        }
      }, 0.1, [210, 262, 0.35]);
      // 회랑 기둥: 성 뒤로 보이도록 가운데는 비운다
      add(0.78, (x, w) => {
        const wc = mix(P.near, P.dark, 0.3);
        for (let b = -40; b < w; b += 170) {
          if (b > w / 2 - 150 && b < w / 2 + 20) continue;
          const px0 = b + 130, pw = 40;
          x.save();
          x.beginPath();
          x.rect(px0, 0, pw, 280);
          x.clip();
          bricks(x, px0, 0, pw, 280, wc, 16, 9, 0.08, 0.06);
          x.restore();
          drips(x, px0, px0 + pw, 6, wc, 3, 30, 3);
          mossLip(x, px0, px0 + pw, 8, mix(P.moss, P.near, 0.4), 5);
        }
      }, 0);
      add(1, (x, w) => {
        const y0 = 276;
        fillJag(x, [[-5, y0], [w + 5, y0], [w + 5, 300], [-5, 300]], P.dark, 1, 12);
        for (let xx = 0; xx < w; xx += rr(26, 40)) quad(x, xx + 1, y0 + 2, xx + rr(24, 36), 300, 1, mix(P.dark, P.fog, rr(0.05, 0.16)));
        mossLip(x, 0, w, y0 + 1, mix(P.moss, P.dark, 0.3), 2);
      }, 0);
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
      x.fillStyle = rgba(P.fog, haze);
      x.fillRect(0, 0, w, STRIP_H);
    }
    if (fade) {
      const gr = x.createLinearGradient(0, fade[0], 0, fade[1]);
      gr.addColorStop(0, rgba(P.fog, 0));
      gr.addColorStop(1, rgba(P.fog, fade[2]));
      x.fillStyle = gr;
      x.fillRect(0, 0, w, STRIP_H);
    }
    x.globalCompositeOperation = 'source-over';
    if (post) post(x, w);
    L.push({ sp, c });
  };
  T.build(add);
  return { layers: L, warm: !!T.warm };
}
export function paintSky(g: C2, w: number, h: number, warm: boolean) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, warm ? '#63577f' : '#2461a2');
  gr.addColorStop(0.42, warm ? '#e89167' : '#60b6e3');
  gr.addColorStop(0.72, warm ? '#ffe7af' : '#d8f1ee');
  gr.addColorStop(1, P.sky0);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  const sunX = w * 0.74, sunY = h * 0.32;
  glow(g, sunX, sunY, 115, '#fff1ba', 0.7);
  blob(g, sunX, sunY, 26, 26, '#fff9d5', 0.025, 40);
  for (const [x, y, scale] of [[0.18, 0.32, 1], [0.88, 0.43, 0.85], [0.34, 0.54, 0.6]]) {
    g.save();
    g.translate(x * w, y * h);
    g.scale(scale, scale);
    for (const [dx, dy, r] of [[-40, 0, 24], [-10, -8, 36], [26, 0, 23], [52, 6, 13]]) {
      blob(g, dx, dy, r, r * 0.72, warm ? '#ffdfb4' : '#eaf8ff', 0.09);
    }
    blob(g, 0, 10, 88, 9, warm ? '#fbc494' : '#c0e2f3', 0.12);
    g.restore();
  }
}

// ---- 게으른 왕 ----
export function king(g: C2, x: number, y: number, s: number) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  seed(99);
  const robe = mix(P.banner, '#000000', 0.05), skin = mix('#cfa07c', P.fog, 0.15);
  blob(g, 0, -5, 30, 7.5, mix(P.banner, P.orange, 0.22), 0.08);
  fillJag(g, [[18, -8], [26, -10], [27, -4], [18, -3]], P.cd, 0.5, 5);
  blob(g, 4, -13, 19, 10, robe, 0.08);
  blob(g, 6, -17, 10, 7, mix(robe, P.orange, 0.2), 0.1);
  fillJag(g, [[-14, -12], [24, -12], [22, -7], [-14, -7]], mix(P.bone, P.fog, 0.3), 0.7, 6);
  g.strokeStyle = robe;
  g.lineWidth = 4.5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-6, -18);
  g.quadraticCurveTo(-2, -30, 3, -36);
  g.stroke();
  g.strokeStyle = skin;
  g.lineWidth = 2.2;
  line(g, 3, -36, 3.5, -43);
  blob(g, -20, -17, 8, 7.5, skin, 0.06);
  fillJag(g, [[-27, -14], [-14, -14], [-19, -4]], mix(P.bone, P.fog, 0.2), 0.6, 4);
  fillJag(g, [[-28, -21], [-27, -31], [-23, -25], [-20, -33], [-17, -25], [-13, -31], [-12, -21]], '#d4b55a', 0.5, 4);
  g.strokeStyle = '#2a1d14';
  g.lineWidth = 1.2;
  line(g, -25, -18, -22, -18);
  line(g, -18, -18, -15, -18);
  g.restore();
}

// ---- 성: 성 좌표(폭 150, 바닥 690) 기준. 충돌 상자(성벽 150~300/560, 탑 500, 망루 200~250/470)에 맞춘다 ----
export function castle(g: C2) {
  seed(14);
  const cs = mix(P.near, P.dark, 0.35);
  // 망루
  tower(g, 225, 700, 54, 230, { col: mix(cs, P.fog, 0.06), det: 1, lean: -0.02, cren: 3, win: 3, lit: 0.8, moss: P.moss, bw: 15, bh: 9, cs: 1.3 });
  // 성벽
  const wp: P2[] = [[150, 560], [300, 556], [300, 700], [150, 700]];
  fillJag(g, wp, cs, 1.2, 8);
  g.save();
  jag(g, wp, 0, 999);
  g.clip();
  bricks(g, 150, 550, 150, 150, cs, 18, 10, 0.14, 0.06);
  g.restore();
  for (let x = 197; x < 256; x += 22) if (rnd() > 0.2) { const h = rr(9, 16); fillJag(g, [[x, 560], [x + 14, 560], [x + 14, 560 - h * rr(0.6, 1)], [x, 560 - h]], cs, 0.8, 5); }
  mossLip(g, 150, 300, 560, mix(P.moss, cs, 0.2), 5);
  drips(g, 152, 298, 561, mix(P.moss, cs, 0.25), 9, 30, 3.4);
  // 성문
  g.fillStyle = P.black;
  g.beginPath();
  g.moveTo(205, 690);
  g.lineTo(205, 642);
  g.arc(225, 642, 20, Math.PI, 0);
  g.lineTo(245, 690);
  g.fill();
  for (let i = 0; i < 8; i++) {
    const a0 = Math.PI + (i * Math.PI) / 8, a1 = a0 + Math.PI / 8 - 0.04;
    g.beginPath();
    g.arc(225, 642, 28, a0, a1);
    g.arc(225, 642, 20, a1, a0, true);
    g.closePath();
    g.fillStyle = mix(cs, P.fog, rr(0.05, 0.2));
    g.fill();
  }
  g.strokeStyle = rgba(P.bone, 0.25);
  g.lineWidth = 2;
  for (let x = 210; x < 242; x += 7) line(g, x, 630, x, 690);
  for (let y = 640; y < 690; y += 10) line(g, 206, y, 244, y);
  // 양쪽 탑
  for (const [x, lean] of [[172.5, 0.025], [277.5, -0.03]] as [number, number][]) {
    const t = tower(g, x, 700, 50, 200, { col: cs, det: 1, lean, cren: 3, win: 3, lit: 0.6, moss: P.moss, bw: 15, bh: 9 });
    tornBanner(g, t.topX - 8 + (x < 225 ? -6 : 6), t.topY + 12, 16, 60, P.banner, { n: 4, holes: 1, rod: false });
  }
  glow(g, 225, 690, 46, P.toxic, 0.18);
}
// 성 앞 땅 (화면 폭 전체)
export function groundFront(g: C2, W: number, y0: number, H: number) {
  seed(23);
  const gr = g.createLinearGradient(0, y0, 0, H);
  gr.addColorStop(0, P.ground);
  gr.addColorStop(1, P.ground2);
  fillJag(g, [[-10, y0], [W + 10, y0], [W + 10, H + 10], [-10, H + 10]], gr, 1.4, 10);
  mossLip(g, -10, W + 10, y0 + 1, mix(P.moss, P.ground, 0.15), 4);
  for (let i = 0; i < 60; i++) blob(g, rr(0, W), rr(y0 + 6, H), rr(8, 30), rr(2, 5), rgba(rnd() < 0.5 ? P.dark : P.fog, rr(0.06, 0.16)), 0.3, 10);
  for (let i = 0; i < 22; i++) rock(g, rr(0, W), rr(y0 + 8, H - 4), rr(2.5, 6), mix(P.dark, P.ground, 0.3));
  for (let i = 0; i < 30; i++) tuft(g, rr(0, W), rr(y0 + 4, H), 1.1, rgba(P.dark, 0.7));
  for (let i = 0; i < 4; i++) bone(g, rr(20, W - 20), rr(y0 + 20, H - 10), 1.2, rgba(P.bone, 0.5), rr(0, 3));
  skull(g, rr(40, 120), y0 + 40, 1.4, rgba(P.bone, 0.6), P.dark);
}

// ---- 타이틀 로고 (시작 화면) ----
export function drawLogo(cv: HTMLCanvasElement) {
  const W = 700, H = 360, S = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * S;
  cv.height = H * S;
  const g = cv.getContext('2d')!;
  g.scale(S, S);
  g.clearRect(0, 0, W, H);
  glow(g, 350, 160, 260, P.toxic, 0.16);
  seed(21);
  const the = carve(t('title.artThe'), { font: `900 34px ${CIN}`, size: 34, S, track: 6, fill: ['#c5cfae', '#7e8d63', '#465238'], moss: 0.4 });
  seed(22);
  const lk = carve(t('title.artMain'), { font: `900 92px ${CIN}`, size: 92, S, jit: 0.07, jy: 7, track: 2, fill: ['#9aab7e', '#4c5c38', '#222b1a'], crack: 16, chip: 26, moss: 0.6, drips: 0.24 });
  place(g, lk, 354, 160, { glow: P.toxic, gb: 34, rot: -0.035, sb: 18, so: 10, px: S });
  place(g, the, 262, 62, { rot: -0.09, glow: P.toxic, gb: 12, px: S });
  fillJag(g, [[330, 30], [333, 10], [341, 22], [352, 4], [363, 22], [371, 10], [374, 30]], '#d4b55a', 0.6, 5);
  glow(g, 352, 20, 34, '#f2d27a', 0.35);
  g.strokeStyle = '#22180e';
  g.lineWidth = 2.4;
  line(g, 250, 192, 262, 250);
  line(g, 456, 188, 444, 250);
  seed(23);
  tornBanner(g, 226, 250, 250, 74, '#5e2a1e', { n: 9 });
  seed(24);
  const kr = carve(t('title.artSub'), { font: `54px ${DISP}`, size: 54, S, track: 10, fill: ['#fff0c4', '#f2a046', '#9a4a16'], hi: '#fff8e0', dk: '#1a0d06', bevel: 2.2, chip: 6 });
  place(g, kr, 351, 283, { glow: P.orange, gb: 22, rot: 0.02, px: S });
}
