// node --test flight.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const mod = {}
const bundle = require('esbuild').buildSync({
  stdin: { contents: ['game','stages','save','physics'].map(name => "export * from './src/"+name+"'").join(';'), resolveDir: __dirname },
  platform:'node', bundle:true, write:false,
})
new Function('module', bundle.outputFiles[0].text)(mod)
const {Game, STAGES, Ragdoll, data} = mod.exports
data().ups.collision = 1
function setup(stage=1) {
  const g = new Game()
  g.startStage(STAGES[stage-1], {rand:()=>0.2})
  g.spawnT = 100
  return g
}
function add(g,x,y,kind='basic') {
  g.spawn(kind)
  const e = g.enemies.at(-1)
  e.x=x
  if (y !== undefined) {
    e.rag = new Ragdoll(x,y+29*e.s,e.s)
    e.state='rag'
    e.thrown=true
    e.apexY=y
  }
  return e
}
function tap(g,e) {
  const {x,y}=g.center(e)
  g.pointerDown(1,x,y,true)
  assert.ok(e.held)
  g.pointerUp(1)
}
test('연속 재터치로 화면 위로 나갔다가 중력으로 복귀하고 착지 때 초기화',()=>{
  const g=setup(), a=add(g,70,570)
  for(let i=0;i<4;i++){
    const start=g.center(a).y
    tap(g,a)
    for(let j=0;j<60;j++)g.step()
    assert.ok(Math.abs(start-g.center(a).y-205)<12)
  }
  assert.ok(g.center(a).y < -174 && a.flight.peak>410)
  for(let i=0;i<200 && a.flight;i++){
    assert.equal(a.hp,100)
    g.step()
  }
  assert.equal(a.flight,undefined)
  assert.ok(a.hp<100)
})
test('취소와 캡처 손실, 뒤늦은 포인터 해제는 다시 발사하지 않는다',()=>{
  const g=setup(), a=add(g,70,300)
  tap(g,a)
  g.step()
  g.pointerDown(1,70,g.center(a).y,true)
  g.pointerCancel(1)
  g.pointerCancel(1)
  g.pointerUp(1)
  g.step()
  assert.ok(!a.held && !a.flight?.armed && g.center(a).y>290)
  assert.equal(g.grabs.size,0)
})
test('바닥 드래그로 겹쳐도 상승과 낙하 없이 피해 없음',()=>{
  const g=setup(), a=add(g,60), b=add(g,100)
  g.pointerDown(1,60,660,true)
  g.pointerMove(1,100,690)
  for(let i=0;i<40;i++)g.step()
  g.pointerUp(1)
  for(let i=0;i<90;i++)g.step()
  assert.deepEqual([a.hp,b.hp,g.combo],[100,100,0])
})
for(const y of [-175,-173,-1,1])test('30판 고속 스침과 중복 방지 y='+y,()=>{
  const g=setup(30), a=add(g,65,y,'runner'), b=add(g,75,y+16,'runner')
  a.rag.setVel(2400,0)
  a.flight={releaseY:y+500,base:0,peak:500,hits:new Set(),armed:true,rising:false}
  g.step()
  assert.equal(g.combo,1)
  b.hitCd=0
  b.rag=new Ragdoll(g.center(a).x,g.center(a).y+29*b.s,b.s)
  g.collideProjectiles()
  assert.equal(g.combo,1)
})
test('화면 밖에서 6초 구제 타이머가 지나도 지상으로 순간 이동하지 않는다',()=>{
  const g=setup(), a=add(g,65,-200)
  a.ragT=6
  g.step()
  assert.equal(a.state,'rag')
})
test('30판 돌진병이 두 반경 합보다 멀리 지나가면 충돌하지 않는다',()=>{
  const g=setup(30), a=add(g,65,100,'runner')
  add(g,75,119,'runner')
  a.rag.setVel(2400,0)
  a.flight={releaseY:600,base:0,peak:500,hits:new Set(),armed:true,rising:false}
  g.step()
  assert.equal(g.combo,0)
})
for(const [peak,count] of [[205,1],[206,2],[410,2],[411,3]])test('30판 상승 '+peak+'의 충돌 상한 '+count,()=>{
  const g=setup(30), a=add(g,70,200)
  a.rag.setVel(0,-900)
  a.flight={releaseY:200+peak,base:0,peak,hits:new Set(),armed:true,rising:false}
  for(let i=0;i<4;i++)add(g,70,200)
  g.step()
  assert.equal(a.flight.hits.size,count)
})
