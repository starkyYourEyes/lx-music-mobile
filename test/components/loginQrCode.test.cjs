const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

const directory = 'src/screens/Home/Views/Recommend/components/'
const value = 'https://example.com/login?key=fixture'
const image = 'data:image/gif;base64,AA=='
const translate = key => key

function setup(t) {
  const hooks = []
  const effects = []
  let index
  const react = {
    memo: fn => fn,
    useCallback: fn => fn,
    useRef(initial) { return hooks[index++] ??= { current: initial } },
    useState(initial) {
      const i = index++
      if (!(i in hooks)) hooks[i] = initial
      return [hooks[i], next => { hooks[i] = next }]
    },
    useEffect(effect, deps) {
      const i = index++
      const previous = hooks[i]
      if (deps && previous && deps.length === previous.length && deps.every((dep, j) => Object.is(dep, previous[j]))) return
      hooks[i] = deps
      effects.push(effect)
    },
  }
  function render(Component, props) {
    index = 0
    const element = Component(props)
    for (const effect of effects.splice(0)) {
      const cleanup = effect()
      if (cleanup) t.after(cleanup)
    }
    return element
  }
  const mocks = {
    react, 'react-native': { View: 'View', StyleSheet: { create: styles => styles } },
    '@/components/common/Image': 'Image', '@/store/theme/hook': { useTheme: () => ({}) },
    '@/lang': { useI18n: () => translate },
  }
  const modal = load(directory + 'LoginQrModal.tsx', {
    '@/utils/errorText': errorTexts,
    ...mocks, '@/components/ui/Text': 'Text', '@/components/ui/BehindBars': {}, '@/components/common/DialogActions': 'Actions',
    '@/components/ui/tokens': load('src/components/ui/tokens.ts'), '@/core/netease': {},
    '@/store/netease/action': {}, '@/core/netease/helpers': {}, '@/shared/platform-api/netease/account': {},
  })
  return { mocks, modal, render, renderCode: props => render(modal.LoginQrCode, props) }
}

test('LoginQrCode displays the supplied image without caching', t => {
  const { renderCode } = setup(t)
  const element = renderCode({ value, image })
  assert.equal(element.type, 'Image')
  assert.equal(element.props.url, image)
  assert.equal(element.props.cache, false)
})

test('LoginQrCode passes the QR value to the grid for an empty or missing image', t => {
  const { renderCode, modal } = setup(t)
  for (const image of ['', undefined]) {
    const element = renderCode({ value, image })
    assert.equal(element.type, modal.QrCodeMatrix)
    assert.equal(element.props.value, value)
  }
})

test('LoginQrCode keeps the grid after a load error until the image changes', t => {
  const { renderCode, modal } = setup(t)
  const first = renderCode({ value, image })
  assert.equal(first.type, 'Image')
  first.props.onError()
  const fallback = renderCode({ value, image })
  assert.equal(fallback.type, modal.QrCodeMatrix)
  assert.equal(fallback.props.value, value)
  assert.equal(renderCode({ value, image }).type, modal.QrCodeMatrix)

  const next = { value, image: 'data:image/gif;base64,BB==' }
  renderCode(next) // The image change runs the reset effect after render.
  const retried = renderCode(next)
  assert.equal(retried.type, 'Image')
  assert.equal(retried.props.url, next.image)
})

test('KuGou login passes the QR response image and URL to LoginQrCode', async t => {
  const { mocks, modal, render } = setup(t)
  const qr = Promise.resolve({ url: value, image })
  const { PlatformLogin } = load(directory + 'PlatformHub.tsx', {
    ...mocks, '@/utils/errorText': errorTexts, './LoginQrModal': modal, './AccountHeader': {}, '@/components/common/Text': 'Text', '@/components/ui/PillButton': {},
    '@/core/platform': { createKugouLoginQr: () => qr, cancelPlatformLogin() {} },
    '@/core/platform/catalog': {}, '@/core/platform/session': {}, '@/core/list': {}, '@/core/listProfile': {},
    '@/store/privateFm/action': {}, '@/screens/ListDetail/playback': {},
    '@/utils/tools': { createStyle: styles => styles },
  })
  const login = () => render(PlatformLogin, { provider: 'kugou', onDone() {} })
  const action = login().props.children[0].props.children
  action.props.onPress()
  login()
  await qr
  const panel = login().props.children.find(child => child?.type === modal.LoginQrPanel)
  assert.equal(panel.props.visible, true)
  const code = panel.props.children
  assert.equal(code.type, modal.LoginQrCode)
  assert.equal(code.props.image, image)
  assert.equal(code.props.value, value)
})
