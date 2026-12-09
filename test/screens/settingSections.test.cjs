const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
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

test('settings screen handles toolbar and Android back after drawer entry', () => {
  let page
  let initialized = false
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
  const render = load('src/screens/SettingScreen.tsx', {
    react: {
      useState: initial => {
        if (!initialized) { page = initial(); initialized = true }
        return [page, value => { page = value }]
      },
      useLayoutEffect: effect => effect(),
    },
    'react-native-navigation': { Navigation: navigation },
    '@/config/constant': { COMPONENT_IDS: { setting: 'setting' } }, '@/lang': { useI18n: () => key => key },
    '@/navigation/utils': { pop: id => { pops.push(id) } }, './StackPage': 'StackPage',
    './Home/Views/Setting/Vertical/Main': { __esModule: true, default: 'Main', Diagnostics: 'Diagnostics' }, './Home/Views/Setting/sections': load(base + '/sections.ts'),
  }).default
  const open = () => render({ componentId: 'settings-id', section: 'about' })
  assert.equal(open().props.title, 'setting_page_about')
  assert.equal(nativeBack, false)
  open().props.children.props.onOpen('diagnostics')
  assert.equal(open().props.title, 'setting_diagnostics')
  listener.navigationButtonPressed({ buttonId: 'RNN.hardwareBackButton' })
  assert.equal(open().props.title, 'setting_page_about')
  open().props.onBack()
  assert.equal(open().props.title, 'nav_setting')
  assert.equal(nativeBack, true)
  open().props.onBack()
  assert.deepEqual(pops, ['settings-id'])
})
