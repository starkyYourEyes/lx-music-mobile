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

test('portrait leaves most of the width to the title and keeps the shared orientation breakpoint', () => {
  const portrait = getLayout(411, 914, 800, 100)
  assert.equal(portrait.horizontal, false)
  assert.equal(portrait.coverSize, 132)
  for (const width of [320, 411, 720]) assert.ok(getLayout(width, 914, 800, 140).coverSize <= Math.round(width * 0.4))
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
  for (const [scale, portrait, landscape] of [[70, 105, 108], [80, 105, 108], [140, 164, 189], [150, 164, 189]]) {
    assert.equal(getLayout(411, 914, 800, scale).coverSize, portrait)
    assert.equal(getLayout(914, 411, 300, scale).coverSize, landscape)
  }
  assert.equal(getLayout(640, 330, 220, 80).coverSize, 96)
  assert.equal(getLayout(1280, 800, 700, 140).coverSize, 192)
  assert.ok(getLayout(640, 250, 150, 80).coverSize + 16 + tokens.size.row <= 150)
})

test('rotating an expanded detail puts controls beside the cover and limits the description to two lines', () => {
  const Header = load('src/screens/ListDetail/Header.tsx', {
    'react-native': { Animated: { View: 'AnimatedView' }, StyleSheet: { create: styles => styles }, TouchableOpacity: 'Button', View: 'View' },
    '@/components/ui': { ...tokens, Backdrop: 'Backdrop', IconButton: 'IconButton', PillButton: 'PillButton', RecordSleeve: 'RecordSleeve' },
    '@/components/ui/Text': 'Text',
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
  }).default
  const renderer = createRenderer()
  const scrollY = { interpolate: range => range }
  const render = layout => renderer.render(React.createElement(Header, { layout, top: 80, scrollY, description: 'Description' }))
  const children = element => React.Children.toArray(element.props.children)
    .flatMap(child => child.type === React.Fragment ? children(child) : [child])
  const portrait = { horizontal: false, coverSize: 132 }
  // What moves under the clock and the buttons of the page bar is gone before it gets there.
  const fading = element => children(element).filter(child => child.type === 'AnimatedView').map(child => Object.assign({}, ...[child.props.style].flat()).opacity)
  render(portrait)
  assert.deepEqual(fading(renderer.getRenderOutput()), [{ inputRange: [132 * 0.25, 132 * 0.7], outputRange: [1, 0], extrapolate: 'clamp' }])
  children(renderer.getRenderOutput()).find(child => child.type === 'Button').props.onPress()
  render({ horizontal: true, coverSize: 135, maxHeaderHeight: 236 })
  const header = renderer.getRenderOutput()
  const style = Object.assign({}, ...[header.props.style].flat())
  assert.equal(style.flexDirection, 'row')
  // The status bar, 24 of the 80 above the content, comes on top of the header itself.
  assert.equal(style.maxHeight, 236 + 24)
  const [, cover, info] = children(header)
  assert.equal(cover.props.children.props.size, 135)
  assert.equal(fading(header).length + fading(info).length, 2)
  assert.equal(children(children(info)[0]).find(child => child.props.children === 'Description').props.numberOfLines, 2)
  assert.ok(children(children(info).at(-1)).some(child => child.type === 'PillButton' && child.props.primary))
  render(portrait)
  assert.equal(children(renderer.getRenderOutput()).find(child => child.type === 'Button').props.children.props.numberOfLines, undefined)
  const pills = empty => {
    renderer.render(React.createElement(Header, { layout: portrait, top: 80, scrollY, empty }))
    return children(children(renderer.getRenderOutput()).at(-1)).filter(child => child.type === 'PillButton').map(child => child.props.disabled)
  }
  assert.deepEqual(pills(false), [false, false])
  assert.deepEqual(pills(true), [true, true], 'a list that could not be loaded has nothing to play')
  renderer.unmount()
})

test('sticky title and actions follow the measured header after rotation without another scroll', () => {
  const renderer = createRenderer()
  const effects = []
  const drawn = []
  const { useDetailScroll } = load('src/screens/ListDetail/useDetailScroll.ts', {
    react: { ...React, useLayoutEffect: (effect, deps) => React.useMemo(() => { effects.push(effect) }, deps) },
    'react-native': { Animated: { Value: class { setValue(value) { drawn.push(value) } } } },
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
  const portrait = { horizontal: false, coverSize: 132 }
  const landscape = { horizontal: true, coverSize: 135, maxHeaderHeight: 236 }
  const list = render(portrait)
  list.onScroll({ nativeEvent: { contentOffset: { y: 120 } } })
  assert.equal(render(portrait).sticky, false)
  render(landscape).setHeaderHeight(160)
  assert.equal(render(landscape).showAfter, 104)
  assert.equal(render(landscape).sticky, true)
  assert.equal(render(portrait).showAfter, 132)
  assert.equal(render(portrait).sticky, false)

  // Far down in a long list the header has nothing left to draw.
  drawn.length = 0
  for (const y of [150, 900, 5000, 170]) list.onScroll({ nativeEvent: { contentOffset: { y } } })
  assert.deepEqual(drawn, [150, 176, 170])
  render(portrait).onScroll({ nativeEvent: { contentOffset: { y: 5000 } } })
  render(landscape)
  assert.equal(drawn.at(-1), 148, 'the header is drawn for the new layout without another scroll')
  renderer.unmount()
})
