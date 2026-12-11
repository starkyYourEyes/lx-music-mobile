const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const neteaseModule = require('../../helpers/netease-module.cjs')

const keys = load('src/core/platform/liked/keys.ts')
const { createNeteaseLiked } = load('src/core/platform/liked/netease.ts', { './keys': keys })

const song = (id, name = `song-${id}`) => ({ id: `wy_${id}`, name, singer: 's', source: 'wy', interval: null, meta: { songId: String(id), albumName: '' } })
const summary = (id, extra = {}) => ({ provider: 'netease', accountKey: '1', kind: 'created', id, sourceListId: id, name: `list-${id}`, coverUrl: '', ...extra })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const createService = (platformSongs = [], overrides = {}) => {
  const calls = { detail: [], trackIds: [], like: [], remove: [], playlists: 0 }
  const service = createNeteaseLiked({
    getUserPlaylists: async() => {
      calls.playlists++
      return [summary('10'), summary('20', { liked: true }), summary('30', { kind: 'collected' })]
    },
    getPlaylistDetail: async(id, page, limit) => {
      calls.detail.push({ id, page, limit })
      return { list: platformSongs.slice((page - 1) * limit, page * limit), total: platformSongs.length }
    },
    getTrackIds: async id => {
      calls.trackIds.push(id)
      return platformSongs.map(item => item.meta.songId)
    },
    like: async item => { calls.like.push(item.meta.songId) },
    removeFromPlaylist: async(pid, ids) => { calls.remove.push({ pid, ids }) },
    ...overrides,
  })
  return { service, calls }
}

test('locate returns the playlist marked liked', async() => {
  const { service } = createService()
  assert.equal((await service.locate()).id, '20')
})

test('locate throws when no playlist is marked liked', async() => {
  const { service } = createService([], { getUserPlaylists: async() => [summary('10'), summary('30', { kind: 'collected' })] })
  await assert.rejects(service.locate())
})

test('list pages until complete', async() => {
  const platformSongs = Array.from({ length: 650 }, (_, i) => song(1000 + i))
  const { service, calls } = createService(platformSongs)
  const entries = await service.list()
  assert.equal(calls.detail.length, 4)
  assert.deepEqual(calls.detail.map(call => call.page), [1, 2, 3, 4])
  assert.ok(calls.detail.every(call => call.id == '20' && call.limit == 200))
  assert.equal(entries.length, 650)
  assert.deepEqual(entries.map(entry => entry.handle), platformSongs.map(item => item.meta.songId))
  assert.ok(entries.every(entry => /^\d+$/.test(entry.handle)))
  assert.equal(entries[0].song, platformSongs[0])
})

test('list retries an empty page once while more songs are expected and keeps going', async() => {
  const platformSongs = Array.from({ length: 450 }, (_, i) => song(1000 + i))
  let emptyOnce = true
  const { service, calls } = createService(platformSongs, {
    getPlaylistDetail: async(id, page, limit) => {
      calls.detail.push(page)
      if (page == 2 && emptyOnce) {
        emptyOnce = false
        return { list: [], total: platformSongs.length }
      }
      return { list: platformSongs.slice((page - 1) * limit, page * limit), total: platformSongs.length }
    },
  })
  const entries = await service.list()
  assert.equal(entries.length, 450)
  assert.deepEqual(calls.detail, [1, 2, 2, 3])
})

