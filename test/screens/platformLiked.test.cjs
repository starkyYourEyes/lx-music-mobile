const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const errorTexts = require('../helpers/error-text.cjs')

const tick = () => new Promise(resolve => setImmediate(resolve))
const song = (source, id) => ({ id: `${source}_${id}`, name: `${source}-${id}`, singer: 's', source, interval: null, meta: { songId: String(id), albumName: '' } })
const ok = (extra = {}) => ({ done: [], skipped: [], failed: [], ...extra })

test('quick grid hides the NetEase and QQ liked card when logged out and keeps KuGou on the local list', () => {
  global.i18n = { t: key => key }
  const { buildQuickGrid, likedTarget } = load('src/screens/Home/Views/Recommend/quickGrid.ts')
  const input = { hasDaily: false, hasFm: false }
  for (const platform of ['wy', 'tx']) {
    assert.deepEqual(buildQuickGrid({ ...input, platform, loggedIn: false }).map(item => item.kind), ['recent'])
    assert.deepEqual(buildQuickGrid({ ...input, platform, loggedIn: true }).map(item => item.kind), ['love', 'recent'])
  }
  for (const loggedIn of [false, true]) {
    assert.deepEqual(buildQuickGrid({ ...input, platform: 'kg', loggedIn }).map(item => item.kind), ['love', 'recent'])
  }
  assert.deepEqual(likedTarget('kugou', 'cover.jpg'), { kind: 'virtual', id: 'love' })
  assert.deepEqual(likedTarget('netease', 'cover.jpg'), { kind: 'liked', provider: 'netease', cover: 'cover.jpg' })
  assert.deepEqual(likedTarget('qq_music'), { kind: 'liked', provider: 'qq_music' })
  assert.deepEqual(likedTarget('qq_music', ''), { kind: 'liked', provider: 'qq_music' })
})

const loadLiked = ({ remove, love = [], stale = false, platform = [] } = {}) => {
  const calls = { remove: [], local: [], reports: [], dialogs: [], list: 0 }
  const cache = { liked: null }
  const service = {
    list: async() => { calls.list++; return platform.map(item => ({ song: item, handle: item.id })) },
    remove: async songs => {
      calls.remove.push(songs.map(item => item.id))
      if (stale) throw Object.assign(new Error('stale'), { name: 'StaleAccountError' })
      return remove(songs)
    },
  }
  const local = { love: [...love] }
  const liked = load('src/core/platform/liked/index.ts', {
    '@/config/constant': { LIST_IDS: { LOVE: 'love' } },
    '@/core/list': {
      getListMusics: async id => local[id] ?? [],
      removeListMusics: async(id, ids, options) => {
        calls.local.push([id, ids, options])
        local[id] = local[id].filter(item => !ids.includes(item.id))
      },
    },
    '@/core/platform': {
      accountCall: async(_, task) => task(), getPlatformStatus: () => ({ loggedIn: true }),
      initPlatformAccount: async() => {}, qqLikedDeps: {},
    },
    '@/core/netease': {},
    '@/core/platform/catalog': {
      cachedLikedSongs: async() => cache.liked,
      refreshLikedSongs: async(_, fetch) => { cache.liked = await fetch(); return cache.liked },
      patchLikedSongs: async(_, update) => { if (cache.liked) cache.liked = update(cache.liked) },
    },
    '@/utils/tools': { tipDialog: async options => { calls.dialogs.push(options) } },
    '@/shared/platform-api/liked/netease': { createNeteaseLiked: () => service },
    '@/shared/platform-api/liked/qq': { createQQLiked: () => service },
    '@/shared/platform-api/liked/keys': load('src/shared/platform-api/liked/keys.ts'),
    '@/shared/platform-api/liked/sync': { createLikedSync: () => ({}) },
    './report': { createLikedReporter: () => report => { calls.reports.push(report) } },
  })
  return { liked, calls, local, cache }
}

