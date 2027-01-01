const test = require('node:test')
const assert = require('node:assert/strict')
const mod = {}
const bundle = require('esbuild').buildSync({
  stdin: { contents: ['game','stages','save','physics'].map(name => "export * from './src/"+name+"'").join(';'), resolveDir: __dirname },
  platform:'node', bundle:true, write:false,
})
let tick = 0
new Function('module','performance', bundle.outputFiles[0].text)(mod, {now:()=>tick*1000/120})
const {Game, STAGES, data} = mod.exports
Object.assign(data().ups, {bow:3, magic:3, gun:3, cap:2, collision:1})

function play(stage, period) {
  const g = new Game()
  let seed = 20261230, aim
  tick = 0
  g.startStage(stage, {rand:()=> (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32})
  for (; tick < 120*600; tick++) {
    if (g.phase === 'pick') g.chooseCard(g.choices[0].id)
    if (g.phase !== 'play') break
    const t = tick % period
    if (!t) {
      const target = g.enemies.filter(e=>g.alive(e) && e.kind !== 'giant' && g.center(e).y > 500)
        .sort((a,b)=>Math.abs(a.x-225)-Math.abs(b.x-225))[0]
      aim = target && g.center(target)
      if (aim && aim.x >= 0 && aim.x <= 450) g.pointerDown(1,aim.x,aim.y,true)
    }
    if (aim && t && t <= 12 && t%3 === 0) g.pointerMove(1,aim.x,aim.y-20*t)
    if (t === 15) g.pointerUp(1)
    g.step()
  }
  assert.ok(['win','over'].includes(g.phase))
  return [g.phase === 'win' ? Math.ceil(g.castleHp) : 0,g.gold,g.wave]
}

let prev = 0
for (const stage of STAGES) {
  const g = new Game()
  g.startStage(stage,{rand:()=>0.5})
  const kinds = ['basic','balloon','runner','heavy','giant']
  const totals = kinds.map(()=>0)
  const waves = stage.waves.map((w,i)=>{
    g.startWave(i+1)
    for (const k of g.spawnList) totals[kinds.indexOf(k)]++
    return g.spawnList.length
  })
  g.startWave(1)
  const hp = [], speed = []
  kinds.forEach((k,i)=>{
    if (!totals[i]) return
    g.spawn(k)
    hp.push(g.enemies.at(-1).hp)
    speed.push(g.enemies.at(-1).speed.toFixed(1))
  })
  const first = stage.waves[0]
  console.log('|'+[stage.n,waves.join('/'),waves.reduce((a,b)=>a+b),totals.join('/'),first.interval.toFixed(3),
    speed.join('/'),hp.join('/'),stage.clearGold,play(stage,120).join('/'),play(stage,36).join('/'),
    first.speedMul < prev ? '속도 하락' : ''].join('|')+'|')
  prev = first.speedMul
}
