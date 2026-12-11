const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('list meta counts and formats duration', () => {
  const { buildListMeta } = load('src/screens/ListDetail/model.ts')
  const songs = ['58:50', '02:15', '1:02:03', null, 'invalid'].map(interval => ({ interval }))
  assert.deepEqual(buildListMeta(songs), { count: 5, durationText: '2:03:08' })
  assert.deepEqual(buildListMeta([{ interval: '00:09' }]), { count: 1, durationText: '0:09' })
  assert.deepEqual(buildListMeta([]), { count: 0, durationText: '0:00' })
})

test('active row uses source and id identity', () => {
  const { isActiveRow, locatePlayingTrack } = load('src/screens/ListDetail/model.ts')
  const track = { source: 'kw', id: '42' }
  assert.equal(isActiveRow(track, { ...track }), true)
  assert.equal(isActiveRow(track, { source: 'wy', id: '42' }), false)
  assert.equal(isActiveRow(track, { source: 'kw', id: '24' }), false)
  assert.equal(isActiveRow(track, null), false)
  assert.equal(locatePlayingTrack([track], track, 'A', 'A', 0), 0)
  assert.equal(locatePlayingTrack([track], track, 'B', 'A', 0), -1)
  assert.equal(locatePlayingTrack([track], track, 'A', 'A', -1), -1)
})

test('list detail params load the matching collection, provider and page', async() => {
  const songs = id => [{ id }]
  const page = id => ({ list: songs(id), limit: 30, total: 70, info: { name: id } })
  const { loadDetailPage } = load('src/screens/ListDetail/data.ts', {
    '@/config/constant': { LIST_IDS: { LOVE: 'love', WEBDAV: 'webdav' } },
    '@/core/list': {
      getListMusics: async id => songs('local-' + id),
      refreshWebDAVList: async() => songs('refreshed cloud'),
    },
    '@/core/songlist': { getListDetail: async(id, source, n, refresh) => page([source, id, n, refresh].join('/')) },
    '@/core/leaderboard': { getListDetail: async(id, n, refresh) => page([id, n, refresh].join('/')) },
    '@/core/platform/catalog': {
      cachedPlatformSongs: async() => songs('cached'),
      refreshPlatformSongs: async(provider, id) => songs(provider + '/' + id),
    },
    '@/store/dailyRecommend/action': { loadDailyRecommendSongs: async refresh => songs('daily/' + refresh) },
    '@/store/recentPlay/action': { initRecentPlayList: async() => songs('history') },
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: 'owner' } }) },
    '@/core/platform/liked': { loadLikedSongs: async provider => songs(provider + '/liked') },
    '../Home/Views/Recommend/platformHome': {
      platformHomeCache: provider => ({
        load: async() => {}, snapshot: () => ({ daily: { songs: songs(provider + '/daily') } }),
      }),
    },
  })
  for (const [params, expected, more] of [
    [{ kind: 'my', listId: '42' }, 'local-42', false],
    [{ kind: 'virtual', id: 'love' }, 'local-love', false],
    [{ kind: 'virtual', id: 'recent' }, 'history', false],
    [{ kind: 'virtual', id: 'daily' }, 'daily/false', false],
    [{ kind: 'virtual', id: 'daily', provider: 'qq_music' }, 'qq_music/daily', false],
    [{ kind: 'virtual', id: 'category', source: 'wy' }, 'wy/category/2/false', true],
    [{ kind: 'platform', provider: 'kugou', playlist: { id: '42', name: 'Mix' } }, 'kugou/42', false],
    [{ kind: 'liked', provider: 'qq_music' }, 'qq_music/liked', false],
    [{ kind: 'online', source: 'tx', id: '42' }, 'tx/42/2/false', true],
    [{ kind: 'leaderboard', source: 'kw', boardId: 'kw__42' }, 'kw__42/2/false', true],
  ]) {
    const cached = []
    const result = await loadDetailPage(params, 2, false, list => cached.push(...list))
    assert.deepEqual(result.list, songs(expected))
    assert.equal(result.hasMore, more)
    if (params.kind == 'platform') assert.deepEqual(cached, songs('cached'))
  }
  const refreshed = await loadDetailPage({ kind: 'online', source: 'tx', id: '42' }, 1, true)
  assert.deepEqual(refreshed.info, { name: 'tx/42/1/true' })
  const cloud = { kind: 'my', listId: 'webdav' }
  assert.deepEqual((await loadDetailPage(cloud, 1, true)).list, songs('refreshed cloud'))
  assert.deepEqual((await loadDetailPage(cloud, 1, false)).list, songs('local-webdav'))
  assert.equal((await loadDetailPage({ kind: 'leaderboard', source: 'kw', boardId: 'kw__42' }, 3, false)).hasMore, false)
})

