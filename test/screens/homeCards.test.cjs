const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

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

test('the fixed account header paints the theme background', () => {
  const Header = load(directory + 'AccountHeader.tsx', {
    'react-native': native, '@/components/ui': { ...tokens, ChipBar: 'ChipBar' }, '@/lang': lang,
    '@/core/platform': {}, '../../../Vertical/DrawerAccount': { AccountAvatar: 'AccountAvatar' },
    '@/store/theme/hook': { useTheme: () => ({ 'c-bg': '#121212' }) },
  }).default
  const header = render(Header, { value: 'netease', onChange() {} })
  assert.equal(Object.assign({}, ...[header.props.style].flat()).backgroundColor, '#121212')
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

test('home shelf height includes two title lines and a subtitle at the effective font scale', () => {
  const { homeShelfRowHeight } = load('src/components/ui/cardLayout.ts', { './tokens': tokens })
  // At 1× the header occupies 44 dp and the labels 48 + 20 dp; the row ends with an 8 dp gap.
  assert.equal(homeShelfRowHeight(1), 256)
  // At 2× the header needs 60 dp and the labels 96 + 39 dp.
  assert.equal(homeShelfRowHeight(2), 339)
  // Song cards keep the song name on one line, so their rows drop one title line.
  assert.equal(homeShelfRowHeight(1, 1), 232)
})

test('radio card row fits the 88 dp cover or three text lines, whichever is taller', () => {
  const { radioCardRowHeight } = load('src/components/ui/cardLayout.ts', { './tokens': tokens })
  assert.equal(radioCardRowHeight(1), 88 + 24 + 16)
  // At 2×: 2 × 39 + 48 + 8 = 134 dp of text.
  assert.equal(radioCardRowHeight(2), 134 + 24 + 16)
})

test('quick cards share a height that fits two title lines with app and system scaling', () => {
  const Cards = load(directory + 'SpecialCards.tsx', {
    'react-native': { ...native, useWindowDimensions: () => ({ fontScale: 1.6 }) },
    '@/components/ui/cardLayout': load('src/components/ui/cardLayout.ts', { './tokens': tokens }),
    '@/components/ui': { ...tokens, IconButton: 'Button' }, '@/components/ui/Text': 'Text',
    '@/components/ui/Cover': { Cover: 'Cover' }, '@/components/common/Icon': { Icon: 'Icon' },
    '@/lang': lang, '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/common/hook': { useFontSize: () => 1.25 },
  }).default
  const items = [{ kind: 'love', id: '1', title: 'Favorites' }, { kind: 'daily', id: '2', title: 'Daily recommendations' }]
  const grid = render(Cards, { items, isPlaying: () => false })
  const heights = grid.props.children.map(cell => Object.assign({}, ...[cell.props.children.props.style].flat()).height)
  assert.deepEqual(elements(grid, 'Text').map(line => line.props.numberOfLines), [2, 2])
  assert.equal(heights[0], heights[1])
  assert.ok(heights[0] >= 78)
})

test('shelf songs play on tap and expose favorite, unfavorite and QQ feedback on long press', async() => {
  const song = { id: 'tx-1', source: 'tx', name: 'Song', singer: 'Singer', meta: {} }
  const favorites = new Map()
  const feedback = []
  let sheet
  let plays = 0
  const Song = load(directory + 'SongSection.tsx', {
    'react-native': native,
    '@/components/ui': {
      ...tokens, ...load('src/components/ui/musicActionItems.ts'), CoverCard: 'CoverCard', IconButton: 'IconButton',
      ActionSheet: { show: options => { sheet = options } },
    },
    '@/components/MusicAddModal': 'MusicAddModal', '@/lang': lang, '@/config/constant': { LIST_IDS: { LOVE: 'love' } },
    '@/core/list': {
      getListMusics: async id => favorites.get(id) ?? [],
      addListMusics: async(id, songs) => favorites.set(id, [...(favorites.get(id) ?? []), ...songs]),
      removeListMusics: async(id, ids) => favorites.set(id, favorites.get(id).filter(item => !ids.includes(item.id))),
    },
    '@/core/dislikeList': { hasDislike: () => false }, '@/core/player/tempPlayList': {}, '@/navigation': {},
    '@/store/player/hook': { useIsPlay: () => true, usePlayerMusicInfo: () => song },
    '@/store/setting/state': { setting: {} }, '@/utils/tools': {}, '../../Mylist/MusicList/listAction': {},
  }).default
  const props = { item: song, full: false, componentId: 'home', onPlay: () => { plays++ } }
  const tree = render(Song, { ...props, onFeedback: async(track, skip) => feedback.push([track, skip]) })
  const card = elements(tree, 'CoverCard')[0]
  card.props.onPress()
  assert.equal(plays, 1)
  await card.props.onLongPress()
  assert.equal(plays, 1)
  const labels = () => sheet.items.map(item => item.label)
  const select = label => sheet.onSelect(sheet.items.find(item => item.label === label).id)
  assert.deepEqual(labels().sort(), [
    'play', 'play_later', 'add_to', 'copy_name', 'music_source_detail', 'ui_song_comments', 'dislike',
    'ui_favorite_song', 'home_qq_love', 'home_qq_skip',
  ].sort())
  select('ui_favorite_song')
  assert.deepEqual(favorites.get('love'), [song])
  await card.props.onLongPress()
  assert.ok(labels().includes('ui_unfavorite_song'))
  assert.ok(!labels().includes('ui_favorite_song'))
  select('home_qq_love')
  select('home_qq_skip')
  assert.deepEqual(feedback, [[song, false], [song, true]])
  select('ui_unfavorite_song')
  assert.deepEqual(favorites.get('love'), [])
  assert.equal(elements(tree, 'IconButton').length, 0)
  await elements(render(Song, props), 'CoverCard')[0].props.onLongPress()
  assert.ok(!labels().includes('home_qq_love') && !labels().includes('home_qq_skip'))
})

test('only the private radar card offers independent play, pause and resume', () => {
  const listState = { tempListMeta: { id: 'other' } }
  let playing = true
  const calls = []
  const Playlist = load(directory + 'PlaylistRail.tsx', {
    'react-native': native, '@/components/ui': { ...tokens, CoverCard: 'CoverCard', PlayButton: 'PlayButton', IconButton: 'IconButton' },
    '@/lang': lang, '@/config/constant': { LIST_IDS: { TEMP: 'temp' } }, '@/store/list/state': listState,
    '@/store/player/hook': { useIsPlay: () => playing, usePlayInfo: () => ({ playerListId: 'temp' }) },
    '@/core/player/player': { play: () => calls.push('resume'), pause: () => calls.push('pause') },
    '@/core/init/deeplink/playSonglist': { playSonglist: async(source, id) => calls.push([source, id]) },
    '@/core/netease/helpers': { PRIVATE_RADAR_PLAYLIST_ID: 'radar' }, '@/utils/tools': {},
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
