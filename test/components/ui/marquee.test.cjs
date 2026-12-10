const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const plan = (textWidth, boxWidth) => load('src/components/ui/marqueePlan.ts').marqueePlan(textWidth, boxWidth)

test('marquee stays still when the title fits or the viewport is unmeasured', () => {
  for (const [textWidth, boxWidth] of [[0, 100], [80, 100], [100, 100], [200, 0]]) {
    assert.deepEqual(plan(textWidth, boxWidth), { distance: 0, duration: 0 })
  }
})

test('marquee advances one full title width plus the gap', () => {
  assert.equal(plan(276, 120).distance, 300)
  assert.equal(plan(276, 275).distance, 300)
})

test('marquee duration maintains 30 dp per second', () => {
  assert.equal(plan(276, 120).duration, 10000)
  assert.equal(plan(126, 120).duration, 5000)
})
