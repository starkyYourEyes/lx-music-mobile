const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const { normalizeRecommendHomeSectionOrder } = require('../../src/core/netease/helpers.js')

const dir = 'src/screens/Home/Views/Recommend/'
const tick = () => new Promise(resolve => setImmediate(resolve))
const song = (id, source) => ({ id, source, meta: { picUrl: id + '.jpg' } })
const order = normalizeRecommendHomeSectionOrder([])
const modules = {
  qq_music: ['guess', 'daily', 'brush', 'home'],
  kugou: ['public', 'rank', 'daily', 'style', 'fm'],
  netease: [],
}
const react = {
  useState: value => [value, () => {}], useMemo: fn => fn(), useCallback: fn => fn,
  useEffect: fn => fn(), useSyncExternalStore: (_, get) => get(),
}
const lang = { useI18n: () => key => key }
function setup(provider, loggedIn = true) {
  const source = { qq_music: 'tx', kugou: 'kg', netease: 'wy' }[provider]
  const calls = []
  const results = {}
  const events = []
  const catalogs = []
  const fm = { isPrivateFmActive: false, radioId: null, privateFmList: [], privateFmMode: 'DEFAULT' }
  const radios = []
  const cached = []
  const likedSongs = []
  const player = { playing: false, playerListId: 'temp' }
  const list = { tempListMeta: {} }
  let previewError = false
  const service = {
    recommendationModules: id => modules[id].map(id => ({ id, private: !['public', 'rank'].includes(id) })),
    generation: () => 0, assertGeneration() {}, initPlatformAccount: async() => {},
    getPlatformRecommendation: async(_, id) => {
      calls.push(id)
      const result = results[id]
      if (result instanceof Error) throw result
      return result ?? { songs: [song(id + '-1', source), song(id + '-2', source)], playlists: [{ id: 'list', name: 'List', img: '' }] }
    },
  }
  const cache = load(dir + 'platformHome.ts', {
    '@/core/platform': service, '@/core/songlist': { getList: async() => ({ list: [] }) },
  })
  const fmActions = {
    PRIVATE_FM_TEMP_LIST_ID: 'radio',
    NETEASE_FM_RADIO_ID: 'netease:fm',
    platformRadioId: (provider, module) => provider + ':' + module,
    enterPlatformRadio: async(options, songs) => { radios.push(options.id); events.push(['radio', songs[0].id]) },
    preparePrivateFmQueue: async() => {
      events.push(['prefetch', fm.privateFmMode])
      if (previewError) throw new Error('offline')
      return []
    },
  }
  const tools = { toast: msg => events.push(['toast', msg]) }
  const { usePlatformHome } = load(dir + 'usePlatformHome.ts', {
    react, '@/lang': lang, '@/core/platform': service, './platformHome': cache,
    '@/store/privateFm/action': fmActions, '@/utils/tools': tools, './components/SongSection': {},
  })
  global.i18n = { t: key => key }
  global.app_event = { on() {}, off() {} }
  const Page = load(dir + 'index.tsx', {
    react, 'react-native': { View: 'View' }, 'react-native-navigation': {}, '@/store/Provider': {},
    '@/components/ui': { space: {}, radius: {}, font: {} }, '@/components/ui/Text': 'Text',
    '@/config/constant': { LIST_IDS: { TEMP: 'temp', LOVE: 'love' } }, '@/core/list': { getListMusics: async() => [] },
    '@/core/netease/helpers': { normalizeRecommendHomeSectionOrder }, '@/core/platform': service, '@/lang': lang,
    '@/shared/platform-api/netease/dailyCategory': {},
    '@/core/platform/catalog': {
      cachedPlatformPlaylists: async() => cached,
      cachedLikedSongs: async() => likedSongs,
      subscribeLikedSongs: () => () => {},
      refreshPlatformPlaylists: async(...args) => { catalogs.push(args); return [{ liked: true, coverUrl: 'liked.jpg' }] },
    },
    '@/core/player/player': { pause: () => events.push('pause'), play: () => events.push('resume') },
    '@/navigation': { navigations: { pushListDetailScreen: (_, params) => events.push(params) } }, '@/screens/StackPage': 'Stack',
    '@/store/common/hook': { useComponentIds: () => ({ home: 'stack' }) }, '@/store/list/state': list,
    '@/store/player/hook': { useIsPlay: () => player.playing, usePlayInfo: () => player },
    '@/store/dailyRecommend/action': { loadDailyRecommendSongs: async() => [] },
    '@/store/privateFm/action': fmActions, '@/store/privateFm/hook': { usePrivateFmState: () => fm },
    '@/store/recentPlay/action': {}, '@/store/recentPlay/hook': { useRecentPlayList: () => [] },
    '@/store/recommend/action': {}, '@/store/recommend/recentLists': { useRecentPlaylists: () => [] },
    '@/store/setting/hook': { useSettingValue: () => order }, '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/tools': tools, '@/utils/imageUri': load('src/utils/imageUri.ts'), '../../Vertical/DrawerAccount': { useDrawerAccounts: () => ({ [provider]: { loggedIn } }) },
    './components/AccountHeader': 'Header', './components/PlatformHub': { PlatformLogin: 'Login' },
    './components/SpecialCards': 'Cards', './quickGrid': load(dir + 'quickGrid.ts'),
    './homeShelf': { HomeFeed: 'Feed', playSection: async(section, index) => events.push([section.queueId, section.songs[index].id]) },
    './useNeteaseHome': { useNeteaseHome: () => ({ sections: [], state: {} }) }, './usePlatformHome': { usePlatformHome },
  }).default
  const render = () => {
    const page = Page().props.children[1]
    const account = page.type({ ...page.props, provider })
    const feed = account.type(account.props).props
    return { feed, cards: feed.header.props.children[0].props }
  }
  const home = (sort = order, selected) => usePlatformHome(provider, 'public', loggedIn, sort, selected)
  return { render, home, results, fm, list, player, calls, events, catalogs, radios, cached, likedSongs, failPreview: () => { previewError = true } }
}

