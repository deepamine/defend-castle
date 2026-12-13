import type { Sfx } from './game';
import { t } from './content/texts';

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
  if (pack === 'chip') tone(f, dur, 'square', vol * 0.55, { delay });
  else if (pack === 'toon') tone(f * 1.25, dur * 1.2, 'sine', vol * 1.2, { delay, slide: f * 1.25 * 1.06 });
  else tone(f / 2, dur * 1.6, 'sawtooth', vol * 0.9, { delay, lp: 1800, attack: 0.04, detune: 8 });
}

function arp(fs: number[], step: number, dur: number, vol: number) {
  fs.forEach((f, i) => note(f, dur, vol, i * step * (pack === 'chip' ? 0.7 : pack === 'epic' ? 1.4 : 1)));
}

// 같은 소리가 한 프레임에 몰려 터지지 않게 간격을 둔다
const GAP: Partial<Record<string, number>> = { impact: 50, hit: 35, death: 40, castle: 150, zap: 80, boom: 60 };

export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0) {
  if (!ac || muted) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? 0) < (GAP[name] ?? 0)) return;
  lastPlay[name] = now;
  const P = pack;
  switch (name) {
    case 'grab':
      if (P === 'chip') tone(440, 0.05, 'square', 0.07, { slide: 880 });
      else if (P === 'toon') tone(300, 0.12, 'sine', 0.2, { slide: 700 });
      else tone(110, 0.15, 'sawtooth', 0.12, { lp: 900, slide: 160 });
      vibe(12);
      break;
    case 'throw': {
      const k = Math.min(1, v / 2200);
      if (P === 'chip') tone(300, 0.15, 'square', 0.06 + 0.06 * k, { slide: 1400 });
      else if (P === 'toon') tone(500, 0.25, 'triangle', 0.15 + 0.1 * k, { slide: 1800 });
      else hiss(0.3 + 0.15 * k, 0.2 + 0.35 * k, 'bandpass', 300, 1400, 0.8);
      if (P !== 'epic') hiss(0.2, 0.08 + 0.15 * k, 'bandpass', 700, 2600, 1.2);
      break;
    }
    case 'impact': {
      const k = Math.max(0, Math.min(1, (v - 300) / 1300));
      if (P === 'chip') {
        tone(220, 0.12 + 0.08 * k, 'square', 0.08 + 0.1 * k, { slide: 40 });
        hiss(0.08 + 0.06 * k, 0.12 + 0.2 * k, 'highpass', 800);
      } else if (P === 'toon') {
        // 띠용: 낮게 떨어졌다가 튀어 오르는 음
        tone(180, 0.09, 'sine', 0.3 + 0.3 * k, { slide: 90 });
        tone(140, 0.22, 'sine', 0.2 + 0.2 * k, { slide: 420, delay: 0.07 });
      } else {
        tone(70, 0.35 + 0.25 * k, 'sine', 0.35 + 0.5 * k, { slide: 26 });
        hiss(0.25 + 0.2 * k, 0.2 + 0.4 * k, 'lowpass', 500, 120);
      }
      if (k > 0.45) vibe(Math.round(25 + 45 * k));
      break;
    }
    case 'hit': {
      // 콤보가 오를수록 반음씩 올라간다
      const f = 392 * Math.pow(2, Math.min(v, 18) / 12);
      if (P === 'chip') {
        tone(f, 0.08, 'square', 0.08);
        tone(f * 1.5, 0.06, 'square', 0.05, { delay: 0.04 });
      } else if (P === 'toon') {
        tone(f, 0.1, 'sine', 0.3, { slide: f * 1.6 });
        hiss(0.03, 0.08, 'highpass', 3000);
      } else {
        tone(f / 2, 0.22, 'sawtooth', 0.16, { lp: 2200, attack: 0.02, detune: 10 });
        tone(60, 0.2, 'sine', 0.25, { slide: 35 });
      }
      if (v >= 3 && v % 3 === 0) vibe([18, 30, 18, 30, 36]);
      else vibe(15);
      break;
    }
    case 'death':
      if (P === 'chip') tone(600, 0.15, 'square', 0.05, { slide: 100 });
      else if (P === 'toon') tone(900, 0.07, 'sine', 0.18, { slide: 1500 });
      else tone(160, 0.3, 'sawtooth', 0.07, { slide: 70, lp: 900 });
      break;
    case 'castle':
      if (P === 'chip') tone(110, 0.14, 'square', 0.1, { slide: 55 });
      else if (P === 'toon') tone(260, 0.18, 'triangle', 0.2, { slide: 130 });
      else tone(55, 0.3, 'sawtooth', 0.2, { lp: 500, slide: 40 });
      hiss(0.12, 0.12, 'lowpass', 400);
      vibe(50);
      break;
    case 'boom':
      if (P === 'chip') {
        hiss(0.4, 0.4, 'lowpass', 3000, 300);
        tone(120, 0.3, 'square', 0.1, { slide: 30 });
      } else if (P === 'toon') {
        tone(90, 0.35, 'sine', 0.45, { slide: 300 });
        hiss(0.25, 0.25, 'bandpass', 600, 2000);
      } else {
        tone(50, 0.7, 'sine', 0.6, { slide: 22 });
        hiss(0.7, 0.5, 'lowpass', 1000, 100);
      }
      vibe([40, 20, 60]);
      break;
    case 'zap':
      if (P === 'toon') tone(1200, 0.18, 'triangle', 0.12, { slide: 2400 });
      else tone(P === 'chip' ? 1600 : 800, 0.15, 'sawtooth', 0.07, { slide: 200, lp: P === 'epic' ? 2500 : undefined });
      hiss(0.12, 0.1, 'highpass', 3000);
      break;
    case 'card':
      arp([660, 880, 1320], 0.06, 0.18, 0.14);
      break;
    case 'wave':
      if (P === 'epic') {
        // 금관 팡파르
        note(392, 0.25, 0.14);
        note(523, 0.5, 0.16, 0.22);
        tone(65, 0.6, 'sine', 0.3, { slide: 55 });
      } else {
        note(330, 0.15, 0.12);
        note(440, 0.3, 0.12, 0.15);
      }
      break;
    case 'clear':
      arp([523, 659, 784, 1047], 0.09, 0.22, 0.14);
      break;
    case 'win':
      arp([523, 659, 784, 1047, 1319], 0.12, 0.35, 0.14);
      vibe([30, 60, 30, 60, 80]);
      break;
    case 'over':
      arp([392, 330, 262, 196], 0.22, 0.4, 0.12);
      vibe([120, 80, 200]);
      break;
    case 'convert':
      // 맑은 종소리 (스타일마다 음색만 바꾼다)
      [1047, 1568, 2093, 3136].forEach((f, i) =>
        tone(P === 'epic' ? f / 2 : f, 1.1 - i * 0.15, P === 'chip' ? 'square' : 'sine', (P === 'chip' ? 0.05 : 0.16) / (i + 1), { delay: i * 0.03 }),
      );
      if (P === 'epic') tone(131, 1.0, 'sawtooth', 0.1, { lp: 1200, attack: 0.05, detune: 8 });
      vibe([10, 40, 10]);
      break;
  }
}
