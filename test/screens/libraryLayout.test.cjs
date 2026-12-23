const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

const directory = 'src/screens/Home/Views/Mylist/'
const tokens = load('src/components/ui/tokens.ts')
const theme = { useTheme: () => ({}) }
const lang = { useI18n: () => key => key }
const native = {
  View: 'View', FlatList: 'FlatList', Pressable: 'Pressable', TouchableOpacity: 'Chip',
  StyleSheet: { create: styles => styles }, useWindowDimensions: () => ({ width: 360, fontScale: 1 }),
}
const layoutModule = () => load(directory + 'libraryLayout.ts', {
  '@/components/ui/tokens': tokens, '@/components/ui/cardLayout': load('src/components/ui/cardLayout.ts', { './tokens': tokens }),
})

test('横屏由侧栏显示头像，搜索和音乐库不再重复头像与标题，音乐库操作仍在', () => {
  const mocks = {
    'react-native': native, '@/lang': lang, '@/store/theme/hook': theme, '../../Vertical/DrawerAccount': { AccountButton: 'Avatar' },
    '@/components/ui': { ...tokens, ChipBar: 'ChipBar', IconButton: 'IconButton', SearchField: 'SearchField' },
  }
  const { LibraryHeader } = load(directory + 'LibraryHeader.tsx', {
    ...mocks, '@/components/ui/Text': 'Text', '@/core/common': {}, '@/components/common/Icon': {},
  })
  const SearchHeader = load('src/screens/Home/Views/Search/Header.tsx', { ...mocks, '@/components/PlatformPicker': 'PlatformPicker' }).default
  function elements(node) {
    if (!React.isValidElement(node)) return []
    if (typeof node.type == 'function') return elements(node.type(node.props))
    return [node, ...React.Children.toArray(node.props.children).flatMap(elements)]
  }
  for (const [layout, landscape] of [['竖屏', false], ['横屏', true]]) {
    const search = elements(SearchHeader.render({ landscape, value: '', sources: [] }, null))
    assert.equal(search.some(node => node.type == 'Avatar'), !landscape, layout + ' 搜索头像')
    assert.ok(search.some(node => node.type == 'SearchField'), layout + ' 搜索框')
    const library = elements(LibraryHeader({ landscape, query: null }))
    assert.equal(library.some(node => node.props.children === 'nav_library'), !landscape, layout + ' 音乐库标题')
    assert.equal(library.some(node => node.type == 'Avatar'), !landscape, layout + ' 音乐库头像')
    for (const label of ['library_search', 'list_create']) {
      assert.ok(library.some(node => node.props.accessibilityLabel == label), layout + ' ' + label)
    }
  }
})

for (const [name, width, height, landscape, columns] of [
  ['竖屏 411×600 保持两列并完整显示首行', 411, 600, false, 2],
  ['横屏 470×300 排满三列并完整显示首行', 470, 300, true, 3],
  ['横屏 480×250 显示三列并完整显示首行', 480, 250, true, 3],
  ['平板 900×700 显示五列并完整显示首行', 900, 700, true, 5],
]) {
  test(name, () => {
    const layout = layoutModule().getLibraryGridLayout(width, height, landscape, 1)
    assert.equal(layout.columns, columns)
    assert.ok(layout.side >= 2 * tokens.size.cover)
    const remaining = width - 2 * tokens.space.gutter - (layout.side * columns + (columns - 1) * tokens.space.medium)
    assert.ok(remaining >= 0 && remaining < layout.side, `行内剩余 ${remaining} dp`)
    assert.ok(layout.rowHeight >= layout.side + tokens.size.touch + tokens.space.gutter)
    assert.ok(layout.rowHeight <= height)
    if (!landscape) assert.equal(layout.side, 183.5)
  })
}

test('大字号横屏网格保留两行标题、一行副标题和最小封面', () => {
  const { getLibraryGridLayout } = layoutModule()
  // At double font size the three lines need 120 dp, even in a shorter viewport.
  const layout = getLibraryGridLayout(480, 199, true, 2)
  assert.equal(layout.columns, 4)
  assert.equal(layout.side, 2 * tokens.size.cover)
  assert.equal(layout.rowHeight, 232)
})

