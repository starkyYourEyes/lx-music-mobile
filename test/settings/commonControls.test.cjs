const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const directory = 'src/screens/Home/Views/Setting/'
const native = { Platform: { OS: 'android' }, StyleSheet: { create: styles => styles }, View: 'View', TouchableOpacity: 'Button', Pressable: 'Press', Switch: 'Switch' }
const theme = { useTheme: () => ({}) }
const tokens = load('src/components/ui/tokens.ts')
const toggleSwitch = load('src/components/ui/ToggleSwitch.tsx', { 'react-native': native, '@/store/theme/hook': theme })

function render(element) {
  const renderer = new Renderer()
  renderer.render(element)
  return renderer.getRenderOutput()
}

test('switch help opens its explanation inside the setting row without changing the value', () => {
  let dialog
  const changes = []
  const ui = { 'react-native': native, './tokens': tokens, '@/store/theme/hook': theme, '@/components/common/Icon': { Icon: 'Icon' } }
  const { SettingRow } = load('src/components/ui/SettingRow.tsx', { ...ui, './ToggleSwitch': toggleSwitch, './Text': 'Text', './ActionSheet': {}, './SegmentedRow': {} })
  const { IconButton } = load('src/components/ui/IconButton.tsx', ui)
  const CheckBoxItem = load(directory + 'components/CheckBoxItem.tsx', {
    '@/components/ui': { SettingRow, IconButton },
    '@/lang': { useI18n: () => key => key }, '@/utils/tools': { tipDialog: options => { dialog = options } },
  }).default
  const row = render(React.createElement(CheckBoxItem, { label: 'Offload', helpDesc: 'Explanation', check: false, onChange: value => changes.push(value) }))
  assert.equal(row.type, SettingRow)
  const [label, toggle] = render(row).props.children
  const [title, icon] = label.props.children[0].props.children
  assert.equal(title.props.children, 'Offload')
  const help = render(icon)
  const hitArea = Object.assign({}, ...help.props.style)
  assert.ok(hitArea.width >= 44 && hitArea.height >= 44)
  assert.equal(help.props.children.props.rawSize, 16)
  help.props.onPress()
  assert.equal(dialog.message, 'Explanation')
  assert.deepEqual(changes, [])
  render(toggle).props.onValueChange(true)
  assert.deepEqual(changes, [true])
})

test('platform source guidance belongs to the group and each picker keeps its own value', () => {
  const SettingGroup = load(directory + 'components/Section.tsx', {
    'react-native': native, '@/components/ui/Text': 'Text', '@/components/ui/tokens': tokens, '@/store/theme/hook': theme,
  }).default
  const Platforms = load(directory + 'settings/Source/PlatformSources.tsx', {
    '../../components/Section': SettingGroup,
    '@/components/ui/SettingRow': { SettingRow: 'Row' }, '@/store/setting/hook': { useSettingValue: () => ({ kw: 'custom' }) },
    '@/store/setting/state': {}, '@/core/common': {}, '@/core/music/sourceSettings': { sourcePlatforms: ['kw', 'kg'] },
    '@/lang': { useI18n: () => key => key }, './useSources': { useSources: () => [{ id: 'custom' }], toSourceMenuItem: item => item },
  }).default
  const group = render(React.createElement(Platforms))
  const [header, description, card] = render(group).props.children
  assert.equal(header.props.children, 'source_sync_platforms')
  assert.equal(header.props.accessibilityRole, 'header')
  assert.equal(description.props.children, 'source_sync_platform_tip')
  assert.deepEqual(card.props.children.map(({ props }) => [props.title, props.description, props.control.value]), [
    ['source_real_kw', undefined, 'custom'], ['source_real_kg', undefined, ''],
  ])
})

test('language row opens a sheet with the saved locale checked and changes language on selection', () => {
  let sheet
  let locale = 'zh_tw'
  const { SettingRow } = load('src/components/ui/SettingRow.tsx', {
    'react-native': native, './Text': 'Text', './ToggleSwitch': toggleSwitch, '@/components/common/Icon': { Icon: 'Icon' },
    '@/store/theme/hook': theme, './tokens': tokens, './ActionSheet': { ActionSheet: { show: options => { sheet = options } } }, './SegmentedRow': {},
  })
  const Language = load(directory + 'settings/Basic/Language.tsx', {
    '@/components/ui': { SettingRow },
    '@/lang': { useI18n: () => key => key, langList: [{ locale: 'zh_tw', name: '繁體中文' }, { locale: 'en_us', name: 'English' }] },
    '@/store/setting/hook': { useSettingValue: key => key === 'common.langId' && locale },
    '@/core/common': { setLanguage: id => { locale = id } },
  }).default
  const row = render(React.createElement(Language))
  assert.equal(row.type, SettingRow)
  const button = render(row)
  assert.match(button.props.accessibilityLabel, /繁體中文/)
  button.props.onPress()
  assert.deepEqual(sheet.items.map(item => [item.id, item.label, item.selected]), [
    ['zh_tw', '繁體中文', true], ['en_us', 'English', false],
  ])
  sheet.onSelect('en_us')
  assert.equal(locale, 'en_us')
})

test('sliders preview a drag through the accessible value and commit once on release', () => {
  const Slider = load(directory + 'components/Slider.tsx', {
    'react-native': native, '@react-native-community/slider': 'NativeSlider', '@/components/ui': { ...tokens, SettingRow: 'Row' },
    '@/store/theme/hook': theme,
  }).default
  const commits = []
  const renderer = new Renderer()
  const draw = value => renderer.render(React.createElement(Slider, {
    title: 'Width', value, unit: '%', minimumValue: 10, maximumValue: 100, step: 1, onCommit: n => commits.push(n),
  }))
  const slider = () => renderer.getRenderOutput().props.control?.content.props
  draw(60)
  assert.equal(slider()?.accessibilityLabel, 'Width')
  slider().onValueChange(72)
  assert.equal(slider().accessibilityValue.text, '72%')
  assert.deepEqual(commits, [])
  slider().onSlidingComplete(72)
  assert.deepEqual(commits, [72])
  draw(72)
  slider().onSlidingComplete(72)
  draw(50)
  assert.deepEqual(commits, [72])
  assert.equal(slider().accessibilityValue.text, '50%')
})

test('selecting black desktop lyrics applies the contrasting white shadow before saving the pair', async() => {
  const writes = []
  let apply
  const Theme = load(directory + 'settings/LyricDesktop/Theme.tsx', {
    '../../components/ColorSwatches': 'Swatches',
    '@/lang': { useI18n: () => key => key }, '@/store/setting/hook': { useSettingValue: () => '#08e664' },
    '@/core/desktopLyric': { setDesktopLyricColor: (...args) => {
      assert.deepEqual(args, [null, '#000000', '#ffffff'])
      return new Promise(resolve => { apply = resolve })
    } },
    '@/core/common': { updateSetting: changes => writes.push(changes) },
  }).default
  const row = render(React.createElement(Theme))
  assert.ok(row.props.options?.some(option => option.label === 'setting_color_black' && option.color === '#000000'))
  row.props.onChange('#000000')
  assert.deepEqual(writes, [])
  apply()
  await Promise.resolve()
  assert.deepEqual(writes, [{ 'desktopLyric.style.lyricPlayedColor': '#000000', 'desktopLyric.style.lyricShadowColor': '#ffffff' }])
})
