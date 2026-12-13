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
const MASTER_VOL = 0.55; // 차분하게 낮춘 전체 볼륨

// 진동은 소리와 따로 끌 수 있다 (설정 창)
let vibeOff = false;
try {
  muted = localStorage.getItem('muted') === '1';
  vibeOff = localStorage.getItem('vibe') === '0';
} catch {
  // 저장소를 못 쓰면 기본값
}

export const isVibeOn = () => !vibeOff;
export function setVibe(on: boolean) {
  vibeOff = !on;
  try {
    localStorage.setItem('vibe', on ? '1' : '0');
  } catch {
    // 무시
  }
}
// 세게 떨어질 때 같은 짧은 손맛 진동 (지원하는 기기에서만)
export const buzz = (ms: number) => vibe(ms);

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
  if (muted || vibeOff || typeof navigator === 'undefined' || !navigator.vibrate) return;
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
  setTimeout(() => play('hit', 3), 160);
  setTimeout(() => play('impact', 1300), 420);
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

// 차분하게: 같은 소리는 간격을 두고(연타 억제), 0.25초 안에는 소리를 세 개까지만 낸다.
// 808 쿵은 큰 낙하(impact 세기 900 이상)와 보스(boom, wave 의 v=1)에만 쓴다
const GAP: Partial<Record<string, number>> = { impact: 220, hit: 140, death: 260, castle: 700, zap: 320, boom: 400, throw: 160, grab: 120, card: 300, convert: 500, wave: 1200 };
const recent: number[] = [];
const MAX_AT_ONCE = 3;

// D 단조 음계 (콤보가 오를수록 한 칸씩 올라간다)
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const D2 = 73.42;

export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0) {
  if (!ac || muted) return;
  const now = performance.now();
  if (now - (lastPlay[name] ?? 0) < (GAP[name] ?? 0)) return;
  // 결과 화면 소리는 늘 낸다. 판 안 소리는 겹치는 수를 줄인다
  const big = name === 'clear' || name === 'win' || name === 'over' || (name === 'boom' && v === 1) || (name === 'wave' && v === 1);
  while (recent.length && now - recent[0] > 250) recent.shift();
  if (!big && recent.length >= MAX_AT_ONCE) return;
  recent.push(now);
  lastPlay[name] = now;
  const P = pack;
  switch (name) {
    case 'grab':
      tone(110, 0.09, 'sine', 0.07, { slide: 90 });
      hiss(0.06, 0.03, 'lowpass', 600, 300);
      vibe(10);
      break;
    case 'throw': {
      // 낮은 바람 소리만
      const k = Math.min(1, v / 2200);
      hiss(0.3 + 0.15 * k, 0.05 + 0.08 * k, 'bandpass', 200, 600, 0.8);
      break;
    }
    case 'impact': {
      const k = Math.max(0, Math.min(1, (v - 300) / 1300));
      if (v >= 900) {
        // 큰 낙하: 깊은 808
        sub(46 - 6 * k, 0.5 + 0.5 * k, 0.32 + 0.3 * k, { drop: 0.07 });
        if (k > 0.5) vibe(Math.round(20 + 35 * k));
      } else {
        tone(95, 0.16, 'sine', 0.08 + 0.06 * k, { slide: 60 });
      }
      hiss(0.12 + 0.1 * k, 0.04 + 0.08 * k, 'lowpass', 380, 90);
      break;
    }
    case 'hit': {
      // 콤보가 오를수록 음계를 한 칸씩 오른다 (작고 둥근 음)
      const f = D2 * Math.pow(2, SCALE[Math.min(v, SCALE.length - 1)] / 12);
      if (P === 'chip') tone(f, 0.1, 'square', 0.025, { lp: 1000 });
      else tone(f, 0.22, 'triangle', 0.07, { lp: 1200, attack: 0.01 });
      tone(f / 2, 0.14, 'sine', 0.08);
      vibe(12);
      break;
    }
    case 'death':
      tone(130, 0.28, 'triangle', 0.04, { slide: 60, lp: 600 });
      break;
    case 'castle':
      // 대문을 두드리는 둔한 소리
      tone(70, 0.3, 'sine', 0.12, { slide: 50 });
      hiss(0.15, 0.05, 'lowpass', 260, 80);
      vibe(30);
      break;
    case 'boom':
      if (v === 1) {
        // 보스가 쓰러질 때
        sub(32.7, 1.6, 0.8, { drop: 0.12, from: 180 });
        hiss(1, 0.25, 'lowpass', 700, 60);
        vibe([40, 20, 60]);
      } else {
        hiss(0.6, 0.16, 'lowpass', 600, 70);
        tone(60, 0.4, 'sine', 0.12, { slide: 40 });
        vibe(25);
      }
      break;
    case 'zap':
      tone(330, 0.16, 'triangle', 0.025, { slide: 120, lp: 1200 });
      hiss(0.08, 0.02, 'bandpass', 1800, 900, 2);
      break;
    case 'card':
      arp([440, 523, 659], 0.09, 0.3, 0.06);
      break;
    case 'wave':
      if (v === 1) {
        // 보스 등장: 깊게 떨어지는 808 한 번과 낮은 금관
        sub(36.7, 1.8, 0.7, { drop: 0.14, from: 200 });
        note(220, 1.2, 0.07, 0.2);
      } else {
        // 웨이브 시작: 멀리서 우는 낮은 뱃고동 한 번
        horn(0.06, 1.6);
      }
      break;
    case 'clear':
      arp([294, 349, 440, 587], 0.14, 0.4, 0.06);
      break;
    case 'win':
      sub(36.7, 1.8, 0.45, { drop: 0.12, from: 180 });
      arp([294, 349, 440, 587, 698], 0.16, 0.5, 0.06);
      vibe([30, 60, 30]);
      break;
    case 'over':
      arp([392, 349, 294, 220], 0.3, 0.6, 0.05);
      vibe([80, 60, 120]);
      break;
    case 'convert':
      // 낮은 종소리 (일꾼 합류)
      [262, 392].forEach((f, i) => tone(f, 1.1 - i * 0.2, P === 'chip' ? 'square' : 'sine', (P === 'chip' ? 0.02 : 0.05) / (i + 1), { delay: i * 0.05, lp: 1600 }));
      vibe([10, 40, 10]);
      break;
  }
}

