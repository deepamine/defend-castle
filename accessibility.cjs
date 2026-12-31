// node accessibility.cjs
const { chromium } = require('./node_modules/.perf/node_modules/playwright-core')

async function run() {
  const { build } = await import('vite')
  const output = await build({
    logLevel: 'error', build: { write: false },
    plugins: [{
      name: 'measure',
      transform(code, id) {
        if (id.endsWith('/src/main.ts'))
          return code + '\nObject.assign(window, { game, STAGES, toast });'
      },
    }],
  })
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    console.log(browser.version())
    for (const [width,height] of [[360,640],[375,667],[430,932]]) {
      const page = await browser.newPage({ viewport: { width, height } })
      await page.route('**/*', route => {
        const url = new URL(route.request().url())
        const file = output.output.find(f => '/defend-castle/' + f.fileName === url.pathname)
        if (!file || url.hostname !== 'game.test') return route.abort()
        const type = { html:'text/html', js:'text/javascript', css:'text/css', woff2:'font/woff2' }
        return route.fulfill({ body: file.code ?? file.source, contentType: type[file.fileName.split('.').pop()] })
      })
      for (const scale of [1,1.3,2]) {
        console.log(width, height, scale)
        await page.goto('https://game.test/defend-castle/index.html')
        await page.waitForFunction(() => window.game)
        await page.evaluate(async scale => {
          const frame = () => new Promise(requestAnimationFrame)
          const resize = async selector => {
            await document.fonts.ready
            const sizes = Array.from(document.querySelectorAll(selector), el =>
              [el, parseFloat(getComputedStyle(el).fontSize)])
            for (const [el,size] of sizes) el.style.fontSize = size * scale + 'px'
            await frame()
            await frame()
          }
          const overlay = document.querySelector('#overlay')
          await resize('*')
          const buttons = overlay.querySelectorAll('button')
          if (buttons.length !== 2) throw Error('첫 화면 버튼 수')
          for (const btn of buttons) {
            if (scale > 1) overlay.scrollTop = Math.max(0, btn.offsetTop + btn.offsetHeight - overlay.clientHeight)
            const r = btn.getBoundingClientRect()
            if (r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1 ||
                !btn.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
              throw Error('버튼 잘림 ' + btn.textContent)
          }
          game.startStage(STAGES[0])
          await frame()
          toast('뜬 적을 톡 누르세요.')
          await frame()
          const bottom = document.querySelector('#goals').getBoundingClientRect().bottom
          const notice = document.querySelector('#toast')
          if (!bottom || notice.getBoundingClientRect().top <= bottom) throw Error('목표와 안내 겹침')
          if (scale === 1 && notice.offsetTop !== 200) throw Error('기본 위치 변경')
        }, scale)
      }
      await page.close()
    }
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
