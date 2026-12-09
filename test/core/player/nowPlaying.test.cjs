const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { fixture, settle } = require('../../helpers/preload-playback.cjs')

test('cover swipes skip tracks only for deliberate horizontal movement', () => {
  const { resolveSwipeAction } = load('src/core/player/resolveSwipeAction.ts')
  const width = 150
  assert.equal(resolveSwipeAction({ dx: -60, dy: 9, width }), 'next')
  assert.equal(resolveSwipeAction({ dx: 60, dy: -9, width }), 'prev')
  for (const [dx, dy] of [[0, 0], [8, 1], [10, -70], [-60, 58]]) {
    assert.equal(resolveSwipeAction({ dx, dy, width }), null)
  }
  assert.equal(resolveSwipeAction({ dx: -60, dy: 58, vx: -1, width }), null)
})

test('dragging lyrics selects the timestamp under the guide including the first and last lines', () => {
  const { lyricIndexAtOffset } = load('src/screens/PlayDetail/Vertical/lyricPosition.ts')
  assert.equal(lyricIndexAtOffset(-10, 80, 4, 400), 0)
  assert.equal(lyricIndexAtOffset(39, 80, 4, 400), 0)
  assert.equal(lyricIndexAtOffset(41, 80, 4, 400), 1)
  assert.equal(lyricIndexAtOffset(320, 80, 4, 400), 3)
  assert.equal(lyricIndexAtOffset(0, 80, 0, 400), -1)
  assert.equal(lyricIndexAtOffset(350, 600, 4, 400), 0)
  assert.equal(lyricIndexAtOffset(410, 600, 4, 400), 1)
})

test('now playing reports the resolved audio source for streams and cache hits', async() => {
  const f = fixture()
  f.resolver(async() => ({ url: 'https://test/audio', sourceId: 'fallback_source', quality: '320k' }))
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  assert.equal(f.state.musicInfo.sourceId, 'fallback_source')
  f.dispose()

  const cached = fixture({ findCachedAudio: async() => ({ key: 'kw_A_320k_user_api_saved', quality: '320k' }) })
  await cached.player.playMusicInfo(cached.songs[0])
  await settle()
  assert.equal(cached.state.musicInfo.sourceId, 'user_api_saved')
  cached.dispose()
})

test('cached playback reports the cache as its source', async(t) => {
  const f = fixture({ findCachedAudio: async song => song.id == 'A'
    ? { key: 'kw_A_320k_user_api_saved', quality: '320k' }
    : null })
  t.after(f.dispose)
  await f.player.playMusicInfo(f.songs[0])
  await settle()
  assert.equal(f.state.musicInfo.fromCache, true)

  const { getPlaybackSourceName } = load('src/screens/PlayDetail/Vertical/playbackSource.ts', {
    '@/core/music/builtinSources': require('../../../src/core/music/builtinSources'),
  })
  const installed = [{ id: 'user_api_saved', name: 'Saved source' }]
  for (const [locale, cache] of [['zh-cn', '缓存'], ['zh-tw', '快取'], ['en-us', 'Cache']]) {
    const messages = require(`../../../src/lang/${locale}.json`)
    const translate = key => messages[key]
    assert.equal(getPlaybackSourceName(f.state.musicInfo, 'kw', installed, translate), `${cache} · Saved source`)
    assert.equal(getPlaybackSourceName(f.state.musicInfo, 'kw', [], translate), cache)
  }

  f.resolver(async() => ({ url: 'https://test/B', cacheKey: 'kw_B_320k_user_api_saved', sourceId: 'user_api_saved', quality: '320k' }))
  await f.player.playMusicInfo(f.songs[1])
  await settle()
  assert.equal(getPlaybackSourceName(f.state.musicInfo, 'kw', installed, key => key), 'Saved source')
})

test('the song information card uses the cache label in its source field', () => {
  const token = load('src/components/ui/tokens.ts')
  const sourceFields = []
  const Vertical = load('src/screens/PlayDetail/Vertical/index.tsx', {
    react: { useEffect() {}, useCallback: fn => fn, useState: val => [val, () => {}] },
    'react-native': { AppState: {}, ScrollView: 'Scroll', TouchableOpacity: 'Button', View: 'View', StyleSheet: { create: val => val } },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui': { ...token, GradientView: 'Gradient' }, '@/components/ui/Text': 'Text',
    '@/core/player/helpers': {}, '@/lang': { useI18n: () => (key, values) => {
      if (key == 'player_platform') sourceFields.push(values.name)
      return key
    } },
    '@/navigation': { useNavigationComponentDidAppear() {}, useNavigationComponentDidDisappear() {} }, '@/plugins/lyric': {},
    '@/store/common/hook': { useSourceNames: () => ({}), useStatusbarHeight: () => 0 },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({ fromCache: true }), usePlayMusicInfo: () => ({ musicInfo: null }) },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/userApi/hook': { useUserApiList: () => [] },
    '@/utils/nativeModules/utils': {}, '@/utils/useCoverColor': { useCoverColor: () => '#222' },
    './components/Header': 'Header', './Lyric': 'Lyrics', './Pic': 'Cover', './Player': 'Player',
    './playbackSource': { getPlaybackSourceName: () => 'Cache · Saved source' },
  }).default
  Vertical({ componentId: 'player' })
  assert.deepEqual(sourceFields, ['Cache · Saved source'])
})

