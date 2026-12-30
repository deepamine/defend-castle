// node touch-matrix.cjs [--extra] [--random] [--pair] [--reach=0|12|24] [--regrab=recent|distance] [--trace]
const mod = {}
const bundle = require('esbuild').buildSync({
  stdin: {
    contents: ['game', 'stages', 'save', 'physics'].map(name => "export * from './src/" + name + "'").join(';'),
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
const fair = {clear:0, ambiguous:0, empty:0, wrong:0, missed:0, neighbor:0, returned:0}
const seeded = process.argv.includes('--random')
const extraReach = Number(process.argv.find(arg => arg.startsWith('--reach='))?.split('=')[1] ?? new Game().extraReach)
if (![0, 12, 24].includes(extraReach)) throw Error('허용값은 0, 12, 24입니다.')
const regrab = process.argv.find(arg => arg.startsWith('--regrab='))?.split('=')[1] ?? new Game().regrab
if (!['recent', 'distance'].includes(regrab)) throw Error('recent 또는 distance를 선택하세요.')
const seed = 20261230
let state = seed
function random() {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0
  return state / 4294967296
}
const jitter = range => seeded ? (random() * 2 - 1) * range : 0

// 입력 처리 전에 화면의 몸통 중심과 그리기 순서로 독립 판정한다.
function firstAim(g, x, y, scale) {
  const candidates = g.enemies.flatMap((e, order) => {
    if (e.held || e.state === 'dead' || e.kind === 'giant') return []
    // 이 배치의 일반 적과 풍선 적은 같은 걷기 주기를 쓴다.
    const bob = e.state === 'walk' ? -Math.abs(Math.cos(e.walkT * 9)) * 1.5 : 0
    const c = e.rag ? g.center(e) : { x:e.x, y:690 - 29 * e.s + bob }
    const dx = c.x - x, dy = c.y - y
    return [{ id:e.id, order, dx, dy, distance:Math.hypot(dx,dy)*scale,
      covered:Math.abs(dx) <= 12 * e.s && Math.abs(dy) <= 25 * e.s }]
  }).sort((a,b) => a.distance - b.distance || b.order - a.order)
  const [first, second] = candidates
  const covered = candidates.filter(c => c.covered)
  const ambiguous = covered.length > 1 || (second && second.distance - first.distance <= 4)
  const verdict = !first || first.distance > 32 ? 'empty' : ambiguous ? 'ambiguous' : 'clear'
  return { verdict, nearest:first?.id, front:covered.sort((a,b)=>b.order-a.order)[0]?.id, candidates }
}

// 두 적이 함께 떠 있을 때, 목표 바로 아래를 눌러도 더 최근의 옆 적이 우선하는지 확인한다.
// 주 시험의 난수 상태를 공유하지 않도록 별도 실행한다.
const size = process.argv.find(arg => arg.startsWith('--screen='))?.slice(9)
if (size !== undefined && !/^[1-9]\d*x[1-9]\d*$/.test(size)) throw Error('--screen=320x568')
const screenSize = size?.split('x').map(Number)
if (process.argv.includes('--pair')) {
  const [width, height] = screenSize ?? [390, 800]
  const scale = Math.min(width / 450, height / 800)
  const g = new Game()
  g.extraReach = extraReach
  g.regrab = regrab
  g.startStage(STAGES[3], { rand: () => 0.8 })
  const counts = { target:0, neighbor:0, missed:0 }
  for (let i = 0; i < 864; i++) {
    g.enemies.length = 0
    g.time = 1
    const distance = 40 + 90 * random()
    const x = 225 + (random() < 0.5 ? -distance : distance)
    for (const position of [225, x]) {
      g.spawn('basic')
      const e = g.enemies.at(-1)
      e.rag = new mod.exports.Ragdoll(position, 329, e.s)
      e.state = 'rag'
      e.thrown = true
      e.lastLift = position === 225 ? 0.6 : 0.8
    }
    g.pointerDown(1, 225, 420, true, size ? 800 - height / scale : 0, scale)
    const selected = g.grabs.get(1)?.e
    counts[!selected ? 'missed' : selected === g.enemies[0] ? 'target' : 'neighbor']++
    g.pointerCancel(1)
  }
  console.log({ seed, regrab, extraReach, ...counts })
  process.exit(0)
}

function run(stage, kind, width, height, error, gap, duration, mode) {
  const trialSeed = state
  const g = new Game()
  g.extraReach = extraReach
  g.regrab = regrab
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
  let aim, missed, intended, firstId, outside = false, fairReturn = false, neighbor = false
  function wait(ms) {
    for (let i = 0; i < Math.round(ms * 0.12); i++) {
      tick++
      g.step()
      if (intended) {
        const cy = g.center(intended).y
        if (intended.state !== 'dead' && cy < -sky) outside = true
        if (outside && intended.rag && cy > 510) fairReturn = true
      }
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
    if (!j) {
      aim = firstAim(g, x, y, scale)
      fair[aim.verdict]++
      if (aim.verdict === 'clear') intended = g.enemies.find(e => e.id === aim.nearest)
    }
    g.pointerDown(1, x, y, true, -sky, scale)
    const selected = g.grabs.get(1)?.e
    if (!j && intended) {
      firstId = selected?.id
      if (!selected) fair.missed++
      else if (selected !== intended) fair.wrong++
    }
    if (j && intended && firstId === intended.id && selected && selected !== intended) neighbor = true
    if (selected && selected !== target) switched = true
    if (j && !selected && !missed && peak >= 0) {
      missed = { j, dx:c.x-x, dy:c.y-y, y:c.y, age:g.time-target.lastLift, state:target.state, scale }
    }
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
  if (neighbor) fair.neighbor++
  if (intended && firstId === intended.id && fairReturn) fair.returned++
  const screen = width + 'x' + height
  if (process.argv.includes('--trace')) console.log(JSON.stringify({...(seeded ? {seed,trialSeed,initial,inputs,aim,missed,fairReturn,neighbor,extraReach,regrab} : {}),stage, kind, screen, error, gap, duration, mode, peak:Math.round(peak), returned, returnY, switched, path}))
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
const screens = size ? [screenSize] : extra ? [[320, 568], [360, 800], [430, 932]] : [[390, 693], [390, 844], [375, 667]]
for (const stage of [4, 6])
  for (const kind of ['basic', 'balloon'])
    for (const [w, h] of screens)
      for (const error of [12, 30, 48])
        for (const gap of [180, 270, 430])
          for (const duration of [90, 270])
            for (const mode of ['same', 'up']) run(stage, kind, w, h, error, gap, duration, mode)
if (!process.argv.includes('--trace')) console.table(Object.fromEntries(groups))
if (seeded && !process.argv.includes('--trace')) console.table(fair)
const total = groups.get('all')
const failed = seeded ? fair.wrong || fair.missed || fair.neighbor : total.returned < Math.ceil(425 * screens.length / 3) || total.switched
if (total.trials !== 144 * screens.length || failed) process.exitCode = 1
