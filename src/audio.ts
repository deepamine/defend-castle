import type { Sfx } from './game';
import { t } from './content/texts';

// 효과음은 모두 Web Audio로 그때그때 만든다 (음원 파일 없음)
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let drive: WaveShaperNode | null = null;
let muted = false;
export const separateFeedback = import.meta.env.DEV && new URLSearchParams(location.search).get('feedback') === '1';
const synth = import.meta.env.DEV && new URLSearchParams(location.search).get('synth') === '1';
let vibration = true;
export function vibrationEnabled() { return vibration; }
export function setVibration(on: boolean) {
  vibration = on;
  try { localStorage.setItem('vibration', on ? '1' : '0'); } catch { /* 이번 실행에만 적용 */ }
}
const lastPlay: Partial<Record<string, number>> = {};
let lastVibe = 0;

try {
  muted = localStorage.getItem('muted') === '1';
  if (separateFeedback) vibration = (localStorage.getItem('vibration') ?? (muted ? '0' : '1')) === '1';
} catch {
  // 저장소를 못 쓰면 기본값
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02);
  try {
    localStorage.setItem('muted', m ? '1' : '0');
    if (separateFeedback) setVibration(vibration);
  } catch {
    // 무시
  }
}

// 모바일 자동 재생 규칙 때문에 첫 터치 때 만든다
export function unlockAudio() {
  if (!ac) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    // 어둡게: 전체를 살짝 찌그러뜨려 배음을 만들고(작은 폰 스피커에서도 저음이 들리게) 4.2kHz 위는 깎는다
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ac.destination);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.Q.value = 0.5;
    lp.connect(comp);
    const sat = ac.createWaveShaper();
    sat.curve = shape(1.6);
    sat.oversample = '2x';
    sat.connect(lp);
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(sat);
    // 808 저음 전용으로 더 세게 찌그러뜨리는 길
    drive = ac.createWaveShaper();
    drive.curve = shape(3.5);
    drive.oversample = '4x';
    drive.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') void ac.resume();
}

// tanh 모양 포화 곡선. k가 클수록 많이 찌그러진다
function shape(k: number) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}

