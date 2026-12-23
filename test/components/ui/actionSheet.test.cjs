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

test('actions of the page stand in front of the group that hides or removes the song', () => {
  const { buildMusicActionItems } = load('src/components/ui/musicActionItems.ts')
  const items = buildMusicActionItems(editableList, {}, [{ id: 'select', label: 'Select' }])
  assert.deepEqual(items.slice(-3).map(item => item.id), ['select', 'dislike', 'remove'])
  assert.equal(items.at(-2).group, true)
})

test('saving a song stands in front of the playlists and says what a tap will do', () => {
  const shown = favorite => actions({ favorite }).slice(2, 4).map(item => [item.id, item.label, !!item.group])
  assert.deepEqual(shown(false), [['favorite', 'ui_favorite_song', true], ['add', 'add_to', false]])
  assert.deepEqual(shown(true), [['favorite', 'ui_unfavorite_song', true], ['add', 'add_to', false]])
  assert.deepEqual(shown(undefined)[0], ['add', 'add_to', true])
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

function loadSheet(host) {
  return load('src/components/ui/ActionSheet.tsx', {
    'react-native': { View: 'View', FlatList: 'List', TouchableOpacity: 'Button', StyleSheet: { create: value => value } },
    '@/navigation/dialogHost': host, './Sheet': { Sheet: 'Sheet' },
    '@/components/common/Icon': { Icon: 'Icon' },
    './musicActionItems': {}, './Text': 'Text', './Cover': {},
    './tokens': load('src/components/ui/tokens.ts'), '@/store/theme/hook': { useTheme: () => ({}) }, '@/lang': { useI18n: () => key => key },
  })
}

test('opening a sheet over a dialog uses the mounted host', async() => {
  const host = load('src/navigation/dialogHost.ts')
  let dialogs
  const detach = host.attachDialogHost(next => { dialogs = next })
  host.presentDialog({ type: 'alert', options: { onResult() {} } })
  const [parent] = dialogs
  const { ActionSheet } = loadSheet(host)
  const options = { items: [], onSelect() {} }
  await ActionSheet.show(options)
  assert.deepEqual(dialogs[1].request, { type: 'sheet', options })
  dialogs[1].dismiss()
  assert.deepEqual(dialogs, [parent])
  assert.equal(parent.dismiss(), true)
  detach()
})

test('closing and selecting remove the whole sheet and ignore late presses', async() => {
  const host = load('src/navigation/dialogHost.ts')
  let dialogs = []
  let afterRemoval
  const detach = host.attachDialogHost((next, onCommit) => { dialogs = next; afterRemoval = onCommit })
  const { ActionSheet, ActionSheetDialog } = loadSheet(host)
  const actions = []
  const item = { id: 'up', label: 'Up', icon: 'list-order' }
  const options = { items: [item], onSelect: id => { assert.equal(dialogs.length, 0); actions.push(id) } }
  for (const event of ['close', 'select']) {
    await ActionSheet.show(options)
    const [entry] = dialogs
    const { onClose, children: list } = ActionSheetDialog({ ...entry.request.options, dismiss: entry.dismiss }).props
    const select = list.props.renderItem({ item, index: 0 }).props.onPress
    if (event === 'close') onClose()
    else select()
    assert.deepEqual(dialogs, [])
    select()
    onClose()
    assert.deepEqual(actions, [], 'a selection may open another dialog and must wait for removal to commit')
    afterRemoval?.()
  }
  assert.deepEqual(actions, ['up'])
  detach()
})

test('detaching the host cancels pending alerts and old events cannot dismiss a new dialog', () => {
  const host = load('src/navigation/dialogHost.ts')
  let dialogs
  const results = []
  const detach = host.attachDialogHost(next => { dialogs = next })
  host.presentDialog({ type: 'alert', options: { onResult: result => results.push(result) } })
  const [old] = dialogs
  detach()
  assert.deepEqual(results, [null])
  const detachNext = host.attachDialogHost(next => { dialogs = next })
  host.presentDialog({ type: 'sheet', options: { items: [] } })
  const [next] = dialogs
  assert.equal(old.dismiss(), false)
  assert.deepEqual(dialogs, [next])
  assert.equal(next.dismiss(), true)
  assert.deepEqual(dialogs, [])
  detachNext()
})
