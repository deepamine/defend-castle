import type { Sfx } from './game';
import { t } from './content/texts';

// 효과음과 배경 박자는 모두 Web Audio로 그때그때 만든다 (음원 파일 없음)
// 소리 길: 효과음 → bus → fxVol(효과음 크기) → 약한 배음 왜곡 → 저역 통과(높은 쇳소리 자르기) → master(전체 크기, 음소거) → 압축기 → 스피커
//          배경 → musicGain(켜고 끄기) → musicVol(배경음 크기) → 저역 통과 → master (배경은 왜곡하지 않는다)
// 808 저음은 따로 더 세게 찌그러뜨려(bassDrive) 휴대폰 스피커에서도 배음으로 들리게 한다
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let bus: GainNode | null = null;
let bassIn: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicVol: GainNode | null = null;
let fxVol: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
const lastPlay: Partial<Record<string, number>> = {};
let lastVibe = 0;
const MASTER_VOL = 0.55; // 차분하게 낮춘 전체 볼륨

// ---- 믹서: 전체, 배경음, 효과음 크기 (0..1, 설정 창에서 바꾸고 저장한다) ----
export type VolKey = 'master' | 'music' | 'fx';
const vols: Record<VolKey, number> = { master: 0.8, music: 0.7, fx: 0.8 };
try {
  const v = JSON.parse(localStorage.getItem('vol') || '{}') as Partial<Record<VolKey, number>>;
  for (const k of Object.keys(vols) as VolKey[]) if (typeof v[k] === 'number') vols[k] = Math.max(0, Math.min(1, v[k]!));
} catch {
  // 기본값
}
export const getVol = (k: VolKey) => vols[k];
const masterLevel = () => (muted ? 0 : MASTER_VOL * vols.master);
export function setVol(k: VolKey, v: number) {
  vols[k] = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem('vol', JSON.stringify(vols));
  } catch {
    // 무시
  }
  if (!ac) return;
  const node = k === 'master' ? master : k === 'music' ? musicVol : fxVol;
  node?.gain.setTargetAtTime(k === 'master' ? masterLevel() : vols[k], ac.currentTime, 0.03);
}

// 진동은 소리와 따로 끈다 (설정 창). 소리를 꺼도 진동은 진동 칸 설정대로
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
  if (master && ac) master.gain.setTargetAtTime(masterLevel(), ac.currentTime, 0.02);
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
    master.gain.value = masterLevel();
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
    fxVol = ac.createGain();
    fxVol.gain.value = vols.fx;
    fxVol.connect(sat);
    bus = ac.createGain();
    bus.gain.value = 0.9;
    bus.connect(fxVol);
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
    musicVol = ac.createGain();
    musicVol.gain.value = vols.music;
    musicVol.connect(lp);
    musicGain = ac.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(musicVol);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) startMusic();
    // 화면을 떠나면 소리를 멈춘다 (휴대폰 배터리, 다른 앱 소리)
    document.addEventListener('visibilitychange', () => {
      if (!ac) return;
      if (document.hidden) ac.suspend().catch(() => {});
      else ac.resume().catch(() => {}); // 터치 없이 막히면 다음 터치에서 다시 켠다 (아래)
    });
  }
  // 터치마다 확인한다: iOS 는 전화, 시리, 앱 전환 뒤 'interrupted' 로 멈추고, 첫 터치가 손가락을 대는 순간이면 막히기도 한다
  if (ac.state !== 'running' && ac.state !== 'closed') {
    ac.resume().catch(() => {});
    // iOS Safari 는 터치 안에서 소리를 하나 내야 확실히 풀린다 (들리지 않는 한 샘플)
    const b = ac.createBufferSource();
    b.buffer = ac.createBuffer(1, 1, ac.sampleRate);
    b.connect(ac.destination);
    b.start(0);
  }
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
  if (vibeOff || typeof navigator === 'undefined' || !navigator.vibrate) return;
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
const GAP: Partial<Record<string, number>> = { impact: 220, hit: 140, death: 260, castle: 700, zap: 320, boom: 400, throw: 160, grab: 120, card: 300, convert: 500, wave: 1200, robot: 300, shot: 160 };
const recent: number[] = [];
const MAX_AT_ONCE = 3;

