const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { buildQueueSections } = require('../../../src/core/player/queue')

const entry = id => ({ musicInfo: { id, name: id, source: 'kg', meta: {} }, listId: 'mix', isTempPlay: false })
const previous = entry('previous')
const current = entry('current')
const future = entry('future')
const sections = buildQueueSections({
  current, history: [previous, current, future], temp: [], playlist: [previous, current, future].map(row => row.musicInfo),
  listId: 'mix', playerIndex: 1, mode: 'list', randomNext: null, privateFm: false, room: null,
})

test('queue shows three main sections and keeps recorded future songs out of played history', () => {
  const { buildQueueView } = load('src/components/player/queueView.ts')
  const queue = buildQueueView(sections, false)
  assert.deepEqual(queue.map(item => item.kind == 'header' ? item.section : item.entry.musicInfo.id),
    ['current', 'current', 'later', 'pending', 'future'])
  assert.strictEqual(queue.at(-1), sections.find(s => s.kind == 'pending').data[0])
  const played = buildQueueView(sections, true)
  assert.deepEqual(played, sections.find(s => s.kind == 'history').data)
  assert.strictEqual(played[0].entry, previous)
})

test('empty queue and empty history expose their own empty states', () => {
  const { buildQueueView } = load('src/components/player/queueView.ts')
  assert.deepEqual(buildQueueView([], false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind == 'history'), false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind != 'history'), true), [])
})
