// 글꼴 후보 비교 페이지 (art/fonts.html). 게임과 같은 carve()로 돌 글자를 그려 본다
import { carve, place, seed, GOLD, BONE, TOXF } from '../src/art';
import songMyung from './fonts/SongMyung-ko.woff2';
import hahmlet from './fonts/Hahmlet-ko.woff2'; // 예전 게임 글꼴 (2026-12-15 에 검은고딕 + IBM Plex Sans KR 로 바뀜)
import bwPicture from './fonts/BlackAndWhitePicture-ko.woff2';
import gowun from './fonts/GowunBatang-Bold-ko.woff2';
import './fonts.css';

const faces: [string, string, string][] = [
  ['Song Myung', songMyung, '400'],
  ['Hahmlet', hahmlet, '500 800'],
  ['Black And White Picture', bwPicture, '400'],
  ['Gowun Batang', gowun, '700'],
];
const css = faces.map(([f, u, w]) => `@font-face{font-family:'${f}';src:url(${u}) format('woff2');font-weight:${w};font-display:swap}`).join('');
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);

interface Cand { id: string; name: string; note: string; title: string; titleW: string; text: string; textW: string; pick?: boolean }
const CANDS: Cand[] = [
  { id: 'now', name: '지금: Black Han Sans', note: '굵고 둥근 모바일 게임 글꼴. 테두리와 그림자를 두껍게 둘러 만화 느낌이 강하다.', title: "'Black Han Sans'", titleW: '400', text: "'Black Han Sans'", textW: '400' },
  { id: 'a', name: 'A. 함렛 하나로', note: 'Hahmlet (hyper-type). 끌로 판 듯한 각진 세리프. 굵기 500~800을 쓸 수 있어 HUD 숫자도 또렷하다. 제목은 800, HUD는 700.', title: "'Hahmlet'", titleW: '800', text: "'Hahmlet'", textW: '700', pick: true },
  { id: 'b', name: 'B. 송명 제목 + 함렛 HUD', note: 'Song Myung (JIKJI SOFT). 옛 목판 인쇄 같은 명조. 제목에 오래된 느낌이 나지만 굵기가 하나뿐이라 HUD는 함렛을 쓴다.', title: "'Song Myung'", titleW: '400', text: "'Hahmlet'", textW: '600' },
  { id: 'c', name: 'C. 흑백사진 제목 + 고운바탕 HUD', note: 'Black And White Picture (AsiaSoft). 잉크가 번진 거친 글자. 가장 음산하지만 작은 크기에서는 읽기 어렵다. HUD는 Gowun Batang Bold.', title: "'Black And White Picture'", titleW: '400', text: "'Gowun Batang'", textW: '700' },
];
const fb = ", 'Apple SD Gothic Neo', 'Noto Sans KR', serif";

const cols = document.getElementById('cols')!;
cols.innerHTML = CANDS.map(
  (c) => `
  <section class="col ${c.pick ? 'pick' : ''}" style="--title:${c.title}${fb};--tw:${c.titleW};--text:${c.text}${fb};--xw:${c.textW}">
    <h2>${c.name}${c.pick ? ' <span class="badge">게임에 적용</span>' : ''}</h2>
    <p class="note">${c.note}</p>
    <div class="scene">
      <canvas data-c="${c.id}" width="10" height="10"></canvas>
      <div class="hud">
        <div class="hp"><span>성</span><div class="bar"><i></i></div><b>100</b></div>
        <div class="stats"><span>스테이지 <b>1</b></span><span>웨이브 <b>1/2</b></span><span>점수 <b>1250</b></span><span>💰 <b>35</b></span></div>
        <div class="goals"><span class="ok">⭐ 체력 60%↑</span><span>⭐ 콤보 3/3</span></div>
      </div>
      <div class="btns"><button class="btn">시작하기</button><button class="btn small">⚙️ 소리 설정</button></div>
    </div>
    <p class="body">다가오는 적을 손가락으로 집어 높이 던지고 떨어뜨려 성을 지키세요. 던진 적으로 다른 적을 쓰러뜨리면 콤보!</p>
    <p class="tiny">11px 작은 글: 성벽 보강 최대 체력 +20 · 금화 120 · 3/5단계</p>
  </section>`,
).join('');

async function draw() {
  await Promise.all(
    CANDS.flatMap((c) => [document.fonts.load(`${c.titleW} 40px ${c.title}`, '성지키기웨이브콤보'), document.fonts.load(`${c.textW} 16px ${c.text}`, '스테이지')]),
  ).catch(() => 0);
  const S = Math.min(2, window.devicePixelRatio || 1);
  for (const c of CANDS) {
    const cv = cols.querySelector<HTMLCanvasElement>(`canvas[data-c="${c.id}"]`)!;
    const W = 360, H = 250;
    cv.width = W * S;
    cv.height = H * S;
    cv.style.width = `${W}px`;
    const g = cv.getContext('2d')!;
    g.scale(S, S);
    const f = (px: number) => `${c.titleW} ${px}px ${c.title}${fb}`;
    seed(24);
    const kr = carve('성지키기', { font: f(50), size: 50, S, track: 10, fill: ['#fff0c4', '#f2a046', '#9a4a16'], hi: '#fff8e0', dk: '#1a0d06', bevel: 2.2, chip: 6 });
    place(g, kr, W / 2, 52, { glow: '#f2a046', gb: 18, px: S });
    seed(31);
    const wv = carve('웨이브 1/2', { font: f(40), size: 40, S, fill: BONE, bevel: 2, drips: 0.15, dripCol: '#7a2a1a', moss: 0.3 });
    place(g, wv, W / 2, 130, { glow: '#f2a046', gb: 10, px: S });
    seed(32);
    const cb = carve('3 콤보!', { font: f(32), size: 32, S, fill: TOXF, hi: '#ffffff', dk: '#0a1205', bevel: 2, jit: 0.04 });
    place(g, cb, W * 0.3, 200, { glow: '#b8f53c', gb: 14, px: S });
    seed(33);
    const st = carve('스테이지 1', { font: f(30), size: 30, S: S, fill: GOLD, bevel: 2, chip: 5, moss: 0.25 });
    place(g, st, W * 0.7, 202, { px: S });
  }
}
void draw();