// D 단조 음계 (콤보가 오를수록 한 칸씩 올라간다)
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
const D2 = 73.42;

// tag: 기체 종류(robot, impact), 일꾼 무기(shot). 같은 종류끼리만 간격을 둔다
export function play(name: Sfx | 'clear' | 'over' | 'win', v = 0, tag = '') {
  if (!ac || muted) return;
  const now = performance.now();
  const key = tag ? `${name}:${tag}` : name;
  if (now - (lastPlay[key] ?? 0) < (GAP[name] ?? 0)) return;
  // 결과 화면 소리는 늘 낸다. 판 안 소리는 겹치는 수를 줄인다
  const big = name === 'clear' || name === 'win' || name === 'over' || (name === 'boom' && v === 1) || (name === 'wave' && v === 1);
  while (recent.length && now - recent[0] > 250) recent.shift();
  if (!big && recent.length >= MAX_AT_ONCE) return;
  // 일꾼이 쏘는 소리는 자주 나므로 한 자리를 늘 비워 둔다
  if (name === 'shot' && recent.length >= MAX_AT_ONCE - 1) return;
  recent.push(now);
  lastPlay[key] = now;
  if (name === 'wave' && v === 1) bossOn = true;
  if (name === 'boom' && v === 1) bossOn = false;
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
      // 장갑 기체는 한 번 더 둔하게 쿵
      if (tag === 'heavy') tone(62, 0.24, 'sine', 0.1, { slide: 42, delay: 0.015 });
      break;
    }
    case 'robot':
      robotSound(tag);
      break;
    case 'shot':
      shotSound(tag);
      break;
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


// ---- 기체가 나타날 때 종류마다 다른 짧은 소리. 작고 낮게, 높은 쇳소리 없이 ----
function robotSound(tag: string) {
  if (!ac) return;
  const t0 = ac.currentTime;
  switch (tag) {
    case 'basic': // 둔한 철컥
      tone(170, 0.09, 'triangle', 0.045, { slide: 115, lp: 900 });
      hiss(0.05, 0.022, 'lowpass', 520, 260);
      break;
    case 'balloon': // 드론 날개 윙
      tone(132, 0.5, 'sawtooth', 0.016, { slide: 150, lp: 650, attack: 0.12, detune: 14 });
      break;
    case 'heavy': // 무거운 쿵
      tone(72, 0.26, 'sine', 0.11, { slide: 46 });
      hiss(0.14, 0.04, 'lowpass', 260, 90);
      break;
    case 'giant': // 크레인 삐걱 (808 은 wave v=1 쪽)
      tone(96, 0.9, 'sawtooth', 0.026, { slide: 124, lp: 480, attack: 0.25, detune: 16 });
      for (let i = 0; i < 3; i++) tone(240 - i * 20, 0.05, 'triangle', 0.02, { delay: 0.25 + i * 0.22, lp: 900 });
      break;
    case 'crab': // 물에서 나와 다다닥
      hiss(0.25, 0.03, 'lowpass', 900, 300);
      for (let i = 0; i < 5; i++) hiss(0.025, 0.022, 'bandpass', 1300 + Math.random() * 300, 1100, 3, { at: t0 + 0.1 + i * 0.05 + Math.random() * 0.015 });
      break;
    case 'shield': // 방패 챙
      tone(392, 0.32, 'triangle', 0.028, { lp: 1500 });
      tone(588, 0.26, 'sine', 0.012, { delay: 0.01 });
      break;
    case 'shieldBreak': // 방패를 놓칠 때 낮게 챙그랑
      tone(330, 0.4, 'triangle', 0.04, { slide: 250, lp: 1400 });
      hiss(0.12, 0.03, 'bandpass', 1500, 800, 2);
      break;
    case 'bomber': // 똑딱똑딱
      for (let i = 0; i < 3; i++) tone(880, 0.03, 'sine', 0.018, { delay: i * 0.24 });
      break;
    case 'bomberPop': // 터지기 직전 퐁
      tone(300, 0.08, 'sine', 0.06, { slide: 80 });
      hiss(0.06, 0.03, 'bandpass', 900, 500, 1.5);
      break;
    case 'hook': // 갈고리 긁는 소리
      hiss(0.35, 0.028, 'bandpass', 1100, 700, 4);
      tone(210, 0.3, 'sawtooth', 0.01, { slide: 180, lp: 850 });
      break;
    case 'smoke': // 연기 치익
      hiss(0.6, 0.022, 'bandpass', 2000, 1400, 0.7);
      break;
  }
}