function loadLibraryList() {
  return load(directory + 'MyList/List.tsx', {
    'react-native': { ...native, useWindowDimensions: () => ({ width: 914, height: 411, fontScale: 1 }) },
    '@/components/common/Icon': {}, '@/components/ui': { ...tokens, EmptyState: 'Empty', IconButton: 'IconButton' }, '@/components/ui/Cover': {}, '@/components/ui/Text': 'Text',
    '@/store/common/hook': { useFontSize: () => 1 }, '@/store/theme/hook': theme, '@/lang': lang,
    '@/utils/data': {}, '@/config/constant': {}, '../libraryLayout': layoutModule(),
  }).default
}

test('音乐库网格标题最多两行，列表标题和副标题各一行', () => {
  const renderer = new Renderer()
  const List = loadLibraryList()
  const sections = [{ id: 'lists', entries: [{ id: 'playlist', name: 'Playlist title', subtitle: 'Author' }] }]
  for (const grid of [false, true]) {
    renderer.render(React.createElement(List, { sections, grid, landscape: false, scrollKey: 'all' }))
    const list = renderer.getRenderOutput().props.children.props
    const row = list.renderItem({ item: list.data[0], index: 0 })
    const [title, detail] = row.props.children[0].props.children[0].props.children[1].props.children
    const subtitle = React.Children.toArray(detail.props.children).at(-1)
    assert.deepEqual([title, subtitle].map(label => label.props.children), ['Playlist title', 'Author'])
    assert.deepEqual([title, subtitle].map(label => label.props.numberOfLines), [grid ? 2 : 1, 1])
  }
  renderer.unmount()
})

test('横屏首行接续置顶条目，有标题的歌单另起一行', () => {
  const renderer = new Renderer()
  const sections = [
    { id: 'pinned', entries: [{ id: 'love' }, { id: 'recent' }] },
    { id: 'lists', entries: [{ id: 'a' }, { id: 'b' }] },
    { id: 'group', heading: React.createElement('Heading'), entries: [{ id: 'c' }] },
  ]
  renderer.render(React.createElement(loadLibraryList(), { sections, grid: true, landscape: true, scrollKey: 'all' }))
  const page = renderer.getRenderOutput().props
  page.onLayout({ nativeEvent: { layout: { width: 470, height: 300 } } })
  page.children.props.ListHeaderComponent.props.onLayout({ nativeEvent: { layout: { height: 44 } } })
  const rows = renderer.getRenderOutput().props.children.props.data
  assert.deepEqual(rows.map(row => row.heading ? 'heading' : row.entries.map(entry => entry.id)),
    [['love', 'recent', 'a'], ['b'], 'heading', ['c']])
  renderer.unmount()
})

const flatStyle = style => Object.assign({}, ...[style].flat(Infinity))

