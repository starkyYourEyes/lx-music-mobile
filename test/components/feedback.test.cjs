const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

test('feedback dialogs keep button order and dispatch only the selected action or dismissal', async() => {
  let request
  const actions = []
  const { showAlert } = load('src/navigation/showAlert.ts', {
    './dialogHost': { presentDialog: dialog => { request = dialog; return 'dialog' } },
    'react-native': { Alert: { alert() { assert.fail('unexpected native fallback') } } },
  })
  const buttons = ['cancel', 'yes'].map(text => ({ text, onPress: () => actions.push(text) }))
  for (const result of [1, 0, null]) {
    showAlert('Title', 'Body', buttons, { cancelable: true, onDismiss: () => actions.push('dismiss') })
    assert.equal(request.type, 'alert')
    assert.deepEqual(request.options.labels, ['cancel', 'yes'])
    assert.equal(request.options.cancelable, true)
    request.options.onResult(result)
    request.options.onResult(null)
  }
  assert.deepEqual(actions, ['yes', 'cancel', 'dismiss'])
})

test('a question about removing something marks only its last button', async() => {
  const shown = []
  const previous = global.i18n
  global.i18n = { t: key => key }
  let ask
  let tip
  try {
    ({ confirmDialog: ask, tipDialog: tip } = require('../helpers/load-functions.cjs')('src/utils/tools.ts', {
      '@/navigation/showAlert': { showAlert: (title, message, buttons) => { shown.push(buttons.map(button => button.style)); buttons.at(-1).onPress() } },
      'react-native': { Platform: { OS: 'android', constants: {} }, StyleSheet: { create: styles => styles } },
    }))
    assert.equal(await ask({ message: 'Remove?', danger: true }), true)
    assert.equal(await ask({ message: 'Import?' }), true)
    await tip({ message: 'Done' })
  } finally {
    global.i18n = previous
  }
  assert.deepEqual(shown, [[undefined, 'destructive'], [undefined, undefined], [undefined]])

  let request
  const { showAlert } = load('src/navigation/showAlert.ts', {
    './dialogHost': { presentDialog: dialog => { request = dialog; return 'dialog' } }, 'react-native': { Alert: {} },
  })
  for (const [style, danger] of [['destructive', true], [undefined, false]]) {
    showAlert('Title', 'Body', [{ text: 'cancel' }, { text: 'yes', style }])
    assert.equal(request.options.danger, danger)
  }
})

test('startup alerts use the native dialog before Home is mounted', () => {
  const shown = []
  const { showAlert } = load('src/navigation/showAlert.ts', {
    './dialogHost': load('src/navigation/dialogHost.ts'),
    'react-native': { Alert: { alert: (...args) => shown.push(args) } },
  })
  const buttons = [{ text: 'Exit' }]
  showAlert('Startup', 'Error', buttons)
  assert.deepEqual(shown, [['Startup', 'Error', buttons, undefined]])
})

test('toast uses the active palette and preserves foreground position and background delivery', () => {
  const shown = []
  const app = { currentState: 'active' }
  const theme = { 'c-text': '#121212', 'c-surface-2': '#E8E8E8' }
  const { toast } = load('src/utils/toast.ts', {
    'react-native': { AppState: app, NativeModules: { UtilsModule: { showThemedToast: (...args) => shown.push(args) } },
      ToastAndroid: { SHORT: 0, LONG: 1, show: (...args) => shown.push(args) } },
    '@/store/theme/state': { theme },
  })
  global.lx = { fontSize: 1 }
  toast('First', 'long', 'top')
  theme['c-text'] = '#FFFFFF'
  global.lx.fontSize = 1.5
  toast('Next')
  app.currentState = 'background'
  toast('Background', 'long')
  assert.deepEqual(shown, [
    ['First', 1, 'top', '#121212', '#E8E8E8', 13],
    ['Next', 0, 'bottom', '#FFFFFF', '#E8E8E8', 19.5],
    ['Background', 1],
  ])
})

test('both QR login panels expose localized refresh and close actions', () => {
  const calls = []
  const { LoginQrPanel } = load('src/screens/Home/Views/Recommend/components/LoginQrModal.tsx', {
    '@/utils/errorText': errorTexts,
    react: { memo: fn => fn }, 'react-native': { StyleSheet: { create: value => value }, Modal: 'Modal', View: 'View', ScrollView: 'Scroll', Pressable: 'Button' },
    '@/components/common/Image': 'Image', '@/components/ui/Text': 'Text', '@/components/ui/BehindBars': {},
    '@/components/common/DialogActions': 'Actions', '@/components/ui/tokens': load('src/components/ui/tokens.ts'),
    '@/utils/tools': { createStyle: value => value }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/lang': { useI18n: () => key => key }, '@/core/netease': {}, '@/store/netease/action': {}, '@/core/netease/helpers': {},
    '@/shared/platform-api/netease/account': {},
  })
  assert.equal(typeof LoginQrPanel, 'function')
  const panel = LoginQrPanel({ visible: true, title: 'Login', message: 'Scan', onRefresh: () => calls.push('refresh'), onClose: () => calls.push('close') })
  function findActions(node) {
    if (node?.type == 'Actions') return node.props.actions
    return [node?.props?.children].flat().filter(Boolean).map(findActions).find(Boolean)
  }
  const actions = findActions(panel)
  assert.deepEqual(actions.map(action => action.label).sort(), ['close', 'ui_refresh_qr'])
  actions.forEach(action => action.onPress())
  panel.props.onRequestClose()
  assert.deepEqual(calls.sort(), ['close', 'close', 'refresh'])
})

test('the shared dialog exposes a translated close action and respects closeBtn', () => {
  const visibility = []
  const Dialog = load('src/components/common/Dialog.tsx', {
    react: { forwardRef: fn => fn, useImperativeHandle() {}, useMemo: fn => fn(),
      useRef: () => ({ current: { setVisible: visible => visibility.push(visible) } }) },
    'react-native': { View: 'View', TouchableHighlight: 'Button', TouchableOpacity: 'Button', StyleSheet: { create: value => value } },
    './Modal': 'Modal', './Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' },
    '@/components/ui/Text': 'Text', '@/components/ui/tokens': load('src/components/ui/tokens.ts'),
    '@/utils/hooks': { useKeyboard: () => ({}) }, '@/utils/tools': { createStyle: value => value },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/utils/pixelRatio': { scaleSizeH: value => value },
    '@/lang': { useI18n: () => key => key == 'close' ? 'Fermer' : key },
  }).default
  function findClose(node) {
    if (node?.props?.accessibilityLabel == 'Fermer') return node.props
    return [node?.props?.children].flat().filter(Boolean).map(findClose).find(Boolean)
  }
  const close = findClose(Dialog({ title: 'Title' }))
  assert.ok(close)
  close.onPress()
  assert.deepEqual(visibility, [false])
  assert.equal(findClose(Dialog({ title: 'Title', closeBtn: false })), undefined)
})