test('平台首页按排序去重，隐藏模块仍加载和刷新', async() => {
  for (const [provider, expected] of [
    ['qq_music', ['brush', 'home_playlists', 'home_songs']], ['kugou', ['style', 'public', 'rank']],
  ]) {
    const { home, calls } = setup(provider)
    const first = home()
    await tick()
    assert.deepEqual(home().sections.map(s => s.id), expected)
    assert.deepEqual([...calls].sort(), [...modules[provider]].sort())
    calls.length = 0
    await first.refresh()
    assert.deepEqual([...calls].sort(), [...modules[provider]].sort())
  }
})

test('未登录的平台首页保留公开分区，QQ 不显示平台我喜欢卡片，酷狗保留本地我喜欢卡片', async() => {
  for (const [provider, ids, kinds] of [['qq_music', ['public'], ['recent']], ['kugou', ['public', 'rank'], ['love', 'recent']]]) {
    const { render, catalogs } = setup(provider, false)
    render()
    await tick()
    const { feed, cards } = render()
    assert.deepEqual(feed.sections.map(s => s.id), ids)
    assert.deepEqual(cards.items.map(item => item.kind), kinds)
    assert.deepEqual(catalogs, [])
  }
})

test('已登录时 QQ 和网易云的我喜欢卡片打开平台我喜欢，酷狗打开本地我喜欢', async() => {
  for (const [provider, target, catalog] of [
    ['qq_music', { kind: 'liked', provider: 'qq_music' }, [['qq_music', 'created']]],
    ['netease', { kind: 'liked', provider: 'netease' }, [['netease', 'created']]],
    ['kugou', { kind: 'virtual', id: 'love' }, []],
  ]) {
    const { render, events, catalogs } = setup(provider)
    const { cards } = render()
    await tick()
    cards.onOpen(cards.items.find(item => item.kind == 'love'))
    assert.deepEqual(events.filter(event => event.kind), [target])
    assert.deepEqual(catalogs.slice(0, 1), catalog)
  }
})

test('平台快捷卡片使用模块首曲封面并支持打开、播放和暂停续播', async() => {
  for (const [provider, radio, source] of [['qq_music', 'guess', 'tx'], ['kugou', 'fm', 'kg']]) {
    const { render, fm, player, list, events } = setup(provider)
    assert.deepEqual(render().cards.items.map(item => item.kind), ['daily', 'fm', 'love', 'recent'])
    await tick()
    const { cards } = render()
    const [daily, fmCard] = cards.items
    assert.deepEqual([daily.cover, fmCard.cover], ['daily-1.jpg', radio + '-1.jpg'])
    cards.onOpen(daily)
    cards.onToggle(daily)
    await tick()
    cards.onToggle(fmCard)
    await tick()
    const queue = 'platform_' + provider + '_daily'
    assert.deepEqual(events, [{ kind: 'virtual', id: 'daily', provider }, [queue, 'daily-1'], ['radio', radio + '-1']])
    list.tempListMeta.id = queue
    player.playing = true
    assert.equal(render().cards.isPlaying(daily), true)
    render().cards.onToggle(daily)
    player.playing = false
    render().cards.onToggle(daily)
    assert.deepEqual(events.slice(-2), ['pause', 'resume'])
    fm.privateFmList = [song('active', source)]
    fm.isPrivateFmActive = true
    fm.radioId = provider + ':' + radio
    list.tempListMeta.id = 'radio'
    assert.equal(render().cards.items[1].cover, 'active.jpg')
    fm.isPrivateFmActive = false
    assert.equal(render().cards.items[1].cover, radio + '-1.jpg')
  }
})

