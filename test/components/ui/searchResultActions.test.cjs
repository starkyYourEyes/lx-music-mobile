const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

test('search result actions preserve the chosen track and the multi-selection', async() => {
  let sheet
  const previousFrame = global.requestAnimationFrame
  global.requestAnimationFrame = callback => callback()
  let startSelections = 0
  const dispatched = []
  let canAddToParty
  const musicInfo = { id: 'a', name: 'Song', singer: 'Singer', meta: {} }
  const selectInfo = { musicInfo, selectedList: [], index: 0, single: false }
  const menu = load('src/components/OnlineList/ListMenu.tsx', {
    react: {
      forwardRef: component => component,
      useRef: current => ({ current }),
      useState: value => [value, () => {}],
      useMemo: build => build(),
      useImperativeHandle: (ref, build) => { ref.current = build() },
    },
    '@/lang': { useI18n: () => key => key },
    '@/components/common/Menu': {}, '@/components/TrackArtwork': { knownCover: song => song === musicInfo ? 'cover' : undefined },
    '@/core/dislikeList': { hasDislike: song => song === musicInfo },
    '@/core/party': { canAddToPartyQueue: () => canAddToParty },
    '@/core/favorite': { isFavorite: async song => song === musicInfo, setFavorite: (...args) => { dispatched.push(args) } },
    '@/components/ui/ActionSheet': {
      ...load('src/components/ui/musicActionItems.ts'),
      ActionSheet: { show: options => { sheet = options } },
    },
  }).default
  const opened = async() => new Promise(resolve => setImmediate(resolve))
  const ref = {}
  const record = id => info => { dispatched.push([id, info]) }
  menu({
    onPlay: record('play'), onPlayLater: record('later'), onAdd: record('add'), onCopyName: record('share'),
    onMusicSourceDetail: record('detail'), onDislikeMusic: record('dislike'), onAddToParty: record('party'),
  }, ref)
  try {
    ref.current.show(selectInfo, undefined, () => { startSelections++ })
    await opened()
  } finally { global.requestAnimationFrame = previousFrame }
  assert.ok(sheet, 'search results open a bottom action sheet')
  assert.deepEqual(sheet.header, { title: 'Song', subtitle: 'Singer', cover: 'cover' })
  assert.deepEqual(sheet.items.map(item => item.id), ['play', 'playLater', 'favorite', 'add', 'copyName', 'musicSourceDetail', 'selectTracks', 'dislike'])
  assert.equal(sheet.items.find(item => item.id === 'dislike').disabled, true)
  for (const id of ['play', 'playLater', 'add', 'copyName', 'musicSourceDetail', 'selectTracks']) sheet.onSelect(id)
  assert.deepEqual(dispatched, ['play', 'later', 'add', 'share', 'detail'].map(id => [id, selectInfo]))
  assert.equal(startSelections, 1)
  sheet.onSelect('favorite')
  assert.deepEqual(dispatched.pop(), [musicInfo, false], 'it is one of the liked songs already')
  const next = { ...musicInfo, id: 'b', name: 'Another song' }
  const batch = { ...selectInfo, musicInfo: next, selectedList: [musicInfo, next], index: 1 }
  ref.current.show(batch)
  await opened()
  assert.deepEqual(sheet.header, { title: 'list_selected' })
  assert.deepEqual(sheet.items.map(item => item.id), ['playLater', 'add'], 'the other actions are for one song')
  for (const id of ['add', 'playLater']) sheet.onSelect(id)
  assert.deepEqual(dispatched.slice(-2), [['add', batch], ['later', batch]])

  // Listening together: songs can also go into the shared queue, one or several at a time.
  canAddToParty = true
  ref.current.show(batch)
  await opened()
  assert.deepEqual(sheet.items.map(item => item.id), ['playLater', 'addToParty', 'add'])
  sheet.onSelect('addToParty')
  assert.deepEqual(dispatched.pop(), ['party', batch])
  canAddToParty = false
  ref.current.show(selectInfo)
  await opened()
  assert.equal(sheet.items.find(item => item.id == 'addToParty').disabled, true, 'only the host decides what plays')
})

test('long-pressing the only search result lets the selection bar clear it in one press', t => {
  const React = require('react')
  const Renderer = require('react-shallow-renderer')
  const react = { ...React, useImperativeHandle: (ref, build) => { ref.current = build() } }
  const native = {
    FlatList: 'FlatList', View: 'View', RefreshControl: 'RefreshControl', TouchableOpacity: 'TouchableOpacity',
    Animated: { View: 'AnimatedView', Value: class {} }, StyleSheet: { create: styles => styles, hairlineWidth: 1 },
  }
  const shared = {
    react, 'react-native': native, '@/components/common/Text': 'Text',
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), Refresh: 'Refresh' },
    '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/tools': { createStyle: styles => styles, getRowInfo: () => ({ rowWidth: '100%' }) },
  }
  const bar = load('src/components/OnlineList/MultipleModeBar.tsx', {
    ...shared, '@/components/common/Button': 'Button', '@/components/ui/SelectionBar': { SelectionBar: 'SelectionBar' }, '@/utils/pixelRatio': { scaleSizeH: value => value }, '@/theme': { BorderWidths: { normal: 1 } },
  })
  const List = load('src/components/OnlineList/List.tsx', {
    ...shared, './ListItem': { SearchTrack: 'SearchTrack' }, './MultipleModeBar': bar, './listAction': {},
    '@/lang': { useI18n: () => key => key }, '@/store/setting/state': {}, '@/store/setting/hook': { useSettingValue: () => true },
    '@/store/player/hook': {}, '@/core/player/helpers': require('../../../src/core/player/helpers.js'),
  }).default
  const previousFrame = global.requestAnimationFrame
  const previousI18n = global.i18n
  global.requestAnimationFrame = () => {}
  global.i18n = { t: key => key }
  t.after(() => { global.requestAnimationFrame = previousFrame; global.i18n = previousI18n })
  const listRef = React.createRef()
  const barRef = React.createRef()
  const listRenderer = new Renderer()
  const barRenderer = new Renderer()
  const song = { id: '1', source: 'wy' }
  barRenderer.render(React.createElement(bar.default, { ref: barRef, onMore() {}, onSelectAll: all => listRef.current.selectAll(all) }))
  listRenderer.render(React.createElement(List, {
    ref: listRef, searchRows: { currentKey: '', visibleKeys: new Set() },
    onSelectAll: (all, count) => barRef.current.setIsSelectAll(all, count),
    onMuiltSelectMode: () => { barRef.current.show(); listRef.current.setIsMultiSelectMode(true) },
  }))
  listRef.current.setList([song], false, false)
  const row = listRenderer.getRenderOutput().props.renderItem({ item: song, index: 0 })
  row.props.children.props.onLongPress()
  assert.deepEqual(listRef.current.getSelectedList(), [song])
  const selection = barRenderer.getRenderOutput()
  assert.equal(selection.type, 'SelectionBar')
  assert.equal(selection.props.count, 1)
  assert.equal(selection.props.allSelected, true, 'the bar offers to clear the selection immediately')
  selection.props.onAll()
  assert.deepEqual(listRef.current.getSelectedList(), [])
  assert.equal(barRenderer.getRenderOutput().props.count, 0)
})
