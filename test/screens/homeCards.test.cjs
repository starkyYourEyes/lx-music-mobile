const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

const directory = 'src/screens/Home/Views/Recommend/components/'
const tokens = load('src/components/ui/tokens.ts')
const native = { View: 'View', TouchableOpacity: 'TouchableOpacity', StyleSheet: { create: styles => styles } }
const lang = { useI18n: () => key => key }

function render(component, props) {
  const renderer = new Renderer()
  renderer.render(React.createElement(component, props))
  return renderer.getRenderOutput()
}

function elements(node, type) {
  if (!React.isValidElement(node)) return []
  return [...(node.type === type ? [node] : []), ...React.Children.toArray(node.props.children).flatMap(child => elements(child, type))]
}

test('the fixed account header paints the theme background and leaves the avatar to the rail in landscape', () => {
  let landscape = false
  const Header = load(directory + 'AccountHeader.tsx', {
    'react-native': native, '@/components/ui': { ...tokens, ChipBar: 'ChipBar' }, '@/lang': lang,
    '@/core/platform': {}, '../../../Vertical/DrawerAccount': { AccountButton: 'AccountButton' },
    '@/store/theme/hook': { useTheme: () => ({ 'c-bg': '#121212' }) }, '@/utils/hooks': { useHorizontalMode: () => landscape },
  }).default
  for (landscape of [false, true]) {
    const header = render(Header, { value: 'netease', onChange() {} })
    assert.equal(Object.assign({}, ...[header.props.style].flat()).backgroundColor, '#121212')
    assert.equal(elements(header, 'AccountButton').length, landscape ? 0 : 1)
  }
})

test('cover cards allow two title lines and reserve one subtitle line', () => {
  const { CoverCard } = load('src/components/ui/CoverCard.tsx', {
    'react-native': native, './tokens': tokens, './Text': 'Text', './Cover': { Cover: 'Cover' },
    '@/store/theme/hook': { useTheme: () => ({}) },
  })
  for (const subtitle of ['', 'Singer '.repeat(30)]) {
    const card = render(CoverCard, { size: 128, shape: 'square', title: 'Title '.repeat(30), subtitle, onPress() {} })
    assert.deepEqual(elements(card, 'Text').map(line => line.props.numberOfLines), [2, 1])
    assert.ok(elements(card, 'Text')[1].props.children)
  }
})

test('home shelf cards drop the blank subtitle line so rows end at their content', () => {
  const { CoverCard } = load('src/components/ui/CoverCard.tsx', {
    'react-native': native, './tokens': tokens, './Text': 'Text', './Cover': { Cover: 'Cover' },
    '@/store/theme/hook': { useTheme: () => ({}) },
  })
  const card = subtitle => render(CoverCard, { size: 128, shape: 'square', title: 'Title', subtitle, reserveSubtitle: false, onPress() {} })
  assert.equal(elements(card(''), 'Text').length, 1)
  assert.equal(elements(card('Singer'), 'Text').length, 2)
})

test('quick cards share a height that fits two title lines with app and system scaling', () => {
  const Cards = load(directory + 'SpecialCards.tsx', {
    'react-native': { ...native, useWindowDimensions: () => ({ fontScale: 1.6 }) },
    '@/components/ui/cardLayout': load('src/components/ui/cardLayout.ts', { './tokens': tokens }),
    '@/components/ui': { ...tokens, IconArt: 'IconArt', IconButton: 'Button' }, '@/components/ui/Text': 'Text',
    '@/components/ui/Cover': { Cover: 'Cover' },
    '@/lang': lang, '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/common/hook': { useFontSize: () => 1.25 },
  }).default
  const items = [{ kind: 'love', id: '1', title: 'Favorites' }, { kind: 'daily', id: '2', title: 'Daily recommendations' }]
  const grid = render(Cards, { items, isPlaying: () => false })
  const heights = grid.props.children.map(cell => Object.assign({}, ...[cell.props.children.props.style].flat()).height)
  assert.deepEqual(elements(grid, 'Text').map(line => line.props.numberOfLines), [2, 2])
  assert.equal(heights[0], heights[1])
  assert.ok(heights[0] >= 78)
})

