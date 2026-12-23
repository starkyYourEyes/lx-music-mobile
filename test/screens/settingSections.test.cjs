const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const base = 'src/screens/Home/Views/Setting'
const root = path.resolve(__dirname, '../..', base)
const removedAppearance = new Set(['Theme/BgOpacity', 'Theme/IsDynamicBg', 'Theme/IsFontShadow', 'Theme/IsHideBgDark'])

function componentFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name)
    if (entry.isDirectory()) return componentFiles(file)
    if (!entry.name.endsWith('.tsx')) return []
    return path.relative(path.join(root, 'settings'), file).split(path.sep).join('/').replace(/\.tsx$/, '')
  })
}

function sections() {
  assert.ok(fs.existsSync(path.join(root, 'sections.ts')), '设置首页缺少 SETTING_SECTIONS 分组')
  return load(base + '/sections.ts').SETTING_SECTIONS
}

test('every existing setting component is placed exactly once', () => {
  const expected = componentFiles(path.join(root, 'settings')).filter(id => !removedAppearance.has(id))
  const items = sections().flatMap(section => section.items)
  assert.deepEqual(items.slice().sort(), expected.sort())
})

test('settings home groups the thirteen destinations and routes phone-specific options', () => {
  const pages = sections()
  assert.deepEqual(pages.map(({ group, id }) => [group, id]), [
    ['common', 'general'], ['common', 'appearance'], ['common', 'player'], ['common', 'lyrics'],
    ['content', 'source'], ['content', 'list'], ['content', 'recommend'], ['content', 'webdav'],
    ['connect', 'sync'], ['system', 'storage'], ['system', 'backup'], ['misc', 'listening_time'], ['misc', 'about'],
  ])
  for (const [page, ids] of Object.entries({
    player: ['Basic/IsStartupAutoPlay', 'Player/IsHandleAudioFocus', 'Player/IsShowBluetoothLyric', 'Player/IsShowNotificationImage', 'Player/MaxCache'],
    appearance: ['Basic/Language', 'Basic/FontSize', 'PlayBar/SliderItem'],
    lyrics: ['Player/IsShowLyricRoma', 'LyricDesktop/IsShowLyric'],
    list: ['List/Scale', 'Other/DislikeList'], about: ['Other/Log', 'Version'],
    storage: ['Other/ResourceCache', 'Other/MetaCache'], webdav: ['Other/WebDAV'],
  })) {
    for (const id of ids) assert.ok(pages.find(section => section.id == page).items.includes(id), page + ' → ' + id)
  }
})

test('drawer destinations and diagnostic logs return to their settings parent', () => {
  const { resolveSettingPage, parentSettingPage } = load(base + '/sections.ts')
  for (const id of ['listening_time', 'sync', 'backup', 'about']) {
    assert.equal(resolveSettingPage(id), id)
    assert.equal(parentSettingPage(id), undefined)
  }
  assert.equal(resolveSettingPage('unknown'), undefined)
  assert.equal(resolveSettingPage('diagnostics'), 'diagnostics')
  assert.equal(parentSettingPage('diagnostics'), 'about')
})

function mountSettings(section) {
  const routes = load(base + '/sections.ts')
  const lang = { useI18n: () => key => key }
  const mocks = {
    '../sections': routes, '@/lang': lang,
    'react-native': { ScrollView: 'Scroll', StyleSheet: { create: styles => styles }, TouchableOpacity: 'Button', View: 'View' },
    '@/components/common/Icon': {}, '@/components/ui/Text': 'Text', '../components/Section': 'Group', '@/store/theme/hook': {},
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), SettingRow: 'Row' },
  }
  for (const section of routes.SETTING_SECTIONS) {
    for (const block of section.blocks) mocks['../settings/' + block.replace(/\/index$/, '')] = block
  }
  const main = load(base + '/Vertical/Main.tsx', mocks)
  let listener
  const pops = []
  let nativeBack
  const navigation = {
    mergeOptions(componentId, { hardwareBackButton }) {
      assert.equal(componentId, 'settings-id')
      nativeBack = hardwareBackButton.popStackOnPress
    },
    events: () => ({ registerComponentListener: value => { listener = value; return { remove() {} } } }),
  }
  const Screen = load('src/screens/SettingScreen.tsx', {
    react: { ...React, useLayoutEffect: effect => effect() },
    'react-native-navigation': { Navigation: navigation },
    '@/config/constant': { COMPONENT_IDS: { setting: 'setting' } }, '@/lang': lang,
    '@/navigation/utils': { pop: id => { pops.push(id) } }, './StackPage': 'StackPage',
    './Home/Views/Setting/Vertical/Main': main, './Home/Views/Setting/sections': routes,
  }).default
  const renderer = new Renderer()
  renderer.render(React.createElement(Screen, { componentId: 'settings-id', section }))
  const screen = () => renderer.getRenderOutput().props
  const page = () => {
    const child = screen().children
    return child.type(child.props)
  }
  return { screen, page, pops, nativeBack: () => nativeBack, hardwareBack: () => listener.navigationButtonPressed({ buttonId: 'RNN.hardwareBackButton' }) }
}

test('settings screen handles toolbar and Android back after drawer entry', () => {
  const { screen, pops, nativeBack, hardwareBack } = mountSettings('about')
  assert.equal(screen().title, 'setting_page_about')
  assert.equal(nativeBack(), false)
  screen().children.props.onOpen('diagnostics')
  assert.equal(screen().title, 'setting_diagnostics')
  hardwareBack()
  assert.equal(screen().title, 'setting_page_about')
  screen().onBack()
  assert.equal(screen().title, 'nav_setting')
  assert.equal(nativeBack(), true)
  screen().onBack()
  assert.deepEqual(pops, ['settings-id'])
})

test('settings home restores its scroll offset after nested and direct returns', () => {
  const { screen, page, hardwareBack } = mountSettings()
  const scroll = y => page().props.onScroll?.({ nativeEvent: { contentOffset: { x: 0, y } } })
  const offset = element => element.props.contentOffset?.y ?? 0

  scroll(347.5)
  screen().children.props.onOpen('about')
  assert.equal(offset(page()), 0)
  screen().children.props.onOpen('diagnostics')
  hardwareBack()
  assert.equal(offset(page()), 0)
  screen().onBack()
  assert.equal(offset(page()), 347.5)

  scroll(215)
  screen().children.props.onOpen('listening_time')
  assert.equal(offset(page()), 0)
  hardwareBack()
  assert.equal(offset(page()), 215)
  assert.equal(offset(mountSettings().page()), 0)
})
