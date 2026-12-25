const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const themes = load('src/theme/themes/themes.ts').default
const constants = load('src/config/constant.ts')
const defaults = load('src/config/defaultSetting.ts', { './constant': constants }).default
const defaultAccent = 'rgb(77, 175, 124)'
const primary = id => themes.find(theme => theme.id == id).config.themeColors['c-primary']
const palette = (source = themes) => load('src/theme/palette.ts', {
  '@/utils/color': load('src/utils/color.ts'),
  './themes/themes': source,
  '@/config/defaultSetting': defaults,
})

test('dark and light palettes use the exact neutral values', () => {
  const { buildPalette, resolveMode } = palette()
  const keys = ['c-bg', 'c-surface-1', 'c-surface-2', 'c-text', 'c-text-sub', 'c-divider']
  const expected = {
    dark: ['#121212', '#1E1E1E', '#2A2A2A', '#FFFFFF', '#B3B3B3', 'rgba(255,255,255,0.10)'],
    light: ['#FFFFFF', '#F2F2F2', '#E8E8E8', '#121212', '#6A6A6A', 'rgba(0,0,0,0.08)'],
  }
  for (const mode of ['dark', 'light']) {
    const colors = buildPalette(mode, primary('red'))
    assert.deepEqual(keys.map(key => colors[key]), expected[mode])
    assert.equal(colors.isDark, mode == 'dark')
    assert.equal(resolveMode('system', colors.isDark), mode)
    assert.equal(resolveMode(mode, !colors.isDark), mode)
  }
})

test('legacy keys map onto the new palette', () => {
  const { buildPalette } = palette()
  for (const [mode, id] of [['light', 'brown'], ['dark', 'black']]) {
    const theme = themes.find(theme => theme.id == id)
    const colors = buildPalette(mode, primary(id))
    for (const [legacy, key] of Object.entries({
      'c-app-background': 'c-bg', 'c-content-background': 'c-bg', 'c-main-background': 'c-surface-1',
      'c-font': 'c-text', 'c-font-label': 'c-text-sub', 'c-border-background': 'c-divider', 'c-primary': 'c-accent',
    })) assert.equal(colors[legacy], colors[key])
    assert.equal(colors['c-accent'], primary(id))
    assert.equal(colors['bg-image'], undefined)
    for (const [key, value] of Object.entries(theme.config.themeColors)) {
      assert.equal(typeof colors[key], 'string', key)
      if (key.startsWith('c-primary')) assert.equal(colors[key], value, key)
    }
    assert.equal(colors['c-primary-font'], colors['c-primary-dark-500'])
    assert.equal(colors['c-button-background-selected'], colors['c-primary-alpha-600'])
  }
})

test('accent options are deduplicated theme primaries', () => {
  const options = palette().ACCENT_OPTIONS
  const colors = new Set(themes.map(theme => theme.config.themeColors['c-primary']))
  assert.equal(options.length, colors.size)
  assert.deepEqual(new Set(options.map(option => option.color)), colors)
  for (const { id, color, name } of options) {
    const theme = themes.find(theme => theme.id == id)
    assert.equal(theme.name, name)
    assert.equal(color, primary(id))
  }
  const alias = { ...themes[0], id: 'alias' }
  assert.deepEqual(palette([...themes, alias]).ACCENT_OPTIONS, options)
})

test('on-accent picks the readable color', () => {
  const { buildPalette } = palette()
  for (const mode of ['dark', 'light']) {
    for (const [accent, foreground, unchangedMode] of [
      [defaultAccent, '#000000', 'dark'], [primary('china_ink'), '#FFFFFF', 'light'],
      ['#757575', '#FFFFFF'], ['#767676', '#000000'],
    ]) {
      const colors = buildPalette(mode, accent)
      assert.equal(colors['c-on-accent'], foreground)
      if (!unchangedMode || mode == unchangedMode) assert.equal(colors['c-accent'], accent)
    }
  }
})

test('low-contrast accents are adjusted per mode', () => {
  const { buildPalette } = palette()
  const luminance = rgb => {
    const [r, g, b] = rgb.map(channel => {
      const v = channel / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    })
    return r * 0.2126 + g * 0.7152 + b * 0.0722
  }
  for (const [mode, accent, bg] of [
    ['dark', 'rgb(51,51,51)', [18, 18, 18]],
    ['light', 'rgb(232,248,240)', [255, 255, 255]],
  ]) {
    const theme = buildPalette(mode, accent)
    const color = theme['c-accent']
    const rgb = color.match(/\d+/g).map(Number)
    const lum = luminance(rgb)
    const base = luminance(bg)
    assert.ok((Math.max(lum, base) + 0.05) / (Math.min(lum, base) + 0.05) >= 3, color)
    assert.equal(theme['c-on-accent'], (lum + 0.05) / 0.05 >= 1.05 / (lum + 0.05) ? '#000000' : '#FFFFFF')
    assert.equal(theme['c-primary'], color)
    if (mode == 'dark') assert.ok(rgb[0] == rgb[1] && rgb[1] == rgb[2])
    else {
      const [r, g, b] = rgb
      assert.ok(g > b && Math.abs(b - (g + r) / 2) <= 1)
      assert.ok(Math.abs((g - r) / Math.min(g + r, 510 - g - r) - 16 / 30) < 0.015)
    }
    assert.equal(buildPalette(mode == 'dark' ? 'light' : 'dark', accent)['c-accent'], accent)
  }
})

