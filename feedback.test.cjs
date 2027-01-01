const test = require('node:test')
const assert = require('node:assert/strict')

function load(dev, search, values, vibrate, window) {
  const mod = {}
  const bundle = require('esbuild').buildSync({
    entryPoints: ['src/audio.ts'], platform: 'node', bundle: true, write: false,
    define: { 'import.meta.env.DEV': String(dev) },
  })
  const storage = { getItem: k => values[k], setItem: (k,v) => values[k] = v }
  new Function('module','location','localStorage','navigator','performance','window',bundle.outputFiles[0].text)(
    mod, {search}, storage, {vibrate}, {now:()=>1000}, window)
  return mod.exports
}

test('진동 분리는 개발용 주소에서만 허용', () => {
  assert.equal(load(false,'?feedback=1',{}).separateFeedback, false)
  assert.equal(load(true,'',{}).separateFeedback, false)
})

test('음소거 상태에서도 진동을 따로 저장하고 재생', () => {
  const values = {muted:'1'}
  const pulses = []
  const open = () => load(true,'?feedback=1',values,p=>pulses.push(p))
  const a = open()
  assert.equal(a.vibrationEnabled(),false)
  a.setVibration(true)
  const b = open()
  assert.equal(b.isMuted(),true)
  b.play('grab')
  b.setVibration(false)
  open().play('grab')
  assert.deepEqual(pulses,[12])
  assert.equal(open().vibrationEnabled(),false)
  assert.doesNotThrow(()=>load(true,'?feedback=1',{vibration:'1'}).play('grab'))
})

test('소리만 끈 뒤 다시 열어도 진동은 유지', () => {
  const values = {}
  load(true,'?feedback=1',values).setMuted(true)
  assert.equal(load(true,'?feedback=1',values).vibrationEnabled(),true)
})

function listen(dev, search, name, speed = 0, muted = false) {
  const starts = []
  const param = () => ({setValueAtTime(){}, exponentialRampToValueAtTime(){}, setTargetAtTime(){}})
  const node = () => ({
    threshold:{}, ratio:{}, Q:{}, detune:{}, frequency:param(), gain:param(),
    connect(next){ return next }, start(){ starts.push(this.type) }, stop(){}
  })
  class AudioContext {
    currentTime = 0
    createDynamicsCompressor = node
    createWaveShaper = node
    createGain = node
    createBiquadFilter = node
    createOscillator = node
    createBufferSource = () => ({...node(), type:'noise'})
    createBuffer(){ return {getChannelData:()=>[]} }
  }
  const audio = load(dev, search, {}, undefined, {AudioContext})
  audio.unlockAudio()
  audio.setMuted(muted)
  audio.play(name, speed)
  return starts
}

test('개발용 합성은 잡기와 던지기에 잡음, 강한 낙하에만 정현파 추가', () => {
  for (const name of ['grab','throw','impact']) {
    assert.deepEqual(listen(true,'?synth=1',name,800), ['noise'])
    for (const query of ['?synth=1','?feedback=1&synth=1']) {
      assert.deepEqual(listen(true,query,name,1400,true), [])
    }
  }
  assert.deepEqual(listen(true,'?feedback=1&synth=1','impact',1400), ['noise','sine'])
})

test('기본 주소와 배포 빌드에서는 기존 잡기 발진기 유지', () => {
  assert.deepEqual(listen(true,'','grab'), ['square'])
  assert.deepEqual(listen(false,'?synth=1','grab'), ['square'])
})
