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
  assert.match(enter, /setTempList\(PRIVATE_FM_TEMP_LIST_ID, songs\)/)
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
    'react-native': { FlatList: 'List', View: 'View', StyleSheet: { create: value => value }, useWindowDimensions: () => ({ fontScale: 1 }) },
    '@/components/PlatformPicker': { platformIcon: source => source + '-mark' }, '@/store/common/hook': { useFontSize: () => 1 },
    '@/components/ui': { ...tokens, BrowseTile: 'Tile', SectionHeader: 'Header' }, '@/components/ui/cardLayout': { browseTileHeight: () => 72 },
    '@/core/songlist': {}, '@/lang': { useI18n: () => key => key },
    '@/navigation': { navigations: { pushBrowseScreen: (...args) => pushed.push(args) } },
    '@/store/common/state': { componentIds: { home: 'home-stack' } },
    '@/store/leaderboard/state': { sources: ['kg'] }, '@/store/songlist/state': { sources: ['wy'] },
    '@/store/setting/hook': { useSettingValue: () => false }, '@/utils/data': {},
    '../browseTiles': load('src/screens/Home/Views/Search/browseTiles.ts'),
    './HistorySearch': 'History', './HotSearch': 'Hot',
  }).default
  const { data, renderItem } = browse({ source: 'all', onSearch() {} }).props
  const buttons = data.map(item => renderItem({ item }).props.children.props)
  assert.deepEqual(buttons.map(button => button.icon), ['kg-mark', undefined])
  for (const button of buttons) button.onPress()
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
    'react-native': { ScrollView: 'Scroll', StyleSheet: { create: value => value }, TouchableOpacity: 'Button', View: 'View' },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui/Text': 'Text', '../components/Section': 'Group',
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), SettingRow: 'Row' },
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
  }
  for (const section of sections.SETTING_SECTIONS) {
    for (const block of section.blocks) mocks['../settings/' + block.replace(/\/index$/, '')] = block
  }
  const Settings = load(base + '/Vertical/Main.tsx', mocks).default
  let opened
  const onOpen = page => { opened = page }
  const groups = Settings({ onOpen }).props.children
  assert.ok(groups.every(group => group.type === 'Group' && group.props.title))
  const entries = groups.flatMap(group => group.props.children)
  assert.equal(entries.length, 13)
  for (const entry of entries) {
    entry.props.onPress()
    const section = sections.SETTING_SECTIONS.find(page => page.id === opened)
    const page = Settings({ section, onOpen })
    if (opened === 'listening_time') {
      assert.equal(page.type, 'ListeningTime')
      continue
    }
    const modules = page.props.children.map(element => {
      if (element.type !== 'Group') return element.type
      element.props.children.props.control.onPress()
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
  let sheet
  const { showListMenu } = load('src/screens/Home/Views/Mylist/MyList/ListMenu.tsx', {
    '@/components/ui': { ActionSheet: { show: options => { sheet = options } } }, '@/config/constant': { LIST_IDS: { WEBDAV: 'webdav' } },
    '@/store/list/state': { userList: [], fetchingListStatus: {} }, '@/store/setting/state': { setting: {} }, '@/utils/musicSdk': {},
  })
  const ran = []
  const actions = { sort: () => ran.push('sort'), duplicate: () => ran.push('duplicate'), importFile: () => ran.push('import') }
  const mutating = ['sort', 'duplicateMusic', 'import']
  const disabled = id => {
    showListMenu({ id }, { title: 'List' }, actions)
    for (const action of mutating) sheet.onSelect(action)
    return mutating.map(action => !!sheet.items.find(item => item.id === action).disabled)
  }
  assert.deepEqual(disabled('webdav'), [true, true, true])
  assert.deepEqual(ran, [])
  assert.deepEqual(disabled('default'), [false, false, false])
  assert.deepEqual(ran, ['sort', 'duplicate', 'import'])
})

test('previous-list persistence captures the non-WebDAV id passed to the throttle', () => {
  const source = read('src/utils/data.ts')
  assert.match(source, /throttle\(\(id: string\) => \{[\s\S]*saveData\(listPrevSelectIdKey, id\)/)
  assert.match(source, /saveListPrevSelectIdThrottle\(id\)/)
})