test('migrates auto theme to system', () => {
  assert.deepEqual(palette().migrateThemeSetting({
    'common.isAutoTheme': true, 'theme.lightId': 'blue', 'theme.darkId': 'black', 'theme.id': 'pink',
  }), { 'theme.mode': 'system', 'theme.accent': primary('blue') })
})

test('adjusted theme accents keep their swatch selected', () => {
  const { ACCENT_OPTIONS, buildPalette } = palette()
  let theme
  let savedAccent
  const { default: ColorSwatches } = load('src/screens/Home/Views/Setting/components/ColorSwatches.tsx', {
    'react-native': { View: 'View', TouchableOpacity: 'TouchableOpacity', StyleSheet: { create: styles => styles } },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), SettingRow: 'SettingRow' },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/store/theme/hook': { useTheme: () => theme }, '@/utils/color': load('src/utils/color.ts'),
  })
  const { default: Theme } = load('src/screens/Home/Views/Setting/settings/Theme/Theme.tsx', {
    react: { memo: component => component },
    '../../components/ColorSwatches': ColorSwatches,
    '@/core/common': {},
    '@/lang': { useI18n: () => key => key },
    '@/store/setting/hook': { useSettingValue: key => key === 'theme.accent' && savedAccent },
    '@/theme/palette': { ACCENT_OPTIONS },
  })
  for (const [mode, id] of [['light', 'green'], ['dark', 'china_ink']]) {
    savedAccent = primary(id)
    theme = buildPalette(mode, savedAccent)
    const swatches = Theme()
    const row = swatches.type(swatches.props)
    const checked = row.props.control.content.props.children.filter(item => item.props.accessibilityState.checked)
    assert.deepEqual(checked.map(item => item.props.accessibilityLabel), [`theme_${id}`])
    assert.equal(row.props.control.detail, `theme_${id}`)
  }
})

test('migrates fixed theme to dark with its accent', () => {
  assert.deepEqual(palette().migrateThemeSetting({
    'common.isAutoTheme': false, 'theme.id': 'pink', 'theme.lightId': 'blue',
  }), { 'theme.mode': 'dark', 'theme.accent': primary('pink') })
})

test('unknown theme falls back to default accent', () => {
  const { migrateThemeSetting } = palette()
  assert.deepEqual(migrateThemeSetting({ 'theme.id': 'missing' }),
    { 'theme.mode': 'dark', 'theme.accent': defaultAccent })
  assert.deepEqual(migrateThemeSetting({ 'common.isAutoTheme': true, 'theme.id': 'blue' }),
    { 'theme.mode': 'system', 'theme.accent': defaultAccent })
})

test('migrates nav ids', () => {
  const { migrateNavId } = palette()
  for (const [id, expected] of Object.entries({
    nav_recommend: 'nav_home', nav_search: 'nav_search', nav_songlist: 'nav_search',
    nav_top: 'nav_search', nav_love: 'nav_library', nav_setting: 'nav_home', unknown: 'nav_home',
  })) {
    assert.equal(migrateNavId(id), expected)
    assert.equal(migrateNavId(expected), expected)
  }
})

test('2.8 migration runs once', async() => {
  const legacy = {
    'theme.dynamicBg': true, 'theme.backgroundOpacity': 93, 'theme.fontShadow': true, 'theme.hideBgDark': true,
  }
  const disk = new Map()
  const { initSetting } = load('src/config/setting.ts', {
    '@/config/constant': constants, '@/config/defaultSetting': defaults, '@/store/setting/state': { setting: defaults },
    '@/plugins/storage': { getData: async key => disk.get(key), saveData: async(key, value) => disk.set(key, structuredClone(value)) },
    './migrateSetting': {}, './migrate': {}, '@/utils/tools': {},
    '@/utils': load('src/utils/index.ts', { './common': {}, '@/utils/simplify-chinese-main': {} }),
    '@/core/music/sourceSettings': load('src/core/music/sourceSettings.ts'),
    '@/core/music/audioCacheSetting': {},
    '@/theme/palette': palette(),
  })
  const fresh = (await initSetting()).setting
  assert.equal(fresh.version, '2.8')
  assert.equal(fresh['theme.mode'], 'dark')
  assert.equal(fresh['theme.accent'], defaultAccent)
  const key = constants.storageDataPrefix.setting
  disk.set(key, { version: '2.7', 'theme.id': 'red', ...legacy })
  const upgraded = (await initSetting()).setting
  assert.equal(upgraded.version, '2.8')
  assert.equal(upgraded['theme.accent'], primary('red'))
  for (const [key, value] of Object.entries(legacy)) assert.equal(upgraded[key], value)
  assert.deepEqual(disk.get(key), upgraded)
  const edited = { ...upgraded, 'theme.mode': 'light', 'theme.accent': primary('blue') }
  disk.set(key, edited)
  assert.deepEqual((await initSetting()).setting, edited)
})

