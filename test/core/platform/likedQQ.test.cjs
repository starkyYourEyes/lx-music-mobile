const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const load = require('../../helpers/load-ts-module.cjs')

const keys = load('src/core/platform/liked/keys.ts')
const { createQQLiked, qqSongType } = load('src/core/platform/liked/qq.ts', { './keys': keys })

const hashes = { md5: value => createHash('md5').update(value).digest('hex'), sha256Hex: value => createHash('sha256').update(value).digest('hex'), randomInt: () => 2 }
const qqAuth = load('src/shared/platform-api/qq/auth.ts')
const qqHeaders = load('src/shared/platform-api/qq/headers.ts')
const qqRuntime = load('src/shared/platform-api/runtime.ts')
qqRuntime.configurePlatformRuntime(hashes)
const qqSign = load('src/shared/platform-api/qq/request.ts', { '../runtime': qqRuntime })
const qqSong = load('src/shared/platform-api/qq/song.ts', { '../runtime': qqRuntime, './auth': qqAuth, './headers': qqHeaders, './request': qqSign, '../utils': { formatPlayTime: String, sizeFormate: String } })

const song = (mid, meta = {}) => ({ id: `tx_${mid}`, name: `song-${mid}`, singer: 's', source: 'tx', interval: null, meta: { songId: mid, albumName: '', ...meta } })
const summary = (id, extra = {}) => ({ provider: 'qq_music', accountKey: '123', kind: 'created', id, sourceListId: id, name: `list-${id}`, coverUrl: '', ...extra })

const createService = (platformSongs = [], overrides = {}) => {
  const calls = { list: 0, resolve: [], add: [], remove: [] }
  const service = createQQLiked({
    getUserPlaylists: async() => [summary('10'), summary('20', { liked: true }), summary('30', { kind: 'collected' })],
    getLikedSongs: async() => {
      calls.list++
      return platformSongs
    },
    resolveSongIds: async mids => {
      calls.resolve.push(mids)
      return new Map()
    },
    addLiked: async items => { calls.add.push(items) },
    removeLiked: async items => { calls.remove.push(items) },
    ...overrides,
  })
  return { service, calls }
}

test('qqSongType maps 0 and 1 to 0, keeps 5/111/112/113 and maps others to 1', () => {
  assert.deepEqual([0, 1, 5, 111, 2, undefined].map(qqSongType), [0, 0, 5, 111, 1, 0])
  assert.deepEqual([112, 113].map(qqSongType), [112, 113])
})

test('locate returns the playlist marked liked and throws when none is', async() => {
  assert.equal((await createService().service.locate()).id, '20')
  const { service } = createService([], { getUserPlaylists: async() => [summary('10')] })
  await assert.rejects(service.locate())
})

test('list returns platform songs in order with songId:songType handles', async() => {
  const platformSongs = [song('a', { id: 11, songType: 1 }), song('b', { id: 12, songType: 111 })]
  const { service } = createService(platformSongs)
  const entries = await service.list()
  assert.deepEqual(entries.map(entry => entry.handle), ['11:0', '12:111'])
  assert.equal(entries[0].song, platformSongs[0])
})

test('add sends songs with meta.id in one batch request', async() => {
  const { service, calls } = createService()
  const songs = [song('a', { id: 1, songType: 1 }), song('b', { id: 2, songType: 5 })]
  const result = await service.add(songs)
  assert.equal(calls.add.length, 1)
  assert.equal(calls.add[0].length, 2)
  assert.deepEqual(calls.add[0], [{ songId: 1, songType: 0 }, { songId: 2, songType: 5 }])
  assert.deepEqual(calls.resolve, [])
  assert.deepEqual(result, { done: songs, skipped: [], failed: [] })
})

test('add resolves songs without meta.id; unresolvable ones fail and the rest are added', async() => {
  const withId = song('a', { id: 1 })
  const resolvable = song('b')
  const legacy = song('300')
  const unknown = song('c')
  const { service, calls } = createService([], {
    resolveSongIds: async mids => {
      calls.resolve.push(mids)
      return new Map([['b', { songId: 2, songType: 1 }]])
    },
  })
  const result = await service.add([withId, resolvable, legacy, unknown])
  assert.deepEqual(calls.resolve, [['b', 'c']])
  assert.equal(calls.add.length, 1)
  assert.deepEqual(calls.add[0], [{ songId: 1, songType: 0 }, { songId: 300, songType: 0 }, { songId: 2, songType: 0 }])
  assert.deepEqual(result.done, [withId, legacy, resolvable])
  assert.deepEqual(result.skipped, [])
  assert.equal(result.failed.length, 1)
  assert.equal(result.failed[0].song, unknown)
})

