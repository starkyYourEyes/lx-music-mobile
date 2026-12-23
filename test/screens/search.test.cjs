const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const loadTiles = () => load('src/screens/Home/Views/Search/browseTiles.ts')
const tags = Array.from({ length: 30 }, (_, id) => ({ id: String(id), name: 'Category ' + id, source: 'wy' }))

test('refocusing search restores suggestions for the same keyword and platform', () => {
  const state = { tipListInfo: { text: 'live', source: 'kg', list: ['live show'] } }
  const tipList = load('src/screens/Home/Views/Search/TipList.tsx', {
    react: { useEffect() {}, useState: init => [typeof init === 'function' ? init() : init, () => {}] },
    'react-native': { View: 'View', FlatList: 'List', Pressable: 'Pressable', TouchableOpacity: 'Button', StyleSheet: { create: val => val } },
    '@/components/common/Icon': {}, '@/components/ui': load('src/components/ui/tokens.ts'), '@/components/ui/Text': 'Text',
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/musicSdk': {}, '@/store/search/state': state, '@/core/search/search': {},
  }).default
  const searches = []
  const show = (keyword, source) => tipList({ keyword, source, onDismiss() {}, onSearch: word => { searches.push(word) } }).props.children[0].props
  assert.deepEqual(show('live', 'kg').data, ['live show'])
  assert.deepEqual(show('live', 'wy').data, [])
  // Until suggestions arrive there is always the keyword itself to search for.
  const waiting = show('lives', 'kg')
  assert.deepEqual(waiting.data, [])
  waiting.ListHeaderComponent.props.onPress()
  show('live', 'kg').renderItem({ item: 'live show' }).props.onPress()
  assert.deepEqual(searches, ['lives', 'live show'])
})

