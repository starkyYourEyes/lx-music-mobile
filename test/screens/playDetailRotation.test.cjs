const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { isHorizontalMode } = load('src/utils/common.ts')

test('player status has a small gap from each timestamp', () => {
  const tokens = load('src/components/ui/tokens.ts')
  const PlayInfo = load('src/screens/PlayDetail/Vertical/Player/components/PlayInfo.tsx', {
    react: { useState: () => [null, () => {}] },
    'react-native': { StyleSheet: { create: styles => styles }, View: 'View' },
    '@react-native-community/slider': 'Slider', '@/components/ui/Text': 'Text', '@/components/ui/tokens': tokens,
    '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/store/player/hook': { useProgress: () => ({ nowPlayTime: 0, maxPlayTime: 120, maxPlayTimeStr: '2:00' }), useStatusText: () => 'Playback error' },
    '@/utils': { formatPlayTime2: () => '0:00' }, '@/core/player/player': {},
  }).default
  const [, times] = PlayInfo({ visible: true }).props.children
  assert.deepEqual(times.props.children.map(text => text.props.children), ['0:00', 'Playback error', '2:00'])
  assert.equal(times.props.style.columnGap, tokens.space.small)
})

test('home and player layout follow rotation and use the same wide-window threshold', () => {
  for (const [width, height, horizontal] of [
    [390, 844, false], [844, 390, true], [390, 844, false],
    [600, 600, false], [720, 600, false], [721, 600, true],
  ]) {
    assert.equal(isHorizontalMode(width, height), horizontal, `${width} × ${height}`)
  }
})

test('rotation uses the live window even if the last page layout measurement is stale', () => {
  const portrait = { width: 390, height: 844 }
  const landscape = { width: 844, height: 390 }
  let window = portrait
  const useHorizontalMode = load('src/utils/hooks/useHorizontalMode.ts', {
    'react-native': { useWindowDimensions: () => window },
    '@/utils/hooks': { useWindowSize: () => portrait },
    '../tools': { isHorizontalMode }, '../common': { isHorizontalMode },
  }).default
  assert.equal(useHorizontalMode(), false)
  window = landscape
  assert.equal(useHorizontalMode(), true)
  window = portrait
  assert.equal(useHorizontalMode(), false)
})

test('rotating the open player preserves full-screen lyrics and each layout’s scroll position', () => {
  const React = require('react')
  const renderer = require('react-shallow-renderer').createRenderer()
  let horizontal = false
  let hardwareBack
  const closed = []
  const Screen = load('src/screens/PlayDetail/index.tsx', {
    'react-native': { AppState: { currentState: 'active' }, View: 'View', StyleSheet: { create: styles => styles } },
    '@/utils/hooks': { useHorizontalMode: () => horizontal }, '@/utils/hooks/useBackHandler': { useBackHandler: handler => { hardwareBack = handler } },
    '@/navigation': { useNavigationComponentDidAppear() {}, useNavigationComponentDidDisappear() {}, pop: async id => { closed.push(id) } },
    '@/core/common': {}, '@/config/constant': {}, '@/components/PageContent': 'Page', '@/components/common/StatusBar': 'Bar',
    '@/components/ui': { Backdrop: 'Backdrop' }, './components/Layer': 'Layer', '@/core/player/helpers': {}, '@/lang': { useI18n: () => key => key },
    '@/store/common/hook': { useStatusbarHeight: () => 0 }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({}), usePlayMusicInfo: () => ({ musicInfo: null }) },
    '@/store/userApi/hook': { useUserApiList: () => [] }, '@/utils/useCoverColor': { useCoverColor: () => '#222' },
    '@/utils/nativeModules/utils': {}, './Vertical/playbackSource': { getPlaybackSourceName: () => '' },
    './Vertical': 'Vertical', './Horizontal': 'Horizontal', './Vertical/Lyric': 'Lyrics',
  }).default
  const render = () => renderer.render(React.createElement(Screen, { componentId: 'player' }))
  function findAll(type, element = renderer.getRenderOutput()) {
    if (element.type == type) return [element.props, ...React.Children.toArray(element.props.children).flatMap(child => findAll(type, child))]
    return React.Children.toArray(element.props.children).flatMap(child => findAll(type, child))
  }
  const find = type => findAll(type)[0]
  const scroll = y => ({ nativeEvent: { contentOffset: { x: 0, y } } })

  render()
  const portrait = find('Vertical')
  assert.ok(portrait.onOpenLyrics)
  assert.equal(hardwareBack(), false, 'without the lyrics the back key leaves the page')
  portrait.scrollProps.onScroll(scroll(320))
  portrait.onOpenLyrics()
  assert.ok(find('Lyrics'))
  assert.equal(find('Layer').shown, false, 'the player below the lyrics is hidden')
  findAll('Layer')[1].onPullDown()
  assert.equal(find('Lyrics'), undefined, 'pulling the lyrics down leads back to the player')
  assert.deepEqual(closed, [])
  find('Layer').onPullDown()
  assert.deepEqual(closed, ['player'], 'pulling the player down closes the page')
  find('Vertical').onOpenLyrics()
  horizontal = true
  render()
  assert.equal(find('Lyrics').direction, 'horizontal')
  assert.equal(find('Horizontal').visible, false)
  assert.equal(hardwareBack(), true)
  assert.equal(find('Lyrics'), undefined)
  assert.ok(find('Horizontal').visible)
  assert.equal(find('Horizontal').scrollProps.contentOffset.y, 0)
  find('Horizontal').scrollProps.onScroll(scroll(44))
  horizontal = false
  render()
  assert.equal(find('Vertical').scrollProps.contentOffset.y, 320)
  assert.equal(find('Lyrics'), undefined)
  horizontal = true
  render()
  assert.equal(find('Horizontal').scrollProps.contentOffset.y, 44)
  renderer.unmount()
})
