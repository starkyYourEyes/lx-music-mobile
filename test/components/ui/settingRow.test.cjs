const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

function render(props, show, theme = {}) {
  const native = { Platform: { OS: 'android' }, StyleSheet: { create: value => value }, View: 'View', Pressable: 'Press', TouchableOpacity: 'Press', Switch: 'Switch' }
  const themeHook = { useTheme: () => theme }
  const { SettingRow } = load('src/components/ui/SettingRow.tsx', {
    'react-native': native, './ToggleSwitch': load('src/components/ui/ToggleSwitch.tsx', { 'react-native': native, '@/store/theme/hook': themeHook }),
    './Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' }, '@/store/theme/hook': themeHook,
    './ActionSheet': { ActionSheet: { show } }, './tokens': load('src/components/ui/tokens.ts'),
  })
  return SettingRow({ title: 'Storage', ...props })
}

test('Android switch colors follow the active mode and state independently of accent text contrast', () => {
  for (const isDark of [true, false]) {
    const theme = { isDark, 'c-accent': '#339966', 'c-on-accent': '#000000', 'c-surface-2': isDark ? '#2A2A2A' : '#E8E8E8', 'c-text-sub': isDark ? '#B3B3B3' : '#6A6A6A' }
    for (const value of [true, false]) {
      const row = render({ control: { type: 'switch', value } }, undefined, theme)
      const child = row.props.children.at(-1)
      const toggle = child.type(child.props)
      assert.equal(toggle.props.thumbColor, isDark && !value ? '#B3B3B3' : '#FFFFFF')
      assert.deepEqual(toggle.props.trackColor, { false: theme['c-surface-2'], true: '#339966' })
    }
  }
})

test('iOS switch colors preserve the native white thumb and use the off track as the background', () => {
  const { getSwitchColors } = load('src/components/ui/ToggleSwitch.tsx', {
    'react-native': {}, '@/store/theme/hook': {},
  })
  for (const [isDark, value, thumbColor] of [
    [true, true, undefined], [true, false, '#B3B3B3'],
    [false, true, undefined], [false, false, undefined],
  ]) {
    const surface = isDark ? '#2A2A2A' : '#E8E8E8'
    const theme = { isDark, 'c-accent': '#339966', 'c-surface-2': surface, 'c-on-accent': '#000000' }
    assert.deepEqual(getSwitchColors(theme, value, 'ios'), {
      thumbColor, trackColor: { false: surface, true: '#339966' }, ios_backgroundColor: surface,
    })
  }
})

test('disabled settings cannot be activated while their operation is in progress', () => {
  for (const type of ['link', 'switch', 'select']) {
    const row = render({ disabled: true, control: { type, value: 'a', options: [{ id: 'a', label: 'A' }] } })
    assert.equal(row.props.disabled, true)
    const child = row.props.children.at(-1)
    const accessibleControl = type === 'switch' ? child.type(child.props) : row
    assert.equal(accessibleControl.props.accessibilityState.disabled, true)
  }
})

test('source choices retain repository suffixes and dispatch the selected option', () => {
  let sheet
  let selected
  const options = [{ id: 'one', label: 'Source A [local]' }, { id: 'two', label: 'Source A [remote]', ellipsizeMode: 'middle' }]
  const row = render({ control: { type: 'select', value: 'two', options, onChange: id => { selected = id } } }, value => { sheet = value })
  row.props.onPress()
  assert.equal(sheet.items[1].ellipsizeMode, 'middle')
  sheet.onSelect('two')
  assert.equal(selected, undefined, 'keeping the current choice must not reapply native settings')
  sheet.onSelect('obsolete')
  assert.equal(selected, undefined)
  sheet.onSelect('one')
  assert.equal(selected, 'one')
})