test('detail playback rechecks history and starts platform queues at the playable track', async() => {
  const played = []
  const historyWrites = []
  const queued = []
  const old = { source: 'wy', id: '42', meta: {}, name: 'previous title' }
  const current = { ...old, name: 'updated' }
  const recent = { recentPlayList: [current] }
  const { playDetailTrack } = load('src/screens/ListDetail/playback.ts', {
    './model': load('src/screens/ListDetail/model.ts'),
    '@/store/recommend/recentLists': { recordPlaylistPlay: async(...args) => historyWrites.push(args) },
    '@/store/recommend/recentPlaylists': { playlistFromDetail: params => params.kind == 'platform' ? { ...params.playlist, source: 'kg', platformDetail: true } : null },
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: 'alice' } }) },
    '@/core/player/queue': require('../../src/core/player/queue.js'),
    '@/core/player/player': { playMusicInfo: async(...args) => played.push(args), playList: async(...args) => played.push(args) },
    '@/core/list': { setTempList: async(...args) => queued.push(args) },
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    '@/store/recentPlay/state': recent, '@/store/setting/state': { setting: {} },
    '@/store/dailyRecommend/action': { DAILY_RECOMMEND_TEMP_LIST_ID: 'wy_daily_recommend' },
    '@/components/OnlineList/listAction': {}, '../SonglistDetail/listAction': {},
    '../Home/Views/Leaderboard/listAction': {},
  })
  const history = { kind: 'virtual', id: 'recent' }
  assert.equal(await playDetailTrack(history, [old], 0, 'row'), true)
  assert.deepEqual(played, [[current, { listId: null, isTempPlay: true, clearTempList: false }]])
  recent.recentPlayList = [{ ...old, source: 'tx' }]
  assert.equal(await playDetailTrack(history, [old], 0, 'row'), false)
  assert.equal(played.length, 1)

  const first = { source: 'kg', id: '1', meta: { hash: 'a' } }
  const last = { source: 'kg', id: '2', meta: { hash: 'b' } }
  const platform = { kind: 'platform', provider: 'kugou', playlist: { id: 'mix', name: 'Mix' } }
  assert.equal(await playDetailTrack(platform, [first, { source: 'kg', id: '3', meta: {} }, last], 2, 'row'), true)
  assert.deepEqual(queued, [['platform_kugou_mix', [first, last]]])
  assert.deepEqual(played[1], ['temp', 1])
  assert.deepEqual(historyWrites, [[{ id: 'mix', name: 'Mix', source: 'kg', platformDetail: true }, 'alice']])
  assert.equal(await playDetailTrack(platform, [{ source: 'kg', id: '3', meta: {} }], 0, 'all'), false)
  assert.equal(historyWrites.length, 1)
})

test('range selection keeps the pressed anchor across reverse ranges and clears at the anchor', () => {
  const { selectTrack } = load('src/screens/ListDetail/model.ts')
  const songs = ['a', 'b', 'c', 'd'].map(id => ({ source: 'kw', id }))
  let selected = selectTrack(songs, { keys: [], anchor: '' }, 2, false)
  assert.deepEqual(selected, { keys: ['kw:c'], anchor: 'kw:c' })
  selected = selectTrack(songs, selected, 0, true)
  assert.deepEqual(selected.keys, ['kw:c', 'kw:b', 'kw:a'])
  selected = selectTrack(songs, selected, 3, true)
  assert.deepEqual(selected.keys, ['kw:c', 'kw:d'])
  assert.deepEqual(selectTrack(songs, selected, 2, true).keys, [])
})

test('batch actions preserve selection order and skip removed tracks', () => {
  const { selectedTracks } = load('src/screens/ListDetail/model.ts')
  const songs = ['a', 'b', 'c'].map(id => ({ source: 'kw', id }))
  assert.deepEqual(selectedTracks(songs, ['kw:c', 'tx:b', 'kw:a']), [songs[2], songs[0]])
})

test('saved offsets wait for laid-out tracks and clamp when a list shrinks', () => {
  const { restoreOffset } = load('src/screens/ListDetail/model.ts')
  const layout = { header: 440, content: 440, viewport: 640, rowsHeight: 3200 }
  assert.equal(restoreOffset(1500, layout), undefined)
  assert.equal(restoreOffset(1500, { ...layout, content: 3640 }), 1500)
  assert.equal(restoreOffset(4800, { ...layout, content: 3640 }), 3000)
})

