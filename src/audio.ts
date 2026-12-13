import type { Sfx } from './game';
import { t } from './content/texts';

// 효과음과 배경 박자는 모두 Web Audio로 그때그때 만든다 (음원 파일 없음)
// 소리 길: 소리들 → bus → 약한 배음 왜곡 → 저역 통과(높은 쇳소리 자르기) → master(음소거) → 압축기 → 스피커
// 808 저음은 따로 더 세게 찌그러뜨려(bassDrive) 휴대폰 스피커에서도 배음으로 들리게 한다
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let bus: GainNode | null = null;
let bassIn: GainNode | null = null;
let musicGain: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
const lastPlay: Partial<Record<string, number>> = {};
let lastVibe = 0;
const MASTER_VOL = 0.85;

try {
  muted = localStorage.getItem('muted') === '1';
} catch {
  // 저장소를 못 쓰면 기본값
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ac) master.gain.setTargetAtTime(m ? 0 : MASTER_VOL, ac.currentTime, 0.02);
  try {
    localStorage.setItem('muted', m ? '1' : '0');
  } catch {
    // 무시
  }
}

// tanh 모양 곡선: drive가 클수록 배음이 많아진다
function satCurve(drive: number) {
  const n = 1024, c = new Float32Array(n), k = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * drive) / k;
  }
  return c;
}

// 모바일 자동 재생 규칙 때문에 첫 터치 때 만든다
export function unlockAudio() {
  if (!ac) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ac.destination);
    master = ac.createGain();
    master.gain.value = muted ? 0 : MASTER_VOL;
    master.connect(comp);
    // 높은 소리를 깎는다
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3800;
    lp.Q.value = 0.5;
    lp.connect(master);
    // 전체에 아주 약한 배음
    const sat = ac.createWaveShaper();
    sat.curve = satCurve(1.4);
    sat.oversample = '2x';
    sat.connect(lp);
    bus = ac.createGain();
    bus.gain.value = 0.9;
    bus.connect(sat);
    // 808 전용: 세게 찌그러뜨린 뒤 너무 높은 배음은 다시 자른다
    const bassLp = ac.createBiquadFilter();
    bassLp.type = 'lowpass';
    bassLp.frequency.value = 1400;
    bassLp.connect(bus);
    const bassSat = ac.createWaveShaper();
    bassSat.curve = satCurve(3.2);
    bassSat.oversample = '2x';
    bassSat.connect(bassLp);
    bassIn = ac.createGain();
    bassIn.gain.value = 0.8;
    bassIn.connect(bassSat);
    musicGain = ac.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(bus);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) startMusic();
  }
  if (ac.state === 'suspended') void ac.resume();
}

function env(g: GainNode, t: number, vol: number, attack: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

interface ToneOpt {
  slide?: number; // 끝 주파수
  delay?: number;
  at?: number; // 절대 시각 (배경 박자용)
  lp?: number; // 저역 통과 필터
  attack?: number;
  detune?: number; // 같은 음을 하나 더 겹쳐 두껍게 (센트)
  out?: AudioNode;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, o: ToneOpt = {}) {
  if (!ac || !bus) return;
  const t = o.at ?? ac.currentTime + (o.delay ?? 0);
  const g = ac.createGain();
  env(g, t, vol, o.attack ?? 0.005, dur);
  let out: AudioNode = g;
  if (o.lp) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(o.lp * 0.4, t);
    f.frequency.exponentialRampToValueAtTime(o.lp, t + Math.min(0.08, dur / 2));
    f.frequency.exponentialRampToValueAtTime(o.lp * 0.5, t + dur);
    g.connect(f);
    out = f;
  }
  out.connect(o.out ?? bus);
  for (const dt of o.detune ? [-o.detune, o.detune] : [0]) {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.detune.value = dt;
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide && o.slide !== freq) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}

