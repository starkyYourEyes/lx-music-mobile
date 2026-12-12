const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const keys = load('src/shared/platform-api/liked/keys.ts')
const deps = { './keys': keys, './errorMessage': load('src/shared/platform-api/liked/errorMessage.ts') }
const netease = load('src/shared/platform-api/liked/netease.ts', deps)
const qq = load('src/shared/platform-api/liked/qq.ts', deps)
const sync = load('src/shared/platform-api/liked/sync.ts', deps)
const { createLikedReporter } = load('src/core/platform/liked/report.ts')
const zhCn = require('../../../src/lang/zh-cn.json')

const song = (source, id, meta = {}) => ({ id: `${source}_${id}`, name: `${source}-${id}`, singer: 's', source, interval: null, meta: { songId: String(id), albumName: '', ...meta } })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const loadLiked = ({ generation = () => 0, likeMusic, getLikedSongs, createLikedSync = sync.createLikedSync }) => {
  const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(vars, name) ? String(vars[name]) : match)
  const t = (key, vars) => fill(zhCn[key], vars)
  const shown = []
  const cache = []
  const { likedSync } = load('src/core/platform/liked/index.ts', {
    '@/config/constant': {},
    '@/core/list': {},
    '@/core/platform': {
      generation,
      accountCall: async(_, task) => task(),
      getPlatformStatus: () => ({ loggedIn: true }),
      initPlatformAccount: async() => {},
      qqLikedDeps: { getLikedSongs },
    },
    '@/core/netease': {
      getSavedAccountStatus: async() => ({ isLoggedIn: true }),
      getUserPlaylists: async() => [{ id: '20', liked: true }],
      getPlaylistTrackIds: async() => [],
      likeMusic,
    },
    '@/core/platform/catalog': { patchLikedSongs: async(provider, update) => { cache.push([provider, update([])]) } },
    '@/shared/platform-api/liked/keys': keys,
    '@/shared/platform-api/liked/netease': netease,
    '@/shared/platform-api/liked/qq': qq,
    '@/shared/platform-api/liked/sync': { createLikedSync },
    '@/utils/tools': { tipDialog: async options => { shown.push(options) } },
    './report': { createLikedReporter: show => createLikedReporter(show, t, 10) },
  })
  return { likedSync, shown, cache }
}

test('createLikedSync 的 accountToken 就是账号代数', () => {
  const generation = provider => provider == 'qq_music' ? 7319 : 0
  let options
  loadLiked({
    generation,
    createLikedSync: input => { options = input; return {} },
  })
  assert.equal(options.accountToken('qq_music'), generation('qq_music'))
  assert.equal(typeof options.onError, 'function')
})

test('a platform that finishes long after another still ends up in the same dialog', async() => {
  const { likedSync, shown } = loadLiked({
    likeMusic: async() => { throw new Error('wy down') },
    getLikedSongs: async() => { await wait(60); throw new Error('tx down') },
  })
  await likedSync.added([song('wy', 1), song('tx', 'b')])
  await wait(40)
  assert.equal(shown.length, 1)
  assert.match(shown[0].message, /wy down/)
  assert.match(shown[0].message, /tx down/)
})

test('the mobile account generation guards both platform writes and liked cache updates', async() => {
  let generation = 1
  const writes = []
  const { likedSync, cache } = loadLiked({
    generation: () => generation,
    likeMusic: async item => { writes.push(item) },
  })
  const pending = likedSync.added([song('wy', 1)])
  generation++
  await pending
  const current = song('wy', 2)
  await likedSync.added([current])
  assert.deepEqual(writes, [current])
  assert.deepEqual(cache, [['netease', [current]]])
})

// ---- src/event/listEvent.ts ----

const LIST_IDS = { DEFAULT: 'default', LOVE: 'love', TEMP: 'temp', WEBDAV: 'webdav' }

