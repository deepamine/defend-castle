const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')

function debris(dev, search) {
  const mod = {}
  const bundle = require('esbuild').buildSync({
    stdin: { contents: readFileSync('src/render.ts', 'utf8') + '\nexport { burst }',
      loader: 'ts', resolveDir: __dirname + '/src' },
    platform: 'node', bundle: true, write: false,
    define: { 'import.meta.env.DEV': String(dev) },
  })
  new Function('module', 'location', bundle.outputFiles[0].text)(mod, { search })
  let count = 0
  const ctx = { save(){}, restore(){}, beginPath(){}, arc(){}, stroke(){},
    moveTo(){}, lineTo(){}, fillRect(){ count++ } }
  mod.exports.burst(ctx, 100, 100, 0.5, 54)
  return count
}

test('개발 주소 lowfx=1에서만 폭발 파편이 줄어든다', () => {
  assert.equal(debris(true, ''), 8)
  assert.equal(debris(true, '?lowfx=0'), 8)
  assert.equal(debris(false, '?lowfx=1'), 8)
  assert.equal(debris(true, '?lowfx=1'), 3)
})
