import { Game, Enemy, W, H, GROUND, CASTLE_L, CASTLE_R, CASTLE_X, CASTLE_SCALE, SPIKE_W, EFFECT_LIFE, cx, cy } from './game';
import { LINKS, HEAD, NECK, HIP, LH, RH, LF, RF, Pt } from './physics';
import { t as tr } from './content/texts';

const INK = '#1e1e24';
const STICK = '#111';

let bg: HTMLCanvasElement | null = null;
let bgScale = 0;
let clouds: HTMLCanvasElement[] = [];
let theme = 0;

// 장마다 하늘과 언덕 색
const THEMES = [
  { sky: ['#2f7fd4', '#7fbdee', '#c4e4f8'], hills: ['#8fcf62', '#6dbb4a'] },
  { sky: ['#c8553a', '#f29a5c', '#fdd9a0'], hills: ['#c7a35c', '#a8873f'] },
  { sky: ['#141c44', '#33407c', '#6f78b0'], hills: ['#4f7a5a', '#3d6448'] },
];

function makeCanvas(w: number, h: number, scale: number) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  return { c, ctx };
}

function cloudSprite(scale: number, w: number, seed: number) {
  const h = w * 0.5;
  const { c, ctx } = makeCanvas(w + 12, h + 12, scale);
  ctx.translate(6, 6);
  const blobs: [number, number, number][] = [];
  const n = 4 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const r = h * (0.32 + 0.18 * Math.sin(t * Math.PI + seed));
    blobs.push([r + t * (w - 2 * r), h - r - Math.sin(t * Math.PI) * h * 0.25, r]);
  }
  const path = () => {
    ctx.beginPath();
    for (const [x, y, r] of blobs) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  };
  path();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#bcdcf2';
  ctx.stroke();
  path();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  return c;
}

// 성 좌표(폭 150 기준)로 그리도록 캔버스를 줄인다
function castleSpace(ctx: CanvasRenderingContext2D) {
  ctx.translate(CASTLE_X, GROUND);
  ctx.scale(CASTLE_SCALE, CASTLE_SCALE);
  ctx.translate(-CASTLE_X, -GROUND);
}

function drawCastle(ctx: CanvasRenderingContext2D) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3 / CASTLE_SCALE;
  ctx.strokeStyle = INK;
  const stone = '#a3a6ad', stoneDark = '#8b8e96';

  const merlons = (l: number, r: number, t: number, n: number) => {
    const w = (r - l) / (n * 2 - 1);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = stone;
      ctx.fillRect(l + i * 2 * w, t - 10, w, 11);
      ctx.strokeRect(l + i * 2 * w, t - 10, w, 11);
    }
  };
  const block = (l: number, r: number, t: number) => {
    ctx.fillStyle = stone;
    ctx.fillRect(l, t, r - l, GROUND - t);
    ctx.strokeRect(l, t, r - l, GROUND - t);
    // 돌 줄눈
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = stoneDark;
    for (let y = t + 16, row = 0; y < GROUND; y += 16, row++) {
      ctx.beginPath();
      ctx.moveTo(l + 2, y);
      ctx.lineTo(r - 2, y);
      for (let x = l + (row % 2 ? 10 : 20); x < r - 4; x += 20) {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 16);
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  const roof = (l: number, r: number, t: number, apex: number) => {
    ctx.beginPath();
    ctx.moveTo(l - 6, t);
    ctx.lineTo((l + r) / 2, apex);
    ctx.lineTo(r + 6, t);
    ctx.closePath();
    ctx.fillStyle = '#3a6fd8';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo((l + r) / 2, apex + 4);
    ctx.lineTo(l + 4, t - 2);
    ctx.lineTo((l + r) / 2 - 4, t - 2);
    ctx.closePath();
    ctx.fillStyle = '#5b8ff0';
    ctx.fill();
  };

  // 가운데 망루
  block(200, 250, 470);
  roof(200, 250, 470, 405);
  // 성벽
  block(150, 300, 560);
  merlons(196, 258, 560, 3);
  // 양쪽 탑
  block(150, 195, 500);
  block(255, 300, 500);
  roof(150, 195, 500, 440);
  roof(255, 300, 500, 440);
  // 창문
  ctx.fillStyle = '#2b2d35';
  for (const x of [172, 278]) {
    ctx.beginPath();
    ctx.roundRect(x - 5, 520, 10, 18, [5, 5, 0, 0]);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.roundRect(219, 490, 12, 22, [6, 6, 0, 0]);
  ctx.fill();
  // 성문
  ctx.beginPath();
  ctx.moveTo(207, GROUND);
  ctx.lineTo(207, 640);
  ctx.arc(225, 640, 18, Math.PI, 0);
  ctx.lineTo(243, GROUND);
  ctx.closePath();
  ctx.fillStyle = '#6b4526';
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const x of [216, 225, 234]) {
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x, 630);
  }
  ctx.stroke();
}

