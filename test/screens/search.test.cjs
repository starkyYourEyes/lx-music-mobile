const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const loadTiles = () => load('src/screens/Home/Views/Search/browseTiles.ts')
const tags = Array.from({ length: 30 }, (_, id) => ({ id: String(id), name: 'Category ' + id, source: 'wy' }))

test('refocusing search restores suggestions for the same keyword and platform', () => {
  const state = { tipListInfo: { text: 'live', source: 'kg', list: ['live show'] } }
  const tipList = load('src/screens/Home/Views/Search/TipList.tsx', {
    react: { useEffect() {}, useState: init => [typeof init === 'function' ? init() : init, () => {}] },
    'react-native': { View: 'View', FlatList: 'List', Pressable: 'Pressable', StyleSheet: { create: val => val } },
    '@/components/ui': load('src/components/ui/tokens.ts'), '@/components/ui/Text': 'Text',
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/musicSdk': {}, '@/store/search/state': state, '@/core/search/search': {},
  }).default
  const show = (keyword, source) => tipList({ keyword, source, onDismiss() {}, onSearch() {} })
  assert.deepEqual(show('live', 'kg')?.props.children[0].props.data, ['live show'])
  assert.equal(show('live', 'wy'), null)
  assert.equal(show('lives', 'kg'), null)
})

test('tile colors are stable per id', () => {
  const { buildBrowseTiles, BROWSE_TILE_COLORS } = loadTiles()
  assert.equal(new Set(BROWSE_TILE_COLORS).size, 12)
  const input = { leaderboardSources: ['kg', 'tx'], songlistTags: tags.slice(0, 12) }
  const tiles = buildBrowseTiles(input)
  const reversed = buildBrowseTiles({ leaderboardSources: ['tx', 'kg'], songlistTags: input.songlistTags.slice().reverse() })
  for (const tile of tiles) {
    assert.ok(BROWSE_TILE_COLORS.includes(tile.color))
    assert.equal(reversed.find(item => item.id === tile.id).color, tile.color)
  }
  assert.ok(new Set(tiles.map(item => item.color)).size > 1)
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
  const states = ['kg', boards, 'ready', 0]
  const Screen = load('src/screens/Home/Views/Leaderboard/index.tsx', {
    react: { useEffect() {}, useState: initial => [states.length ? states.shift() : initial, () => {}] },
    'react-native': { View: 'View', FlatList: 'List', TouchableOpacity: 'Button', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ fontScale: 2 }) },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), ChipBar: 'Chips', IconButton: 'IconButton' },
    '@/components/ui/Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' },
    '@/core/leaderboard': {}, '@/store/leaderboard/state': { sources: ['kg'] }, '@/utils/tools': {}, '@/store/common/hook': { useFontSize: () => 1 },
    '@/components/ui/cardLayout': load('src/components/ui/cardLayout.ts', { './tokens': load('src/components/ui/tokens.ts') }),
    '@/navigation': { navigations: { pushSonglistDetailScreen: (...args) => pushes.push(args) } },
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/data': { saveLeaderboardSetting() {} }, '../SongList/components/PlatformBar': 'PlatformBar', './listAction': {},
  }).default
  const grid = Screen({ initialSource: 'kg', componentId: 'browse' }).props.children.props
  assert.deepEqual([grid.ListHeaderComponent.props.children].flat().filter(Boolean).map(node => node.type), ['PlatformBar'])
  assert.deepEqual(grid.data, boards)
  const cell = grid.renderItem({ item: boards[0] })
  const body = cell.props.children.props.children[0].props
  assert.equal(body.children[1].props.numberOfLines, 2)
  const { length, offset } = grid.getItemLayout(null, 1)
  assert.equal(offset, length)
  assert.equal(Object.assign({}, ...[cell.props.style].flat()).height, length)
  assert.ok(length >= 96 + 24 + 2 * 12 + 12)
  body.onPress()
  assert.deepEqual(pushes, [['browse', { id: 'kg_1', name: 'Top', source: 'kg', author: '' }, 'leaderboard']])
})
