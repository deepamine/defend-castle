// node perf-low-end.cjs
const { chromium } = require('./node_modules/.perf/node_modules/playwright-core')

const fx = process.argv.includes('--fx')
const startup = process.argv.includes('--startup')
const profile = process.argv.includes('--profile')
async function run() {
  const { build } = await import('vite')
  const output = await build({
    logLevel: 'error', build: { write: false, minify: profile ? false : undefined },
    plugins: [{
      name: 'measure',
      transform(code, id) {
        if (fx && id.endsWith('/src/render.ts'))
          return code.replace('import.meta.env.DEV', 'true') + '\nwindow.measureLowFx = lowFx;'
        if (id.endsWith('/src/main.ts'))
          return code + '\nObject.assign(window, { game, STAGES });'
      },
    }],
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    console.log(browser.version())
    const rates = fx ? [6,6] : [4,6]
    for (let i=0; i<(startup ? 10 : 1); i++) for (const [index,rate] of rates.entries()) {
      const query = fx ? '?lowfx=' + index : ''
      const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        const file = output.output.find(f => '/defend-castle/' + f.fileName === url.pathname)
        if (!file || url.hostname !== 'game.test') return route.abort()
        const type = { html:'text/html', js:'text/javascript', css:'text/css', woff2:'font/woff2' }
        return route.fulfill({ body: file.code ?? file.source, contentType: type[file.fileName.split('.').pop()] })
      })
      const client = await page.context().newCDPSession(page)
      await client.send('Emulation.setCPUThrottlingRate', { rate })
      await page.addInitScript(() => {
        let seed = 42
        Math.random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296
        window.sample = () => new Promise(resolve => {
          const times = []
          requestAnimationFrame(function frame(t) {
            times.push(t)
            if (times.length < 121) requestAnimationFrame(frame)
            else resolve(times.slice(1).map((t,i) => t-times[i]))
          })
        })
        window.initial = sample()
      })
      if (profile) {
        await client.send('Profiler.enable')
        await client.send('Profiler.start')
      }
      await page.goto('https://game.test/defend-castle/index.html' + query)
      await page.waitForFunction(() => window.game)
      if (fx && await page.evaluate(() => window.measureLowFx) !== Boolean(index))
        throw Error('lowfx 설정 불일치')
      for (const n of fx ? [0,6] : startup || profile ? [0] : [0,4,6,30]) {
        const times = await page.evaluate(async n => {
          if (!n) return initial
          game.startStage(STAGES[n-1], { rand: Math.random })
          game.spawnT = 100
          game.castleHp = 100000
          for (let i=0; i<26; i++) {
            game.spawn(n===30 ? 'basic' : ['basic','runner','balloon','heavy'][i%4])
            const e = game.enemies.at(-1)
            e.x = e.dir > 0 ? i*3 : 450-i*3
          }
          await new Promise(resolve => setTimeout(resolve,800))
          const result = await sample()
          if (game.phase !== 'play') throw Error(game.phase)
          return result
        }, n)
        times.sort((a,b) => a-b)
        console.log(query+'|'+[rate,n,...[(times[59]+times[60])/2,times[113],times[119]].map(x=>x.toFixed(1))].join('|')+'|')
      }
      if (profile) {
        const { profile } = await client.send('Profiler.stop')
        require('node:fs').writeFileSync('node_modules/start-'+rate+'.cpuprofile', JSON.stringify(profile))
      }
      await page.close()
    }
  } finally { await browser.close() }
}
run()
