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
  const source = read('src/screens/Home/Views/Setting/Vertical/Main.tsx')
  assert.match(source, /import ListeningTime from '\.\.\/settings\/ListeningTime'/)
  assert.match(source, /case 'listening_time': return <ListeningTime \/>/)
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
  assert.match(recommend, /id: 'recent_play',\s*title: t\('recent_play'\),\s*songs: recent/)
  assert.match(recommend, /section\.id == 'recent_play'\) navigations\.pushRecentPlayScreen/)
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
