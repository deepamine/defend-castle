// node touch-matrix.cjs [--extra] [--random] [--trace]
const mod = {}
const bundle = require('esbuild').buildSync({
  stdin: {
    contents: ['game', 'stages', 'save'].map(name => "export * from './src/" + name + "'").join(';'),
    resolveDir: __dirname,
  },
  platform: 'node', bundle: true, write: false,
})
new Function('module', bundle.outputFiles[0].text)(mod)
const { Game, STAGES, data } = mod.exports
let tick = 0
Object.defineProperty(performance, 'now', { value: () => tick * 1000 / 120 })
data().ups = { cap: 1, bow: 1, magic: 2, gun: 2 }
const groups = new Map()
const seeded = process.argv.includes('--random')
const seed = 20261230
let state = seed
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const jitter = range => seeded ? (random() * 2 - 1) * range : 0

function run(stage, kind, width, height, error, gap, duration, mode) {
  const trialSeed = state
  const g = new Game()
  g.startStage(STAGES[stage - 1], { rand: () => 0.2 })
  g.spawnT = 100
  g.rand = () => 0.8
  g.nextId = 3
  for (const x of [372, 285, 315, 135, 115, 75]) {
    g.spawn(x === 372 ? kind : 'basic')
    const e = g.enemies.at(-1)
    e.x = x + jitter(x === 372 ? 20 : 45)
    e.speed *= 1 + jitter(0.25)
  }
  const initial = seeded ? g.enemies.map(e => ({ id: e.id, x: e.x, speed: e.speed })) : undefined
  const target = g.enemies[0]
  const scale = Math.min(width / 450, height / 800)
  const sky = height / scale - 800
  let peak = Infinity, returned = false, switched = false, returnY = null
  const path = [], inputs = []
  function wait(ms) {
    for (let i = 0; i < Math.round(ms * 0.12); i++) {
      tick++
      g.step()
      const y = g.center(target).y + sky
      if (target.state !== 'dead') peak = Math.min(peak, y)
      if (!returned && peak < 0 && target.rag && y > sky + 510) {
        returned = true
        returnY = Math.round(y)
      }
    }
  }
  wait(125)
  for (let j = 0; j < 6; j++) {
    const offset = seeded ? jitter(error) : [0, 1, -1, 0.6, -0.6, 0.5][j] * error
    const x = 366 + offset / scale
    const y = (j === 0 ? 662 : mode === 'same' ? 490 : [0, 490, 310, 140, 85, 65][j]) + jitter(12) / scale
    const pause = gap + jitter(60)
    if (seeded) inputs.push([x, y, pause].map(Math.round))
    const c = g.center(target)
    g.pointerDown(1, x, y, true, -sky, scale)
    const selected = g.grabs.get(1)?.e
    if (selected && selected !== target) switched = true
    for (let k = 1; k <= 4; k++) {
      wait(duration / 4)
      g.pointerMove(1, x + 3 * k / 4, Math.max(6 - sky, y - 75 * k / 4))
    }
    wait(65)
    g.pointerUp(1)
    wait(pause)
    path.push([selected?.id ?? 0, Math.round(c.x - x), Math.round(c.y - y), Math.round(g.center(target).y + sky)])
  }
  wait(3000)
  const screen = width + 'x' + height
  if (process.argv.includes('--trace')) console.log(JSON.stringify({...(seeded ? {seed,trialSeed,initial,inputs} : {}),stage, kind, screen, error, gap, duration, mode, peak:Math.round(peak), returned, returnY, switched, path}))
  for (const key of ['all', 'stage'+stage, kind, screen, 'error'+error, 'gap'+gap, 'duration'+duration, mode]) {
    if (!groups.has(key)) groups.set(key, { trials:0, outside:0, returned:0, switched:0 })
    const row = groups.get(key)
    row.trials++
    row.outside += peak < 0
    row.returned += returned
    row.switched += switched
  }
}

const extra = process.argv.includes('--extra')
const screens = extra ? [[320, 568], [360, 800], [430, 932]] : [[390, 693], [390, 844], [375, 667]]
for (const stage of [4, 6])
  for (const kind of ['basic', 'balloon'])
    for (const [w, h] of screens)
      for (const error of [12, 30, 48])
        for (const gap of [180, 270, 430])
          for (const duration of [90, 270])
            for (const mode of ['same', 'up']) run(stage, kind, w, h, error, gap, duration, mode)
if (!process.argv.includes('--trace')) console.table(Object.fromEntries(groups))
const total = groups.get('all')
if (total.trials !== 432 || total.returned < 425 || total.switched) process.exitCode = 1