// 808 저음: 높은 데서 빠르게 떨어져 낮은 음으로 길게 울리는 사인파
interface SubOpt { delay?: number; at?: number; drop?: number; from?: number; out?: AudioNode }
function sub(f: number, dur: number, vol: number, o: SubOpt = {}) {
  if (!ac || !bassIn) return;
  const t = o.at ?? ac.currentTime + (o.delay ?? 0);
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(o.from ?? f * 3.2, t);
  osc.frequency.exponentialRampToValueAtTime(f, t + (o.drop ?? 0.06));
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.setTargetAtTime(vol * 0.7, t + 0.02, 0.08);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o.out ?? bassIn);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function hiss(dur: number, vol: number, filter: BiquadFilterType, f0: number, f1 = f0, q = 1, o: { at?: number; out?: AudioNode } = {}) {
  if (!ac || !bus || !noise) return;
  const t = o.at ?? ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const bq = ac.createBiquadFilter();
  bq.type = filter;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  env(g, t, vol, 0.01, dur);
  src.connect(bq).connect(g).connect(o.out ?? bus);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function vibe(p: number | number[]) {
  if (muted || !navigator.vibrate) return;
  const now = performance.now();
  if (now - lastVibe < 60) return;
  lastVibe = now;
  try {
    navigator.vibrate(p);
  } catch {
    // 지원하지 않는 브라우저
  }
}

// ---- 소리 스타일 3종 (모두 808 저음이 바탕, 위에 얹는 음색만 다르다) ----
export type Pack = 'chip' | 'toon' | 'epic';
export const PACKS: { id: Pack; name: string; desc: string }[] = [
  { id: 'chip', name: t('settings.packs.chip.name'), desc: t('settings.packs.chip.desc') },
  { id: 'toon', name: t('settings.packs.toon.name'), desc: t('settings.packs.toon.desc') },
  { id: 'epic', name: t('settings.packs.epic.name'), desc: t('settings.packs.epic.desc') },
];
let pack: Pack = 'epic';
try {
  const p = localStorage.getItem('pack');
  if (p === 'chip' || p === 'toon' || p === 'epic') pack = p;
} catch {
  // 기본값
}
export function getPack() {
  return pack;
}
export function setPack(p: Pack) {
  pack = p;
  try {
    localStorage.setItem('pack', p);
  } catch {
    // 무시
  }
  // 바꿀 때 짧게 들려준다
  play('grab');
  setTimeout(() => play('hit', 3), 120);
  setTimeout(() => play('impact', 1300), 260);
  setTimeout(() => play('card'), 480);
}

// 음 하나를 스타일에 맞게 낸다 (전부 낮고 어둡게)
function note(f: number, dur: number, vol: number, delay = 0) {
  if (pack === 'chip') tone(f / 2, dur, 'square', vol * 0.4, { delay, lp: 1100 });
  else if (pack === 'toon') tone(f / 2, dur * 1.3, 'triangle', vol * 1.1, { delay, lp: 1400 });
  else tone(f / 2, dur * 1.6, 'sawtooth', vol * 0.8, { delay, lp: 1000, attack: 0.04, detune: 9 });
}

function arp(fs: number[], step: number, dur: number, vol: number) {
  fs.forEach((f, i) => note(f, dur, vol, i * step * (pack === 'chip' ? 0.8 : pack === 'epic' ? 1.4 : 1)));
}

// 같은 소리가 한 프레임에 몰려 터지지 않게 간격을 둔다
const GAP: Partial<Record<string, number>> = { impact: 60, hit: 45, death: 50, castle: 160, zap: 80, boom: 80, throw: 40, grab: 40 };

// D 단조 음계 (콤보가 오를수록 한 칸씩 올라간다)
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const D2 = 73.42;

export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0) {
  if (!ac || muted) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? 0) < (GAP[name] ?? 0)) return;
  lastPlay[name] = now;
  const P = pack;
  switch (name) {
    case 'grab':
      sub(98, 0.16, 0.35, { drop: 0.03 });
      hiss(0.08, 0.08, 'lowpass', 700, 300);
      vibe(12);
      break;
    case 'throw': {
      const k = Math.min(1, v / 2200);
      // 낮은 바람 소리와 짧은 808
      hiss(0.28 + 0.15 * k, 0.16 + 0.24 * k, 'bandpass', 180, 650, 0.9);
      sub(65, 0.25 + 0.15 * k, 0.3 + 0.25 * k, { drop: 0.05 });
      if (P === 'chip') tone(110, 0.12, 'square', 0.04, { slide: 220, lp: 900 });
      break;
    }
    case 'impact': {
      // 떨어진 곳: 세기에 따라 길고 깊은 808
      const k = Math.max(0, Math.min(1, (v - 300) / 1300));
      sub(46 - 6 * k, 0.4 + 0.6 * k, 0.45 + 0.45 * k, { drop: 0.07 });
      hiss(0.15 + 0.15 * k, 0.12 + 0.25 * k, 'lowpass', 420, 90);
      if (P === 'toon') tone(130, 0.12, 'triangle', 0.12 + 0.1 * k, { slide: 70, lp: 800 });
      if (k > 0.45) vibe(Math.round(25 + 45 * k));
      break;
    }
    case 'hit': {
      // 콤보가 오를수록 음계를 한 칸씩 오른다 (808 음 + 어두운 음색)
      const f = D2 * Math.pow(2, SCALE[Math.min(v, SCALE.length - 1)] / 12);
      sub(f / 2, 0.38, 0.5, { drop: 0.05 });
      if (P === 'chip') tone(f, 0.12, 'square', 0.05, { lp: 1200 });
      else if (P === 'toon') tone(f, 0.16, 'triangle', 0.16, { lp: 1500 });
      else tone(f, 0.28, 'sawtooth', 0.1, { lp: 1300, attack: 0.015, detune: 10 });
      hiss(0.05, 0.06, 'bandpass', 1400, 900, 1.5);
      if (v >= 3 && v % 3 === 0) vibe([18, 30, 18, 30, 36]);
      else vibe(15);
      break;
    }
    case 'death':
      tone(120, 0.32, P === 'chip' ? 'square' : 'sawtooth', P === 'toon' ? 0.1 : 0.06, { slide: 48, lp: 700 });
      sub(55, 0.3, 0.25, { drop: 0.04 });
      break;
    case 'castle':
      // 성이 맞으면 무거운 쿵
      sub(36.7, 0.8, 0.85, { drop: 0.09, from: 150 });
      hiss(0.22, 0.2, 'lowpass', 320, 80);
      vibe(50);
      break;
    case 'boom':
      sub(32.7, 1.4, 1, { drop: 0.12, from: 180 });
      hiss(0.9, 0.45, 'lowpass', 900, 70);
      if (P === 'epic') tone(55, 0.9, 'sawtooth', 0.12, { lp: 400, slide: 40, detune: 12 });
      vibe([40, 20, 60]);
      break;
    case 'zap':
      tone(420, 0.2, 'sawtooth', 0.05, { slide: 90, lp: 1600 });
      sub(73, 0.22, 0.22, { drop: 0.03 });
      hiss(0.1, 0.05, 'bandpass', 2000, 900, 2);
      break;
    case 'card':
      arp([440, 523, 659], 0.07, 0.22, 0.12);
      sub(55, 0.35, 0.25);
      break;
    case 'wave':
      // 웨이브 시작: 깊게 떨어지는 808 두 번과 낮은 금관
      sub(36.7, 1.6, 0.95, { drop: 0.14, from: 220 });
      sub(36.7, 1.2, 0.6, { delay: 0.55, drop: 0.1, from: 160 });
      note(294, 0.5, 0.12, 0.05);
      note(220, 0.8, 0.12, 0.5);
      break;
    case 'clear':
      // 웨이브를 깸: 낮은 단조 상행과 길게 남는 808
      sub(43.65, 1.5, 0.85, { drop: 0.1, from: 200 });
      arp([294, 349, 440, 587], 0.11, 0.3, 0.12);
      break;
    case 'win':
      sub(36.7, 2.2, 0.95, { drop: 0.12, from: 220 });
      sub(55, 1.6, 0.6, { delay: 0.6, drop: 0.08 });
      arp([294, 349, 440, 587, 698], 0.14, 0.45, 0.12);
      vibe([30, 60, 30, 60, 80]);
      break;
    case 'over':
      arp([392, 349, 294, 220], 0.26, 0.5, 0.1);
      sub(29.1, 2.4, 0.95, { delay: 0.8, drop: 0.2, from: 120 });
      vibe([120, 80, 200]);
      break;
    case 'convert':
      // 낮은 종소리 (아군 합류)
      [262, 392, 523].forEach((f, i) =>
        tone(f, 1.2 - i * 0.2, P === 'chip' ? 'square' : 'sine', (P === 'chip' ? 0.04 : 0.1) / (i + 1), { delay: i * 0.03, lp: 1800 }),
      );
      sub(65.4, 0.7, 0.35, { drop: 0.05 });
      vibe([10, 40, 10]);
      break;
  }
}