test('page removal calls platform once', async() => {
  const a = song('wy', 1)
  const b = song('wy', 2)
  const otherA = { ...song('wy', 1), id: 'wy_1_copy' }
  const { liked, calls, local } = loadLiked({
    love: [a, b, otherA, song('tx', 'mid')],
    remove: async() => ok({ done: [a], failed: [{ song: b, error: 'network' }] }),
  })
  const result = await liked.removeFromPlatformLiked('netease', [a, b])
  assert.deepEqual(calls.remove, [['wy_1', 'wy_2']])
  assert.deepEqual(calls.local, [['love', ['wy_1', 'wy_1_copy'], { platformSync: false }]])
  assert.deepEqual(local.love.map(item => item.id), ['wy_2', 'tx_mid'])
  assert.deepEqual(calls.reports, [{ provider: 'netease', action: 'remove', failed: [{ song: b, error: 'network' }] }])
  assert.deepEqual(result.done, [a])
  assert.equal(calls.dialogs.length, 0)
})

test('page removal also clears songs the platform no longer had and reports nothing when all succeed', async() => {
  const a = song('tx', 'a')
  const b = song('tx', 'b')
  const { liked, calls } = loadLiked({ love: [a, b], remove: async() => ok({ done: [a], skipped: [b] }) })
  await liked.removeFromPlatformLiked('qq_music', [a, b])
  assert.deepEqual(calls.local, [['love', ['tx_a', 'tx_b'], { platformSync: false }]])
  assert.deepEqual(calls.reports, [])
})

test('page removal reports every song when the platform call fails and keeps local songs', async() => {
  const a = song('wy', 1)
  const { liked, calls } = loadLiked({ love: [a], remove: async() => { throw new Error('auth expired') } })
  const result = await liked.removeFromPlatformLiked('netease', [a])
  assert.deepEqual(result, ok({ failed: [{ song: a, error: 'auth expired' }] }))
  assert.deepEqual(calls.local, [])
  assert.deepEqual(calls.reports, [{ provider: 'netease', action: 'remove', failed: [{ song: a, error: 'auth expired' }] }])
})

test('page removal stops silently when the account changed', async() => {
  const a = song('wy', 1)
  const { liked, calls } = loadLiked({ love: [a], stale: true })
  assert.deepEqual(await liked.removeFromPlatformLiked('netease', [a]), ok())
  assert.deepEqual(calls.local, [])
  assert.deepEqual(calls.reports, [])
})

test('platform liked songs are fetched once, then read from the cache until a manual refresh', async() => {
  const a = song('wy', 1)
  const b = song('wy', 2)
  const platform = [a]
  const { liked, calls, cache } = loadLiked({ platform })
  assert.deepEqual(await liked.loadLikedSongs('netease'), [a])
  platform.push(b)
  assert.deepEqual(await liked.loadLikedSongs('netease'), [a])
  assert.equal(calls.list, 1)
  assert.deepEqual(await liked.loadLikedSongs('netease', true), [a, b])
  assert.equal(calls.list, 2)
  assert.deepEqual(cache.liked, [a, b])
})

test('page removal drops removed and already-missing songs from the liked cache and keeps failed ones', async() => {
  const a = song('tx', 'a')
  const b = song('tx', 'b')
  const c = song('tx', 'c')
  const { liked, cache } = loadLiked({ remove: async() => ok({ done: [a], skipped: [b], failed: [{ song: c, error: 'x' }] }) })
  cache.liked = [a, b, c]
  await liked.removeFromPlatformLiked('qq_music', [a, b, c])
  assert.deepEqual(cache.liked, [c])
})

test('applyLiked puts new songs first once and removes songs by platform key', () => {
  const { liked } = loadLiked()
  const a = song('wy', 1)
  const b = song('wy', 2)
  const list = [a]
  assert.equal(liked.applyLiked(list, 'add', [a]), list)
  assert.deepEqual(liked.applyLiked(list, 'add', [b, { ...b, id: 'wy_2_copy' }]).map(item => item.id), ['wy_2', 'wy_1'])
  assert.deepEqual(liked.applyLiked([a, b], 'remove', [{ ...a, id: 'local_copy' }]), [b])
  assert.equal(liked.applyLiked(list, 'remove', [b]), list)
})

