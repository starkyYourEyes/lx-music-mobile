const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const loadFunctions = require('../../helpers/load-functions.cjs')

const tokens = load('src/components/ui/tokens.ts')

test('choices stand beside a short title and move below it when the text needs the room', () => {
  const { fitsOneLine } = loadFunctions('src/components/ui/SegmentedRow.tsx')
  const width = 411 - 4 * tokens.space.gutter
  assert.equal(fitsOneLine('主题', ['跟随系统', '浅色', '深色'], width, 1), true)
  assert.equal(fitsOneLine('主题', ['跟随系统', '浅色', '深色'], width, 2), false)
  assert.equal(fitsOneLine('Drawer position', ['Left', 'Right'], width, 1), true)
  assert.equal(fitsOneLine('Where new songs are added', ['Top of the list', 'End of the list'], width, 1), false)
})

test('a browse tile holds two title lines at every text size', () => {
  const { browseTileHeight } = load('src/components/ui/cardLayout.ts', { './tokens': tokens })
  assert.equal(browseTileHeight(0.8), tokens.size.tile)
  for (const scale of [1, 1.3, 2]) assert.ok(browseTileHeight(scale) >= 2 * (tokens.font.card + 1) * scale * 1.4 + 2 * tokens.space.medium, 'at ' + scale)
})

test('panels leave room for the system navigation bar that pages end above', () => {
  const { modalInset } = loadFunctions('src/utils/hooks/useModalInset.ts')
  assert.equal(modalInset({ width: 411.4, height: 914.3 }, { width: 411, height: 890 }), 24)
  assert.equal(modalInset({ width: 411, height: 914 }, { width: 411, height: 914 }), 0)
  assert.equal(modalInset({ width: 411, height: 890 }, { width: 411, height: 914 }), 0)
  // Right after a rotation the page still has its old size.
  assert.equal(modalInset({ width: 914, height: 411 }, { width: 411, height: 890 }), 0)
  assert.equal(modalInset({ width: 411, height: 914 }, { width: 411, height: 500 }), 64)
})

test('the needle rests beside the record and moves inwards while a song plays', () => {
  const { armAngle, armRest } = load('src/components/ui/turntableArm.ts')
  assert.equal(armAngle(false, 60, 120), armRest)
  const angles = [0, 30, 60, 90, 120].map(position => armAngle(true, position, 120))
  assert.ok(angles[0] > armRest)
  for (let i = 1; i < angles.length; i++) assert.ok(angles[i] > angles[i - 1])
  assert.equal(armAngle(true, 500, 120), angles[4])
  assert.equal(armAngle(true, 5, 0), angles[0], 'without a duration the needle stays at the start')
  assert.equal(armAngle(true, 10, 240), armAngle(true, 10.4, 240), 'steps that nobody sees do not start an animation')
})

test('the artwork leaves the title and all controls on the first screen', () => {
  const { artworkSize } = load('src/screens/PlayDetail/Vertical/artwork.ts')
  for (const [width, height] of [[411, 890], [360, 640], [320, 568], [600, 960]]) {
    for (const style of ['record', 'cover']) {
      const size = artworkSize(style, width, height)
      assert.ok(size <= width - 48 && size <= height * 0.42 && size > 150, `${style} ${width} × ${height}: ${size}`)
    }
    assert.ok(artworkSize('record', width, height) < artworkSize('cover', width, height))
  }
})

test('qualities have the names listeners know and only better ones get a tag', () => {
  const { qualityBadge, qualityLabel } = load('src/components/ui/quality.ts')
  const qualities = ['flac24bit', 'flac', 'ape', 'wav', '320k', '128k', undefined, null]
  assert.deepEqual(qualities.map(qualityLabel), ['24bit', 'SQ', 'SQ', 'SQ', 'HQ', '128k', '', ''])
  assert.deepEqual(qualities.map(qualityBadge), ['24bit', 'SQ', 'SQ', 'SQ', 'HQ', null, null, null])
})
