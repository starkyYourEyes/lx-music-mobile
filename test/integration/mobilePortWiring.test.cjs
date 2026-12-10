const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const load = require('../helpers/load-ts-module.cjs')

const read = relativePath => fs.readFileSync(path.join(__dirname, '../..', relativePath), 'utf8')

test('private FM preview does not replace the shared temp list before entry', () => {
  const source = read('src/store/privateFm/action.ts')
  const prepare = source.slice(
    source.indexOf('export const preparePrivateFmQueue'),
    source.indexOf('export const enterPrivateFmMode'),
  )
  const enter = source.slice(
    source.indexOf('export const enterPrivateFmMode'),
    source.indexOf('export const exitPrivateFmMode'),
  )

  assert.doesNotMatch(prepare, /setTempList\(/)
  assert.match(enter, /setTempList\(PRIVATE_FM_TEMP_LIST_ID, state\.privateFmList\)/)
})

test('primary tabs and search expose the former navigation destinations', () => {
  const bottom = read('src/screens/Home/Vertical/BottomNav.tsx')
  const search = read('src/screens/Home/Views/Search/index.tsx')
  assert.match(bottom, /NAV_MENUS.map/)
  assert.match(bottom, /setNavActiveId\(id\)/)
  assert.match(search, /<BlankView\b/)
  const pushed = []
  const tokens = load('src/components/ui/tokens.ts')
  const browse = load('src/screens/Home/Views/Search/BlankView/index.tsx', {
    react: { useEffect() {}, useState: initial => [initial, () => {}], useMemo: fn => fn() },
    'react-native': { FlatList: 'List', View: 'View', StyleSheet: { create: value => value } },
    '@/components/ui': { ...tokens, BrowseTile: 'Tile', SectionHeader: 'Header' },
    '@/core/songlist': {}, '@/lang': { useI18n: () => key => key },
    '@/navigation': { navigations: { pushBrowseScreen: (...args) => pushed.push(args) } },
    '@/store/common/state': { componentIds: { home: 'home-stack' } },
    '@/store/leaderboard/state': { sources: ['kg'] }, '@/store/songlist/state': { sources: ['wy'] },
    '@/store/setting/hook': { useSettingValue: () => false }, '@/utils/data': {},
    '../browseTiles': load('src/screens/Home/Views/Search/browseTiles.ts'),
    './HistorySearch': 'History', './HotSearch': 'Hot',
  }).default
  const { data, renderItem } = browse({ source: 'all', onSearch() {} }).props
  for (const item of data) renderItem({ item }).props.children.props.onPress()
  assert.deepEqual(pushed, [
    ['home-stack', { kind: 'leaderboard', source: 'kg' }],
    ['home-stack', { kind: 'songlist', source: 'wy', tagId: '' }],
  ])
})

test('vertical settings renders every declared listening-time destination', () => {
  const base = 'src/screens/Home/Views/Setting'
  const sections = load(base + '/sections.ts')
  const mocks = {
    '../sections': sections,
    'react-native': { FlatList: 'List', ScrollView: 'Scroll', View: 'View' },
    '@/components/ui': { size: { row: 64, touch: 44 }, SectionHeader: 'Header', SettingRow: 'Row' },
    '@/lang': { useI18n: () => key => key },
  }
  for (const section of sections.SETTING_SECTIONS) {
    for (const block of section.blocks) mocks['../settings/' + block.replace(/\/index$/, '')] = block
  }
  const Settings = load(base + '/Vertical/Main.tsx', mocks).default
  let opened
  const onOpen = page => { opened = page }
  const home = Settings({ onOpen }).props
  assert.equal(home.data.length, 13)
  for (const item of home.data) {
    const row = home.renderItem({ item }).props.children[1]
    row.props.control.onPress()
    const section = sections.SETTING_SECTIONS.find(page => page.id === opened)
    const page = Settings({ section, onOpen })
    if (opened === 'listening_time') {
      assert.equal(page.type, 'ListeningTime')
      continue
    }
    const modules = page.props.children.map(element => {
      if (element.type !== 'Row') return element.type
      element.props.control.onPress()
      assert.equal(opened, 'diagnostics')
      return 'Other/Log'
    })
    assert.deepEqual(modules, section.blocks)
  }
})

test('recommend screen exposes recent plays and records them only after playback starts', () => {
  const recommend = read('src/screens/Home/Views/Recommend/index.tsx')
  const player = read('src/core/player/player.ts')
  const playerEvent = read('src/core/init/player/playerEvent.ts')
  const handlePlaying = playerEvent.slice(
    playerEvent.indexOf('const handlePlaying'),
    playerEvent.indexOf('const handleEmpied'),
  )
  assert.match(recommend, /useRecentPlayList\(\)/)
  assert.match(recommend, /id: 'recent_playlists',\s*title: t\('home_recent_playlists'\),\s*playlists: history/)
  assert.match(recommend, /case 'recent': navigations\.pushRecentPlayScreen/)
  assert.doesNotMatch(player, /addRecentPlayMusic\(/)
  assert.match(handlePlaying, /addRecentPlayMusic\(/)
})

test('WebDAV list disables every mutating list-level action', () => {
  const source = read('src/screens/Home/Views/Mylist/MyList/ListMenu.tsx')
  assert.match(source, /const isWebDAVList = listInfo\.id == LIST_IDS\.WEBDAV/)
  for (const action of ['sort', 'duplicateMusic', 'import']) {
    assert.match(source, new RegExp(`action: '${action}', disabled: isWebDAVList`))
  }
})

test('previous-list persistence captures the non-WebDAV id passed to the throttle', () => {
  const source = read('src/utils/data.ts')
  assert.match(source, /throttle\(\(id: string\) => \{[\s\S]*saveData\(listPrevSelectIdKey, id\)/)
  assert.match(source, /saveListPrevSelectIdThrottle\(id\)/)
})