test('seeking and changing lyric language keep the highlighted line at the paused position', async() => {
  const calls = []
  const state = { isPlay: false, musicInfo: { id: 'song', lrc: 'lyric' }, progress: { nowPlayTime: 45 } }
  const core = load('src/core/lyric.ts', {
    '@/store/player/state': state,
    '@/plugins/player': { getPosition: async() => state.progress.nowPlayTime },
    '@/plugins/lyric': {
      play: ms => calls.push(ms), pause: () => calls.push('pause'), toggleTranslation() {}, toggleRoma() {},
    },
    '@/core/desktopLyric': { toggleDesktopLyricTranslation() {}, toggleDesktopLyricRoma() {}, playDesktopLyric() {} },
  })
  await core.toggleTranslation(true)
  await core.toggleRoma(true)
  assert.deepEqual(calls, [45000, 'pause', 45000, 'pause'])
  core.seek(12)
  state.isPlay = true
  core.seek(24)
  assert.deepEqual(calls.slice(4), [12000, 'pause', 24000])
})

test('the sleep timer offers cancel while waiting for the track to finish, including after reopening', () => {
  let notify
  let buttons
  const { useTimeInfo } = load('src/components/TimeoutExitEditModal.tsx', {
    react: {
      forwardRef: fn => fn, useEffect: fn => fn(),
      useState: initial => [initial, next => { buttons = typeof next == 'function' ? next(buttons ?? initial) : next }],
    },
    '@/lang': { useI18n: () => key => key },
    '@/components/common/ConfirmAlert': {}, '@/components/common/Text': {}, 'react-native': {},
    '@/components/common/Input': {}, './common/CheckBox': {},
    '@/utils/tools': { createStyle: styles => styles },
    '@/store/setting/hook': {}, '@/store/setting/state': {}, '@/core/common': {}, '@/store/theme/hook': {},
    '@/core/player/timeoutExit': {
      onTimeUpdate(fn) {
        notify = fn
        fn(-1, true)
        return () => {}
      },
    },
  })
  useTimeInfo()
  assert.equal(buttons?.cancelText, 'timeout_exit_btn_wait_cancel')
  notify(5, false)
  assert.equal(buttons.cancelText, 'timeout_exit_btn_cancel')
  notify(-1, false)
  notify(-1, true)
  assert.equal(buttons.isPlayedStop, true)
  notify(-1, false)
  assert.equal(buttons.isPlayedStop, false)
})

test('temporary playback lists use cached playlist, chart and recommendation names', async() => {
  const { getTempListName } = load('src/screens/PlayDetail/Vertical/tempListName.ts', {
    '@/core/songlist': { getCachedListName: id => id == 'wy__123' ? 'Road songs' : undefined },
    '@/store/leaderboard/state': { boards: { tx: { list: [{ id: 'tx__4', name: 'Top 50' }] } } },
    '@/store/recommend/state': { homeRecommendation: { styleSongsTitle: 'Morning jazz' } },
    '@/store/dailyRecommend/action': { DAILY_RECOMMEND_TEMP_LIST_ID: 'daily' },
    '@/store/privateFm/action': { PRIVATE_FM_TEMP_LIST_ID: 'fm' },
    '@/core/platform': { providers: [{ id: 'qq_music' }], recommendationModules: () => [] },
    '@/core/platform/catalog': { cachedPlatformPlaylists: async(_, kind) => kind == 'collected' ? [{ sourceListId: '123', name: 'Live sessions' }] : [] },
  })
  const t = key => key
  assert.equal(await getTempListName('wy__123', t), 'Road songs')
  assert.equal(await getTempListName('board__tx__4', t), 'Top 50')
  assert.equal(await getTempListName('recommend_styleSongs', t), 'Morning jazz')
  assert.equal(await getTempListName('platform_qq_music_123', t), 'Live sessions')
  assert.equal(await getTempListName('daily', t), 'recommend_daily')
  assert.equal(await getTempListName('unavailable', t), 'list_name_temp')
})
