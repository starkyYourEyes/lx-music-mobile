const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../helpers/load-ts-module.cjs')
const scope = require('../../src/core/listSyncScope')
const profiles = require('../../src/core/listProfile/sync')
const LIST_IDS = { DEFAULT: 'default', LOVE: 'love', TEMP: 'temp' }
const ordinary = { id: 'wy_import', name: 'Manual', source: 'wy', sourceListId: '45', locationUpdateTime: null }
const managed = { ...ordinary, id: 'platform:netease:12:created:45' }

test('only shared lists are read or sent, even if an older backup contains desktop caches', async() => {
  const userLists = [managed, ordinary]
  const reads = []
  const sent = []
  const received = []
  global.list_event = Object.assign(new EventEmitter(), {
    list_data_overwrite: async data => { received.push(data) },
    list_remove: async ids => { received.push(ids) },
  })
  const sync = load('src/plugins/sync/listEvent.ts', {
    '@/config/constant': { LIST_IDS }, '@/core/listSyncScope': scope,
    '@/core/list': { getListMusics: async id => { reads.push(id); return [{ id: 'song-' + id }] } },
    '@/utils/listManage': { userLists },
  })
  const snapshot = await sync.getLocalListData()
  assert.deepEqual(reads, ['default', 'love', ordinary.id])
  assert.deepEqual(snapshot.userList.map(list => list.id), [ordinary.id])
  const stop = sync.registerListActionEvent(message => sent.push(message))
  global.list_event.emit('list_create', 0, [managed])
  global.list_event.emit('list_music_overwrite', managed.id, [])
  global.list_event.emit('list_remove', [managed.id, ordinary.id])
  global.list_event.emit('list_music_add', 'love', [{ id: 'song' }], 'top')
  stop()
  assert.deepEqual(sent.map(item => item.action), ['list_remove', 'list_music_add'])
  assert.deepEqual(sent[0].data, [ordinary.id])
  await sync.handleRemoteListAction({ action: 'list_remove', data: [managed.id] })
  await sync.setLocalListData({ ...snapshot, userList: [...snapshot.userList, { ...managed, list: [] }] })
  assert.deepEqual(received, [snapshot])
})

test('startup archives only legacy list entries atomically and leaves song keys and the account catalog intact', async() => {
  const songs = [{ id: 'song' }]
  const disk = new Map([['lists', [managed, ordinary]], ['songs:' + managed.id, songs], ['@platform_catalog_v1', { active: true }]])
  let writes = 0
  let fail = true
  const data = load('src/utils/data.ts', {
    '@/plugins/storage': {
      getData: async key => disk.get(key),
      saveDataMultiple: async(rows, all) => {
        assert.equal(all, true)
        if (fail) throw new Error('disk full')
        writes++
        for (const [key, value] of rows) disk.set(key, value)
      },
    },
    '@/config/constant': { LIST_IDS, storageDataPrefix: { userList: 'lists', list: 'songs:' } },
    './common': { throttle: fn => fn },
    '@/core/userApiSync/helpers': {}, '@/core/userApiSync/repository': { createUserApiRepository: () => ({}) },
    './atomicSnapshot': { createAtomicSnapshot: () => ({}) },
  })
  await assert.rejects(data.getUserLists(), /disk full/)
  assert.deepEqual(disk.get('lists'), [managed, ordinary])
  fail = false
  assert.deepEqual(await data.getUserLists(), [ordinary])
  assert.deepEqual(await data.getUserLists(), [ordinary])
  assert.equal(writes, 1)
  assert.deepEqual(disk.get('@legacy_platform_list_index_v1'), [managed])
  assert.equal(await data.getListMusics(managed.id), songs)
  assert.deepEqual(disk.get('@platform_catalog_v1'), { active: true })
})