// ---- 배경 박자: 느리고 어두운 808 ----
// 70 BPM, 16칸 x 2마디. 저음 808, 드문 킥과 낮은 스네어, 아주 작은 하이햇, 낮은 드론
let musicOn = false;
let timer = 0;
let step = 0;
let nextT = 0;
const BPM = 70;
const STEP = 60 / BPM / 4;
// 저음 808 음 (반음, D1 기준). null은 쉼
const BASS: (number | null)[] = [
  0, null, null, null, null, null, 3, null, null, null, 0, null, null, null, null, null,
  -2, null, null, null, null, null, 1, null, null, null, -2, null, null, 5, null, null,
];
const SNARE = [8, 24];
const HAT = [4, 12, 20, 28, 30];
const D1 = 36.71;

function schedule() {
  if (!ac || !musicGain) return;
  while (nextT < ac.currentTime + 0.15) {
    const s = step % 32, at = nextT;
    if (!muted && !document.hidden) {
      const b = BASS[s];
      if (b !== null) {
        // 다음 음까지 길게 울린다
        let len = 1;
        while (len < 16 && BASS[(s + len) % 32] === null) len++;
        sub(D1 * Math.pow(2, b / 12), Math.min(len, 10) * STEP, 0.55, { at, drop: 0.06, out: bassIn! });
      }
      if (SNARE.includes(s)) {
        hiss(0.28, 0.16, 'bandpass', 900, 500, 0.9, { at, out: musicGain });
        tone(180, 0.12, 'triangle', 0.12, { at, slide: 120, out: musicGain });
      }
      if (HAT.includes(s)) hiss(0.04, 0.035, 'bandpass', 3200, 3000, 2, { at, out: musicGain });
      if (s === 0) tone(D1 * 4, STEP * 30, 'sawtooth', 0.035, { at, lp: 380, attack: 1.2, detune: 14, out: musicGain });
      if (s === 16) tone(D1 * 4 * Math.pow(2, 3 / 12), STEP * 14, 'sawtooth', 0.03, { at, lp: 340, attack: 1, detune: 14, out: musicGain });
    }
    nextT += STEP;
    step++;
  }
}

function startMusic() {
  if (!ac || !musicGain || timer) return;
  musicGain.gain.setTargetAtTime(0.7, ac.currentTime, 0.3);
  step = 0;
  nextT = ac.currentTime + 0.1;
  timer = window.setInterval(schedule, 40);
}

// 판 안에서만 배경 박자를 켠다
export function setMusic(on: boolean) {
  musicOn = on;
  if (!ac || !musicGain) return;
  if (on) startMusic();
  else if (timer) {
    window.clearInterval(timer);
    timer = 0;
    musicGain.gain.setTargetAtTime(0, ac.currentTime, 0.15);
  }
}