test('liked detail reads the cached liked list and refetches only on refresh', async() => {
  const loads = []
  const { loadDetailPage } = load('src/screens/ListDetail/data.ts', {
    '@/config/constant': { LIST_IDS: {} }, '@/core/list': {}, '@/core/leaderboard': {}, '@/core/songlist': {},
    '@/core/platform': {}, '@/store/dailyRecommend/action': {}, '@/store/recentPlay/action': {},
    '@/core/platform/catalog': {
      cachedPlatformSongs: async() => { throw new Error('unexpected cache') },
      refreshPlatformSongs: async() => { throw new Error('unexpected catalog') },
    },
    '@/core/platform/liked': { loadLikedSongs: async(provider, refresh) => { loads.push([provider, refresh]); return [song('wy', loads.length)] } },
    '../Home/Views/Recommend/platformHome': {},
  })
  const cached = []
  const params = { kind: 'liked', provider: 'netease', cover: 'c.jpg' }
  assert.deepEqual(await loadDetailPage(params, 1, false, list => cached.push(list)), { list: [song('wy', 1)], hasMore: false })
  assert.deepEqual((await loadDetailPage(params, 1, true, list => cached.push(list))).list, [song('wy', 2)])
  assert.deepEqual(loads, [['netease', false], ['netease', true]])
  assert.deepEqual(cached, [])
})

test('library platform lists open the liked playlist on the liked page and others as platform playlists', () => {
  const { platformListTarget } = load('src/screens/Home/Views/Mylist/PlatformLists.tsx', {
    '@/utils/errorText': errorTexts,
    'react-native': {}, '@/components/ui': {}, '@/components/ui/Text': 'Text', '@/lang': {}, '@/core/platform': {},
    '@/core/platform/catalog': {}, '@/core/platform/session': {}, '../../Vertical/DrawerAccount': {}, '@/navigation': {},
    '@/store/common/state': {}, '../Recommend/components/PlatformHub': {}, './LibraryHeader': {}, './MyList/List': 'LibraryList',
    './librarySort': {}, '@/utils/tools': {}, '@/utils/imageUri': load('src/utils/imageUri.ts'),
    '@/store/theme/hook': {}, '@/store/player/hook': {}, '@/screens/ListDetail/playback': {},
  })
  const cover = 'https://p1.music.126.net/liked.jpg'
  const item = { provider: 'netease', kind: 'created', id: 'netease:1:created:9', sourceListId: '9', name: '我喜欢的音乐', coverUrl: cover, accountKey: '1' }
  assert.deepEqual(platformListTarget('netease', { ...item, liked: true }), { kind: 'liked', provider: 'netease', cover })
  assert.deepEqual(platformListTarget('netease', item), {
    kind: 'platform', provider: 'netease', playlist: { id: '9', name: '我喜欢的音乐', img: cover },
  })
  // QQ 的"我喜欢"封面是 "?n=1"：不传封面，页面顶部改用第一首歌的封面
  assert.deepEqual(platformListTarget('qq_music', { ...item, liked: true, coverUrl: '?n=1' }), { kind: 'liked', provider: 'qq_music' })
})

test('liked page song menu removes one song directly and asks before removing a selection', async() => {
  let sheet
  let answer = true
  const removed = []
  const confirms = []
  let cleared = 0
  const ref = {}
  const TrackActions = load('src/screens/ListDetail/TrackActions.tsx', {
    '@/utils/errorText': errorTexts,
    react: { forwardRef: fn => fn, useRef: current => ({ current }), useImperativeHandle: (ref, create) => { ref.current = create() } },
    '@/components/ui': { ...load('src/components/ui/musicActionItems.ts'), ActionSheet: { show: async options => { sheet = options } } },
    '@/lang': { useI18n: () => key => key },
    '@/utils/tools': { toast() {}, confirmDialog: async options => { confirms.push(options); return answer } },
    '@/utils/fs': { existsFile: async() => false }, '@/utils/hooks/useUnmounted': { useUnmounted: () => ({ current: false }) },
    '@/core/favorite': { isFavorite: async() => true }, '@/core/party': { canAddToPartyQueue: () => undefined },
    '@/config/constant': { LIST_IDS: { LOVE: 'love', WEBDAV: 'webdav' } }, '@/core/dislikeList': { hasDislike: () => false },
    '@/navigation': {}, '@/components/MusicAddModal': 'Add', '@/components/MusicMultiAddModal': 'Multi',
    '@/components/MetadataEditModal': 'Metadata', '@/components/TrackArtwork': { knownCover: () => undefined }, '../Home/Views/Mylist/MusicList/listAction': {},
    '../Home/Views/Mylist/MusicList/MusicPositionModal': 'Position', '../Home/Views/Mylist/MusicList/MusicToggleModal': 'Switch',
  }).default
  const a = song('wy', 1)
  const b = song('wy', 2)
  const open = async(props, selectedList = []) => {
    TrackActions({ clearSelection: () => { cleared++ }, ...props }, ref)
    ref.current.show({ listId: '', musicInfo: a, index: 0, selectedList }, false, true)
    await tick()
  }
  await open({})
  assert.ok(!sheet.items.some(item => item.id == 'liked_remove'))
  const likedRemove = async songs => { removed.push(songs.map(item => item.id)) }
  await open({ likedRemove })
  const item = sheet.items.find(item => item.id == 'liked_remove')
  assert.equal(item.label, 'liked_remove')
  assert.ok(!sheet.items.some(item => item.id == 'favorite'), 'one action that removes the song, not two')
  assert.ok(!sheet.items.some(item => item.id == 'remove'))
  sheet.onSelect('liked_remove')
  await tick()
  assert.deepEqual([removed, confirms.length], [[['wy_1']], 0])
  await open({ likedRemove }, [a, b])
  answer = false
  sheet.onSelect('liked_remove')
  await tick()
  assert.equal(confirms.length, 1)
  assert.deepEqual([removed.length, cleared], [1, 0])
  answer = true
  sheet.onSelect('liked_remove')
  await tick()
  assert.equal(confirms[1].message, 'list_remove_music_multi_tip')
  assert.deepEqual([confirms[1].confirmButtonText, confirms[1].danger], ['delete', true])
  assert.deepEqual([removed, cleared], [[['wy_1'], ['wy_1', 'wy_2']], 1])
})

