const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { buildQueueSections } = require('../../../src/core/player/queue')
const { buildQueueView } = load('src/components/player/queueView.ts')

const entry = id => ({ musicInfo: { id, name: id, source: 'kg', meta: {} }, listId: 'mix', isTempPlay: false })
const previous = entry('previous')
const current = entry('current')
const future = entry('future')
const sections = buildQueueSections({
  current, history: [previous, current, future], temp: [entry('queued')], playlist: [previous, current, future].map(row => row.musicInfo),
  listId: 'mix', playerIndex: 1, mode: 'list', randomNext: null, privateFm: false, room: null,
})
const itemId = item => item.kind == 'header' ? item.key : item.entry.musicInfo.id

test('queue shows three main sections and keeps recorded future songs out of played history', () => {
  const queue = buildQueueView(sections, false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:later', 'queued', 'section:pending', 'future'])
  assert.strictEqual(queue.at(-1), sections.find(s => s.kind == 'pending').data[0])
  const played = buildQueueView(sections, true)
  assert.deepEqual(played, sections.find(s => s.kind == 'history').data)
  assert.strictEqual(played[0].entry, previous)
})

test('omits the empty later header', () => {
  const queue = buildQueueView(sections.filter(s => s.kind != 'later'), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:pending', 'future'])
})

test('omits the empty pending header', () => {
  const queue = buildQueueView(sections.map(s => s.kind == 'pending' ? { ...s, data: [] } : s), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:later', 'queued'])
})

test('shows only current when later and pending are empty', () => {
  const queue = buildQueueView(sections.filter(s => s.kind != 'later' && s.kind != 'pending'), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current'])
})

test('empty queue and empty history expose their own empty states', () => {
  assert.deepEqual(buildQueueView([], false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind == 'history'), false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind != 'history'), true), [])
})
