// 아주 가벼운 verlet 래그돌. 고정 시간 간격(DT)으로만 돌린다.
export const DT = 1 / 120;

export interface Pt {
  x: number;
  y: number;
  px: number;
  py: number;
}

export const HEAD = 0, NECK = 1, HIP = 2, LH = 3, RH = 4, LF = 5, RF = 6;

// 서 있는 자세 (발 기준 오프셋, 크기 1)
const POSE: [number, number][] = [[0, -46], [0, -38], [0, -20], [-8, -26], [8, -26], [-6, 0], [6, 0]];
export const LINKS: [number, number][] = [
  [HEAD, NECK], [NECK, HIP], [NECK, LH], [NECK, RH], [HIP, LF], [HIP, RF], [HEAD, HIP],
];

export class Ragdoll {
  pts: Pt[];
  rest: number[];
  pin = -1;

  constructor(x: number, footY: number, s: number, vx = 0, vy = 0) {
    this.pts = POSE.map(([ox, oy]) => {
      const px = x + ox * s, py = footY + oy * s - 0.5;
      return { x: px, y: py, px: px - vx * DT, py: py - vy * DT };
    });
    this.rest = LINKS.map(([a, b]) => {
      const pa = this.pts[a], pb = this.pts[b];
      return Math.hypot(pa.x - pb.x, pa.y - pb.y);
    });
  }

  integrate(g: number, damp: number) {
    for (let i = 0; i < this.pts.length; i++) {
      if (i === this.pin) continue;
      const p = this.pts[i];
      const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g * DT * DT;
    }
  }

  solve(iter: number) {
    for (let k = 0; k < iter; k++) {
      for (let i = 0; i < LINKS.length; i++) {
        const [a, b] = LINKS[i];
        const pa = this.pts[a], pb = this.pts[b];
        const dx = pb.x - pa.x, dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - this.rest[i]) / d;
        if (a === this.pin) {
          pb.x -= dx * diff;
          pb.y -= dy * diff;
        } else if (b === this.pin) {
          pa.x += dx * diff;
          pa.y += dy * diff;
        } else {
          pa.x += dx * diff * 0.5;
          pa.y += dy * diff * 0.5;
          pb.x -= dx * diff * 0.5;
          pb.y -= dy * diff * 0.5;
        }
      }
    }
  }

  vel(i: number) {
    const p = this.pts[i];
    return { x: (p.x - p.px) / DT, y: (p.y - p.py) / DT };
  }

  setVel(vx: number, vy: number) {
    for (const p of this.pts) {
      p.px = p.x - vx * DT;
      p.py = p.y - vy * DT;
    }
  }

  addVel(vx: number, vy: number) {
    for (const p of this.pts) {
      p.px -= vx * DT;
      p.py -= vy * DT;
    }
  }

  center() {
    const a = this.pts[NECK], b = this.pts[HIP];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }
}
