const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const constants = load('src/config/constant.ts')

test('three tabs plus drawer entries', () => {
  assert.deepEqual(constants.NAV_MENUS.map(item => item.id), ['nav_home', 'nav_search', 'nav_library'])
  assert.deepEqual(constants.DRAWER_ENTRIES, [
    'netease', 'qq_music', 'kugou', 'setting', 'listening_time', 'sync', 'party', 'backup', 'about', 'back_home', 'nav_exit',
  ])
})

test('legacy nav ids open the mapped tab', async() => {
  let saved
  let active
  const nop = async() => {}
  const init = load('src/core/init/dataInit.ts', {
    '@/plugins/storage': { getData: nop },
    'react-native': {},
    '@/utils/musicSdk': { init: nop },
    '@/core/list': { getUserLists: nop, setUserList: nop },
    '../common': { setNavActiveId: id => { active = id } },
    '@/utils/data': { getViewPrevState: () => ({ id: saved }) },
    '@/utils/bootLog': { bootLog: nop },
    '@/core/dislikeList': { getDislikeInfo: nop, setDislikeInfo: nop },
    '@/utils/fs': { unlink: nop },
    '@/utils/tools': {},
    '@/store/netease/action': { initNeteaseAccount: nop },
    '@/store/recentPlay/action': { initRecentPlayList: nop },
    '@/store/listeningTime/action': { initListeningTimeStats: nop },
    '@/theme/palette': load('src/theme/palette.ts', {
      '@/utils/color': load('src/utils/color.ts'),
      './themes/themes': load('src/theme/themes/themes.ts').default,
      '@/config/defaultSetting': load('src/config/defaultSetting.ts', { './constant': constants }).default,
    }),
  }).default
  for (const [id, tab] of Object.entries({
    nav_recommend: 'nav_home', nav_songlist: 'nav_search', nav_top: 'nav_search', nav_search: 'nav_search',
    nav_love: 'nav_library', nav_setting: 'nav_home', unknown: 'nav_home', nav_library: 'nav_library', nav_home: 'nav_home',
  })) {
    saved = id
    await init({})
    assert.equal(active, tab, id)
  }
})

test('mini player switches on a long swipe or directional fling', () => {
  const { resolveSwipeAction } = load('src/core/player/resolveSwipeAction.ts')
  const width = 300
  assert.equal(resolveSwipeAction({ dx: -101, vx: 0, width }), 'next')
  assert.equal(resolveSwipeAction({ dx: 101, vx: 0, width }), 'prev')
  assert.equal(resolveSwipeAction({ dx: 100, vx: 0, width }), null)
  assert.equal(resolveSwipeAction({ dx: -24, vx: -1, width }), 'next')
  assert.equal(resolveSwipeAction({ dx: 24, vx: 1, width }), 'prev')
  assert.equal(resolveSwipeAction({ dx: 24, vx: -1, width }), null)
  assert.equal(resolveSwipeAction({ dx: 2, vx: 1, width }), null)
  assert.equal(resolveSwipeAction({ dx: -101, vx: -1, width: 0 }), null)
  assert.equal(resolveSwipeAction({ dx: 8, vx: 0.6, width }), null)
  assert.equal(resolveSwipeAction({ dx: 9, vx: 0.6, width }), 'prev')
  assert.equal(resolveSwipeAction({ dx: 9, vx: 0.59, width }), null)
})

test('mini progress stays on the bottom edge and only seeks when enabled', () => {
  let allowSeek = true
  const progress = { nowPlayTime: 15, maxPlayTime: 30 }
  const seeks = []
  const ProgressLine = load('src/components/player/PlayerBar/components/PlayInfo.tsx', {
    react: { useRef: current => ({ current }), useState: value => [value, () => {}] },
    'react-native': { View: 'View', StyleSheet: { create: styles => styles } },
    '@/lang': { useI18n: () => key => key },
    '@/store/common/hook': { useComponentIds: () => ({ home: 'home' }) },
    '@/store/player/hook': { useProgress: () => progress },
    '@/store/setting/hook': { useSettingValue: () => allowSeek },
    '@/store/theme/hook': { useTheme: () => ({}) },
    '@/components/ui/tokens': load('src/components/ui/tokens.ts'),
  }).default
  const touch = (pageX, locationX) => ({ nativeEvent: { pageX, locationX } })
  global.app_event = { setProgress: time => seeks.push(time) }
  for (const [allowed, duration] of [[true, 30], [false, 30], [true, 0]]) {
    allowSeek = allowed
    progress.maxPlayTime = duration
    const bar = ProgressLine({})
    const { Children } = require('react')
    const children = Children.toArray(bar.props.children)
    assert.equal(children.length, 1, 'the progress line is the only visible row')
    const style = Object.assign({}, ...[bar.props.style].flat())
    assert.equal(style.position, 'absolute')
    assert.equal(style.bottom, 0)
    assert.equal(style.height, 44)
    assert.equal(Object.assign({}, ...[children[0].props.style].flat()).height, 2)
    bar.props.onLayout({ nativeEvent: { layout: { width: 200 } } })
    assert.equal(bar.props.onStartShouldSetResponder(), allowed && duration > 0)
    if (allowed && duration > 0) {
      bar.props.onResponderGrant(touch(58, 50))
      bar.props.onResponderRelease(touch(58, 50))
      bar.props.onResponderGrant(touch(58, 50))
      bar.props.onResponderMove(touch(158, 150))
      bar.props.onResponderRelease(touch(158, 150))
    }
  }
  assert.deepEqual(seeks, [7.5, 22.5])
})