// 멀리서 우는 뱃고동: 낮은 톱니파 둘을 겹쳐 아주 천천히 올렸다 내린다
function horn(vol: number, dur: number, at?: number, out?: AudioNode) {
  tone(98, dur, 'sawtooth', vol, { at, lp: 300, attack: dur * 0.35, detune: 7, out });
  tone(98 * 1.5, dur * 0.9, 'sawtooth', vol * 0.4, { at, lp: 260, attack: dur * 0.4, detune: 7, out });
}

// ---- 배경: 바다와 바람, 멀리 배 소리 위에 느린 저음 ----
// 바다: 낮게 거른 잡음이 7~9초마다 밀려왔다 빠진다. 바람: 가운데 소리만 남긴 잡음이 아주 작게 흔들린다.
// 저음: 8초마다 D, A, B♭ 중 하나를 사인파로 천천히 깐다. 뱃고동은 25~45초마다 한 번
let musicOn = false;
let timer = 0;
let nextBass = 0;
let nextHorn = 0;
let bassStep = 0;
let ambient: { stop: () => void } | null = null;
const BASS_NOTES = [36.71, 55, 46.25, 36.71, 41.2, 55];

function loopNoise(filter: BiquadFilterType, f: number, q: number, vol: number, lfoHz: number, depth: number) {
  if (!ac || !musicGain || !noise) return null;
  const src = ac.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const bq = ac.createBiquadFilter();
  bq.type = filter;
  bq.frequency.value = f;
  bq.Q.value = q;
  const g = ac.createGain();
  g.gain.value = vol;
  const lfo = ac.createOscillator();
  lfo.frequency.value = lfoHz;
  const lg = ac.createGain();
  lg.gain.value = vol * depth;
  lfo.connect(lg).connect(g.gain);
  src.connect(bq).connect(g).connect(musicGain);
  src.start();
  lfo.start();
  return () => {
    src.stop();
    lfo.stop();
  };
}

function schedule() {
  if (!ac || !musicGain) return;
  const t = ac.currentTime;
  if (muted || document.hidden) return;
  if (t + 0.2 > nextBass) {
    const f = BASS_NOTES[bassStep++ % BASS_NOTES.length];
    tone(f, 7.5, 'sine', 0.16, { at: nextBass, attack: 1.8, out: musicGain });
    tone(f * 2, 7, 'triangle', 0.025, { at: nextBass + 0.3, attack: 2.2, lp: 300, out: musicGain });
    nextBass += 8;
  }
  if (t + 0.2 > nextHorn) {
    horn(0.03, 3.2, nextHorn, musicGain);
    nextHorn += 25 + Math.random() * 20;
  }
}

function startMusic() {
  if (!ac || !musicGain || timer) return;
  musicGain.gain.setTargetAtTime(0.6, ac.currentTime, 1.2);
  const stops = [
    loopNoise('lowpass', 420, 0.6, 0.09, 1 / 8, 0.8), // 바다
    loopNoise('bandpass', 750, 0.7, 0.025, 1 / 13, 0.7), // 바람
  ].filter(Boolean) as (() => void)[];
  ambient = { stop: () => stops.forEach((f) => f()) };
  nextBass = ac.currentTime + 1;
  nextHorn = ac.currentTime + 6;
  timer = window.setInterval(schedule, 120);
}

// 판 안에서만 배경을 켠다
export function setMusic(on: boolean) {
  musicOn = on;
  if (!ac || !musicGain) return;
  if (on) startMusic();
  else if (timer) {
    window.clearInterval(timer);
    timer = 0;
    musicGain.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    const amb = ambient;
    ambient = null;
    setTimeout(() => amb?.stop(), 1500);
  }
}
