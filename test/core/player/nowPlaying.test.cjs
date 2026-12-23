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
  const { lyricIndexAt, lyricOffsets, lyricScrollTarget } = load('src/screens/PlayDetail/Vertical/lyricPosition.ts')
  // The second line wraps, the last one was not on screen yet.
  const offsets = lyricOffsets(4, new Map([[0, 60], [1, 100], [2, 60]]), 72)
  assert.deepEqual(offsets, [0, 60, 160, 220, 292])
  for (const [position, line] of [[-10, 0], [0, 0], [59, 0], [60, 1], [159, 1], [160, 2], [220, 3], [900, 3]]) {
    assert.equal(lyricIndexAt(offsets, position), line, `at ${position}`)
  }
  // Following the song puts the middle of a line under the guide, so a drag from there starts at the same line.
  for (let line = 0; line < 4; line++) assert.equal(lyricIndexAt(offsets, lyricScrollTarget(offsets, line)), line)
  assert.equal(lyricIndexAt(lyricOffsets(0, new Map(), 72), 0), -1)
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
  const Vertical = load('src/screens/PlayDetail/Vertical/index.tsx', {
    'react-native': { ScrollView: 'Scroll', TouchableOpacity: 'Button', View: 'View', StyleSheet: { create: val => val } },
    '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui': token, '@/components/ui/Text': 'Text',
    '@/lang': { useI18n: () => key => key },
    '@/navigation': {}, '@/plugins/lyric': {}, '@/store/common/hook': { useSourceNames: () => ({ kw: 'Kuwo' }) },
    '@/store/theme/hook': { useTheme: () => ({}) }, './components/Header': 'Header', './Pic': 'Cover', './Player': 'Player',
  }).default
  const sourceField = (info, song) => {
    const page = Vertical({ componentId: 'player', info, song, sourceName: 'Cache · Saved source' })
    const card = page.props.children[1].props.children.at(-1)
    return card.props.children.find(row => row.props.label == 'player_platform').props.value
  }
  assert.equal(sourceField({ fromCache: true }, { source: 'kw' }), 'Cache · Saved source')
  assert.equal(sourceField({}, { source: 'kw' }), 'Kuwo')
  assert.equal(sourceField({}, { source: 'local' }), 'player_local')
  assert.equal(sourceField({}, null), '—')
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

function loadTimer(react, timer) {
  const messages = []
  const module = load('src/components/TimeoutExitEditModal.tsx', {
    react: { forwardRef: fn => fn, ...react },
    'react-native': { StyleSheet: { create: value => value }, TouchableOpacity: 'Button', View: 'View' },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), PillButton: 'Pill', SettingRow: 'Row', Sheet: 'Sheet', TextField: 'Field' },
    '@/components/ui/Text': 'Text', '@/lang': { useI18n: () => key => key }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/store/setting/hook': {}, '@/store/setting/state': {}, '@/core/common': {},
    '@/utils/tools': { toast: message => { messages.push(message) } }, '@/core/player/timeoutExit': timer,
  }, ['Running'])
  return { ...module, messages }
}

test('the timer button changes only when the timer starts, waits for the song or ends', () => {
  let notify
  let info
  const states = []
  const { useTimeInfo } = loadTimer({
    useEffect: fn => fn(),
    useState: initial => [initial, update => {
      const next = update(info ?? initial)
      if (next !== info) states.push(next)
      info = next
    }],
  }, {
    onTimeUpdate(fn) {
      notify = fn
      fn(-1, true)
      return () => {}
    },
  })
  useTimeInfo()
  for (const time of [5, 4, 3]) notify(time, false)
  notify(-1, true)
  notify(-1, false)
  assert.deepEqual(states, [
    { active: false, isPlayedStop: true }, { active: true, isPlayedStop: false },
    { active: false, isPlayedStop: true }, { active: false, isPlayedStop: false },
  ])
})

test('the sleep timer offers cancel while waiting for the track to finish, including after reopening', () => {
  const calls = []
  let info
  const { Running, formatTime, messages } = loadTimer({}, {
    useTimeoutExitTimeInfo: () => info,
    cancelTimeoutExit: () => { calls.push('cancel') }, stopTimeoutExit: () => { calls.push('stop') },
  })
  const button = () => Running().props.children[1].props
  info = { time: -1, isPlayedStop: false }
  assert.equal(Running(), null)
  info = { time: -1, isPlayedStop: true }
  assert.equal(button().label, 'timeout_exit_btn_wait_cancel')
  button().onPress()
  info = { time: 65, isPlayedStop: false }
  assert.equal(button().label, 'timeout_exit_btn_cancel')
  button().onPress()
  assert.deepEqual(calls, ['cancel', 'stop'])
  assert.deepEqual(messages, ['timeout_exit_tip_cancel'])
  assert.deepEqual([0, 65, 3599, 3600, 5025].map(formatTime), ['00:00', '01:05', '59:59', '1:00:00', '1:23:45'])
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
