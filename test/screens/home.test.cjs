const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

const gridPath = 'src/screens/Home/Views/Recommend/quickGrid.ts'
const input = {
  platform: 'wy', loggedIn: true, hasDaily: true, hasFm: true, loveCount: 2,
  recentLists: Array.from({ length: 9 }, (_, i) => ({ id: String(i), name: 'List ' + i, cover: 'cover-' + i })),
}

test('quick grid contains only fixed shortcuts', () => {
  global.i18n = { t: key => key }
  const { buildQuickGrid } = load(gridPath)
  const grid = buildQuickGrid(input)
  assert.deepEqual(grid.map(item => item.kind), ['daily', 'fm', 'love', 'recent'])
  assert.deepEqual(buildQuickGrid({ ...input, hasFm: false, hasDaily: false }).slice(0, 2).map(item => item.kind), ['love', 'recent'])
})

test('logged out grid hides daily, fm and the platform liked card', () => {
  global.i18n = { t: key => key }
  const { buildQuickGrid } = load(gridPath)
  for (const [platform, kinds] of [['wy', ['recent']], ['tx', ['recent']], ['kg', ['love', 'recent']]]) {
    const grid = buildQuickGrid({ ...input, platform, loggedIn: false, loveCount: 0 })
    assert.deepEqual(grid.map(item => item.kind), kinds)
  }
})

test('home sections do not reload on tab focus', async() => {
  const calls = []
  const ids = ['styleSongs', 'similarSongs', 'charts']
  const state = load('src/store/recommend/state.ts').default
  const actions = load('src/store/recommend/action.ts', {
    '@/utils/errorText': errorTexts,
    '@/config/constant': { RECOMMEND_HOME_SECTION_IDS: ids },
    '@/core/netease': { getHomeRecommendation: async({ sections, forceRefresh }) => {
      calls.push([sections[0], forceRefresh])
      return { styleSongs: [], similarSongs: [], charts: [{ id: 'chart' }] }
    } },
    './state': state,
  })
  global.state_event = { recommendHomeUpdated() {} }
  const visit = async screen => { if (screen === 'home') await actions.loadRecommendHome() }
  await visit('home')
  actions.setRecommendHomeScrollPosition(432)
  await visit('search')
  await visit('home')
  await visit('playlist')
  await visit('home')
  assert.deepEqual(calls, ids.map(id => [id, false]))
  assert.equal(state.scrollPosition, 432)
  await actions.refreshRecommendHomeSection('similarSongs')
  assert.deepEqual(calls.slice(3), [['similarSongs', true]])
  await actions.loadRecommendHome(true)
  assert.deepEqual(calls.slice(4), ids.map(id => [id, true]))
})

test('a shelf that has not had its turn yet is loading, not empty', async() => {
  const ids = ['charts', 'recommendPlaylists']
  const answers = []
  const state = load('src/store/recommend/state.ts').default
  const actions = load('src/store/recommend/action.ts', {
    '@/utils/errorText': errorTexts,
    '@/config/constant': { RECOMMEND_HOME_SECTION_IDS: ids },
    '@/core/netease': { getHomeRecommendation: async() => new Promise((resolve, reject) => { answers.push({ resolve, reject }) }) },
    './state': state,
  })
  global.state_event = { recommendHomeUpdated() {} }
  const { useNeteaseHome } = load('src/screens/Home/Views/Recommend/useNeteaseHome.ts', {
    react: { useEffect() {} }, '@/lang': { useI18n: () => key => key }, '@/navigation': {},
    '@/shared/platform-api/netease/playlist': {}, '@/store/recommend/action': actions,
    '@/store/recommend/hook': { useRecommendHomeState: () => state }, './components/ChartRail': { chartPlaylists: charts => charts },
  })
  const loading = () => useNeteaseHome(true, '', false, ids, 'home').sections.map(section => section.loading)
  const settle = async() => { for (let i = 0; i < 3; i++) await new Promise(resolve => setTimeout(resolve, 0)) }
  assert.deepEqual(loading(), [true, true])
  const page = actions.loadRecommendHome()
  await settle()
  assert.deepEqual(loading(), [true, true])
  answers[0].resolve({ charts: [] })
  await settle()
  assert.deepEqual(loading(), [false, true], 'the first one is empty, the second one is on its way')
  answers[1].reject(new Error('offline'))
  await page
  assert.deepEqual(loading(), [false, false])
  void actions.refreshRecommendHomeSection('charts')
  assert.deepEqual(loading(), [true, false])
})