test('QQ 双栏共用 home 刷新，保留排序、空栏规则和全屏入口', async() => {
  const { home, results, calls } = setup('qq_music')
  const split = ['home_playlists', 'home_songs']
  const sorted = () => home(['recommendPlaylists', ...order.filter(id => id != 'recommendPlaylists')]).sections
  assert.deepEqual(sorted().slice(0, 2).map(s => [s.id, s.loading]), split.map(id => [id, true]))
  await tick()
  const previousShelf = home(order, 'home').sections.find(s => s.id == 'home')
  assert.ok(previousShelf?.playlists.length && previousShelf?.songs.length)
  const [playlists, songs] = sorted()
  assert.equal(playlists.playlists[0].id, 'list')
  assert.ok(!playlists.songs?.length)
  assert.equal(songs.songs[0].id, 'home-1')
  assert.ok(!songs.playlists?.length)
  assert.equal(songs.queueId, 'platform_qq_music_home_songs')
  for (const section of [playlists, songs]) {
    calls.length = 0
    section.onRefresh()
    await tick()
    assert.deepEqual(calls, ['home'])
  }
  results.home = { songs: [], playlists: playlists.playlists }
  songs.onRefresh()
  await tick()
  assert.deepEqual(sorted().map(s => s.id), ['home_playlists', 'brush'])
  assert.ok(home(order, 'home_songs').sections.find(s => s.id == 'home_songs')?.onRefresh)
  results.home = { songs: songs.songs, playlists: [] }
  playlists.onRefresh()
  await tick()
  assert.deepEqual(sorted().map(s => s.id), ['home_songs', 'brush'])
  results.home = new Error('offline')
  songs.onRefresh()
  await tick()
  assert.deepEqual(sorted().slice(0, 2).map(s => [s.id, s.error]), split.map(id => [id, 'Error: offline']))
})

test('网易云首页仅为已登录用户预取 FM，失败时静默显示图标', async() => {
  const guest = setup('netease', false)
  guest.render()
  assert.deepEqual(guest.events, [])
  const member = setup('netease')
  member.failPreview()
  const { cards } = member.render()
  await tick()
  assert.equal(cards.items[1].cover, undefined)
  assert.deepEqual(member.events, [['prefetch', 'DEFAULT']])
})

test('网易云卡片在平台电台播放期间显示预取封面，网易云播放时显示队列封面', () => {
  const { render, fm } = setup('netease')
  fm.preview = { mode: 'DEFAULT', accountGeneration: 0, songs: [song('preview', 'wy')] }
  fm.isPrivateFmActive = true
  fm.radioId = 'qq_music:guess'
  fm.privateFmList = [song('platform', 'tx')]
  assert.equal(render().cards.items[1].cover, 'preview.jpg')
  fm.radioId = 'netease:fm'
  fm.privateFmList = [song('queue', 'wy')]
  assert.equal(render().cards.items[1].cover, 'queue.jpg')
})

test('QQ 双栏标题使用指定的三语文案', () => {
  const { home } = setup('qq_music')
  const keys = home().sections.filter(s => s.id.startsWith('home')).map(s => s.title)
  for (const [locale, titles] of [
    ['zh-cn', ['推荐歌单', '推荐歌曲']], ['zh-tw', ['推薦歌單', '推薦歌曲']], ['en-us', ['Recommended playlists', 'Recommended songs']],
  ]) {
    const messages = require('../../src/lang/' + locale + '.json')
    assert.deepEqual(keys.map(key => messages[key]), titles)
  }
})

test('QQ 连续播放改成猜你喜欢电台卡片，点一下进入刷歌模式电台', async() => {
  const { home, radios, events } = setup('qq_music')
  home()
  await tick()
  const brush = home().sections.find(s => s.id == 'brush')
  assert.equal(brush.title, 'home_guess')
  assert.deepEqual(brush.radio.id, 'qq_music:brush')
  assert.equal(brush.songs[0].id, 'brush-1')
  assert.equal(brush.onRadio, undefined)
  brush.radio.onStart()
  await tick()
  assert.deepEqual(radios, ['qq_music:brush'])
  assert.deepEqual(events, [['radio', 'brush-1']])
  // 快捷卡片的私人 FM 仍是 guess 电台
  assert.equal(home().fmRadioId, 'qq_music:guess')
})

test('猜你喜欢电台在播时，QQ 私人 FM 卡片不显示在播', async() => {
  const { render, fm, player, list } = setup('qq_music')
  render()
  await tick()
  fm.isPrivateFmActive = true
  fm.radioId = 'qq_music:brush'
  fm.privateFmList = [song('brush-live', 'tx')]
  list.tempListMeta.id = 'radio'
  player.playing = true
  const { cards } = render()
  const fmCard = cards.items.find(item => item.kind == 'fm')
  assert.equal(cards.isPlaying(fmCard), false)
  assert.equal(fmCard.cover, 'guess-1.jpg')
})

test('我喜欢卡片封面先用存下来的自建歌单，存过就不再请求平台', async() => {
  for (const provider of ['qq_music', 'netease']) {
    const { render, catalogs, cached } = setup(provider)
    cached.push({ liked: true, coverUrl: 'saved.jpg' })
    render()
    await tick()
    assert.deepEqual(catalogs, [])
  }
})