// ---- 옥상 일꾼 무기 소리 ----
function shotSound(tag: string) {
  switch (tag) {
    case 'archer': // 못총 틱
      tone(600, 0.025, 'square', 0.012, { lp: 1400 });
      hiss(0.02, 0.01, 'bandpass', 1900, 1900, 2);
      break;
    case 'crossbow': // 작살 텅
      tone(150, 0.12, 'sine', 0.06, { slide: 90 });
      hiss(0.08, 0.025, 'lowpass', 700, 300);
      break;
    case 'wizard': // 용접 지직
      tone(220, 0.14, 'sawtooth', 0.016, { lp: 1300, detune: 25 });
      hiss(0.1, 0.014, 'bandpass', 2400, 1800, 3);
      break;
    case 'pyro': // 토치 화르륵
      hiss(0.35, 0.04, 'bandpass', 300, 900, 0.7);
      break;
    case 'frost': // 거품 쉬익
      hiss(0.3, 0.022, 'bandpass', 1800, 1200, 0.5);
      break;
  }
}

// ---- 배경: 바닷가 소리(파도, 바람, 멀리 갈매기) 위에 느리고 따뜻한 반복 ----
// 막마다 조와 악기가 다르다. 1막 골목 저녁: D장조 마림바, 2막 공원 언덕 오후: F장조 뜯는 소리(칼림바), 3막 남산 부두 노을: C장조 종소리(비브라폰)
// 저음은 마디 첫 박에 낮은 사인파 한 번. 멜로디는 한 마디에 서너 음만 (바쁘지 않게). 보스가 나오면 박마다 낮은 맥박이 더해진다
type Inst = 'marimba' | 'pluck' | 'bell';
interface Act { bpm: number; root: number; prog: number[]; inst: Inst; gulls: number; horn: boolean }
const ACTS: Act[] = [
  { bpm: 70, root: 293.66, prog: [0, -3, 5, 7], inst: 'marimba', gulls: 0.5, horn: false },
  { bpm: 76, root: 349.23, prog: [0, 5, -3, 7], inst: 'pluck', gulls: 0.7, horn: false },
  { bpm: 64, root: 261.63, prog: [-3, 5, 0, 7], inst: 'bell', gulls: 1, horn: true },
];
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
// 8마디 동안의 멜로디 자리 (8분음표 8칸 중 소리 나는 칸과 음계 칸). 8마디마다 되풀이
const PHRASES: [number, number][][] = [
  [[0, 2], [3, 4], [6, 3]],
  [[0, 4], [4, 5], [5, 4]],
  [[0, 0], [2, 2], [4, 3], [7, 2]],
  [[0, 3], [6, 1]],
  [[0, 2], [3, 4], [6, 5]],
  [[0, 6], [2, 5], [4, 4]],
  [[0, 4], [3, 3], [5, 2], [6, 1]],
  [[0, 0], [5, 2]],
];
let musicOn = false;
let timer = 0;
let act = 0;
let bossOn = false;
let nextStep = 0;
let step = 0;
let nextGull = 0;
let nextHorn = 0;
let ambient: { stop: () => void } | null = null;

export function setMusicAct(n: number) {
  act = Math.max(0, Math.min(ACTS.length - 1, n));
}

const semi = (f: number, s: number) => f * Math.pow(2, s / 12);

function inst(kind: Inst, f: number, at: number, vol: number) {
  if (!musicGain) return;
  const out = musicGain;
  if (kind === 'marimba') {
    tone(f, 0.7, 'sine', vol, { at, attack: 0.004, out });
    tone(f * 4, 0.07, 'sine', vol * 0.18, { at, attack: 0.002, out }); // 나무 두드리는 첫 소리
  } else if (kind === 'pluck') {
    tone(f, 0.9, 'triangle', vol * 0.8, { at, attack: 0.004, lp: 1500, out });
    tone(f * 2, 0.25, 'sine', vol * 0.15, { at, attack: 0.003, out });
  } else {
    tone(f, 1.8, 'sine', vol, { at, attack: 0.01, out });
    tone(f * 2, 0.9, 'sine', vol * 0.2, { at, attack: 0.01, out });
  }
}

