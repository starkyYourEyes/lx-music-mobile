const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { getSwitchColors } = load('src/components/ui/ToggleSwitch.tsx', {
  'react-native': {}, '@/store/theme/hook': {},
})

function render(props, show, theme = {}) {
  const native = { Platform: { OS: 'android' }, StyleSheet: { create: value => value }, View: 'View', Pressable: 'Press', TouchableOpacity: 'Press', Switch: 'Switch' }
  const themeHook = { useTheme: () => theme }
  const { SettingRow } = load('src/components/ui/SettingRow.tsx', {
    'react-native': native, './ToggleSwitch': load('src/components/ui/ToggleSwitch.tsx', { 'react-native': native, '@/store/theme/hook': themeHook }),
    './Text': 'Text', '@/components/common/Icon': { Icon: 'Icon' }, '@/store/theme/hook': themeHook,
    './ActionSheet': { ActionSheet: { show } }, './SegmentedRow': { SegmentedRow: 'SegmentedRow' }, './tokens': load('src/components/ui/tokens.ts'),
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
      assert.deepEqual(toggle.props.trackColor, { false: isDark ? '#484848' : '#8A8A8A', true: '#339966' })
    }
  }
})

test('light off switch has 3:1 contrast against both surfaces and its thumb', () => {
  const color = load('src/utils/color.ts')
  const { buildPalette } = load('src/theme/palette.ts', {
    '@/utils/color': color, './themes/themes': load('src/theme/themes/themes.ts').default, '@/config/defaultSetting': {},
  })
  const theme = buildPalette('light', '#339966')
  const { trackColor, thumbColor } = getSwitchColors(theme, false, 'android')
  const luminance = hex => {
    const [r, g, b] = color.parseRgb(hex).map(channel => {
      const v = channel / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return r * 0.2126 + g * 0.7152 + b * 0.0722
  }
  const track = luminance(trackColor.false)
  for (const adjacentColor of [theme['c-bg'], theme['c-surface-1'], thumbColor]) {
    const adjacent = luminance(adjacentColor)
    const contrast = (Math.max(track, adjacent) + 0.05) / (Math.min(track, adjacent) + 0.05)
    assert.ok(contrast >= 3, `${trackColor.false} against ${adjacentColor}: ${contrast}:1`)
  }
})

test('iOS switch colors preserve the native white thumb and use the off track as the background', () => {
  for (const [isDark, value, thumbColor] of [
    [true, true, undefined], [true, false, '#B3B3B3'],
    [false, true, undefined], [false, false, undefined],
  ]) {
    const surface = isDark ? '#2A2A2A' : '#E8E8E8'
    const offTrack = isDark ? '#484848' : '#8A8A8A'
    const theme = { isDark, 'c-accent': '#339966', 'c-surface-2': surface, 'c-on-accent': '#000000' }
    assert.deepEqual(getSwitchColors(theme, value, 'ios'), {
      thumbColor, trackColor: { false: offTrack, true: '#339966' }, ios_backgroundColor: offTrack,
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

test('主音源值在受限宽度内优先显示两行名称，选择菜单仍区分仓库', () => {
  const Renderer = require('react-shallow-renderer')
  const React = require('react')
  const directory = 'src/screens/Home/Views/Setting/settings/Source/'
  const source = { id: 'user_api_a', name: 'Huibq_lxmusic_source', remote: { repository: 'pdone/lx-music-source' } }
  const sources = load(directory + 'useSources.ts', {
    '@/store/userApi': { useUserApiList: () => [source] }, '@/utils/musicSdk/api-source-info': [],
    '@/core/userApiSync/repos': require('../../../src/core/userApiSync/repos'),
  })
  const PrimarySource = load(directory + 'PrimarySource.tsx', {
    '@/components/ui/SettingRow': { SettingRow: 'SettingRow' }, '@/store/setting/hook': { useSettingValue: () => source.id },
    '@/store/userApi': { useStatus: () => ({ status: true }) }, '@/core/apiSource': {}, '@/lang': { useI18n: () => key => key },
    './useSources': sources,
  }).default
  const renderer = new Renderer()
  renderer.render(React.createElement(PrimarySource))
  const primary = renderer.getRenderOutput().props.children[1]
  let sheet
  const row = render(primary.props, options => { sheet = options })
  const [copy, value] = row.props.children
  assert.equal(value.props.numberOfLines, 2)
  assert.equal(value.props.ellipsizeMode, 'tail')
  assert.equal(value.props.children, 'Huibq_lxmusic_source · pdone')
  assert.equal(copy.props.style.flex, 1)
  assert.equal(value.props.style.maxWidth, '40%')
  row.props.onPress()
  assert.equal(sheet.items[0].ellipsizeMode, 'middle')
  renderer.unmount()
})