test('platform shelves share pending loads, retry locally and isolate account data', async() => {
  let resolve
  const calls = []
  const { platformHomeCache } = load('src/screens/Home/Views/Recommend/platformHome.ts', {
    '@/utils/errorText': errorTexts,
    '@/core/platform': { getPlatformRecommendation: async(provider, id) => {
      calls.push(id)
      return new Promise(done => { resolve = done })
    } },
    '@/core/songlist': {},
  })
  const cache = platformHomeCache('qq_music', 'alice')
  const first = cache.load('daily')
  const second = cache.load('daily')
  assert.deepEqual(calls, ['daily'])
  resolve({ songs: [{ id: 'a' }, { id: 'b' }], playlists: [] })
  await Promise.all([first, second])
  await platformHomeCache('qq_music', 'alice').load('daily')
  assert.deepEqual(calls, ['daily'])
  cache.removeSong('daily', 'a')
  assert.deepEqual(cache.snapshot().daily.songs, [{ id: 'b' }])
  const refresh = cache.load('daily', true)
  resolve({ songs: [{ id: 'c' }], playlists: [] })
  await refresh
  assert.deepEqual(calls, ['daily', 'daily'])
  assert.deepEqual(platformHomeCache('qq_music', 'bob').snapshot(), {})
})

test('daily picks stay cached when empty and discard a previous account’s late response', async() => {
  const account = { accountStatus: { profile: { userId: 1 } } }
  const requests = []
  const state = { dailyRecommendList: [] }
  const { loadDailyRecommendSongs } = load('src/store/dailyRecommend/action.ts', {
    '@/core/netease': { getRecommendSongs: () => new Promise(resolve => { requests.push(resolve) }) },
    '@/store/netease/state': account, '@/core/list': {}, '@/core/player/player': {},
    '@/shared/platform-api/netease/dailyCategory': {}, '@/config/constant': {}, './state': state,
  })
  const first = loadDailyRecommendSongs()
  account.accountStatus.profile = { userId: 2 }
  const second = loadDailyRecommendSongs()
  assert.equal(requests.length, 2)
  requests[1]([])
  await second
  requests[0]([{ id: 'private' }])
  await first.catch(() => {})
  assert.deepEqual(await loadDailyRecommendSongs(), [])
  assert.equal(requests.length, 2)
  assert.deepEqual(state.dailyRecommendList, [])
})

test('a pull during initial loading forces a fresh request and a successful shelf retry clears the page error', async() => {
  const state = load('src/store/recommend/state.ts').default
  const calls = []
  let offline = true
  const actions = load('src/store/recommend/action.ts', {
    '@/utils/errorText': errorTexts,
    '@/config/constant': { RECOMMEND_HOME_SECTION_IDS: ['charts'] },
    '@/core/netease': { getHomeRecommendation: async({ forceRefresh }) => {
      calls.push(forceRefresh)
      if (offline) throw new Error('offline')
      return { charts: [{ id: 'one' }] }
    } },
    './state': state,
  })
  global.state_event = { recommendHomeUpdated() {} }
  const initial = actions.loadRecommendHome()
  await Promise.all([initial, actions.loadRecommendHome(true)])
  assert.deepEqual(calls, [false, true])
  assert.match(state.homeRecommendationError, /offline/)
  offline = false
  await actions.refreshRecommendHomeSection('charts')
  assert.equal(state.homeRecommendationError, null)
})

test('QQ feedback survives an in-flight shelf refresh without changing the radio queue', async() => {
  const song = { id: 'tx-a' }
  const calls = []
  let finish
  const service = {
    generation: () => 1,
    assertGeneration() {},
    recommendationModules: () => [{ id: 'home', private: true }],
    getPlatformRecommendation: async() => new Promise(resolve => { finish = resolve }),
    platformFeedback: async(_, track, dislike) => { calls.push([dislike, track.id]) },
  }
  const platform = load('src/screens/Home/Views/Recommend/platformHome.ts', { '@/utils/errorText': errorTexts, '@/core/platform': service, '@/core/songlist': {} })
  const { usePlatformHome } = load('src/screens/Home/Views/Recommend/usePlatformHome.ts', {
    '@/utils/errorText': errorTexts,
    react: { useEffect: fn => fn(), useMemo: fn => fn(), useSyncExternalStore: (_, get) => get() },
    '@/core/platform': service, './platformHome': platform,
    '@/store/privateFm/action': { enterPlatformRadio: () => { throw new Error('unexpected queue change') }, platformRadioId: (p, m) => p + ':' + m },
    '@/utils/tools': { toast() {} }, '@/lang': { useI18n: () => key => key },
  })
  const home = usePlatformHome('qq_music', 'alice', true, ['recommendPlaylists'])
  finish({ songs: [song], playlists: [] })
  await home.cache.load('home')
  const songs = usePlatformHome('qq_music', 'alice', true, ['recommendPlaylists']).sections.find(section => section.id == 'home_songs')
  assert.ok(songs?.onFeedback)
  const refresh = home.refresh()
  await songs.onFeedback(song)
  finish({ songs: [song], playlists: [] })
  await refresh
  assert.deepEqual(calls, [[true, song.id]])
  assert.deepEqual(home.cache.snapshot().home.songs, [])
})