function env(g: GainNode, t: number, vol: number, attack: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

interface ToneOpt {
  slide?: number; // 끝 주파수
  delay?: number;
  lp?: number; // 저역 통과 필터 (금관 느낌)
  attack?: number;
  detune?: number; // 같은 음을 하나 더 겹쳐 두껍게 (센트)
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, o: ToneOpt = {}) {
  if (!ac || !master) return;
  const t = ac.currentTime + (o.delay ?? 0);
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
  out.connect(master);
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

// 808 저음: 높은 음에서 낮은 음으로 빠르게 떨어지는 사인파와 긴 꼬리. drive를 지나며 배음이 생긴다
function sub808(f0: number, f1: number, decay: number, vol: number, delay = 0) {
  if (!ac || !drive) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + 0.07);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.setTargetAtTime(vol * 0.55, t + 0.01, 0.06);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  osc.connect(g).connect(drive);
  osc.start(t);
  osc.stop(t + decay + 0.02);
}

function hiss(dur: number, vol: number, filter: BiquadFilterType, f0: number, f1 = f0, q = 1) {
  if (!ac || !master || !noise) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const bq = ac.createBiquadFilter();
  bq.type = filter;
  bq.Q.value = q;
  bq.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) bq.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  env(g, t, vol, 0.01, dur);
  src.connect(bq).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

function vibe(p: number | number[]) {
  if (!navigator.vibrate) return;
  const now = performance.now();
  if (now - lastVibe < 60) return;
  lastVibe = now;
  try {
    navigator.vibrate(p);
  } catch {
    // 지원하지 않는 브라우저
  }
}

// ---- 소리 스타일 3종 ----
export type Pack = 'chip' | 'toon' | 'epic';
export const PACKS: { id: Pack; name: string; desc: string }[] = [
  { id: 'chip', name: t('settings.packs.chip.name'), desc: t('settings.packs.chip.desc') },
  { id: 'toon', name: t('settings.packs.toon.name'), desc: t('settings.packs.toon.desc') },
  { id: 'epic', name: t('settings.packs.epic.name'), desc: t('settings.packs.epic.desc') },
];
let pack: Pack = 'chip';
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

// 음 하나를 스타일에 맞게 낸다
function note(f: number, dur: number, vol: number, delay = 0) {
  if (pack === 'chip') tone(f, dur, 'square', vol * 0.55, { delay, lp: 1800 });
  else if (pack === 'toon') tone(f * 1.25, dur * 1.2, 'sine', vol * 1.2, { delay, slide: f * 1.25 * 1.06 });
  else tone(f / 2, dur * 1.6, 'sawtooth', vol * 0.9, { delay, lp: 1800, attack: 0.04, detune: 8 });
}

function arp(fs: number[], step: number, dur: number, vol: number) {
  fs.forEach((f, i) => note(f, dur, vol, i * step * (pack === 'chip' ? 0.7 : pack === 'epic' ? 1.4 : 1)));
}

// 같은 소리가 한 프레임에 몰려 터지지 않게 간격을 둔다
const GAP: Partial<Record<string, number>> = { impact: 50, hit: 35, death: 40, castle: 150, zap: 80, boom: 60 };

export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0) {
  const sound = ac && !muted;
  const vibrate = separateFeedback ? vibration : sound;
  if (!sound && !vibrate) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? 0) < (GAP[name] ?? 0)) return;
  lastPlay[name] = now;
  if (vibrate) {
    switch (name) {
      case 'grab': vibe(12); break;
      case 'impact': {
        const k = Math.min(1, (v - 300) / 1300);
        if (k > 0.45) vibe(Math.round(25 + 45 * k));
        break;
      }
      case 'hit': vibe(v >= 3 && v % 3 === 0 ? [18, 30, 18, 30, 36] : 15); break;
      case 'castle': vibe(50); break;
      case 'boom': vibe([40, 20, 60]); break;
      case 'win': vibe([30, 60, 30, 60, 80]); break;
      case 'over': vibe([120, 80, 200]); break;
      case 'convert': vibe([10, 40, 10]); break;
    }
  }
  if (!sound) return;
  if (synth) {
    switch (name) {
      case 'grab':
        return hiss(0.07, 0.32, 'bandpass', 1650, 650);
      case 'throw':
        return hiss(0.15, 0.3, 'bandpass', 350, 850 + 2300 * Math.min(1, v / 2200));
      case 'impact':
        hiss(0.16, 0.45, 'lowpass', 850, 150);
        if (v > 1100) tone(90, 0.22, 'sine', 0.28, { slide: 42 });
        return;
    }
  }
  const P = pack;
  switch (name) {
    case 'grab':
      if (P === 'chip') tone(110, 0.06, 'square', 0.06, { slide: 165, lp: 1600 });
      else if (P === 'toon') tone(150, 0.12, 'sine', 0.22, { slide: 240 });
      else tone(55, 0.15, 'sawtooth', 0.12, { lp: 600, slide: 80 });
      break;
    case 'throw': {
      // 낮은 바람 소리와 짧은 808
      const k = Math.min(1, v / 2200);
      hiss(0.25 + 0.15 * k, 0.12 + 0.25 * k, 'bandpass', 220, 700, 0.9);
      sub808(110, 49, 0.35 + 0.2 * k, 0.25 + 0.2 * k);
      if (P === 'chip') tone(110, 0.12, 'square', 0.04 + 0.03 * k, { slide: 330, lp: 1400 });
      break;
    }
    case 'impact': {
      // 땅에 떨어진 쿵: 세기에 따라 808 꼬리가 길어진다
      const k = Math.max(0, Math.min(1, (v - 300) / 1300));
      sub808(120 - 30 * k, 41, 0.45 + 0.5 * k, 0.4 + 0.45 * k);
      hiss(0.12 + 0.12 * k, 0.1 + 0.2 * k, 'lowpass', 600, 120);
      if (P === 'chip') tone(110, 0.1, 'square', 0.05 + 0.05 * k, { slide: 30, lp: 1200 });
      else if (P === 'toon') tone(90, 0.2, 'sine', 0.15 + 0.15 * k, { slide: 140, delay: 0.06 });
      break;
    }
    case 'hit': {
      // 콤보가 오를수록 808 음이 반음씩 올라간다 (G1부터)
      const f = 49 * Math.pow(2, Math.min(v, 12) / 12);
      sub808(f * 2.4, f, 0.4, 0.45);
      if (P === 'chip') tone(f * 4, 0.06, 'square', 0.04, { lp: 1500 });
      else if (P === 'toon') tone(f * 4, 0.1, 'sine', 0.14, { slide: f * 5 });
      else tone(f * 2, 0.22, 'sawtooth', 0.1, { lp: 1200, attack: 0.02, detune: 10 });
      hiss(0.04, 0.06, 'bandpass', 1800, 1200, 1.5);
      break;
    }
    case 'death':
      if (P === 'chip') tone(220, 0.15, 'square', 0.04, { slide: 55, lp: 1400 });
      else if (P === 'toon') tone(300, 0.1, 'sine', 0.14, { slide: 180 });
      else tone(80, 0.3, 'sawtooth', 0.07, { slide: 40, lp: 600 });
      break;
    case 'castle':
      // 성이 맞으면 깊고 긴 808과 낮은 돌 부서지는 소리
      sub808(90, 33, 0.9, 0.6);
      hiss(0.2, 0.16, 'lowpass', 350, 90);
      if (P === 'chip') tone(55, 0.14, 'square', 0.06, { slide: 33, lp: 800 });
      break;
    case 'boom':
      sub808(130, 30, 1.2, 0.75);
      hiss(0.6, 0.4, 'lowpass', 700, 80);
      if (P === 'toon') tone(70, 0.35, 'sine', 0.25, { slide: 140 });
      break;
    case 'zap':
      tone(P === 'toon' ? 330 : 220, 0.18, P === 'toon' ? 'triangle' : 'sawtooth', 0.08, { slide: 70, lp: 1600 });
      sub808(80, 45, 0.3, 0.25);
      hiss(0.1, 0.06, 'bandpass', 1500, 600, 1);
      break;
    case 'card':
      arp([165, 220, 330], 0.08, 0.25, 0.13);
      break;
    case 'wave':
      // 웨이브 시작: 808 두 번 (쿵, 쿵)과 낮은 단조음
      sub808(100, 41, 0.7, 0.55);
      sub808(100, 37, 1.0, 0.6, 0.38);
      note(98, 0.5, 0.1, 0.38);
      break;
    case 'clear':
      sub808(110, 49, 0.9, 0.5);
      arp([131, 156, 196, 262], 0.12, 0.35, 0.12);
      break;
    case 'win':
      sub808(110, 41, 1.4, 0.6);
      arp([131, 156, 196, 262, 311], 0.16, 0.5, 0.12);
      break;
    case 'over':
      sub808(80, 30, 1.6, 0.6);
      arp([196, 165, 131, 98], 0.28, 0.6, 0.11);
      break;
    case 'convert':
      // 낮은 종소리 (스타일마다 음색만 바꾼다)
      [262, 392, 523, 784].forEach((f, i) =>
        tone(P === 'epic' ? f / 2 : f, 1.1 - i * 0.15, P === 'chip' ? 'square' : 'sine', (P === 'chip' ? 0.04 : 0.14) / (i + 1), { delay: i * 0.03, lp: 2000 }),
      );
      sub808(90, 49, 0.6, 0.3);
      break;
  }
}
