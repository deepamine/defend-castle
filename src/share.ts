// 결과 이미지(캔버스 → PNG)와 공유. Web Share API로 이미지 파일을 보내고, 안 되면 글과 링크, 그것도 안 되면 링크 복사.
// 공유하면 하루 한 번 금화 30.

import { drawCastleAt } from './render';
import { data, save } from './save';
import { dayKey } from './meta';
import { t } from './content/texts';

export const SHARE_URL = 'https://deepamine.github.io/defend-castle/';
export const SHARE_GOLD = 30;

export interface ShareInfo { title: string; sub: string; stars: number | null; score: number; combo: number; chapter: number }

const SKY = [['#2f7fd4', '#c4e4f8'], ['#c8553a', '#fdd9a0'], ['#141c44', '#6f78b0']];
const W = 720, H = 900;

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = on ? '#ffd23f' : 'rgba(0,0,0,0.25)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1e1e24';
  ctx.stroke();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = '#fff') {
  ctx.font = `900 ${size}px system-ui, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size / 5);
  ctx.strokeStyle = '#1e1e24';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function resultImage(info: ShareInfo) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const [top, bottom] = SKY[info.chapter] ?? SKY[0];
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 땅과 성
  ctx.fillStyle = '#6dbb4a';
  ctx.beginPath();
  ctx.ellipse(W / 2, 700, 520, 90, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#56a842';
  ctx.fillRect(0, 690, W, H - 690);
  drawCastleAt(ctx, W / 2, 690, 1.2);
  // 글
  text(ctx, t('game.name'), W / 2, 70, 46, '#ffd23f');
  text(ctx, info.title, W / 2, 140, 58);
  if (info.sub) text(ctx, info.sub, W / 2, 196, 28);
  if (info.stars !== null) for (let i = 0; i < 3; i++) star(ctx, W / 2 + (i - 1) * 104, i === 1 ? 262 : 278, i === 1 ? 50 : 42, i < info.stars);
  // 기록 판
  ctx.fillStyle = 'rgba(255,248,230,0.95)';
  ctx.strokeStyle = '#1e1e24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(70, 740, W - 140, 120, 24);
  ctx.fill();
  ctx.stroke();
  ctx.font = '900 30px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
  ctx.fillStyle = '#6a5a3a';
  ctx.textAlign = 'center';
  ctx.fillText(t('share.image.score'), W / 2 - 150, 775);
  ctx.fillText(t('share.image.maxCombo'), W / 2 + 150, 775);
  ctx.font = '900 48px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif';
  ctx.fillStyle = '#1e1e24';
  ctx.fillText(String(info.score), W / 2 - 150, 825);
  ctx.fillText(String(info.combo), W / 2 + 150, 825);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(SHARE_URL.replace('https://', ''), W / 2, 885);
  return c;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));

// 돌려주는 값: 'shared' 공유 창을 거쳤음, 'copied' 링크 복사, 'failed' 둘 다 못 함, 'cancel' 사용자가 닫음
export async function shareResult(c: HTMLCanvasElement, msg: string): Promise<'shared' | 'copied' | 'failed' | 'cancel'> {
  const text = `${msg}\n${SHARE_URL}`;
  try {
    const blob = await toBlob(c);
    const file = blob && new File([blob], 'castle-result.png', { type: 'image/png' });
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title: t('game.name'), text: msg, url: SHARE_URL });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return 'cancel';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

// 하루 한 번 공유 보상. 받았으면 금화 수, 아니면 0
export function claimShareReward() {
  const d = data();
  if (d.shareDay === dayKey()) return 0;
  d.shareDay = dayKey();
  d.gold += SHARE_GOLD;
  save();
  return SHARE_GOLD;
}
export const shareRewardReady = () => data().shareDay !== dayKey();
