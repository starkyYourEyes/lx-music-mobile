const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const tokens = load('src/components/ui/tokens.ts')

/**
 * 音乐库的列表和一根手指。竖屏时列表外面是左右翻页的容器：手指移动超过 8dp，它就收走这次触摸（应用收到 cancel），
 * 除非界面在这之前声明了触摸归自己用。
 */
function setup() {
  const calls = []
  let owned = false
  const LibraryList = load('src/screens/Home/Views/Mylist/MyList/List.tsx', {
    'react-native': {
      FlatList: 'FlatList', Pressable: 'Pressable', View: 'View', StyleSheet: { create: styles => styles }, useWindowDimensions: () => ({ fontScale: 1 }),
      UIManager: { setJSResponder: (tag, block) => { owned = tag == 7 && block } },
    },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui/Cover': { Cover: 'Cover' }, '@/components/ui/Text': 'Text',
    '@/components/ui': { ...tokens, EmptyState: 'EmptyState', IconArt: 'IconArt', IconButton: 'IconButton' },
    '@/store/common/hook': { useFontSize: () => 1 }, '@/store/theme/hook': { useTheme: () => ({}) }, '@/lang': { useI18n: () => key => key },
    '@/utils/data': {}, '@/config/constant': {}, '../libraryLayout': {},
  }).default
  const entries = ['a', 'b', 'c', 'd'].map(id => ({ id, name: id, group: 'created', onPress() {}, onMore: () => { calls.push(['menu', id]) } }))
  const renderer = new Renderer()
  renderer.render(React.createElement(LibraryList, { sections: [{ id: 'created', entries }], scrollKey: 'all', onDrop: (from, to) => { calls.push(['drop', from, to]) } }))
  const page = () => renderer.getRenderOutput().props
  const row = name => {
    const { data, renderItem } = page().children.props
    return data.flatMap((item, index) => find(renderItem({ item, index }), 'Pressable')).find(({ props }) => props.accessibilityLabel == name).props
  }
  const at = y => ({ nativeEvent: { pageX: 100, pageY: 300 + y, target: 7 } })
  return {
    calls,
    pickUp: name => { row(name).onLongPress(at(0)) },
    /** 每次移动 4dp，然后放手 */
    moveAndRelease(distance) {
      for (let moved = 4; moved <= distance; moved += 4) {
        if (moved > 8 && !owned) {
          page().onTouchCancel()
          return
        }
        page().onTouchMove(at(moved))
      }
      page().onTouchEnd()
    },
  }
}
const find = (node, type) => !React.isValidElement(node) ? []
  : [...(node.type === type ? [node] : []), ...React.Children.toArray(node.props.children).flatMap(child => find(child, type))]

test('长按拿起一个歌单后，拖到别的歌单上放手就换到那里，外面的翻页容器不会把手指收走', () => {
  const { calls, pickUp, moveAndRelease } = setup()
  pickUp('a')
  moveAndRelease(tokens.size.row * 2)
  assert.deepEqual(calls, [['drop', 'a', 'c']])
})

test('长按后没有移动就放手，打开的是歌单的菜单', () => {
  const { calls, pickUp, moveAndRelease } = setup()
  pickUp('b')
  moveAndRelease(0)
  assert.deepEqual(calls, [['menu', 'b']])
})
