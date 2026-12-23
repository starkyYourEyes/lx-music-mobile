const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const constants = load('src/config/constant.ts')
const miniDrag = load('src/components/player/PlayerBar/miniDrag.ts')
const styleOf = node => Object.assign({}, ...[node.props.style].flat())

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

test('mini progress stays on the bottom edge and only offers seeking when enabled', () => {
  let allowSeek = true
  const progress = { nowPlayTime: 15, maxPlayTime: 30 }
  const seeks = []
  const ProgressLine = load('src/components/player/PlayerBar/components/PlayInfo.tsx', {
    'react-native': { View: 'View', StyleSheet: { create: styles => styles } }, '../miniDrag': miniDrag,
    '@/lang': { useI18n: () => key => key },
    '@/store/common/hook': { useComponentIds: () => ({ home: 'home' }) },
    '@/store/player/hook': { useProgress: () => progress },
    '@/store/setting/hook': { useSettingValue: () => allowSeek },
    '@/store/theme/hook': { useTheme: () => ({}) },
  }).default
  global.app_event = { setProgress: time => seeks.push(time) }
  for (const [allowed, duration] of [[true, 30], [false, 30], [true, 0]]) {
    allowSeek = allowed
    progress.maxPlayTime = duration
    const enabled = allowed && duration > 0
    const bar = ProgressLine({ preview: null })
    const line = bar.props.children
    assert.equal(bar.props.style.position, 'absolute')
    assert.equal(bar.props.style.bottom, 0)
    assert.equal(styleOf(line).height, 2)
    assert.equal(line.props.children.props.style.width, duration ? '50%' : '0%')
    assert.equal(bar.props.accessible, enabled)
    assert.equal(bar.props.accessibilityActions.length, enabled ? 2 : 0)
    for (const actionName of ['increment', 'decrement']) bar.props.onAccessibilityAction({ nativeEvent: { actionName } })
    // While a finger drags along the edge the line shows where the song will continue.
    const dragged = ProgressLine({ preview: 0.9 }).props.children
    assert.equal(dragged.props.children.props.style.width, enabled ? '90%' : duration ? '50%' : '0%')
  }
  assert.deepEqual(seeks.map(time => Math.round(time * 10) / 10), [16.5, 13.5])
})

test('only a drag that starts on the bottom edge seeks, the rest of the bar changes the song', () => {
  const { resolveMiniDrag, seekEdge } = miniDrag
  const drag = options => resolveMiniDrag({ dx: 20, dy: 0, fromBottom: 30, canSeek: true, canSwipe: true, ...options })
  assert.equal(drag({}), 'swipe')
  assert.equal(drag({ fromBottom: seekEdge }), 'seek')
  assert.equal(drag({ fromBottom: seekEdge + 1 }), 'swipe')
  assert.equal(drag({ fromBottom: 4, canSeek: false }), 'swipe')
  assert.equal(drag({ canSwipe: false }), null, 'landscape has buttons for the previous and next song')
  assert.equal(drag({ fromBottom: 4, canSwipe: false }), 'seek')
  for (const [dx, dy] of [[8, 0], [-8, 0], [20, 14], [0, 40], [0, -12], [20, -24]]) assert.equal(drag({ dx, dy }), null, 'taps and slanting moves stay with the buttons')
})