test('platform daily detail shares the home cache after negative feedback', async() => {
  const platform = {
    getPlatformStatus: () => ({ profile: { id: 'owner' } }),
    getPlatformRecommendation: async() => ({ songs: [{ id: 'keep' }, { id: 'skip' }], playlists: [] }),
  }
  const cache = load('src/screens/Home/Views/Recommend/platformHome.ts', { '@/core/platform': platform, '@/core/songlist': {} })
  const home = cache.platformHomeCache('qq_music', 'owner')
  await home.load('daily')
  home.removeSong('daily', 'skip')
  const { loadDetailPage } = load('src/screens/ListDetail/data.ts', {
    '@/config/constant': {}, '@/core/list': {}, '@/core/leaderboard': {}, '@/core/songlist': {},
    '@/core/platform': platform, '@/core/platform/catalog': {}, '@/core/platform/liked': {}, '@/store/dailyRecommend/action': {},
    '@/store/recentPlay/action': {}, '../Home/Views/Recommend/platformHome': cache,
  })
  const result = await loadDetailPage({ kind: 'virtual', id: 'daily', provider: 'qq_music' }, 1, false)
  assert.deepEqual(result.list, [{ id: 'keep' }])
})

test('an account change closes a private detail before cached tracks can be used', () => {
  let owner = 'alice'
  let initial
  const pops = []
  const { AccountScope } = load('src/screens/ListDetail/AccountScope.tsx', {
    react: {
      useRef: value => { initial ??= { current: value }; return initial },
      useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
      useEffect: callback => callback(),
    },
    '@/core/platform': { getPlatformStatus: () => ({ profile: owner ? { id: owner } : null }), subscribeAccounts() {} },
    '@/navigation/utils': { pop: async id => pops.push(id) },
  })
  const props = { provider: 'qq_music', componentId: 'detail', children: 'private songs' }
  assert.equal(AccountScope(props), 'private songs')
  owner = ''
  assert.equal(AccountScope(props), null)
  assert.deepEqual(pops, ['detail'])
})

test('detail song menu switches local sources and keeps favorites on virtual shelves', async() => {
  let sheet
  const unmounted = { current: false }
  const local = { source: 'local', id: '/song.mp3', name: 'Song', singer: 'Singer', meta: { filePath: '/song.mp3' } }
  const changed = []
  const favorites = []
  const ref = {}
  const TrackActions = load('src/screens/ListDetail/TrackActions.tsx', {
    react: { forwardRef: fn => fn, useRef: current => ({ current }), useImperativeHandle: (ref, create) => { ref.current = create() } },
    '@/components/ui': { ...load('src/components/ui/musicActionItems.ts'), ActionSheet: { show: async options => { sheet = options } } },
    '@/lang': { useI18n: () => key => key }, '@/utils/tools': {}, '@/utils/fs': { existsFile: async() => true },
    '@/utils/hooks/useUnmounted': { useUnmounted: () => unmounted },
    '@/core/list': { getListMusics: async() => favorites, removeListMusics: async() => { favorites.length = 0 } },
    '../Home/Views/Recommend/components/SongSection': { favoriteSong: async song => favorites.push(song) },
    '@/config/constant': { LIST_IDS: { LOVE: 'love', WEBDAV: 'webdav' } }, '@/core/dislikeList': { hasDislike: () => false },
    '@/navigation': {}, '@/components/MusicAddModal': 'Add', '@/components/MusicMultiAddModal': 'Multi',
    '@/components/MetadataEditModal': 'Metadata', '../Home/Views/Mylist/MusicList/listAction': {},
    '../Home/Views/Mylist/MusicList/MusicPositionModal': 'Position', '../Home/Views/Mylist/MusicList/MusicToggleModal': 'Switch',
  }).default
  const tree = TrackActions({ shelfFavorites: true }, ref)
  tree.props.children.find(node => node.type == 'Switch').ref.current = { show: info => changed.push(info) }
  const open = async listId => {
    ref.current.show({ listId, musicInfo: local, index: 0, selectedList: [] }, false, true)
    await new Promise(resolve => setImmediate(resolve))
  }
  await open('personal')
  assert.ok(sheet.items.some(item => item.id == 'toggleSource'))
  sheet.onSelect('toggleSource')
  assert.equal(changed[0].musicInfo, local)
  await open('')
  assert.ok(sheet.items.some(item => item.id == 'favorite'))
  sheet.onSelect('favorite')
  await open('')
  assert.ok(sheet.items.some(item => item.id == 'unfavorite'))
  unmounted.current = true
  sheet.onSelect('unfavorite')
  assert.deepEqual(favorites, [local])
})

