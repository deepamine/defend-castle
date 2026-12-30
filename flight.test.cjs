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

test('6판 공중 재터치에서 손가락 간격과 짧은 흔들림을 허용한다',()=>{
  const g=setup(6), a=add(g,80,456)
  g.pointerDown(1,80,512,true)
  assert.ok(a.held)
  g.pointerMove(1,83,496)
  for(let i=0;i<25;i++)g.step()
  g.grabs.get(1).startTime=performance.now()-220
  g.pointerUp(1)
  for(let i=0;i<55;i++)g.step()
  assert.ok(g.center(a).y<300)
})
test('6판 보정 범위 안에서도 직접 누른 다른 적이 우선한다',()=>{
  const g=setup(6), a=add(g,80,400), b=add(g,80,456)
  g.pointerDown(1,80,456,true)
  assert.ok(b.held && !a.held)
})
test('풍선 자체를 눌러도 잡히고 길게 누르면 자동 발사하지 않는다',()=>{
  const g=setup(6), a=add(g,80,400,'balloon')
  g.pointerDown(1,80,340,true)
  assert.ok(a.held)
  g.grabs.get(1).startTime=performance.now()-450
  g.pointerUp(1)
  assert.ok(!a.flight)
})
test('6판 튕김 0~3단계의 한 번 상승량은 단계마다 약 20% 증가한다',()=>{
  const old=data().ups
  try {
    for(let lv=0;lv<=3;lv++){
      data().ups={...old,bounce:lv}
      const g=setup(6), a=add(g,80,570)
      tap(g,a)
      let peak=570
      for(let i=0;i<100;i++){g.step();peak=Math.min(peak,g.center(a).y)}
      assert.ok(Math.abs(570-peak-(205+41*lv))<12)
    }
  } finally {data().ups=old}
})

test('4판 같은 영역에서 반복한 위 스와이프는 손을 떼기 직전 멈춰도 이어진다',()=>{
  const g=setup(4), a=add(g,365)
  for(let i=0;i<4;i++){
    const y=i===0?660:485
    g.pointerDown(1,365,y,true)
    assert.ok(a.held)
    g.pointerMove(1,368,y-72)
    for(let n=0;n<12;n++)g.step()
    const grab=g.grabs.get(1)
    grab.startTime-=190
    grab.hist[0].t-=190
    grab.hist.at(-1).t-=110
    g.pointerUp(1)
    for(let n=0;n<36;n++)g.step()
  }
  for(let n=0;n<24;n++)g.step()
  assert.ok(g.center(a).y<0)
})
test('같은 줄 보정은 직접 누른 적을 빼앗지 않고 기한이 지나면 끝난다',()=>{
  const g=setup(4), a=add(g,365,145), b=add(g,365,485)
  a.lastLift=g.time
  g.pointerDown(1,365,485,true)
  assert.ok(b.held && !a.held)
  g.pointerCancel(1)
  g.time+=1
  g.pointerDown(1,365,350,true)
  assert.equal(g.grabs.size,0)
})

test('긴 화면의 확장된 하늘 안에서만 연속 스와이프가 이어진다',()=>{
  const g=setup(6), a=add(g,365,-110)
  a.lastLift=g.time
  g.pointerDown(1,365,490,true,-90)
  assert.ok(!a.held)
  g.pointerDown(1,365,490,true,-174)
  assert.ok(a.held)
  g.pointerCancel(1)
  g.pointerDown(1,365,490,true,-174)
  assert.ok(!a.held)
})

test('취소한 적은 빈 곳에서 스와이프해도 다시 잡히지 않는다',()=>{
  const g=setup(4), a=add(g,365,140)
  a.lastLift=g.time
  g.pointerDown(1,365,140,true)
  g.pointerCancel(1)
  g.pointerDown(1,365,490,true)
  assert.ok(!a.held)
})

test('두 손가락 카드가 있을 때만 두 번째 적을 잡고 취소는 각자 처리한다',()=>{
  const g=setup(6), a=add(g,70,300), b=add(g,370,300)
  g.pointerDown(1,70,300,true)
  g.pointerDown(2,370,300,true)
  assert.ok(a.held && !b.held)
  g.cards.set('multi',1)
  g.pointerDown(2,70,300,true)
  assert.equal(g.grabs.size,1)
  g.pointerDown(2,370,300,true)
  assert.ok(a.held && b.held)
  g.pointerCancel(1)
  assert.ok(!a.held && b.held)
  g.pointerUp(2)
  g.step()
  assert.ok(b.flight?.armed && !a.flight)
  assert.equal(g.grabs.size,0)
})

test('같은 손가락으로 100ms마다 빠르게 재터치해도 잡기가 남지 않는다',()=>{
  const g=setup(4), a=add(g,80,550)
  for(let i=0;i<5;i++){
    tap(g,a)
    for(let j=0;j<12;j++)g.step()
    assert.equal(g.grabs.size,0)
    assert.ok(!a.held && a.flight?.armed)
  }
  assert.ok(g.center(a).y<260)
  assert.equal(g.throws,5)
})