test('swiping the mini player upwards opens the player, wherever the finger starts', () => {
  const { resolveMiniDrag } = miniDrag
  for (const canSwipe of [true, false]) {
    for (const fromBottom of [4, 30]) {
      assert.equal(resolveMiniDrag({ dx: 4, dy: -20, fromBottom, canSeek: true, canSwipe }), 'open')
    }
  }

  const { render, calls, getResponder, opened } = miniPlayerFixture()
  render()
  const responder = getResponder()
  const touch = (pageX, pageY) => ({ nativeEvent: { pageX, pageY } })
  const swipe = () => {
    responder.onStartShouldSetPanResponderCapture(touch(200, 690))
    if (!responder.onMoveShouldSetPanResponderCapture(touch(202, 670), { dx: 2, dy: -20 })) return
    responder.onPanResponderGrant(touch(202, 670), { dx: 0 })
    responder.onPanResponderMove(touch(260, 500), { dx: 58 })
    responder.onPanResponderRelease(touch(20, 400), { dx: -182, vx: -2 })
  }
  swipe()
  assert.deepEqual(opened, ['home'], 'it opens while the finger is still moving, and only once')
  assert.deepEqual(calls, [], 'neither the song nor the progress changes')
  playerInfo.id = null
  swipe()
  assert.deepEqual(opened, ['home'], 'there is nothing to open without a song')
  playerInfo.id = 'song'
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

const playerInfo = { id: 'song' }
function miniPlayerFixture() {
  const defaults = load('src/config/defaultSetting.ts', { './constant': constants }).default
  const settings = { ...defaults }
  const calls = []
  const opened = []
  const layout = { horizontal: false }
  const progress = { maxPlayTime: 200 }
  let responder
  const { MiniPlayer } = load('src/components/player/PlayerBar/index.tsx', {
    react: { useCallback: callback => callback, useMemo: create => create(), useRef: current => ({ current }), useState: value => [value, next => { calls.push(['preview', next]) }] },
    'react-native': {
      Animated: { Value: class { stopAnimation() {} setValue() {} }, spring: () => ({ start() {} }), View: 'Row' },
      PanResponder: { create: options => { responder = options; return { panHandlers: {} } } },
      StyleSheet: { create: styles => styles }, View: 'View', TouchableOpacity: 'Track',
    },
    '@/store/theme/hook': { useTheme: () => ({ 'c-surface-1': '#1A1A1A' }) }, '@/store/setting/state': { setting: settings },
    './miniDrag': miniDrag, '@/components/ui/CrossFade': { CrossFade: 'CrossFade' },
    '@/utils/hooks': { useKeyboard: () => ({}), useHorizontalMode: () => layout.horizontal },
    '@/utils/useCoverColor': { useCoverColor: (url, _visible, fallback) => url ? 'rgb(65, 80, 90)' : fallback },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({ id: 'song', pic: layout.pic }) },
    '@/store/setting/hook': { useSettingValue: key => settings[key] },
    '@/store/player/state': { progress, musicInfo: playerInfo }, '@/store/common/state': { componentIds: { home: 'home' } }, '@/config/constant': constants,
    '@/navigation': { navigations: { pushPlayDetailScreen: from => { opened.push(from) } } },
    '@/lang': { useI18n: () => key => key },
    '@/components/ui/tokens': load('src/components/ui/tokens.ts'),
    '@/core/player/player': { playPrev: () => calls.push('prev'), playNext: () => calls.push('next') },
    '@/core/player/resolveSwipeAction': load('src/core/player/resolveSwipeAction.ts'),
    './components/Pic': 'Cover', './components/Title': 'Title',
    './components/PlayInfo': 'Progress', './components/ControlBtn': 'Controls',
  })
  const render = () => {
    const tree = MiniPlayer({})
    // The bar is 300 wide and its bottom edge is at 700.
    const card = tree.ref
    card.current = { measure: done => { done(0, 0, 300, 58, 10, 642) } }
    return tree
  }
  return { render, settings, layout, calls, opened, getResponder: () => responder }
}

test('mini player counts the movement before PanResponder takes over a press', () => {
  const { render, calls, getResponder } = miniPlayerFixture()
  render()
  const responder = getResponder()
  const touch = (pageX, pageY = 660) => ({ nativeEvent: { pageX, pageY } })
  responder.onStartShouldSetPanResponderCapture(touch(200))
  assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(185), { dx: -15, dy: 1 }), true)
  // RN resets dx at grant. The finger has already moved 15 dp.
  responder.onPanResponderGrant(touch(185), { dx: 0 })
  responder.onPanResponderRelease(touch(96), { dx: -89, vx: 0 })
  assert.deepEqual(calls, ['next'])

  responder.onStartShouldSetPanResponderCapture(touch(200))
  assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(185), { dx: -15, dy: 0 }), true)
  responder.onPanResponderGrant(touch(185), { dx: 0 })
  responder.onPanResponderRelease(touch(96, 780), { dx: -89, dy: 120, vx: -1 })
  assert.deepEqual(calls, ['next'])
})

test('dragging along the bottom edge of the mini player moves the progress to the finger', () => {
  const { render, settings, calls, getResponder } = miniPlayerFixture()
  const times = []
  global.app_event = { setProgress: time => { times.push(time) } }
  render()
  const responder = getResponder()
  const touch = (pageX, pageY = 695) => ({ nativeEvent: { pageX, pageY } })
  const drag = () => {
    responder.onStartShouldSetPanResponderCapture(touch(40))
    assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(60), { dx: 20, dy: 0 }), true)
    responder.onPanResponderGrant(touch(60), { dx: 0 })
    responder.onPanResponderMove(touch(160), { dx: 100 })
    responder.onPanResponderRelease(touch(235), { dx: 175, vx: 1 })
  }
  drag()
  assert.deepEqual(calls, [['preview', 0.5], ['preview', null]])
  assert.deepEqual(times, [150])
  settings['common.allowProgressBarSeek'] = false
  drag()
  assert.deepEqual(calls.slice(2), ['prev'], 'without seeking the whole bar changes the song')
  assert.deepEqual(times, [150])
})

test('mini player applies saved opacity to the cover tint and saved floating dimensions only in portrait', () => {
  const { Children } = require('react')
  const { render, settings, layout } = miniPlayerFixture()
  for (const [opacity, radius, margin, horizontal] of [[100, 16, 2, false], [35, 32, 15, false], [0, 0, 0, false], [35, 32, 15, true]]) {
    Object.assign(settings, { 'playBar.backgroundOpacity': opacity, 'playBar.borderRadius': radius, 'playBar.marginHorizontal': margin })
    layout.horizontal = horizontal
    const card = render()
    const style = styleOf(card)
    assert.equal(style.borderRadius ?? 0, horizontal ? 0 : radius)
    assert.equal(style.marginHorizontal ?? 0, horizontal ? 0 : margin + '%')
    assert.equal(style.opacity ?? 1, 1)
    const children = Children.toArray(card.props.children)
    const panel = children.find(node => node.props.children?.type === 'CrossFade')
    assert.equal(styleOf(panel).opacity, opacity / 100)
    assert.equal(panel.props.pointerEvents, 'none')
    assert.ok(children.some(node => node.type === 'Progress'))
  }
  const tint = () => Children.toArray(render().props.children).find(node => node.props.children?.type === 'CrossFade').props.children.props.value
  assert.equal(tint(), '#1A1A1A', 'without a cover the bar stays neutral')
  layout.pic = 'https://test/cover.jpg'
  assert.equal(tint(), 'rgb(65, 80, 90)')
})

test('swiping the mini player moves the song and leaves the buttons in place', () => {
  const { Children } = require('react')
  const { render, layout } = miniPlayerFixture()
  for (const horizontal of [false, true]) {
    layout.horizontal = horizontal
    const row = Children.toArray(render().props.children).find(node => node.props.pointerEvents === 'box-none')
    const [window, controls] = Children.toArray(row.props.children)
    assert.equal(controls.type, 'Controls')
    assert.equal(window.props.style.overflow, 'hidden')
    assert.equal(!!window.props.children.props.style.transform, !horizontal)
  }
})
