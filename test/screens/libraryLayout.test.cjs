const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const directory = 'src/screens/Home/Views/Mylist/'
const tokens = load('src/components/ui/tokens.ts')
const theme = { useTheme: () => ({}) }
const lang = { useI18n: () => key => key }
const native = { View: 'View', FlatList: 'FlatList', Pressable: 'Pressable', TouchableOpacity: 'Chip', StyleSheet: { create: styles => styles } }
const layoutModule = () => load(directory + 'libraryLayout.ts', { '@/components/ui/tokens': tokens })

for (const [name, width, height, landscape, columns] of [
  ['竖屏 411×600 保持两列并完整显示首行', 411, 600, false, 2],
  ['横屏 480×250 显示三列并完整显示首行', 480, 250, true, 3],
  ['平板 900×700 显示五列并完整显示首行', 900, 700, true, 5],
]) {
  test(name, () => {
    const layout = layoutModule().getLibraryGridLayout(width, height, landscape, 1)
    assert.equal(layout.columns, columns)
    assert.ok(layout.side >= 2 * tokens.size.cover)
    assert.ok(layout.side * columns + (columns - 1) * tokens.space.medium <= width - 2 * tokens.space.gutter)
    assert.ok(layout.rowHeight >= layout.side + tokens.size.touch + tokens.space.gutter)
    assert.ok(layout.rowHeight <= height)
    if (!landscape) assert.equal(layout.side, 183.5)
  })
}

test('大字号横屏网格保留两行文字和最小封面', () => {
  const { getLibraryGridLayout } = layoutModule()
  // At double font size the two labels need 87 dp, plus 16 dp for spacing.
  const layout = getLibraryGridLayout(480, 199, true, 2)
  assert.equal(layout.columns, 4)
  assert.equal(layout.side, 2 * tokens.size.cover)
  assert.equal(layout.rowHeight, 199)
})

test('平台歌单按实测列表高度扣除选择器和分组标题', () => {
  const LibraryList = load(directory + 'MyList/List.tsx', {
    'react-native': { ...native, useWindowDimensions: () => ({ width: 914, height: 411, fontScale: 1 }) },
    '@/components/common/Icon': {}, '@/components/ui': { ...tokens, EmptyState: 'Empty' }, '@/components/ui/Cover': {}, '@/components/ui/Text': 'Text',
    '@/store/common/hook': { useFontSize: () => 1 }, '@/store/theme/hook': theme, '@/lang': lang,
    '@/utils/data': {}, '@/config/constant': {}, '../libraryLayout': layoutModule(),
  }).default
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
  page().onLayout(layout(480, 250))
  const { offset, length } = list().getItemLayout(null, 1)
  assert.equal(offset, 88)
  assert.ok(offset + length <= 250, `首行底边为 ${offset + length} dp`)
  assert.equal(list().data[1].entries.length, 4)
  renderer.unmount()
})

test('筛选标签在横屏边栏换行，竖屏保持横向单行', () => {
  const { ChipBar } = load('src/components/ui/ChipBar.tsx', {
    'react-native': native, './tokens': tokens, './Text': 'Text', '@/store/theme/hook': theme,
  })
  const { LibraryControls } = load(directory + 'LibraryHeader.tsx', {
    'react-native': native, '@/components/ui': { ...tokens, ChipBar }, '@/components/ui/Text': 'Text',
    '@/components/common/Icon': { Icon: 'Icon' }, '@/lang': lang, '../../Vertical/DrawerAccount': {}, '@/core/common': {},
    '@/store/theme/hook': theme, '@/store/common/hook': {},
  })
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
