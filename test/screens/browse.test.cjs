const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('open playlist confirms a nonempty link or ID on the selected platform with a 500-character limit', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const slots = []
  let slot = 0
  const react = {
    forwardRef: component => component,
    useImperativeHandle: (ref, init) => { ref.current = init() },
    useRef(initial) {
      const index = slot++
      return slots[index] ??= { current: initial }
    },
    useState(initial) {
      const index = slot++
      return [slots[index] ??= initial, next => { slots[index] = next }]
    },
  }
  const opened = []
  const links = []
  const visible = []
  const Modal = load('src/screens/Home/Views/SongList/HeaderBar/OpenList/Modal.tsx', {
    react,
    'react-native': { View: 'View', StyleSheet: { create: styles => styles } },
    '@/components/common/ConfirmAlert': 'Alert',
    '@/components/ui/Text': 'Text', '@/components/ui': { ...load('src/components/ui/tokens.ts'), TextField: 'Input' },
    '@/lang': { useI18n: () => key => key },
    '@/store/setting/hook': { useSettingValue: () => 'real' },
    '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/musicSdk': { wy: { songList: { getListId: async link => {
      links.push(link)
      return { id: '123' }
    } } } },
    '@/utils/tools': { toast: message => assert.fail(message) },
  }).default
  const opener = { current: null }
  function render() {
    slot = 0
    const alert = Modal({ onOpenId: (id, source) => { opened.push({ id, source }) } }, opener)
    alert.ref.current = { setVisible: value => { visible.push(value) } }
    const input = alert.props.children.props.children.find(element => element.type === 'Input')
    return { alert: alert.props, input: input.props }
  }

  render()
  opener.current.show('tx')
  const blank = render()
  assert.equal(blank.input.clearBtn, false)
  assert.equal(blank.alert.disabledConfirm, true)
  blank.input.onChangeText('   ')
  assert.equal(render().alert.disabledConfirm, true)
  render().alert.onConfirm()
  assert.deepEqual(opened, [])

  const pasted = '  ' + 'a'.repeat(501) + '  '
  render().input.onChangeText(pasted)
  assert.equal(render().alert.disabledConfirm, false)
  render().alert.onConfirm()
  assert.deepEqual(opened, [{ id: 'a'.repeat(500), source: 'tx' }])
  assert.deepEqual(visible, [true, false])

  opener.current.show('wy')
  const link = 'https://music.163.com/playlist?id=123'
  render().input.onChangeText(link)
  render().input.onSubmitEditing()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(links, [link])
  assert.deepEqual(opened[1], { id: '123', source: 'wy' })
})
