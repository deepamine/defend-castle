const test = require('node:test')
const assert = require('node:assert/strict')

function load(dev, search, values, vibrate) {
  const mod = {}
  const bundle = require('esbuild').buildSync({
    entryPoints: ['src/audio.ts'], platform: 'node', bundle: true, write: false,
    define: { 'import.meta.env.DEV': String(dev) },
  })
  const storage = { getItem: k => values[k], setItem: (k,v) => values[k] = v }
  new Function('module','location','localStorage','navigator','performance',bundle.outputFiles[0].text)(
    mod, {search}, storage, {vibrate}, {now:()=>1000})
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
