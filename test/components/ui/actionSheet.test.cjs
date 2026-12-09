const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const editableList = { inMyList: true, isLocal: false, canComment: true, canDislike: true, listEditable: true }

function actions(overrides, availability) {
  const { buildMusicActionItems } = load('src/components/ui/musicActionItems.ts')
  return buildMusicActionItems({ ...editableList, ...overrides }, availability)
}

test('local songs hide comment but keep source switching in personal lists', () => {
  const ids = actions({ isLocal: true }).map(item => item.id)
  assert.ok(ids.includes('editMetadata'))
  assert.ok(!ids.includes('comment'))
  assert.ok(ids.includes('toggleSource'))
  assert.ok(!actions({ isLocal: true, inMyList: false }).some(item => item.id === 'toggleSource'))
  assert.ok(!actions({ isLocal: true }, { isCloudList: true }).some(item => item.id === 'toggleSource'))
  assert.ok(!ids.includes('musicSourceDetail'))
})

test('non-editable lists hide remove', () => {
  const ids = actions({ listEditable: false }).map(item => item.id)
  for (const action of ['remove', 'move', 'changePosition', 'toggleSource']) assert.ok(!ids.includes(action))
  assert.ok(ids.includes('add'))
  assert.ok(actions({}).find(item => item.id === 'remove').danger)
})

test('editable playlists retain every online song action', () => {
  const items = actions({})
  const ids = items.map(item => item.id).sort()
  assert.deepEqual(ids, [
    'play', 'playLater', 'add', 'move', 'changePosition', 'toggleSource', 'copyName',
    'musicSourceDetail', 'comment', 'dislike', 'remove',
  ].sort())
  assert.ok(items.every(item => !item.disabled))
})

test('online results keep their original actions and respect song capabilities', () => {
  const items = actions({ inMyList: false, canDislike: false, canComment: false })
  assert.deepEqual(items.map(item => item.id).sort(), ['play', 'playLater', 'add', 'copyName', 'musicSourceDetail', 'dislike'].sort())
  assert.equal(items.find(item => item.id === 'dislike').disabled, true)
  assert.ok(actions({ inMyList: false }).some(item => item.id === 'comment'))
})

test('WebDAV tracks keep playlist actions without online source actions', () => {
  const ids = actions({}, { isWebDAV: true }).map(item => item.id)
  assert.ok(!ids.includes('toggleSource'))
  assert.ok(!ids.includes('musicSourceDetail'))
  assert.ok(!ids.includes('comment'))
  assert.ok(!ids.includes('editMetadata'))
  assert.ok(ids.includes('remove'))
})

test('local metadata editing requires an existing file', () => {
  const edit = availability => actions({ isLocal: true }, availability).find(item => item.id === 'editMetadata')
  assert.equal(edit().disabled, true)
  assert.equal(edit({ localFileExists: false }).disabled, true)
  assert.ok(!edit({ localFileExists: true }).disabled)
})
