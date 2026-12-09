const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('landscape library pins liked and recent lists and opens sorted playlists on the home stack', () => {
  const lists = ['webdav', 'default', 'love', 'zz', 'aa'].map(id => ({ id, name: id }))
  const tokens = load('src/components/ui/tokens.ts')
  const calls = []
  const Aside = load('src/screens/Home/Horizontal/Aside.tsx', {
    react: { memo: fn => fn, useMemo: fn => fn() },
    'react-native': { View: 'View', ScrollView: 'ScrollView', FlatList: 'FlatList', TouchableOpacity: 'Touch', StyleSheet: { create: value => value } },
    '@/utils/tools': { createStyle: value => value }, '@/theme': { BorderWidths: {} },
    '@/config/constant': { NAV_MENUS: [], LIST_IDS: { DEFAULT: 'default', LOVE: 'love', WEBDAV: 'webdav' } },
    '@/components/ui/tokens': tokens, '@/components/ui/Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' },
    '../Vertical/DrawerAccount': { AccountAvatar: 'Avatar' }, '@/lang': { useI18n: () => key => key },
    '@/core/common': {}, '@/store/common/hook': { useNavActiveId: () => 'nav_home', useStatusbarHeight: () => 12, useComponentIds: () => ({ home: 'home-stack' }) },
    '@/core/listProfile': { useListProfiles: () => ({ profiles: {} }) }, '@/store/list/hook': { useMyList: () => lists },
    '@/store/setting/hook': { useSettingValue: key => key == 'list.librarySort' ? 'name' : 100 },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/core/list': { setActiveList() {} },
    '../Views/Mylist/librarySort': load('src/screens/Home/Views/Mylist/librarySort.ts'),
    '@/navigation': { navigations: { pushListDetailScreen: (...args) => calls.push(args) } },
  }).default
  function findList(node) {
    if (!node?.props) return
    if (node.type == 'FlatList') return node.props
    return [node.props.children].flat(Infinity).map(findList).find(Boolean)
  }
  const list = findList(Aside())
  assert.ok(list, 'sidebar exposes the library as a virtualized list')
  for (const item of list.data) list.renderItem({ item }).props.onPress()
  assert.deepEqual(calls, [
    ['home-stack', { kind: 'my', listId: 'love' }],
    ['home-stack', { kind: 'virtual', id: 'recent' }],
    ...['aa', 'webdav', 'zz'].map(listId => ['home-stack', { kind: 'my', listId }]),
  ])
})
