// 결과 이미지(캔버스 → PNG)와 공유. Web Share API로 이미지 파일을 보내고, 안 되면 글과 링크, 그것도 안 되면 링크 복사.
// 공유하면 하루 한 번 부품 30.

import { drawSceneAt } from './render';
import { KR, HEAD, posterTitle } from './art';
import { data, save } from './save';
import { dayKey } from './meta';
import { t } from './content/texts';

export const SHARE_URL = 'https://deepamine.github.io/defend-castle/';
export const SHARE_GOLD = 30;

export interface ShareInfo { title: string; sub: string; stars: number | null; score: number; combo: number; chapter: number }

const W = 720, H = 900;

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = on ? '#efe6d0' : 'rgba(38,48,42,0.5)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#26302a';
  ctx.stroke();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color = '#efe6d0') {
  ctx.font = `400 ${size}px ${HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 8);
  ctx.strokeStyle = '#26302a';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

export function resultImage(info: ShareInfo) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  // 막의 배경 그림과 파란집
  drawSceneAt(ctx, info.chapter, W, H, 700, 1.25);
  // 위쪽 먹 띠 (흐린 그라디언트 대신 평면 판)
  ctx.fillStyle = 'rgba(38,48,42,0.82)';
  ctx.fillRect(0, 0, W, 226);
  // 글
  posterTitle(ctx, t('game.name'), W / 2, 66, 84, W - 160);
  ctx.font = `700 20px ${KR}`;
  ctx.fillStyle = '#efe6d0';
  ctx.textAlign = 'center';
  ctx.fillText(t('title.artSub'), W / 2, 98);
  text(ctx, info.title, W / 2, 150, 52);
  if (info.sub) text(ctx, info.sub, W / 2, 196, 28);
  if (info.stars !== null) for (let i = 0; i < 3; i++) star(ctx, W / 2 + (i - 1) * 104, i === 1 ? 262 : 278, i === 1 ? 50 : 42, i < info.stars);
  // 기록 판
  ctx.fillStyle = '#26302a';
  ctx.fillRect(78, 748, W - 140, 120);
  ctx.fillStyle = '#efe6d0';
  ctx.strokeStyle = '#26302a';
  ctx.lineWidth = 4;
  ctx.fillRect(70, 740, W - 140, 120);
  ctx.strokeRect(70, 740, W - 140, 120);
  ctx.fillStyle = '#26302a';
  ctx.fillRect(W / 2 - 1.5, 756, 3, 88);
  ctx.font = `700 30px ${KR}`;
  ctx.fillStyle = '#5b5a4c';
  ctx.textAlign = 'center';
  ctx.fillText(t('share.image.score'), W / 2 - 150, 775);
  ctx.fillText(t('share.image.maxCombo'), W / 2 + 150, 775);
  ctx.font = `400 50px ${HEAD}`;
  ctx.fillStyle = '#26302a';
  ctx.fillText(String(info.score), W / 2 - 150, 825);
  ctx.fillText(String(info.combo), W / 2 + 150, 825);
  ctx.font = `600 22px ${KR}`;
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
    const file = blob && new File([blob], 'namsan-result.png', { type: 'image/png' });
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

// 하루 한 번 공유 보상. 받았으면 부품 수, 아니면 0
export function claimShareReward() {
  const d = data();
  if (d.shareDay === dayKey()) return 0;
  d.shareDay = dayKey();
  d.gold += SHARE_GOLD;
  save();
  return SHARE_GOLD;
}
export const shareRewardReady = () => data().shareDay !== dayKey();