// 공유 이미지용: 바닥 가운데가 (x, groundY)에 오게 성을 그린다
export function drawCastleAt(ctx: CanvasRenderingContext2D, x: number, groundY: number, scale: number) {
  ctx.save();
  ctx.translate(x - CASTLE_X * scale, groundY - GROUND * scale);
  ctx.scale(scale, scale);
  drawCastle(ctx);
  ctx.restore();
}

function buildBackground(scale: number) {
  const { c, ctx } = makeCanvas(W, H, scale);
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  const th = THEMES[theme];
  sky.addColorStop(0, th.sky[0]);
  sky.addColorStop(0.7, th.sky[1]);
  sky.addColorStop(1, th.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.lineWidth = 3;
  ctx.strokeStyle = '#24441f';
  ctx.lineJoin = 'round';
  // 뒷 언덕
  const hill = (base: number, amp: number, freq: number, phase: number, color: string) => {
    ctx.beginPath();
    ctx.moveTo(-10, H);
    for (let x = -10; x <= W + 10; x += 6) ctx.lineTo(x, base - Math.sin(x * freq + phase) * amp - Math.sin(x * freq * 2.3 + phase) * amp * 0.3);
    ctx.lineTo(W + 10, H);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
  };
  hill(585, 26, 0.012, 0.6, th.hills[0]);
  hill(630, 20, 0.018, 2.2, th.hills[1]);

  ctx.save();
  castleSpace(ctx);
  drawCastle(ctx);
  ctx.restore();

  // 앞 땅
  ctx.beginPath();
  ctx.rect(-10, GROUND, W + 20, H - GROUND + 10);
  ctx.fillStyle = '#56a842';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#24441f';
  ctx.stroke();
  ctx.fillStyle = '#4a9739';
  for (let i = 0; i < 40; i++) {
    const x = (i * 97) % W, y = GROUND + 14 + ((i * 53) % (H - GROUND - 20));
    ctx.fillRect(x, y, 10, 3);
  }
  return c;
}

export function setTheme(chapter: number) {
  if (chapter === theme) return;
  theme = chapter;
  if (bgScale) bg = buildBackground(bgScale);
}

export function resizeRender(scale: number) {
  if (scale === bgScale) return;
  bgScale = scale;
  bg = buildBackground(scale);
  clouds = [cloudSprite(scale, 120, 1), cloudSprite(scale, 90, 2), cloudSprite(scale, 150, 3)];
}

function line(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }) {
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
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

function drawStick(ctx: CanvasRenderingContext2D, e: Enemy, pts: Pt[], time: number, frozen = false) {
  const s = e.s;
  const color = e.hurtT > 0 ? '#c62828' : frozen && !e.rag ? '#3f8fe0' : STICK;
  const head = pts[HEAD];

  if (e.balloon) {
    const bx = head.x + Math.sin(time * 2 + e.id) * 3 * s, by = head.y - 34 * s;
    const hand = e.rag ? pts[NECK] : pts[e.dir > 0 ? RH : LH];
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.lineTo(bx, by + 12 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(bx, by, 10 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e8413c';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(bx - 3 * s, by - 4 * s, 2.5 * s, 4 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (e.charged) {
    ctx.strokeStyle = 'rgba(255,225,77,0.85)';
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    for (const [a, b] of LINKS) line(ctx, pts[a], pts[b]);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = (e.kind === 'giant' ? 4 : e.kind === 'heavy' ? 4.5 : 3.2) * s;
  ctx.beginPath();
  line(ctx, pts[NECK], pts[HIP]);
  line(ctx, pts[NECK], pts[LH]);
  line(ctx, pts[NECK], pts[RH]);
  line(ctx, pts[HIP], pts[LF]);
  line(ctx, pts[HIP], pts[RF]);
  line(ctx, pts[NECK], head);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(head.x, head.y, 6.5 * s, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  if (e.kind === 'heavy') {
    // 갑옷과 투구
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#8d939c';
    const n = pts[NECK], h = pts[HIP];
    const ang = Math.atan2(h.y - n.y, h.x - n.x) - Math.PI / 2;
    ctx.save();
    ctx.translate((n.x + h.x) / 2, (n.y + h.y) / 2);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.roundRect(-6 * s, -9 * s, 12 * s, 18 * s, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(head.x, head.y, 7.5 * s, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (e.kind === 'giant') drawGiantGear(ctx, e, pts);

  if (e.state !== 'dead' && e.hp < e.maxHp && e.kind !== 'giant') {
    const w = 24 * s, y = head.y - (e.balloon ? 54 : 14) * s;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(head.x - w / 2, y, w, 4);
    ctx.fillStyle = e.hp / e.maxHp > 0.4 ? '#7ee05c' : '#ff5a4a';
    ctx.fillRect(head.x - w / 2, y, (w * Math.max(0, e.hp)) / e.maxHp, 4);
  }
}

// 거인: 뿔 투구와 몽둥이
function drawGiantGear(ctx: CanvasRenderingContext2D, e: Enemy, pts: Pt[]) {
  const s = e.s, head = pts[HEAD];
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#d9d2c0';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(head.x + side * 4 * s, head.y - 5 * s);
    ctx.quadraticCurveTo(head.x + side * 12 * s, head.y - 9 * s, head.x + side * 11 * s, head.y - 17 * s);
    ctx.lineTo(head.x + side * 7 * s, head.y - 7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(head.x, head.y, 7.5 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 앞쪽 손에 든 몽둥이
  const hand = pts[e.dir > 0 ? RH : LH], n = pts[NECK];
  const ang = Math.atan2(hand.y - n.y, hand.x - n.x);
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(ang - Math.PI / 2);
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.moveTo(-2 * s, 0);
  ctx.lineTo(-5 * s, 20 * s);
  ctx.arc(0, 20 * s, 5 * s, Math.PI, 0, true);
  ctx.lineTo(2 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// 하늘에서 탑으로 내려오는 빛기둥. 0.1초 동안 펼쳐지고 나머지 동안 가늘어지며 사라진다
function drawPillar(ctx: CanvasRenderingContext2D, x: number, baseY: number, t: number) {
  const k = t / EFFECT_LIFE.pillar;
  const a = k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9;
  const w = 34 * (k < 0.1 ? 0.4 + 6 * k : 1 - 0.5 * (k - 0.1));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createLinearGradient(x - w * 1.6, 0, x + w * 1.6, 0);
  glow.addColorStop(0, 'rgba(255,220,120,0)');
  glow.addColorStop(0.5, `rgba(255,220,120,${0.6 * a})`);
  glow.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - w * 1.6, 0, w * 3.2, baseY);
  const core = ctx.createLinearGradient(x - w * 0.35, 0, x + w * 0.35, 0);
  core.addColorStop(0, 'rgba(255,255,255,0)');
  core.addColorStop(0.5, `rgba(255,255,255,${0.95 * a})`);
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(x - w * 0.35, 0, w * 0.7, baseY);
  const halo = ctx.createRadialGradient(x, baseY, 0, x, baseY, 64);
  halo.addColorStop(0, `rgba(255,250,200,${0.85 * a})`);
  halo.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 64, baseY - 64, 128, 128);
  // 위로 올라가는 반짝이
  ctx.fillStyle = `rgba(255,255,215,${a})`;
  for (let i = 0; i < 16; i++) {
    const sx = x + Math.sin(i * 37.7) * w * 0.9;
    const sy = baseY - ((t * (160 + (i % 5) * 60) + ((i * 53) % 220)) % baseY);
    const s = 1.5 + (i % 3);
    ctx.fillRect(sx - s / 2, sy - s * 2, s, s * 4);
    ctx.fillRect(sx - s * 2, sy - s / 2, s * 4, s);
  }
  ctx.restore();
}

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `900 ${size}px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function draw(ctx: CanvasRenderingContext2D, g: Game, now: number) {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  if (bg) ctx.drawImage(bg, -10, -10, W + 20, H + 20);

  const time = now / 1000;
  const cl = [
    { x: 40, y: 150, sp: 6 },
    { x: 300, y: 230, sp: 4 },
    { x: 180, y: 320, sp: 8 },
  ];
  clouds.forEach((c, i) => {
    const w = c.width / bgScale, h = c.height / bgScale;
    const x = ((cl[i].x + time * cl[i].sp) % (W + w + 40)) - w - 20 + 40;
    ctx.drawImage(c, x, cl[i].y, w, h);
  });

  // 깃발
  ctx.save();
  castleSpace(ctx);
  const fx = 225, fy = 372;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3 / CASTLE_SCALE;
  ctx.beginPath();
  ctx.moveTo(fx, 407);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  for (let i = 0; i <= 6; i++) ctx.lineTo(fx + i * 4.5, fy + 2 + Math.sin(time * 6 - i * 0.8) * 2.5 * (i / 6));
  for (let i = 6; i >= 0; i--) ctx.lineTo(fx + i * 4.5, fy + 16 + Math.sin(time * 6 - i * 0.8) * 2.5 * (i / 6));
  ctx.closePath();
  ctx.fillStyle = '#e23b2e';
  ctx.fill();
  ctx.lineWidth = 2 / CASTLE_SCALE;
  ctx.stroke();

  // 탑 위 아군
  const archer = (x: number) => {
    ctx.strokeStyle = STICK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 498);
    ctx.lineTo(x, 486);
    ctx.moveTo(x, 489);
    ctx.lineTo(x + 6, 486);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 481, 4, 0, Math.PI * 2);
    ctx.fillStyle = STICK;
    ctx.fill();
  };
  for (let i = 0; i < Math.min(g.allies.L, 2); i++) archer(172 + (i ? 9 : -9));
  for (let i = 0; i < Math.min(g.allies.R, 2); i++) archer(278 + (i ? 9 : -9));
  for (let i = 0; i < g.allies.M; i++) {
    // 마법사: 망루 창가에 보라 모자
    const x = 225 + (g.allies.M > 1 ? (i ? 9 : -9) : 0);
    ctx.fillStyle = '#7d3cc8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 7, 498);
    ctx.lineTo(x, 482);
    ctx.lineTo(x + 7, 498);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 502, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = STICK;
    ctx.fill();
  }
  ctx.restore();
  // 탑마다 현재/정원
  outlinedText(ctx, `🏹${g.allies.L}/${g.cap('L')}`, cx(172), cy(590), 13, g.allies.L >= g.cap('L') ? '#ffb3a7' : '#ffffff');
  outlinedText(ctx, `🏹${g.allies.R}/${g.cap('R')}`, cx(278), cy(590), 13, g.allies.R >= g.cap('R') ? '#ffb3a7' : '#ffffff');
  if (g.cap('M') > 0) outlinedText(ctx, `🔮${g.allies.M}/${g.cap('M')}`, CASTLE_X, cy(535), 12, '#f0d8ff');

  // 가시
  if (g.has('spikes')) {
    ctx.fillStyle = '#c9ccd3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const l of [CASTLE_L - SPIKE_W, CASTLE_R]) {
      ctx.beginPath();
      for (let x = l; x < l + SPIKE_W; x += 8) {
        ctx.moveTo(x, GROUND + 2);
        ctx.lineTo(x + 4, GROUND - 11);
        ctx.lineTo(x + 8, GROUND + 2);
      }
      ctx.fill();
      ctx.stroke();
    }
  }

  // 적
  for (const e of g.enemies) {
    const fade = e.state === 'dead' ? Math.max(0, Math.min(1, 1 - (e.deadT - 1.6))) : 1;
    if (fade <= 0) continue;
    ctx.globalAlpha = fade;
    drawStick(ctx, e, e.rag ? e.rag.pts : walkPose(e, g.time), g.time, g.freezeT > 0);
  }
  ctx.globalAlpha = 1;

  // 운석: 하늘에서 비스듬히 떨어진다
  for (const m of g.meteors) {
    const k = m.t / 0.45;
    const x = m.x + (1 - k) * 160, y = -40 + (GROUND - 20 + 40) * k;
    ctx.strokeStyle = 'rgba(255,170,60,0.6)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 70, y - 120);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#ff7a2e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
  }

  // 화살
  ctx.strokeStyle = '#5a3b1c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const a of g.arrows) {
    const sp = Math.hypot(a.vx, a.vy) || 1;
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.x - (a.vx / sp) * 12, a.y - (a.vy / sp) * 12);
  }
  ctx.stroke();

  // 효과
  for (const f of g.effects) {
    if (f.kind === 'boom') {
      const k = f.t / 0.45;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 20 + 70 * k, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb02e';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#e2451f';
      ctx.stroke();
    } else if (f.kind === 'bolt') {
      ctx.globalAlpha = 1 - f.t / 0.3;
      for (const [w, c] of [[6, '#fff3a0'], [2, '#ffffff']] as [number, string][]) {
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
    } else if (f.kind === 'magic') {
      const k = f.t / EFFECT_LIFE.magic;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 12 + 45 * k, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(190,120,255,0.45)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#8f4ae0';
      ctx.stroke();
    } else if (f.kind === 'pillar') {
      drawPillar(ctx, f.x, f.y, f.t);
    } else {
      const k = f.t / 0.3;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = f.kind === 'pop' ? '#e8413c' : '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(f.x + Math.cos(a) * (6 + 14 * k), f.y + Math.sin(a) * (6 + 14 * k));
        ctx.lineTo(f.x + Math.cos(a) * (12 + 20 * k), f.y + Math.sin(a) * (12 + 20 * k));
      }
      ctx.stroke();
    }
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
    ctx.fillStyle = `rgba(255,252,230,${0.4 * (1 - f.t / 0.18)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.freezeT > 0) {
    ctx.fillStyle = `rgba(170,220,255,${0.18 * Math.min(1, g.freezeT)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (g.combo >= 2 && g.phase === 'play') {
    const pulse = 1 + Math.max(0, g.comboT - 1.3) * 1.2;
    outlinedText(ctx, tr('play.combo', { n: g.combo }), CASTLE_X, 130, 30 * pulse, '#ffd23f');
  }
  if (g.bannerT > 0 && g.phase === 'play' && g.bossBannerT <= 0) {
    ctx.globalAlpha = Math.min(1, g.bannerT * 2);
    outlinedText(ctx, g.wave === g.waveCount ? tr('play.lastWave') : tr('play.wave', { wave: g.wave, total: g.waveCount }), CASTLE_X, 300, 44, '#ffffff');
    ctx.globalAlpha = 1;
  }
  const boss = g.boss;
  if (boss && g.phase === 'play') {
    // 보스 체력 막대
    const w = 300, x = CASTLE_X - w / 2, y = 168;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, 22, 9);
    ctx.fill();
    ctx.fillStyle = '#5a1f2a';
    ctx.fillRect(x, y, w, 14);
    ctx.fillStyle = '#ff5a4a';
    ctx.fillRect(x, y, (w * Math.max(0, boss.hp)) / boss.maxHp, 14);
    outlinedText(ctx, `👹 ${g.stage!.name}`, CASTLE_X, y - 14, 16, '#ffd0c8');
  }
  if (g.bossBannerT > 0 && g.phase === 'play') {
    // 보스 등장: 띠가 옆에서 들어왔다가 나간다
    const k = 2.6 - g.bossBannerT;
    const slide = k < 0.3 ? (1 - k / 0.3) * W : g.bossBannerT < 0.3 ? -(1 - g.bossBannerT / 0.3) * W : 0;
    ctx.save();
    ctx.translate(slide, 0);
    ctx.fillStyle = 'rgba(90,15,25,0.88)';
    ctx.fillRect(0, 260, W, 110);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(0, 260, W, 5);
    ctx.fillRect(0, 365, W, 5);
    outlinedText(ctx, tr('play.bossAppears'), CASTLE_X, 290, 22, '#ffd23f');
    outlinedText(ctx, g.stage!.name, CASTLE_X, 330, 40, '#ffffff');
    ctx.restore();
  }
}