function gull(at: number) {
  if (!musicGain) return;
  const n = 2 + Math.floor(Math.random() * 2), f = 1350 + Math.random() * 250;
  for (let i = 0; i < n; i++) tone(f, 0.22, 'triangle', 0.009, { at: at + i * 0.3, slide: f * 0.72, lp: 2400, attack: 0.04, out: musicGain });
}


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

// 120ms마다 0.4초 앞까지 음을 미리 잡아 둔다
function schedule() {
  if (!ac || !musicGain) return;
  const t = ac.currentTime;
  if (muted || document.hidden) return;
  if (nextStep < t) nextStep = t + 0.05; // 멈췄다 돌아오면 밀린 음을 몰아 치지 않는다
  const A = ACTS[act];
  const dt = 60 / A.bpm / 2;
  while (nextStep < t + 0.4) {
    const s = step % 8, bar = Math.floor(step / 8) % 8;
    const chord = A.prog[Math.floor(bar / 2) % A.prog.length];
    const at = nextStep;
    if (s === 0) {
      // 따뜻한 저음: 화음 뿌리음을 두 옥타브 아래로
      const b = semi(A.root / 4, chord);
      tone(b, dt * 7.5, 'sine', 0.15, { at, attack: 0.06, out: musicGain });
      tone(b * 2, dt * 6, 'triangle', 0.02, { at: at + 0.02, attack: 0.3, lp: 320, out: musicGain });
      // 아주 작은 화음 깔개 (3음, 5음)
      tone(semi(A.root / 2, chord + 4), dt * 7, 'sine', 0.012, { at, attack: 0.8, out: musicGain });
      tone(semi(A.root / 2, chord + 7), dt * 7, 'sine', 0.01, { at, attack: 0.9, out: musicGain });
    }
    if (s === 4) tone(semi(A.root / 4, chord + 7), dt * 3, 'sine', 0.06, { at, attack: 0.05, out: musicGain });
    for (const [pos, deg] of PHRASES[bar]) {
      if (pos !== s) continue;
      const iv = PENTA[deg % PENTA.length];
      inst(A.inst, semi(A.root, iv), at, 0.045);
    }
    // 보스: 박마다 낮은 맥박
    if (bossOn && s % 2 === 0) {
      tone(48, 0.28, 'sine', s === 0 ? 0.12 : 0.08, { at, slide: 40, attack: 0.01, out: musicGain });
    }
    step++;
    nextStep += dt;
  }
  if (t + 0.2 > nextGull) {
    gull(nextGull);
    nextGull += (9 + Math.random() * 14) / A.gulls;
  }
  if (A.horn && t + 0.2 > nextHorn) {
    horn(0.022, 3.2, nextHorn, musicGain);
    nextHorn += 30 + Math.random() * 20;
  }
}

function startMusic() {
  if (!ac || !musicGain || timer) return;
  musicGain.gain.setTargetAtTime(0.6, ac.currentTime, 1.2);
  const stops = [
    loopNoise('lowpass', 480, 0.6, 0.075, 1 / 8, 0.85), // 파도
    loopNoise('bandpass', 1300, 0.6, 0.012, 1 / 9, 0.9), // 부서지는 물거품
    loopNoise('bandpass', 750, 0.7, 0.018, 1 / 13, 0.7), // 바람
  ].filter(Boolean) as (() => void)[];
  ambient = { stop: () => stops.forEach((f) => f()) };
  step = 0;
  nextStep = ac.currentTime + 0.6;
  nextGull = ac.currentTime + 4;
  nextHorn = ac.currentTime + 12;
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
    bossOn = false;
    musicGain.gain.setTargetAtTime(0, ac.currentTime, 0.4);
    const amb = ambient;
    ambient = null;
    setTimeout(() => amb?.stop(), 1500);
  }
}