test('liked page plays through a platform queue', async() => {
  const queued = []
  const played = []
  const { playDetailTrack } = load('src/screens/ListDetail/playback.ts', {
    './model': load('src/screens/ListDetail/model.ts'),
    '@/store/recommend/recentLists': { recordPlaylistPlay: async() => { throw new Error('unexpected record') } },
    '@/store/recommend/recentPlaylists': load('src/store/recommend/recentPlaylists.ts', { '@/core/netease/helpers': {}, '@/shared/platform-api/netease/dailyCategory': {} }),
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: 'alice' } }) },
    '@/core/player/queue': require('../../src/core/player/queue.js'),
    '@/core/player/player': { playList: async(...args) => played.push(args) },
    '@/core/list': { setTempList: async(...args) => queued.push(args) },
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } }, '@/store/list/state': {},
    '@/store/recentPlay/state': {}, '@/store/setting/state': { setting: {} }, '@/store/dailyRecommend/action': {},
    '@/components/OnlineList/listAction': {}, '../SonglistDetail/listAction': {}, '../Home/Views/Leaderboard/listAction': {},
  })
  const songs = [song('tx', 'a'), song('tx', 'b')]
  assert.equal(await playDetailTrack({ kind: 'liked', provider: 'qq_music' }, songs, 1, 'row'), true)
  assert.deepEqual(queued, [['platform_qq_music_liked', songs]])
  assert.deepEqual(played, [['temp', 1]])
})

test('liked page shows the library liked title, the cover passed by the entry and the platform byline', () => {
  const { useDetailProfile } = load('src/screens/ListDetail/useDetailProfile.ts', {
    '@/config/constant': { LIST_IDS: {} }, '@/core/list': {},
    '@/core/listProfile': { useListProfiles: () => ({ profiles: {} }) },
    '@/core/platform': { getPlatformStatus: () => ({ profile: { id: 'alice' } }) },
    '@/lang': { useI18n: () => key => key }, '@/store/common/hook': { useSourceNames: () => ({}) },
    '@/store/dailyRecommend/action': {}, '@/store/list/hook': { useMyList: () => [] },
    '@/store/list/state': { userList: [] }, '@/store/leaderboard/state': {}, '@/utils/tools': {},
    '../Home/Vertical/DrawerAccount': { platformNames: { netease: 'ui_netease' } },
    '../Home/Views/Leaderboard/listAction': {}, '../SonglistDetail/listAction': {},
    './model': load('src/screens/ListDetail/model.ts'), './playback': { availableTrack: () => true },
  })
  const page = { list: [{ ...song('wy', 1), meta: { picUrl: 'first.jpg' } }], hasMore: false }
  const profile = useDetailProfile({ kind: 'liked', provider: 'netease', cover: 'liked.jpg' }, page)
  assert.deepEqual([profile.title, profile.cover, profile.byline, profile.collect], ['library_liked', 'liked.jpg', 'ui_netease', undefined])
})
