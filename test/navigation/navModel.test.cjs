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
  const { resolveSwipeAction } = load('src/components/player/PlayerBar/swipe.ts')
  assert.equal(resolveSwipeAction(-101, 0, 300), 'next')
  assert.equal(resolveSwipeAction(101, 0, 300), 'prev')
  assert.equal(resolveSwipeAction(100, 0, 300), null)
  assert.equal(resolveSwipeAction(-24, -1, 300), 'next')
  assert.equal(resolveSwipeAction(24, 1, 300), 'prev')
  assert.equal(resolveSwipeAction(24, -1, 300), null)
  assert.equal(resolveSwipeAction(2, 1, 300), null)
  assert.equal(resolveSwipeAction(-101, -1, 0), null)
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

test('mini player counts the movement before PanResponder takes over a press', () => {
  const calls = []
  let responder
  const { MiniPlayer } = load('src/components/player/PlayerBar/index.tsx', {
    react: { useMemo: create => create(), useRef: current => ({ current }) },
    'react-native': {
      Animated: { Value: class { stopAnimation() {} setValue() {} }, spring: () => ({ start() {} }), View: 'Row' },
      PanResponder: { create: options => { responder = options; return { panHandlers: {} } } },
      StyleSheet: { create: styles => styles }, View: 'View', TouchableOpacity: 'Track',
    },
    '@/utils/hooks': { useKeyboard: () => ({}), useHorizontalMode: () => false },
    '@/utils/useCoverColor': { useCoverColor: () => '#121212' },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({ id: 'song' }) },
    '@/store/setting/hook': { useSettingValue: () => false },
    '@/store/player/state': {}, '@/store/common/state': {}, '@/config/constant': constants, '@/navigation': {},
    '@/lang': { useI18n: () => key => key },
    '@/core/player/player': { playPrev: () => calls.push('prev'), playNext: () => calls.push('next') },
    './swipe': load('src/components/player/PlayerBar/swipe.ts'),
    './components/Pic': 'Cover', './components/Title': 'Title',
    './components/PlayInfo': 'Progress', './components/ControlBtn': 'Controls',
  })
  const tree = MiniPlayer({})
  tree.props.onLayout({ nativeEvent: { layout: { width: 300 } } })
  const touch = pageX => ({ nativeEvent: { pageX } })
  responder.onStartShouldSetPanResponderCapture(touch(200))
  assert.equal(responder.onMoveShouldSetPanResponderCapture(touch(185), { dx: -15, dy: 1 }), true)
  // RN resets dx at grant. The finger has already moved 15 dp.
  responder.onPanResponderGrant(touch(185), { dx: 0 })
  responder.onPanResponderRelease(touch(96), { dx: -89, vx: 0 })
  assert.deepEqual(calls, ['next'])
})