test('appearance and settings changes update the active palette', async() => {
  const { EventEmitter } = require('node:events')
  const events = new EventEmitter()
  global.state_event = events
  events.themeUpdated = theme => events.emit('themeUpdated', theme)
  const colors = palette()
  const state = load('src/store/theme/state.ts', {
    '@/config/defaultSetting': defaults, '@/theme/palette': colors,
  }).default
  assert.equal(state.theme.isDark, true)
  assert.equal(state.theme['c-accent'], defaultAccent)
  const settingState = { setting: { ...defaults, 'theme.mode': 'system', 'theme.accent': primary('blue') } }
  const themeModule = load('src/theme/themes/index.ts', { '../palette': colors })
  const actions = load('src/store/theme/action.ts', { './state': state, '@/theme/themes': themeModule }).default
  const windows = []
  const core = load('src/core/theme.ts', {
    '@/store/theme/state': state, '@/store/setting/state': settingState, '@/store/theme/action': actions,
    '@/theme/palette': colors, '@/utils/nativeModules/utils': { setWindowTheme: (...window) => { windows.push(window) } },
  })
  let appearanceChanged
  let barStyle
  const screens = []
  const init = load('src/core/init/theme.ts', {
    '@/core/theme': core, '@/store/setting/state': settingState,
    '@/utils/tools': {
      getIsSupportedAutoTheme: () => true, getAppearance: () => 'light',
      onAppearanceChange: callback => { appearanceChanged = callback },
    },
    '@/components/common/StatusBar': { setBarStyle: style => { barStyle = style } }, '@/store/common/state': { componentIds: { home: 'home', setting: 'settings' } },
    '@/navigation/utils': { updateScreenTheme: (ids, theme) => { screens.push([ids, theme.isDark]) } },
  }).default
  init()
  assert.equal(state.theme.isDark, false)
  assert.equal(state.theme['c-accent'], primary('blue'))
  assert.equal(barStyle, 'dark-content')
  appearanceChanged('dark')
  assert.equal(state.theme.isDark, true)
  assert.equal(barStyle, 'light-content')
  // The system bars of the screens that are open follow as well.
  assert.deepEqual(screens, [false, true].map(isDark => [['home', 'settings'], isDark]))
  // So does the window, which also has to know the choice itself for the next start.
  assert.deepEqual(windows, [['system', false], ['system', true]])
  const update = patch => {
    settingState.setting = { ...settingState.setting, ...patch }
    events.emit('configUpdated', Object.keys(patch), patch)
  }
  update({ 'theme.mode': 'light' })
  assert.equal(state.theme.isDark, false)
  assert.deepEqual(windows.at(-1), ['light', false])
  const fixedTheme = state.theme
  appearanceChanged('light')
  appearanceChanged('dark')
  assert.equal(state.theme, fixedTheme)
  update({ 'theme.accent': primary('red') })
  assert.equal(state.theme['c-accent'], primary('red'))
  update({ 'theme.mode': 'system' })
  assert.equal(state.theme.isDark, true)
  assert.equal(state.theme['c-accent'], primary('red'))
})

test('restoring a legacy backup migrates its theme before saving current settings', async() => {
  const current = { ...defaults, 'theme.mode': 'light' }
  let restored
  const { restoreFullBackup } = load('src/core/backup/full.ts', {
    '@/plugins/storage': { getData: async() => current },
    '@/core/listeningTimeSync': { restoreBackupRows: async rows => { restored = new Map(rows).get('@setting_v1') } },
    '@/screens/Home/Views/Setting/settings/Backup/actions': {}, '@/utils/data': {},
    '@/store/setting/state': { setting: current }, '@/store/listeningTime/action': {},
    '@/core/player/player': { pause: async() => {} },
    '@/core/music/playbackSession': { playbackCoordinator: { invalidate() {} } },
    '@/core/sourceRuntime': { invalidateSourceRuntimes: async() => {} },
    '@/theme/palette': palette(),
  })
  for (const type of ['setting_v2', 'allData_v2']) {
    const restore = setting => restoreFullBackup({
      type, platform: 'mobile', [type == 'setting_v2' ? 'data' : 'setting']: setting, playList: [],
    })
    await restore({ version: '2.7', 'common.isAutoTheme': true, 'theme.lightId': 'blue' })
    assert.equal(restored.version, '2.8')
    assert.equal(restored['theme.mode'], 'system')
    assert.equal(restored['theme.accent'], primary('blue'))
    await restore({ version: '2.7', 'player.playbackRate': 1.25 })
    assert.equal(restored['theme.mode'], 'light')
    assert.equal(restored['theme.accent'], defaultAccent)
    await restore({ ...current, 'theme.id': 'red', 'theme.accent': primary('brown') })
    assert.equal(restored['theme.mode'], 'light')
    assert.equal(restored['theme.accent'], primary('brown'))
  }
})