test('平台歌单登录按钮外沿与页面左边距对齐', () => {
  const platform = { providers: [{ id: 'netease' }], getPlatformStatus: () => ({ loggedIn: false }), getAccountRevision: () => 0 }
  const { PlatformLogin } = load('src/screens/Home/Views/Recommend/components/PlatformHub.tsx', {
    '@/utils/errorText': errorTexts,
    'react-native': native, '@/components/common/Text': 'Text', '@/components/common/Image': 'Image',
    '@/lang': lang, '@/store/theme/hook': theme, '@/core/platform': platform, '@/core/platform/catalog': {},
    '@/core/platform/session': {}, '@/core/list': {}, '@/core/listProfile': {}, '@/store/privateFm/action': {},
    '@/screens/ListDetail/playback': {}, './LoginQrModal': 'Modal', './AccountHeader': {},
    '@/utils/tools': { createStyle: style => style },
    '@/components/ui/PillButton': load('src/components/ui/PillButton.tsx', {
      'react-native': native, '@/components/common/Icon': {}, '@/store/theme/hook': theme, './Text': 'Text', './tokens': tokens,
    }),
  })
  const PlatformLists = load(directory + 'PlatformLists.tsx', {
    '@/utils/errorText': errorTexts,
    'react-native': native, '@/components/ui': { ...tokens, ChipBar: 'ChipBar' }, '@/components/ui/Text': 'Text',
    '@/lang': lang, '@/core/platform': platform, '@/core/platform/catalog': {}, '@/core/platform/session': {},
    '../../Vertical/DrawerAccount': { platformNames: { netease: 'home_netease' } }, '@/navigation': {}, '@/store/common/state': {},
    '../Recommend/components/PlatformHub': { PlatformLogin }, './LibraryHeader': {}, './MyList/List': 'LibraryList',
    '@/screens/ListDetail/playback': {}, '@/store/player/hook': { usePlayInfo: () => ({}) }, '@/store/theme/hook': theme,
    './librarySort': {}, '@/utils/tools': {}, '@/utils/imageUri': load('src/utils/imageUri.ts'),
  }).default
  const renderer = new Renderer()
  renderer.render(React.createElement(PlatformLists))
  renderer.render(renderer.getRenderOutput())
  function buttonLeft(node, left = 0) {
    if (!React.isValidElement(node)) return undefined
    if (typeof node.type === 'function') {
      renderer.render(node)
      return buttonLeft(renderer.getRenderOutput(), left)
    }
    const style = flatStyle(node.props.style)
    left += style.marginLeft ?? style.marginHorizontal ?? style.margin ?? 0
    if (node.props.accessibilityRole === 'button') return left
    left += style.paddingLeft ?? style.paddingHorizontal ?? style.padding ?? 0
    for (const child of React.Children.toArray(node.props.children)) {
      const offset = buttonLeft(child, left)
      if (offset !== undefined) return offset
    }
  }
  assert.equal(buttonLeft(renderer.getRenderOutput().props.header), tokens.space.gutter)
  renderer.unmount()
})

test('网格标题紧贴封面且更多按钮位于标题区，列表标题仍居中', () => {
  const renderer = new Renderer()
  const List = loadLibraryList()
  const entry = { id: 'mine', name: 'Mix', onMore() {} }
  for (const grid of [false, true]) {
    renderer.render(React.createElement(List, { sections: [{ id: 'lists', entries: [entry] }], grid, scrollKey: 'all' }))
    const page = renderer.getRenderOutput().props
    page.onLayout({ nativeEvent: { layout: { width: 360, height: 640 } } })
    const list = renderer.getRenderOutput().props.children.props
    const row = list.renderItem({ item: list.data[0], index: 0 })
    const [main, more] = row.props.children[0].props.children
    const [artwork, labels] = main.props.children
    const layout = flatStyle(main.props.style)
    const labelStyle = flatStyle(labels.props.style)
    assert.equal(labelStyle.justifyContent ?? 'flex-start', grid ? 'flex-start' : 'center')
    if (grid) {
      assert.equal(layout.gap, tokens.space.small)
      const labelTop = layout.paddingTop + artwork.props.side + layout.gap
      const button = flatStyle(more.props.style)
      const height = list.data[0].length
      const buttonTop = button.top ?? height - button.bottom - tokens.size.touch
      assert.ok(buttonTop >= labelTop && buttonTop + tokens.size.touch <= height)
      assert.ok(labelStyle.paddingRight >= tokens.size.touch)
    }
  }
  renderer.unmount()
})

