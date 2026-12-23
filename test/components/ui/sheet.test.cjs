const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

function mount(props) {
  const moves = []
  let responder
  let closed = 0
  const { Sheet } = load('src/components/ui/Sheet.tsx', {
    react: { useEffect: effect => { effect() }, useMemo: create => create(), useRef: current => ({ current }) },
    'react-native': {
      Animated: {
        Value: class { setValue(value) { moves.push(value) } }, View: 'Panel',
        timing: () => ({ start() {} }), spring: (_, { toValue }) => ({ start() { moves.push(['spring', toValue]) } }),
      },
      Easing: { out: value => value, cubic: 'cubic' }, Modal: 'Modal', Pressable: 'Scrim', View: 'View',
      PanResponder: { create: options => { responder = options; return { panHandlers: {} } } },
      StyleSheet: { create: styles => styles, absoluteFill: {} }, useWindowDimensions: () => ({ width: 411, height: 800 }),
    },
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) }, '@/utils/hooks': { useKeyboard: () => ({ keyboardHeight: 300 }) },
    '@/utils/hooks/useModalInset': { useModalInset: () => ({ inset: 24, onLayout() {} }) }, './BehindBars': { BehindBars: 'Bars' }, './Text': 'Text',
    './tokens': load('src/components/ui/tokens.ts'),
  })
  const modal = Sheet({ onClose: () => { closed++ }, title: 'Queue', children: 'Content', ...props })
  const [, scrim, panel] = modal.props.children.props.children
  return { modal, scrim, panel, responder, moves, closed: () => closed }
}

test('a panel closes with the back key, a tap beside it and a drag downwards', () => {
  const { modal, scrim, responder, moves, closed } = mount()
  modal.props.onRequestClose()
  assert.equal(closed(), 1)
  assert.equal(scrim.props.accessibilityLabel, 'close')
  scrim.props.onPress()
  assert.equal(closed(), 2)

  assert.equal(responder.onMoveShouldSetPanResponder({}, { dx: 0, dy: 4 }), false)
  assert.equal(responder.onMoveShouldSetPanResponder({}, { dx: 30, dy: 12 }), false)
  assert.equal(responder.onMoveShouldSetPanResponder({}, { dx: 2, dy: 12 }), true)
  responder.onPanResponderMove({}, { dy: -40 })
  assert.equal(moves.at(-1), 0, 'the panel does not leave the bottom edge')
  for (const [gesture, closes] of [[{ dy: 40, vy: 0.1 }, false], [{ dy: 20, vy: 2 }, false], [{ dy: 40, vy: 0.8 }, true], [{ dy: 97, vy: 0 }, true]]) {
    const before = closed()
    responder.onPanResponderRelease({}, gesture)
    assert.equal(closed() - before, closes ? 1 : 0, JSON.stringify(gesture))
    assert.deepEqual(moves.at(-1), ['spring', 0], 'the owner may refuse to close')
  }
})

test('a panel stays above the keyboard and the system navigation bar and keeps part of the page in view', () => {
  const styleOf = panel => Object.assign({}, ...panel.props.style.flat())
  const fitted = styleOf(mount().panel)
  assert.equal(fitted.paddingBottom, 324)
  assert.equal(fitted.maxHeight, 720)
  assert.equal(fitted.height, undefined)
  assert.equal(styleOf(mount({ height: 0.7 }).panel).height, 560)
})