test('add skips songs already on the platform without sending a request', async() => {
  const { service, calls } = createService([song('a', { id: 1 }), song('b', { id: 2 })])
  const local = [song('a'), song('x', { id: 2 })]
  const result = await service.add(local)
  assert.equal(calls.list, 1)
  assert.deepEqual(calls.add, [])
  assert.deepEqual(calls.resolve, [])
  assert.deepEqual(result, { done: [], skipped: local, failed: [] })
})

test('add batch failure fails every pending song', async() => {
  const { service } = createService([], { addLiked: async() => { throw new Error('boom') } })
  const songs = [song('a', { id: 1 }), song('b', { id: 2 })]
  const result = await service.add(songs)
  assert.deepEqual(result.done, [])
  assert.deepEqual(result.failed.map(item => [item.song, item.error]), [[songs[0], 'boom'], [songs[1], 'boom']])
})

test('remove lists once and removes matched songs in one batch using the platform row id and type', async() => {
  const { service, calls } = createService([song('a', { id: 11, songType: 1 }), song('b', { id: 12, songType: 113 })])
  const local = [song('a'), song('b')]
  const result = await service.remove(local)
  assert.equal(calls.list, 1)
  assert.deepEqual(calls.remove, [[{ songId: 11, songType: 0 }, { songId: 12, songType: 113 }]])
  assert.deepEqual(result, { done: local, skipped: [], failed: [] })
})

test('remove skips songs missing on platform', async() => {
  const { service, calls } = createService([song('a', { id: 11 })])
  const present = song('a')
  const missing = song('z', { id: 99 })
  const result = await service.remove([present, missing])
  assert.deepEqual(calls.remove, [[{ songId: 11, songType: 0 }]])
  assert.deepEqual(result, { done: [present], skipped: [missing], failed: [] })

  const none = createService([song('a', { id: 11 })])
  const allMissing = await none.service.remove([missing])
  assert.deepEqual(none.calls.remove, [])
  assert.deepEqual(allMissing, { done: [], skipped: [missing], failed: [] })
})

test('remove matches a legacy song whose songId is the numeric id and removes the platform row', async() => {
  const { service, calls } = createService([song('mid1', { id: 300, songType: 111 }), song('mid2', { id: 12 })])
  const legacy = song('300')
  const result = await service.remove([legacy])
  assert.deepEqual(calls.remove, [[{ songId: 300, songType: 111 }]])
  assert.deepEqual(result, { done: [legacy], skipped: [], failed: [] })

  // 同一首加入时也认得出平台上已有，不会重复加
  const add = await service.add([legacy])
  assert.deepEqual(calls.add, [])
  assert.deepEqual(add, { done: [], skipped: [legacy], failed: [] })
})

test('remove batch failure fails every matched song', async() => {
  const { service } = createService([song('a', { id: 11 })], { removeLiked: async() => { throw new Error('nope') } })
  const local = song('a')
  const result = await service.remove([local])
  assert.deepEqual(result.done, [])
  assert.deepEqual(result.failed, [{ song: local, error: 'nope' }])
})

test('QQ auth errors from resolve, add and remove are rethrown, not reported as failed', async() => {
  const authError = () => new qqSong.QQMusicAuthError()
  const addFails = createService([], { addLiked: async() => { throw authError() } })
  await assert.rejects(addFails.service.add([song('a', { id: 1 })]), { name: 'QQMusicAuthError' })

  const resolveFails = createService([], { resolveSongIds: async() => { throw authError() } })
  await assert.rejects(resolveFails.service.add([song('a', { id: 1 }), song('b')]), { name: 'QQMusicAuthError' })
  assert.deepEqual(resolveFails.calls.add, [])

  const removeFails = createService([song('a', { id: 11 })], { removeLiked: async() => { throw authError() } })
  await assert.rejects(removeFails.service.remove([song('a')]), { name: 'QQMusicAuthError' })
})