test('平台歌单按实测列表高度扣除选择器和分组标题', () => {
  const LibraryList = loadLibraryList()
  const renderer = new Renderer()
  const entries = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: 'List ' + i }))
  renderer.render(React.createElement(LibraryList, {
    sections: [{ id: 'created', heading: React.createElement('Heading'), entries }],
    grid: true, landscape: true, header: React.createElement('Selector'), scrollKey: 'platform:netease',
  }))
  const page = () => renderer.getRenderOutput().props
  const list = () => page().children.props
  const layout = (width, height) => ({ nativeEvent: { layout: { width, height } } })
  page().onLayout(layout(480, 400))
  list().ListHeaderComponent.props.onLayout(layout(480, 44))
  assert.equal(list().data[1].entries.length, 2)
  // A smaller cover keeps the first row in view, down to the size that still has room for the menu button.
  for (const [height, columns, bottom] of [[268, 3, 268], [260, 4, 260], [250, 4, 260]]) {
    page().onLayout(layout(480, height))
    const { offset, length } = list().getItemLayout(null, 1)
    assert.equal(offset, 88)
    assert.equal(offset + length, bottom)
    assert.equal(list().data[1].entries.length, columns)
  }
  renderer.unmount()
})

test('横向标签随文字伸展并以屏幕两侧边距限制长词', () => {
  const { ChipBar } = load('src/components/ui/ChipBar.tsx', {
    'react-native': native, './tokens': tokens, './Text': 'Text', '@/store/theme/hook': theme,
  })
  const item = { id: 'platform', label: 'Platform playlists' }
  const list = ChipBar({ items: [item], value: item.id, onChange() {} }).props
  const touch = list.renderItem({ item }).props
  const style = flatStyle(touch.style)
  assert.equal(style.width, undefined)
  assert.equal(style.minWidth, tokens.size.touch)
  assert.equal(style.minHeight, tokens.size.touch)
  assert.equal(style.maxWidth, 328)
  assert.ok(flatStyle(touch.children.props.style).paddingHorizontal > 0)
  assert.equal(list.getItemLayout, undefined)
})

function loadLibraryControls() {
  const { ChipBar } = load('src/components/ui/ChipBar.tsx', {
    'react-native': native, './tokens': tokens, './Text': 'Text', '@/store/theme/hook': theme,
  })
  const { LibraryControls } = load(directory + 'LibraryHeader.tsx', {
    'react-native': native, '@/components/ui': { ...tokens, ChipBar }, '@/components/ui/Text': 'Text',
    '@/components/common/Icon': { Icon: 'Icon' }, '@/lang': lang, '../../Vertical/DrawerAccount': {}, '@/core/common': {},
    '@/store/theme/hook': theme, '@/store/common/hook': {},
  })
  return LibraryControls
}

test('音乐库筛选栏在滚动内容内保留两侧页边距', () => {
  const LibraryControls = loadLibraryControls()
  const controls = LibraryControls({ landscape: false, filter: null, sort: 'custom', grid: true })
  const bar = controls.props.children[0]
  const list = bar.type(bar.props)
  const parent = flatStyle(controls.props.style)
  const viewport = flatStyle(list.props.style)
  const content = flatStyle(list.props.contentContainerStyle)
  for (const side of ['Left', 'Right']) {
    const outer = (parent['padding' + side] ?? parent.paddingHorizontal ?? 0) +
      (viewport['margin' + side] ?? viewport.marginHorizontal ?? 0)
    assert.equal(outer, 0, side + ' viewport')
    assert.equal(content['padding' + side] ?? content.paddingHorizontal, tokens.space.gutter)
  }
})

test('筛选标签在横屏边栏换行，竖屏保持横向单行', () => {
  const LibraryControls = loadLibraryControls()
  const chips = landscape => {
    const controls = LibraryControls({ landscape, filter: null, sort: 'custom', grid: true })
    const bar = controls.props.children[0]
    return bar.type(bar.props)
  }
  const sidebar = chips(true)
  assert.equal(sidebar.type, native.View)
  const style = Object.assign({}, ...[sidebar.props.style].flat())
  assert.equal(style.flexDirection, 'row')
  assert.equal(style.flexWrap, 'wrap')
  assert.deepEqual(React.Children.map(sidebar.props.children, item => item.props.accessibilityLabel),
    ['nav_songlist', 'library_platform', 'library_local', 'library_cloud'])
  assert.equal(chips(false).props.horizontal, true)
})
