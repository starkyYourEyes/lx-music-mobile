const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

function render(props, show) {
  const { SettingRow } = load('src/components/ui/SettingRow.tsx', {
    'react-native': { StyleSheet: { create: value => value }, View: 'View', TouchableOpacity: 'Press', Switch: 'Switch' },
    './Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' }, '@/store/theme/hook': { useTheme: () => ({}) },
    './ActionSheet': { ActionSheet: { show } }, './tokens': load('src/components/ui/tokens.ts'),
  })
  return SettingRow({ title: 'Storage', ...props })
}

test('disabled settings cannot be activated while their operation is in progress', () => {
  for (const type of ['link', 'switch', 'select']) {
    const row = render({ disabled: true, control: { type, value: 'a', options: [{ id: 'a', label: 'A' }] } })
    assert.equal(row.props.disabled, true)
    assert.equal(row.props.accessibilityState.disabled, true)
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
