import type { Sfx } from './game';

// 효과음은 모두 Web Audio로 그때그때 만든다 (음원 파일 없음)
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
const lastPlay: Partial<Record<string, number>> = {};
let lastVibe = 0;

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
  if (master && ac) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.02);
  try {
    localStorage.setItem('muted', m ? '1' : '0');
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
    const comp = ac.createDynamicsCompressor();
    comp.connect(ac.destination);
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(comp);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') void ac.resume();
}

function env(g: GainNode, t: number, vol: number, attack: number, dur: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo = freq, delay = 0) {
  if (!ac || !master) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo !== freq) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, vol, 0.005, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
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

// 같은 소리가 한 프레임에 몰려 터지지 않게 간격을 둔다
const GAP: Partial<Record<string, number>> = { impact: 50, hit: 35, death: 40, castle: 150, zap: 80, boom: 60 };

export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0) {
  if (!ac || muted) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? 0) < (GAP[name] ?? 0)) return;
  lastPlay[name] = now;
  switch (name) {
    case 'grab':
      tone(500, 0.06, 'square', 0.08, 760);
      vibe(12);
      break;
    case 'throw': {
      const k = Math.min(1, v / 2200);
      hiss(0.22 + 0.1 * k, 0.15 + 0.35 * k, 'bandpass', 500, 2400, 1.2);
      break;
    }
    case 'impact': {
      const k = Math.max(0, Math.min(1, (v - 300) / 1300));
      tone(150, 0.16 + 0.1 * k, 'sine', 0.2 + 0.5 * k, 42);
      hiss(0.08 + 0.08 * k, 0.1 + 0.3 * k, 'lowpass', 700);
      if (k > 0.45) vibe(Math.round(25 + 45 * k));
      break;
    }
    case 'hit': {
      // 콤보가 오를수록 음이 반음씩 올라간다
      const f = 392 * Math.pow(2, Math.min(v, 18) / 12);
      tone(f, 0.12, 'triangle', 0.22);
      tone(f * 2, 0.06, 'square', 0.05);
      hiss(0.04, 0.12, 'highpass', 2000);
      if (v >= 3 && v % 3 === 0) vibe([18, 30, 18, 30, 36]);
      else vibe(15);
      break;
    }
    case 'death':
      tone(330, 0.18, 'sawtooth', 0.06, 110);
      break;
    case 'castle':
      tone(95, 0.16, 'square', 0.12, 55);
      hiss(0.12, 0.15, 'lowpass', 400);
      vibe(50);
      break;
    case 'boom':
      tone(90, 0.4, 'sine', 0.5, 30);
      hiss(0.45, 0.45, 'lowpass', 1200, 200);
      vibe([40, 20, 60]);
      break;
    case 'zap':
      tone(1400, 0.15, 'sawtooth', 0.07, 300);
      hiss(0.15, 0.12, 'highpass', 3000);
      break;
    case 'card':
      [660, 880, 1320].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, f, i * 0.06));
      break;
    case 'wave':
      tone(330, 0.2, 'sawtooth', 0.08);
      tone(440, 0.35, 'sawtooth', 0.08, 440, 0.18);
      break;
    case 'clear':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, f, i * 0.09));
      break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, f, i * 0.12));
      vibe([30, 60, 30, 60, 80]);
      break;
    case 'over':
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.08, f * 0.97, i * 0.22));
      vibe([120, 80, 200]);
      break;
    case 'convert':
      // 맑은 종소리: 배음 몇 개를 길게 울린다
      [1047, 1568, 2093, 3136].forEach((f, i) => tone(f, 1.1 - i * 0.15, 'sine', 0.16 / (i + 1), f, i * 0.03));
      tone(523, 0.9, 'triangle', 0.08);
      vibe([10, 40, 10]);
      break;
  }
}