test('playlist profiles prefer the detail author and only copy the current account’s songs', async() => {
  let account = 'alice'
  const copies = []
  const song = { id: 'song', source: 'tx', meta: {} }
  const { useDetailProfile } = load('src/screens/ListDetail/useDetailProfile.ts', {
    react: { useEffect() {} }, '@/config/constant': { LIST_IDS: {} },
    '@/core/list': { createList: async info => { copies.push(info.list) } },
    '@/core/listProfile': { applyListProfiles: async() => {}, useListProfiles: () => ({ profiles: {} }) },
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: account } }) },
    '@/lang': { useI18n: () => key => key }, '@/store/common/hook': { useSourceNames: () => ({ tx: 'QQ' }) },
    '@/store/dailyRecommend/action': {}, '@/store/list/hook': { useMyList: () => [] },
    '@/store/list/state': { userList: [] }, '@/store/leaderboard/state': {},
    '@/utils/tools': { toast() {} }, '../Home/Vertical/DrawerAccount': { platformNames: { qq_music: 'QQ' } },
    '../Home/Views/Leaderboard/listAction': {}, '../SonglistDetail/listAction': {},
    './model': load('src/screens/ListDetail/model.ts'), './playback': { availableTrack: () => true },
  })
  const page = { list: [song], info: { author: 'Playlist owner' } }
  const chart = useDetailProfile({ kind: 'online', id: 'chart', source: 'wy', info: { author: 'Top tracks preview' } }, page)
  assert.equal(chart.byline, 'Playlist owner')
  const platform = useDetailProfile({ kind: 'platform', provider: 'qq_music', playlist: { id: 'mix', name: 'Mix' } }, page)
  await platform.copy()
  account = 'bob'
  await platform.copy()
  assert.deepEqual(copies, [[song]])
})

test('the platform liked page can be copied to a local playlist like other platform playlists', async() => {
  let account = 'alice'
  const copies = []
  const profiles = []
  const song = { id: 'song', source: 'wy', meta: {} }
  const { useDetailProfile } = load('src/screens/ListDetail/useDetailProfile.ts', {
    react: { useEffect() {} }, '@/config/constant': { LIST_IDS: {} },
    '@/core/list': { createList: async info => { copies.push({ name: info.name, list: info.list }) } },
    '@/core/listProfile': { applyListProfiles: async value => { profiles.push(Object.values(value)[0]) }, useListProfiles: () => ({ profiles: {} }) },
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: account } }) },
    '@/lang': { useI18n: () => key => key }, '@/store/common/hook': { useSourceNames: () => ({}) },
    '@/store/dailyRecommend/action': {}, '@/store/list/hook': { useMyList: () => [] },
    '@/store/list/state': { userList: [] }, '@/store/leaderboard/state': {},
    '@/utils/tools': { toast() {} }, '../Home/Vertical/DrawerAccount': { platformNames: { netease: 'ui_netease' } },
    '../Home/Views/Leaderboard/listAction': {}, '../SonglistDetail/listAction': {},
    './model': load('src/screens/ListDetail/model.ts'), './playback': { availableTrack: () => true },
  })
  const page = { list: [song], info: null }
  const liked = useDetailProfile({ kind: 'liked', provider: 'netease', cover: 'liked.jpg' }, page)
  assert.equal(typeof liked.copy, 'function')
  await liked.copy()
  assert.deepEqual(copies, [{ name: 'library_liked', list: [song] }])
  assert.equal(profiles[0].coverUrl, 'liked.jpg')
  account = 'bob'
  await liked.copy()
  assert.equal(copies.length, 1)
  // 本地歌单、虚拟书架等不提供复制，菜单里也就不显示
  assert.equal(useDetailProfile({ kind: 'virtual', id: 'love' }, page).copy, undefined)
})

test('单曲菜单等候起播成功后才记录来源歌单', async() => {
  const recorded = []
  let played = false
  const info = { id: 'list', name: 'List', source: 'wy', author: '' }
  const { playDetailTrack } = load('src/screens/ListDetail/playback.ts', {
    './model': load('src/screens/ListDetail/model.ts'),
    '@/config/constant': {}, '@/core/list': {}, '@/core/player/player': {}, '@/core/player/queue': {}, '@/core/platform': {},
    '@/components/OnlineList/listAction': { playOnlineTrack: async() => played },
    '@/store/recentPlay/state': {}, '@/store/setting/state': { setting: {} }, '@/store/dailyRecommend/action': {},
    '../SonglistDetail/listAction': {}, '../Home/Views/Leaderboard/listAction': {},
    '@/store/recommend/recentPlaylists': { playlistFromDetail: params => params.info },
    '@/store/recommend/recentLists': { recordPlaylistPlay: async list => recorded.push(list) },
  })
  const params = { kind: 'online', id: 'list', source: 'wy', info }
  const songs = [{ id: 'song', source: 'wy', meta: {} }]
  assert.equal(await playDetailTrack(params, songs, 0, 'menu'), false)
  assert.deepEqual(recorded, [])
  played = true
  assert.equal(await playDetailTrack(params, songs, 0, 'menu'), true)
  assert.deepEqual(recorded, [info])
})