test('list throws instead of returning a partial list when a page stays empty', async() => {
  const { service, calls } = createService([], {
    getPlaylistDetail: async(id, page) => {
      calls.detail.push(page)
      return { list: page == 1 ? [song(1)] : [], total: 500 }
    },
  })
  await assert.rejects(service.list(), { message: '网易云"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(calls.detail, [1, 2, 2])
})

test('list does not stop at 1600 of 1760 when the last partial page comes back empty', async() => {
  const platformSongs = Array.from({ length: 1760 }, (_, i) => song(1000 + i))
  const { service, calls } = createService(platformSongs, {
    getPlaylistDetail: async(id, page, limit) => {
      calls.detail.push(page)
      return { list: page == 9 ? [] : platformSongs.slice((page - 1) * limit, page * limit), total: platformSongs.length }
    },
  })
  await assert.rejects(service.list(), { message: '网易云"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(calls.detail, [1, 2, 3, 4, 5, 6, 7, 8, 9, 9])
})

test('list ends cleanly on an empty liked list and on an exact last page', async() => {
  const empty = createService([])
  assert.deepEqual(await empty.service.list(), [])
  assert.deepEqual(empty.calls.detail.map(call => call.page), [1])
  const exact = createService(Array.from({ length: 400 }, (_, i) => song(1000 + i)))
  assert.equal((await exact.service.list()).length, 400)
  assert.deepEqual(exact.calls.detail.map(call => call.page), [1, 2])
})

test('list stops when total is not a number', async() => {
  const { service, calls } = createService([], {
    getPlaylistDetail: async(id, page) => {
      calls.detail.push(page)
      return { list: [song(page)], total: undefined }
    },
  })
  assert.equal((await service.list()).length, 1)
  assert.deepEqual(calls.detail, [1])
})

test('add likes each song with at most 3 in flight; one failure only fails that song; songs on platform are skipped', async() => {
  let inFlight = 0
  let maxInFlight = 0
  const liked = []
  const { service, calls } = createService([song(1), song(2)], {
    like: async item => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await wait(5)
      inFlight--
      if (item.meta.songId == '5') throw new Error('rate limited')
      liked.push(item.meta.songId)
    },
  })
  const songs = [song(1), song(3), song(4), song(5), song(6), song(7), song(8), song(2)]
  const result = await service.add(songs)
  assert.equal(maxInFlight, 3)
  assert.deepEqual(liked.sort(), ['3', '4', '6', '7', '8'])
  assert.deepEqual(result.skipped.map(item => item.meta.songId), ['1', '2'])
  assert.deepEqual(result.done.map(item => item.meta.songId).sort(), ['3', '4', '6', '7', '8'])
  assert.deepEqual(result.failed, [{ song: songs[3], error: 'rate limited' }])
  assert.equal(calls.playlists, 1)
  assert.deepEqual(calls.trackIds, ['20'])
  assert.deepEqual(calls.detail, [])
})

test('add and remove read only the platform track ids, never the full song detail pages', async() => {
  const platformSongs = Array.from({ length: 1759 }, (_, i) => song(1000 + i))
  const { service, calls } = createService(platformSongs)
  const add = await service.add([song(1000), song(5)])
  assert.deepEqual(add.skipped.map(item => item.meta.songId), ['1000'])
  assert.deepEqual(add.done.map(item => item.meta.songId), ['5'])
  const remove = await service.remove([song(2758), song(6)])
  assert.deepEqual(calls.remove, [{ pid: '20', ids: ['2758'] }])
  assert.deepEqual(remove.done.map(item => item.meta.songId), ['2758'])
  assert.deepEqual(remove.skipped.map(item => item.meta.songId), ['6'])
  assert.deepEqual(calls.trackIds, ['20', '20'])
  assert.deepEqual(calls.detail, [])
})

test('add and remove match the wy_ prefixed id and ignore non-NetEase songs', async() => {
  const { service, calls } = createService([song(1)])
  const prefixed = { ...song(1), meta: { albumName: '' } }
  const other = { ...song(1), source: 'tx', id: 'tx_1' }
  const add = await service.add([prefixed, other])
  assert.deepEqual(add.skipped, [prefixed])
  assert.deepEqual(add.failed.map(item => item.song), [other])
  const remove = await service.remove([prefixed, other])
  assert.deepEqual(calls.remove, [{ pid: '20', ids: ['1'] }])
  assert.deepEqual(remove, { done: [prefixed], skipped: [other], failed: [] })
})

test('add respects a custom concurrency', async() => {
  let inFlight = 0
  let maxInFlight = 0
  const { service } = createService([], {
    concurrency: 1,
    like: async() => {
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await wait(2)
      inFlight--
    },
  })
  const result = await service.add([song(1), song(2), song(3)])
  assert.equal(maxInFlight, 1)
  assert.equal(result.done.length, 3)
})

test('remove sends the songs on platform as one removeFromPlaylist batch', async() => {
  const { service, calls } = createService([song(1), song(2), song(3)])
  const songs = [song(3), song(1)]
  const result = await service.remove(songs)
  assert.deepEqual(calls.remove, [{ pid: '20', ids: ['3', '1'] }])
  assert.deepEqual(result, { done: songs, skipped: [], failed: [] })
  assert.equal(calls.playlists, 1)
  assert.deepEqual(calls.trackIds, ['20'])
  assert.deepEqual(calls.detail, [])
})

test('remove puts the whole batch in failed when removeFromPlaylist throws', async() => {
  const { service } = createService([song(1), song(2)], {
    removeFromPlaylist: async() => { throw new Error('code 500') },
  })
  const songs = [song(1), song(2), song(9)]
  const result = await service.remove(songs)
  assert.deepEqual(result.done, [])
  assert.deepEqual(result.skipped, [songs[2]])
  assert.deepEqual(result.failed, [{ song: songs[0], error: 'code 500' }, { song: songs[1], error: 'code 500' }])
})

test('remove skips songs missing on platform', async() => {
  const { service, calls } = createService([song(1)])
  const songs = [song(8), song(9)]
  const result = await service.remove(songs)
  assert.deepEqual(result, { done: [], skipped: songs, failed: [] })
  assert.deepEqual(calls.remove, [])
})

const account = { cookie: 'MUSIC_U=private', status: { isLoggedIn: true, profile: { userId: 1, nickname: 'n' } }, updatedAt: 1 }

const manipulateService = (codes, persisted = { value: account }) => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, form: options.form, cookie: options.headers.Cookie })
    return { statusCode: 200, body: { code: codes[requests.length - 1] } }
  }, persisted)
  return { service, requests }
}

