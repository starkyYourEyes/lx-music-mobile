const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const { createRenderer } = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const tokens = load('src/components/ui/tokens.ts')
const { getDetailLayout: getLayout } = load('src/screens/ListDetail/layout.ts', {
  '@/components/ui/tokens': tokens,
  '@/utils/common': load('src/utils/common.ts'),
})

test('portrait keeps the centered 60% cover and the shared orientation breakpoint', () => {
  const portrait = getLayout(411, 914, 800, 100)
  assert.equal(portrait.horizontal, false)
  assert.equal(portrait.coverSize, 247)
  assert.equal(getLayout(720, 600, 490, 100).horizontal, false)
  assert.equal(getLayout(721, 600, 490, 100).horizontal, true)
})

test('landscape sizes the cover from the list viewport and reserves a full track row', () => {
  for (const [viewport, expected] of [[300, 135], [325, 146]]) {
    const layout = getLayout(914, 411, viewport, 100)
    assert.equal(layout.horizontal, true)
    assert.equal(layout.coverSize, expected)
    assert.ok(layout.maxHeaderHeight >= layout.coverSize)
    assert.ok(viewport - layout.maxHeaderHeight >= tokens.size.row)
  }
})

test('cover scale clamps at 80% and 140% within the landscape size budget', () => {
  for (const [scale, portrait, landscape] of [[70, 197, 108], [80, 197, 108], [140, 345, 189], [150, 345, 189]]) {
    assert.equal(getLayout(411, 914, 800, scale).coverSize, portrait)
    assert.equal(getLayout(914, 411, 300, scale).coverSize, landscape)
  }
  assert.equal(getLayout(640, 330, 220, 80).coverSize, 96)
  assert.equal(getLayout(1280, 800, 700, 140).coverSize, 192)
  assert.ok(getLayout(640, 250, 150, 80).coverSize + 16 + tokens.size.row <= 150)
})

test('rotating an expanded detail puts controls beside the cover and limits the description to two lines', () => {
  const Header = load('src/screens/ListDetail/Header.tsx', {
    'react-native': { StyleSheet: { create: styles => styles }, TouchableOpacity: 'Button', View: 'View' },
    '@/components/ui': { ...tokens, GradientView: 'Gradient', IconButton: 'IconButton', PlayButton: 'PlayButton' },
    '@/components/ui/Cover': { Cover: 'Cover' }, '@/components/ui/Text': 'Text',
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
  }).default
  const renderer = createRenderer()
  const render = layout => renderer.render(React.createElement(Header, { layout, description: 'Description' }))
  const children = element => React.Children.toArray(element.props.children)
    .flatMap(child => child.type === React.Fragment ? children(child) : [child])
  const portrait = { horizontal: false, coverSize: 247 }
  render(portrait)
  children(renderer.getRenderOutput()).find(child => child.type === 'Button').props.onPress()
  render({ horizontal: true, coverSize: 135, maxHeaderHeight: 236 })
  const header = renderer.getRenderOutput()
  const style = Object.assign({}, ...[header.props.style].flat())
  assert.equal(style.flexDirection, 'row')
  assert.equal(style.maxHeight, 236)
  const [cover, info] = children(header)
  assert.equal(cover.props.size, 135)
  assert.equal(children(info).find(child => child.props.children === 'Description').props.numberOfLines, 2)
  assert.ok(children(children(info).at(-1)).some(child => child.type === 'PlayButton'))
  render(portrait)
  assert.equal(children(renderer.getRenderOutput()).find(child => child.type === 'Button').props.children.props.numberOfLines, undefined)
  renderer.unmount()
})

test('sticky title and actions follow the measured header after rotation without another scroll', () => {
  const renderer = createRenderer()
  const effects = []
  const { useDetailScroll } = load('src/screens/ListDetail/useDetailScroll.ts', {
    react: { ...React, useLayoutEffect: (effect, deps) => React.useMemo(() => { effects.push(effect) }, deps) },
    'react-native': { Animated: { Value: class { setValue() {} } } },
    '@/components/ui/tokens': tokens, '@/utils/data': {}, './model': load('src/screens/ListDetail/model.ts'),
  })
  function Screen({ layout }) {
    return React.createElement('List', useDetailScroll(undefined, layout, 300, false, 0))
  }
  function render(layout) {
    renderer.render(React.createElement(Screen, { layout }))
    for (const effect of effects.splice(0)) effect()
    return renderer.getRenderOutput().props
  }
  const portrait = { horizontal: false, coverSize: 247 }
  const landscape = { horizontal: true, coverSize: 135, maxHeaderHeight: 236 }
  const list = render(portrait)
  list.onScroll({ nativeEvent: { contentOffset: { y: 150 } } })
  assert.equal(render(portrait).sticky, false)
  render(landscape).setHeaderHeight(190)
  assert.equal(render(landscape).showAfter, 134)
  assert.equal(render(landscape).sticky, true)
  assert.equal(render(portrait).showAfter, 247)
  assert.equal(render(portrait).sticky, false)
  renderer.unmount()
})