test('30판 적 26명 사이에서 직접 누른 적이 이전 공중 목표보다 우선한다',()=>{
  const g=setup(30), prev=add(g,90,250), next=add(g,90,470)
  prev.lastLift=g.time
  for(let i=0;i<24;i++)add(g,30+16*i,undefined,'runner')
  g.pointerDown(7,90,470,true)
  assert.equal(g.grabs.get(7)?.e,next)
  assert.ok(!prev.held)
  g.releaseAll()
  assert.ok(g.enemies.every(e=>!e.held))
})

test('320 화면은 직접 잡기 범위 밖에서도 가까운 몸만 터치로 보정한다',()=>{
  const g=setup(4), a=add(g,350)
  g.pointerDown(1,397,662,true,0,0.71)
  assert.ok(!a.held)
  g.pointerDown(1,391,662,false,0,0.71)
  assert.ok(!a.held)
  g.pointerDown(1,391,662,true,0,0.71)
  assert.ok(a.held)
})

test('공중에서 바닥까지 끌어내린 거리는 손을 뗀 뒤의 피해에 포함하지 않는다',()=>{
  const g=setup(), a=add(g,70,240)
  g.pointerDown(1,70,240,true)
  g.pointerMove(1,70,690)
  for(let i=0;i<45;i++)g.step()
  assert.ok(g.center(a).y>630 && a.held)
  assert.equal(a.hp,100)
  g.pointerUp(1)
  for(let i=0;i<120;i++)g.step()
  assert.equal(a.hp,100)
})

test('내리꽂는 속도가 커도 놓은 뒤 실제 낙하 거리로 충격을 제한한다',()=>{
  for(const y of [610,490]){
    const g=setup(), a=add(g,70,y)
    g.pointerDown(1,70,y,true)
    g.pointerMove(1,70,y+100)
    g.grabs.get(1).hist[0].t-=45
    g.pointerUp(1)
    const release=g.center(a).y
    for(let i=0;i<60&&!a.lastImpact;i++)g.step()
    const cap=Math.sqrt(2*mod.exports.GRAVITY*(g.center(a).y-release))
    assert.ok(a.lastImpact>0 && a.lastImpact<=cap+1e-6)
    assert.equal(a.hp<100,y===490)
  }
})

test('지상에서 기본 힘으로 세 번까지 화면 안에 있고 네 번째에 벗어난다',()=>{
  const g=setup(), a=add(g,70)
  g.pointerDown(1,70,662,true)
  g.pointerMove(1,70,580)
  const grab=g.grabs.get(1)
  grab.hist[0].t-=60
  g.pointerUp(1)
  for(let n=1;n<=4;n++){
    if(n>1)tap(g,a)
    let min=Infinity
    for(let i=0;i<60;i++){g.step();min=Math.min(min,g.center(a).y)}
    assert.equal(min<0,n===4)
  }
})

test('최면은 같은 쪽 적끼리 싸우게 하고 6초 뒤 풀린다',()=>{
  const g=setup(), a=add(g,60), b=add(g,75)
  a.hp=b.hp=1000
  assert.ok(g.usePower('slow'))
  assert.ok(!g.usePower('slow'))
  g.step()
  assert.equal(a.rival,b)
  assert.equal(b.rival,a)
  assert.ok(a.hp<1000 && b.hp<1000)
  for(let i=0;i<718;i++)g.step()
  assert.ok(g.hypnosisT>0)
  g.step();g.step()
  assert.equal(g.hypnosisT,0)
  assert.equal(a.rival,undefined)
  assert.equal(b.rival,undefined)
})

test('충돌은 해금하고 손에서 놓은 뒤 한 번 이상 실제 상승해야 한다',()=>{
  const old=data().ups.collision
  try {
    for(const unlocked of [0,1]){
      data().ups.collision=unlocked
      const g=setup(), a=add(g,65,300), b=add(g,82,300)
      tap(g,a)
      g.collideProjectiles()
      assert.equal(g.combo,0)
      g.step()
      assert.ok(g.center(a).y<299)
      assert.equal(g.combo,unlocked)
      assert.equal(b.hp<100,!!unlocked)
    }
  } finally { data().ups.collision=old }
})

test('세 공중 후보 중 폭 24로 닿는 가장 가까운 적을 이어 잡는다',()=>{
  const g=setup(4)
  const far=add(g,225,180), target=add(g,305,300), other=add(g,180,215)
  far.lastLift=other.lastLift=g.time
  target.lastLift=g.time-0.3
  g.pointerDown(1,225,420,true,0,390/450)
  assert.equal(g.grabs.get(1)?.e.id,target.id)
})

test('작은 돌진병이 손가락 아래로 뛰어들면 공중 후보보다 직접 터치가 우선한다',()=>{
  const g=setup(6), a=add(g,230,240), b=add(g,250,220), runner=add(g,310,420,'runner')
  a.lastLift=b.lastLift=g.time
  for(const p of runner.rag.pts) p.px=p.x+4
  for(let i=0;i<18;i++) g.step()
  const {x,y}=g.center(runner)
  assert.ok(x<270 && y<530,JSON.stringify({x,y}))
  g.pointerDown(1,240,440,true)
  assert.equal(g.grabs.get(1)?.e.id,runner.id)
})
