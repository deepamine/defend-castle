// 광고 모듈. 게임은 showRewarded, showInterstitial만 부른다.
// 지금은 가짜 광고(화면 전체 "광고" 자리, 5초)만 있다. 실제 광고 네트워크는 붙이지 않았다.
// 바꾸는 법은 README의 광고 항목: AdProvider를 구현해 setProvider로 넣는다.

import { data, save } from './save';
import { dayKey } from './meta';
import { t } from './content/texts';

// revive: 성이 무너질 때 부활, gold2: 클리어 금화 2배, hearts: 하트 가득, booster: 무료 부스터
export type RewardPlace = 'revive' | 'gold2' | 'hearts' | 'booster';

export interface AdProvider {
  name: string;
  // 보상을 다 봤으면 true
  showRewarded(place: RewardPlace): Promise<boolean>;
  showInterstitial(): Promise<void>;
}

const label = (p: RewardPlace) => t(`ads.places.${p}`);
const SEC = 5;

// 가짜 광고: #ad 요소에 화면 전체 자리표시와 초 세기
function fakeAd(title: string, reward: boolean): Promise<boolean> {
  const el = document.getElementById('ad')!;
  return new Promise((resolve) => {
    let left = SEC;
    el.innerHTML = `
      <div class="ad-box">
        <p class="ad-tag">${t('ads.tag')}</p>
        <p class="ad-title">${title}</p>
        <p class="ad-note">${t('ads.note')}</p>
        <p class="ad-count">${t('ads.seconds', { n: `<b>${left}</b>` })}</p>
        <button class="btn" disabled>${reward ? t('ads.claim') : t('common.close')}</button>
        ${reward ? `<button class="btn small ad-skip">${t('ads.skip')}</button>` : ''}
      </div>`;
    el.className = 'open';
    const count = el.querySelector('.ad-count b')!;
    const ok = el.querySelector<HTMLButtonElement>('.btn:not(.ad-skip)')!;
    const tm = window.setInterval(() => {
      left--;
      count.textContent = String(Math.max(0, left));
      if (left <= 0) {
        clearInterval(tm);
        ok.disabled = false;
      }
    }, 1000);
    const done = (v: boolean) => {
      clearInterval(tm);
      el.className = '';
      el.innerHTML = '';
      resolve(v);
    };
    ok.addEventListener('click', () => done(true));
    el.querySelector('.ad-skip')?.addEventListener('click', () => done(false));
  });
}

export const FakeProvider: AdProvider = {
  name: 'fake',
  showRewarded: (place) => fakeAd(t('ads.rewardedTitle', { place: label(place) }), true),
  showInterstitial: () => fakeAd(t('ads.interstitialTitle'), false).then(() => undefined),
};

let provider: AdProvider = FakeProvider;
export const setProvider = (p: AdProvider) => (provider = p);

// ---- 횟수 제한 ----
// 하루 보상 광고 횟수 (부활과 금화 2배는 판마다 한 번이라 따로 세지 않는다)
const DAY_CAP: Partial<Record<RewardPlace, number>> = { hearts: 3, booster: 2 };
// 전면 광고: 스테이지를 3번 끝낼 때마다, 4스테이지부터, 직전 전면 광고와 2분 이상 간격
export const INTER = { every: 3, fromStage: 4, minGapSec: 120 };

function counts() {
  const d = data(), k = dayKey();
  if (!d.ads || d.ads.day !== k) d.ads = { day: k, used: {}, finished: d.ads?.finished ?? 0, lastInter: d.ads?.lastInter ?? 0 };
  return d.ads;
}
export function rewardedLeft(place: RewardPlace) {
  const cap = DAY_CAP[place];
  return cap === undefined ? 1 : cap - (counts().used[place] ?? 0);
}
export async function showRewarded(place: RewardPlace) {
  if (rewardedLeft(place) <= 0) return false;
  const ok = await provider.showRewarded(place);
  if (ok) {
    const c = counts();
    c.used[place] = (c.used[place] ?? 0) + 1;
    save();
  }
  return ok;
}

// 스테이지 하나를 끝낼 때마다 부른다. 전면 광고를 보여 줄 차례면 보여 주고 끝날 때까지 기다린다
export async function stageFinished(n: number) {
  const c = counts();
  c.finished++;
  save();
  const due = n >= INTER.fromStage && c.finished % INTER.every === 0 && Date.now() - c.lastInter >= INTER.minGapSec * 1000;
  if (!due) return;
  c.lastInter = Date.now();
  save();
  await provider.showInterstitial();
}