test('tiles use all colors, no tile looks like its neighbours and white titles stay readable', () => {
  const { buildBrowseTiles, tileColor, BROWSE_TILE_COLORS } = loadTiles()
  const { parseRgb } = load('src/utils/color.ts')
  const tiles = buildBrowseTiles({ leaderboardSources: ['kg', 'tx'], songlistTags: tags.slice(0, 22) })
  assert.deepEqual(tiles.map(tile => tile.color), tiles.map((_, index) => tileColor(index)))
  assert.equal(new Set(tiles.map(tile => tile.color)).size, BROWSE_TILE_COLORS.length)
  for (const columns of [2, 4]) {
    for (let index = 0; index < 48; index++) {
      if (index % columns) assert.notEqual(tileColor(index), tileColor(index - 1))
      if (index >= columns) assert.notEqual(tileColor(index), tileColor(index - columns))
    }
  }
  for (const color of BROWSE_TILE_COLORS) {
    const [r, g, b] = parseRgb(color).map(value => value / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    assert.ok(1.05 / (r * 0.2126 + g * 0.7152 + b * 0.0722 + 0.05) >= 4.5, color)
  }
})

test('leaderboards come first and tags are capped at 24', () => {
  const { buildBrowseTiles } = loadTiles()
  const sources = ['kw', 'wy']
  const tiles = buildBrowseTiles({ leaderboardSources: sources, songlistTags: tags })
  assert.deepEqual(tiles.map(tile => tile.params), [
    ...sources.map(source => ({ kind: 'leaderboard', source })),
    ...tags.slice(0, 24).map(({ source, id }) => ({ kind: 'songlist', source, tagId: id })),
  ])
  assert.equal(new Set(tiles.map(tile => tile.id)).size, tiles.length)
  assert.deepEqual(tiles.slice(sources.length).map(tile => tile.title), tags.slice(0, 24).map(tag => tag.name))
})

test('pull to refresh fetches the first page again for songs and playlists', async() => {
  for (const type of ['music', 'songlist']) {
    let calls = 0
    let fail = false
    const api = { search: async() => {
      calls++
      if (fail) throw new Error('offline')
      return { list: [calls], source: 'kw' }
    } }
    const info = { list: [], key: null, limit: 10 }
    const { search } = load('src/core/search/' + type + '.ts', {
      ['@/store/search/' + type + '/state']: { listInfos: { kw: info } },
      ['@/store/search/' + type + '/action']: {
        setListInfo(result) { return (info.list = result.list) },
        clearListInfo() { info.list = [] },
      },
      './pagedSearch': load('src/core/search/pagedSearch.ts'),
      '@/utils/musicSdk': { kw: { musicSearch: api, songList: api } },
    })
    assert.deepEqual(await search('hello', 1, 'kw'), [1])
    assert.deepEqual(await search('hello', 1, 'kw'), [1])
    fail = true
    await assert.rejects(search('hello', 1, 'kw', true), /offline/)
    fail = false
    assert.deepEqual(await search('hello', 1, 'kw', true), [3])
  }
})

test('leaderboards expose one entry per board and retain platform selection and grid navigation', () => {
  const boards = [{ id: 'kg_1', name: 'Top' }]
  const pushes = []
  const actions = []
  let sheet
  const states = ['kg', boards, 'ready', 0]
  const Screen = load('src/screens/Home/Views/Leaderboard/index.tsx', {
    react: { useEffect() {}, useState: initial => [states.length ? states.shift() : initial, () => {}] },
    'react-native': { View: 'View', FlatList: 'List', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ width: 411, height: 914, fontScale: 2 }) },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), ActionSheet: { show: options => { sheet = options } }, BrowseTile: 'Tile', ChipBar: 'Chips' },
    '@/components/SourceSelector': { useSourceListI18n: sources => sources.map(source => ({ action: source, label: source.toUpperCase() })) },
    '../Search/browseTiles': loadTiles(), '@/core/leaderboard': {}, '@/store/leaderboard/state': { sources: ['kg'] }, '@/utils/tools': {}, '@/store/common/hook': { useFontSize: () => 1 },
    '@/components/ui/cardLayout': load('src/components/ui/cardLayout.ts', { './tokens': load('src/components/ui/tokens.ts') }),
    '@/navigation': { navigations: { pushSonglistDetailScreen: (...args) => pushes.push(args) } },
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/data': { saveLeaderboardSetting() {} },
    './listAction': { handlePlay: async id => { actions.push(['play', id]) }, handleCollect: async(...args) => { actions.push(['collect', ...args]) } },
  }).default
  const grid = Screen({ initialSource: 'kg', componentId: 'browse' }).props
  const chips = grid.ListHeaderComponent.props.children
  assert.equal(chips.type, 'Chips')
  assert.deepEqual([chips.props.value, chips.props.items], ['kg', [{ id: 'kg', label: 'KG' }]])
  assert.deepEqual(grid.data, boards)
  assert.equal(grid.numColumns, 2)
  const cell = grid.renderItem({ item: boards[0], index: 0 })
  const tile = cell.props.children.props
  assert.equal(tile.title, 'Top')
  const { length, offset } = grid.getItemLayout(null, 1)
  assert.equal(offset, length)
  assert.equal(Object.assign({}, ...[cell.props.style].flat()).height, length)
  // Two title lines at double text size and the padding of the tile.
  assert.ok(length >= 2 * 15 * 2 * 1.5 + 2 * 12)
  tile.onPress()
  assert.deepEqual(pushes, [['browse', { id: 'kg_1', name: 'Top', source: 'kg', author: '' }, 'leaderboard']])
  for (const open of [tile.onLongPress, tile.more.onPress]) {
    sheet = undefined
    open()
    assert.deepEqual(sheet.items.map(item => item.id), ['play', 'collect'])
  }
  for (const id of ['play', 'collect']) sheet.onSelect(id)
  assert.deepEqual(actions, [['play', 'kg_1'], ['collect', 'kg_1', 'Top', 'kg']])
})
