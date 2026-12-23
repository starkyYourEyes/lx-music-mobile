const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

function mount(props) {
  let closed = 0
  const pulls = []
  const { Sheet } = load('src/components/ui/Sheet.tsx', {
    react: { useEffect: effect => { effect() }, useRef: current => ({ current }) },
    'react-native': {
      Animated: { Value: class {}, View: 'Panel', timing: () => ({ start() {} }) },
      Easing: { out: value => value, cubic: 'cubic' }, Modal: 'Modal', Pressable: 'Scrim', View: 'View',
      StyleSheet: { create: styles => styles, absoluteFill: {} }, useWindowDimensions: () => ({ width: 411, height: 800 }),
    },
    './PullDown': { PullView: 'Pull', usePullDown: (offset, onClose) => { pulls.push(onClose); return { onPull: 'move', onPullEnd: onClose } } },
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) }, '@/utils/hooks': { useKeyboard: () => ({ keyboardHeight: 300 }) },
    '@/utils/hooks/useModalInset': { useModalInset: () => ({ inset: 24, onLayout() {} }) }, './BehindBars': { BehindBars: 'Bars' }, './Text': 'Text',
    './tokens': load('src/components/ui/tokens.ts'),
  })
  const modal = Sheet({ onClose: () => { closed++ }, title: 'Queue', children: 'Content', ...props })
  const [, scrim, panel] = modal.props.children.props.children
  return { modal, scrim, panel, closed: () => closed }
}
const text = element => {
  if (element == null || typeof element != 'object') return String(element ?? '')
  return [element.props.children].flat(Infinity).map(text).join('')
}

test('a panel closes with the back key, a tap beside it and a pull downwards anywhere on it', () => {
  const { modal, scrim, panel, closed } = mount()
  modal.props.onRequestClose()
  assert.equal(closed(), 1)
  assert.equal(scrim.props.accessibilityLabel, 'close')
  scrim.props.onPress()
  assert.equal(closed(), 2)
  assert.equal(panel.type, 'Pull')
  assert.equal(text(panel), 'QueueContent')
  panel.props.onPullEnd()
  assert.equal(closed(), 3)
})

test('a form is only pulled down by its heading, so that scrolling back up does not throw away what was typed', () => {
  const { panel, closed } = mount({ form: true })
  assert.equal(panel.type, 'Panel')
  assert.equal(panel.props.onPullEnd, undefined)
  const [heading, content] = panel.props.children
  assert.equal(heading.type, 'Pull')
  assert.equal(text(heading), 'Queue')
  assert.equal(content, 'Content')
  heading.props.onPullEnd()
  assert.equal(closed(), 1)
})

test('a panel stays above the keyboard and the system navigation bar and keeps part of the page in view', () => {
  const styleOf = panel => Object.assign({}, ...panel.props.style.flat())
  for (const form of [false, true]) {
    const fitted = styleOf(mount({ form }).panel)
    assert.equal(fitted.paddingBottom, 324)
    assert.equal(fitted.maxHeight, 720)
    assert.equal(fitted.height, undefined)
    assert.equal(styleOf(mount({ form, height: 0.7 }).panel).height, 560)
  }
})