test('removeFromPlaylist retries a 512 once with the id list duplicated', async() => {
  const { service, requests } = manipulateService([512, 200])
  await service.removeFromPlaylist('20', ['3', '1'])
  assert.equal(requests.length, 2)
  for (const request of requests) {
    assert.equal(request.path, '/weapi/playlist/manipulate/tracks')
    assert.equal(request.form.op, 'del')
    assert.equal(request.form.pid, '20')
    assert.equal(request.form.imme, 'true')
    assert.match(request.cookie, /MUSIC_U=private/)
  }
  assert.equal(requests[0].form.trackIds, JSON.stringify(['3', '1']))
  assert.equal(requests[1].form.trackIds, JSON.stringify(['3', '1', '3', '1']))
})

test('removeFromPlaylist resolves on 200 with a single request', async() => {
  const { service, requests } = manipulateService([200])
  await service.removeFromPlaylist('20', ['3'])
  assert.equal(requests.length, 1)
  assert.equal(requests[0].form.trackIds, JSON.stringify(['3']))
})

test('removeFromPlaylist rejects on 500', async() => {
  const { service, requests } = manipulateService([500])
  await assert.rejects(service.removeFromPlaylist('20', ['3']))
  assert.equal(requests.length, 1)
})

test('removeFromPlaylist rejects when the 512 retry also fails', async() => {
  const { service, requests } = manipulateService([512, 512])
  await assert.rejects(service.removeFromPlaylist('20', ['3']))
  assert.equal(requests.length, 2)
})

test('removeFromPlaylist rejects without a request when not logged in', async() => {
  const { service, requests } = manipulateService([200], { value: null })
  await assert.rejects(service.removeFromPlaylist('20', ['3']))
  assert.equal(requests.length, 0)
})

test('getPlaylistTrackIds reads every numeric track id with one playlist detail request and no song details', async() => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, form: options.form, cookie: options.headers.Cookie })
    return { statusCode: 200, body: { code: 200, playlist: { id: 20, trackIds: [{ id: 3 }, { id: 1 }, { id: 'bad' }, { id: 2 }], tracks: [] } } }
  }, { value: account })
  assert.deepEqual(await service.getPlaylistTrackIds('20'), ['3', '1', '2'])
  assert.deepEqual(requests.map(request => request.path), ['/weapi/v3/playlist/detail'])
  assert.equal(requests[0].form.id, '20')
  // n: 0 只返回 trackIds，不带完整歌曲（实测 284 KB 对 2.5 MB）
  assert.equal(requests[0].form.n, 0)
  assert.equal(requests[0].form.s, 8)
  assert.match(requests[0].cookie, /MUSIC_U=private/)
})

test('getPlaylistDetail still asks for full tracks for page display', async() => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, form: options.form })
    return { statusCode: 200, body: { code: 200, playlist: { id: 20, trackIds: [], tracks: [] } } }
  }, { value: account })
  await service.getPlaylistDetail('20', 1, 200)
  assert.equal(requests[0].path, '/weapi/v3/playlist/detail')
  assert.equal(requests[0].form.n, 1000)
})

test('getPlaylistTrackIds rejects when the playlist request fails', async() => {
  const service = neteaseModule(async() => ({ statusCode: 200, body: { code: 500 } }), { value: account })
  await assert.rejects(service.getPlaylistTrackIds('20'))
})

test('getUserPlaylists marks only the own specialType 5 playlist as liked', async() => {
  const persisted = { value: account }
  const service = neteaseModule(async() => ({
    statusCode: 200,
    body: {
      code: 200,
      more: false,
      playlist: [
        { id: 20, name: '我喜欢的音乐', specialType: 5, creator: { userId: 1 } },
        { id: 21, name: 'mine', specialType: 0, creator: { userId: 1 } },
        { id: 22, name: 'someone liked', specialType: 5, creator: { userId: 2 } },
      ],
    },
  }), persisted)
  const playlists = await service.getUserPlaylists()
  assert.deepEqual(playlists.map(item => [item.id, item.liked]), [['20', true], ['21', undefined], ['22', undefined]])
  assert.equal(Object.hasOwn(playlists[1], 'liked'), false)
  assert.equal(Object.hasOwn(playlists[2], 'liked'), false)
})