const loadListEvent = () => {
  const lists = new Map()
  const calls = []
  const getListMusics = async id => {
    if (!lists.has(id)) lists.set(id, [])
    return lists.get(id)
  }
  // 与 src/utils/listManage.ts 一样原地修改数组
  const listMusicRemove = async(id, ids) => {
    const list = await getListMusics(id)
    const next = list.filter(item => !ids.includes(item.id))
    list.splice(0, list.length, ...next)
    return [id]
  }
  const listMusicAdd = async(id, songs) => {
    const list = await getListMusics(id)
    for (const item of songs) if (!list.some(existing => existing.id == item.id)) list.push(item)
    return [id]
  }
  const listManage = {
    userLists: [],
    allMusicList: lists,
    getListMusics,
    listMusicAdd,
    listMusicRemove,
    listMusicMove: async(fromId, toId, songs) => [...await listMusicRemove(fromId, songs.map(item => item.id)), ...await listMusicAdd(toId, songs)],
    listMusicClear: async ids => { for (const id of ids) (await getListMusics(id)).length = 0; return ids },
    listMusicOverwrite: async(id, songs) => { lists.set(id, [...songs]); return [id] },
    listDataOverwrite: () => [],
    userListCreate() {},
    userListsUpdate() {},
    userListsRemove: () => [],
    userListsUpdatePosition() {},
    listMusicUpdateInfo: async() => [],
    listMusicUpdatePosition: async() => [],
  }
  global.app_event = { myListMusicUpdate() {} }
  const { createListEventHub } = load('src/event/listEvent.ts', {
    './Event': load('src/event/Event.ts'),
    '@/utils/data': { saveUserList: async() => {}, removeListMusics: async() => {}, saveListMusics: async() => {} },
    '@/utils/listManage': listManage,
    '@/config/constant': { LIST_IDS },
    '@/core/list': { setActiveList() {}, setUserList() {} },
    '@/store/list/state': { activeListId: '', allList: [] },
    '@/core/listProfile': { removeListProfiles: async() => {} },
    '@/core/platform/liked': {
      likedSync: {
        // 存原始数组，断言时再取 id：调度器拿到的数组之后不能再被本地操作改掉
        added: songs => { calls.push(['added', songs]); return Promise.resolve() },
        removed: (songs, remaining) => { calls.push(['removed', songs, remaining]); return Promise.resolve() },
      },
    },
  })
  const ids = () => calls.map(call => call.map(value => Array.isArray(value) ? value.map(item => item.id) : value))
  return { hub: createListEventHub(), lists, calls, ids }
}

test('listEvent sends local LOVE additions, moves and removals to the liked sync', async() => {
  const { hub, lists, ids } = loadListEvent()
  const [a, b, c] = [song('wy', 1), song('tx', 'b'), song('wy', 3)]
  await hub.list_music_add(LIST_IDS.LOVE, [a, b], 'bottom')
  await hub.list_music_add('user_1', [c], 'bottom')
  await hub.list_music_move('user_1', LIST_IDS.LOVE, [c], 'bottom')
  await hub.list_music_move(LIST_IDS.LOVE, 'user_2', [a], 'bottom')
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id, 'missing'])
  assert.deepEqual(ids(), [
    ['added', ['wy_1', 'tx_b']],
    ['added', ['wy_3']],
    ['removed', ['wy_1'], ['tx_b', 'wy_3']],
    ['removed', ['tx_b'], ['wy_3']],
  ])
  assert.deepEqual(lists.get(LIST_IDS.LOVE).map(item => item.id), ['wy_3'])
})

test('listEvent hands the liked sync a snapshot of LOVE that later local changes do not alter', async() => {
  const { hub, lists, ids } = loadListEvent()
  lists.set(LIST_IDS.LOVE, [song('wy', 1), song('wy', 2), song('wy', 3)])
  await hub.list_music_remove(LIST_IDS.LOVE, ['wy_1'])
  await hub.list_music_remove(LIST_IDS.LOVE, ['wy_2'])
  await hub.list_music_add(LIST_IDS.LOVE, [song('tx', 'z')], 'bottom')
  assert.deepEqual(ids(), [
    ['removed', ['wy_1'], ['wy_2', 'wy_3']],
    ['removed', ['wy_2'], ['wy_3']],
    ['added', ['tx_z']],
  ])
})

test('listEvent ignores remote operations, clear, overwrite and removals that skip platform sync', async() => {
  const { hub, lists, calls } = loadListEvent()
  const [a, b] = [song('wy', 1), song('tx', 'b')]
  await hub.list_music_add(LIST_IDS.LOVE, [a, b], 'bottom', true)
  await hub.list_music_move(LIST_IDS.LOVE, 'user_1', [a], 'bottom', true)
  await hub.list_music_move('user_1', LIST_IDS.LOVE, [a], 'bottom', true)
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id], true)
  await hub.list_music_add(LIST_IDS.LOVE, [b], 'bottom', true)
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id], false, { platformSync: false })
  await hub.list_music_remove('user_1', ['wy_1'])
  await hub.list_music_overwrite(LIST_IDS.LOVE, [a, b])
  await hub.list_music_clear([LIST_IDS.LOVE])
  await hub.list_data_overwrite({ defaultList: [], loveList: [], userList: [] })
  assert.deepEqual(calls, [])
  assert.deepEqual(lists.get(LIST_IDS.LOVE), [])
})