test('profile replay neither uploads archived covers nor replaces them', async() => {
  const local = { description: 'local' }
  const db = load('src/core/listProfile/index.ts', {
    '@/utils/atomicSnapshot': { createAtomicSnapshot: () => ({ read: async() => ({ profiles: { [managed.id]: local } }), write: async() => {} }) },
  })
  const incoming = { version: 1, listIds: [managed.id, ordinary.id], profiles: { [managed.id]: { description: 'remote' }, [ordinary.id]: { group: 'mine' } } }
  const base = { version: 1, listIds: [], profiles: {} }
  await db.applyProfileSnapshot(base, incoming, () => [ordinary.id])
  const result = await db.getListProfiles()
  assert.deepEqual(result[managed.id], local)
  assert.deepEqual(profiles.normalizeSnapshot({ ...incoming, profiles: result }), { version: 1, listIds: [ordinary.id], profiles: { [ordinary.id]: { group: 'mine' } } })
})

test('upgrade archives all three providers once without replacing the recovery snapshot or local catalogs', async() => {
  const providers = [['netease', 42], ['qq_music', 18], ['kugou', 4]]
  const legacy = providers.flatMap(([provider, count]) => Array.from({ length: count }, (_, i) => ({
    id: `platform:${provider}:12:${i % 2 ? 'created' : 'collected'}:${i}`, name: 'Playlist ' + i,
  })))
  const regular = Array.from({ length: 9 }, (_, i) => ({ ...ordinary, id: ordinary.id + i }))
  const disk = new Map()
  const store = (key, value) => disk.set(key, JSON.stringify(value))
  store('@user_list', [...legacy.slice(0, 33), ...regular, ...legacy.slice(33)])
  store('@list_prev_select_id', legacy[0].id)
  for (const [provider] of providers) store('@platform_catalog_v1:' + provider + ':12', { version: 1, directories: { created: [{ name: provider }] } })
  for (const item of [...regular, ...legacy]) store('@list__' + item.id, [{ id: 'song-' + item.id }])
  store('@playlist_profiles_v1', { profiles: Object.fromEntries(legacy.map(item => [item.id, { coverUrl: 'https://example.org/' + item.id }])) })
  const original = new Map(disk)
  const writes = []
  const UserData = {
    initialized: async() => true,
    read: async key => disk.get(key) ?? null,
    write: async(rows, removals, snapshot) => {
      assert.deepEqual(removals, [])
      assert.equal(snapshot, false)
      writes.push(rows.map(([key]) => key).sort())
      for (const [key, value] of rows) disk.set(key, value)
    },
  }
  const start = () => {
    const storage = load('src/plugins/storage.ts', {
      'react-native': { NativeModules: { UserData } }, './legacyStorage': {},
      '@/core/platform/credentials': {}, '@react-native-async-storage/async-storage': {},
    })
    return load('src/utils/data.ts', {
      '@/plugins/storage': storage, './common': { throttle: fn => fn },
      '@/config/constant': { LIST_IDS, storageDataPrefix: { userList: '@user_list', list: '@list__', listPrevSelectId: '@list_prev_select_id' } },
      '@/core/userApiSync/helpers': {}, '@/core/userApiSync/repository': { createUserApiRepository: () => ({}) },
      './atomicSnapshot': { createAtomicSnapshot: () => ({}) },
    })
  }
  assert.deepEqual(await start().getUserLists(), regular)
  const restarted = start()
  assert.deepEqual(await restarted.getUserLists(), regular)
  assert.equal(await restarted.getListPrevSelectId(), LIST_IDS.DEFAULT)
  assert.deepEqual(writes, [['@legacy_platform_list_index_v1', '@user_list']])
  const archive = JSON.parse(disk.get('@legacy_platform_list_index_v1'))
  assert.deepEqual(archive, legacy)
  for (const item of archive) assert.deepEqual(await restarted.getListMusics(item.id), [{ id: 'song-' + item.id }])
  for (const [key, value] of original) if (key != '@user_list') assert.equal(disk.get(key), value)
})