test('locating a song selects its library tab and preserves the request until the list mounts', async() => {
  global.lx = { jumpMyListPosition: false }
  const state = { navActiveId: 'nav_library' }
  const { AppEvent } = load('src/event/appEvent.ts', {
    './Event': load('src/event/Event.ts').default,
    '@/plugins/player/playList': {},
    '@/core/common': { setNavActiveId: id => { state.navActiveId = id } },
    '@/store/common/state': state,
  })
  const events = new AppEvent()
  let requests = 0
  events.on('jumpListPosition', () => { requests++ })
  for (const from of ['nav_library', 'nav_search']) {
    state.navActiveId = from
    global.lx.jumpMyListPosition = false
    events.jumpListPosition()
    assert.equal(state.navActiveId, 'nav_library')
    assert.equal(global.lx.jumpMyListPosition, true)
    await new Promise(resolve => setImmediate(resolve))
  }
  assert.equal(requests, 2)
})

function miniPlayerFixture() {
  const defaults = load('src/config/defaultSetting.ts', { './constant': constants }).default
  const settings = { ...defaults }
  const calls = []
  const layout = { horizontal: false }
  let responder
  const { MiniPlayer } = load('src/components/player/PlayerBar/index.tsx', {
    react: { useMemo: create => create(), useRef: current => ({ current }) },
    'react-native': {
      Animated: { Value: class { stopAnimation() {} setValue() {} }, spring: () => ({ start() {} }), View: 'Row' },
      PanResponder: { create: options => { responder = options; return { panHandlers: {} } } },
      StyleSheet: { create: styles => styles }, View: 'View', TouchableOpacity: 'Track',
    },
    '@/utils/hooks': { useKeyboard: () => ({}), useHorizontalMode: () => layout.horizontal },
    '@/utils/useCoverColor': { useCoverColor: () => 'rgb(65, 80, 90)' },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({ id: 'song' }) },
    '@/store/setting/hook': { useSettingValue: key => settings[key] },
    '@/store/player/state': {}, '@/store/common/state': {}, '@/config/constant': constants, '@/navigation': {},
    '@/lang': { useI18n: () => key => key },
    '@/components/ui/tokens': load('src/components/ui/tokens.ts'),
    '@/core/player/player': { playPrev: () => calls.push('prev'), playNext: () => calls.push('next') },
    '@/core/player/resolveSwipeAction': load('src/core/player/resolveSwipeAction.ts'),
    './components/Pic': 'Cover', './components/Title': 'Title',
    './components/PlayInfo': 'Progress', './components/ControlBtn': 'Controls',
  })
  return { render: () => MiniPlayer({}), settings, layout, calls, getResponder: () => responder }
}

test('mini player counts the movement before PanResponder takes over a press', () => {
  const { render, calls, getResponder } = miniPlayerFixture()
  const tree = render()
  const responder = getResponder()
  tree.props.onLayout({ nativeEvent: { layout: { width: 300 } } })
  const touch = (pageX, pageY = 0) => ({ nativeEvent: { pageX, pageY } })
  responder.onStartShouldSetPanResponderCapture(touch(200))
  assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(185), { dx: -15, dy: 1 }), true)
  // RN resets dx at grant. The finger has already moved 15 dp.
  responder.onPanResponderGrant(touch(185), { dx: 0 })
  responder.onPanResponderRelease(touch(96), { dx: -89, vx: 0 })
  assert.deepEqual(calls, ['next'])

  responder.onStartShouldSetPanResponderCapture(touch(200))
  assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(185), { dx: -15, dy: 0 }), true)
  responder.onPanResponderGrant(touch(185), { dx: 0 })
  responder.onPanResponderRelease(touch(96, 120), { dx: -89, dy: 120, vx: -1 })
  assert.deepEqual(calls, ['next'])
})

test('mini player applies saved opacity to the cover tint and saved floating dimensions only in portrait', () => {
  const { Children } = require('react')
  const { render, settings, layout } = miniPlayerFixture()
  const styleOf = node => Object.assign({}, ...[node.props.style].flat())
  for (const [opacity, radius, margin, horizontal] of [[100, 16, 2, false], [35, 32, 15, false], [0, 0, 0, false], [35, 32, 15, true]]) {
    Object.assign(settings, { 'playBar.backgroundOpacity': opacity, 'playBar.borderRadius': radius, 'playBar.marginHorizontal': margin })
    layout.horizontal = horizontal
    const card = render()
    const style = styleOf(card)
    assert.equal(style.borderRadius ?? 0, horizontal ? 0 : radius)
    assert.equal(style.marginHorizontal ?? 0, horizontal ? 0 : margin + '%')
    assert.equal(style.opacity ?? 1, 1)
    const children = Children.toArray(card.props.children)
    const tint = children.find(node => styleOf(node).backgroundColor === 'rgb(65, 80, 90)')
    assert.ok(tint)
    assert.equal(styleOf(tint).opacity, opacity / 100)
    assert.equal(tint.props.pointerEvents, 'none')
    assert.equal(Children.count(tint.props.children), 0)
    assert.ok(children.some(node => node.type === 'Progress'))
  }
})