test('shelf songs play on tap and expose favorite, unfavorite and QQ feedback in their menu', async t => {
  const song = { id: 'tx-1', source: 'tx', name: 'Song', singer: 'Singer', meta: {} }
  const favorites = new Map()
  const i18n = global.i18n
  global.i18n = { t: key => key }
  t.after(() => { global.i18n = i18n })
  const feedback = []
  const shared = []
  let canAddToParty
  let sheet
  let plays = 0
  const Song = load(directory + 'SongSection.tsx', {
    '@/utils/errorText': errorTexts,
    'react-native': native,
    '@/components/ui': {
      ...tokens, ...load('src/components/ui/musicActionItems.ts'), TrackRow: 'TrackRow',
      ActionSheet: { show: options => { sheet = options } },
    },
    '@/components/MusicAddModal': 'MusicAddModal', '@/lang': lang,
    '@/core/favorite': load('src/core/favorite.ts', {
      '@/utils/errorText': errorTexts,
      '@/core/player/helpers': {}, '@/store/player/state': {},
      '@/config/constant': { LIST_IDS: { LOVE: 'love' } }, '@/store/setting/state': { setting: {} }, '@/utils/tools': { toast() {} },
      '@/core/list': {
        getListMusics: async id => favorites.get(id) ?? [],
        addListMusics: async(id, songs) => favorites.set(id, [...(favorites.get(id) ?? []), ...songs]),
        removeListMusics: async(id, ids) => favorites.set(id, favorites.get(id).filter(item => !ids.includes(item.id))),
      },
    }),
    '@/core/dislikeList': { hasDislike: () => false }, '@/core/player/tempPlayList': {}, '@/navigation': {},
    '@/core/party': { canAddToPartyQueue: () => canAddToParty, addToPartyQueue: async songs => { shared.push(...songs) } },
    '@/store/player/hook': { useIsPlay: () => true, usePlayerMusicInfo: () => song },
    '@/utils/tools': {}, '../../Mylist/MusicList/listAction': {},
  }).default
  const props = { item: song, componentId: 'home', onPlay: () => { plays++ } }
  const row = (extra = {}) => elements(render(Song, { ...props, ...extra }), 'TrackRow')[0].props
  const openMenu = async track => {
    sheet = undefined
    track.onMore()
    while (!sheet) await new Promise(resolve => setImmediate(resolve))
  }
  const track = row({ onFeedback: async song => feedback.push(song) })
  assert.deepEqual([track.title, track.subtitle, track.active, track.playing], ['Song', 'Singer', true, true])
  track.onPress()
  assert.equal(plays, 1)
  await openMenu(track)
  assert.equal(plays, 1)
  const labels = () => sheet.items.map(item => item.label)
  const select = label => sheet.onSelect(sheet.items.find(item => item.label === label).id)
  assert.deepEqual(labels().sort(), [
    'play', 'play_later', 'add_to', 'copy_name', 'music_source_detail', 'ui_song_comments', 'dislike',
    'ui_favorite_song', 'home_qq_skip',
  ].sort())
  select('ui_favorite_song')
  assert.deepEqual(favorites.get('love'), [song])
  await openMenu(track)
  assert.ok(labels().includes('ui_unfavorite_song'))
  assert.ok(!labels().includes('ui_favorite_song'))
  select('home_qq_skip')
  assert.deepEqual(feedback, [song])
  select('ui_unfavorite_song')
  assert.deepEqual(favorites.get('love'), [])
  await openMenu(row())
  assert.ok(!labels().includes('home_qq_skip'))
  canAddToParty = true
  await openMenu(row())
  select('party_queue_add_song')
  assert.deepEqual(shared, [song])
})

test('only the private radar card offers independent play, pause and resume', () => {
  const listState = { tempListMeta: { id: 'other' } }
  let playing = true
  const calls = []
  const Playlist = load(directory + 'PlaylistRail.tsx', {
    '@/utils/errorText': errorTexts,
    'react-native': native, '@/components/ui': { ...tokens, CoverCard: 'CoverCard', PlayButton: 'PlayButton', IconButton: 'IconButton' },
    '@/lang': lang, '@/config/constant': { LIST_IDS: { TEMP: 'temp' } }, '@/store/list/state': listState,
    '@/store/player/hook': { useIsPlay: () => playing, usePlayInfo: () => ({ playerListId: 'temp' }) },
    '@/core/player/player': { play: () => calls.push('resume'), pause: () => calls.push('pause') },
    '@/core/init/deeplink/playSonglist': { playSonglist: async(source, id) => calls.push([source, id]) },
    '@/shared/platform-api/netease/playlist': { NETEASE_PRIVATE_RADAR_PLAYLIST_ID: 'radar' }, '@/utils/tools': {},
  }).default
  const card = (id, source = 'wy') => render(Playlist, {
    item: { id, source, name: id, author: '' }, full: false, onOpen: item => calls.push(['open', item.id]),
  })
  const radar = card('radar')
  elements(radar, 'CoverCard')[0].props.onPress()
  const button = tree => elements(tree, 'PlayButton')[0]?.props
  assert.equal(button(radar)?.size, 40)
  const overlay = elements(radar, 'View').find(view => view.props.children?.type === 'PlayButton')
  assert.equal(overlay.props.style.position, 'absolute')
  assert.equal(overlay.props.style.height, tokens.size.shelfCard)
  assert.equal(overlay.props.style.justifyContent, 'flex-end')
  assert.ok(overlay.props.style.right >= 0)
  assert.equal(button(radar).playing, false)
  button(radar).onPress()
  listState.tempListMeta.id = 'wy__radar'
  assert.equal(button(card('radar')).playing, true)
  button(card('radar')).onPress()
  playing = false
  assert.equal(button(card('radar')).playing, false)
  button(card('radar')).onPress()
  assert.deepEqual(calls, [['open', 'radar'], ['wy', 'radar'], 'pause', 'resume'])
  assert.equal(button(card('other')), undefined)
  assert.equal(button(card('radar', 'tx')), undefined)
})

test('home songs stand three in a column and the next column looks in from the right', () => {
  const { songColumns, songColumnWidth } = require('../helpers/load-functions.cjs')('src/screens/Home/Views/Recommend/homeShelf.tsx')
  assert.deepEqual(songColumns([1, 2, 3, 4, 5, 6, 7]), [[1, 2, 3], [4, 5, 6], [7]])
  assert.deepEqual(songColumns([]), [])
  for (const [width, columns] of [[320, 1], [411, 1], [659, 1], [720, 2], [1000, 3]]) {
    const column = songColumnWidth(width)
    const next = width - columns * column
    assert.ok(next >= 48 && next < 48 + columns, `${width}: ${next} left for the next column`)
  }
})
