const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const load = require('../../helpers/load-ts-module.cjs')

const keys = load('src/core/platform/liked/keys.ts')
const { createQQLiked, qqSongType } = load('src/core/platform/liked/qq.ts', { './keys': keys })

const hashes = { md5: value => createHash('md5').update(value).digest('hex'), sha256Hex: value => createHash('sha256').update(value).digest('hex'), randomInt: () => 2, randomId: () => 'fixture-id' }
const qqAuth = load('src/core/platform/qq/auth.ts', { '../crypto': hashes })
const qqSign = load('src/core/platform/qq/request.ts', { '../crypto': hashes })
const qqSong = load('src/core/platform/qq/song.ts', { './auth': qqAuth, './request': qqSign, '@/utils': { formatPlayTime: String, sizeFormate: String } })
const qqFeedback = load('src/core/platform/qq/feedback.ts', { './auth': qqAuth, './request': qqSign, './song': qqSong })
const { createQQMusicLikedSongService } = load('src/core/platform/qq/likedSongs.ts', { './auth': qqAuth, './feedback': qqFeedback, './song': qqSong })
const qqList = load('src/core/platform/qq/userPlaylists.ts', { './auth': qqAuth, './song': qqSong })
const cookie = 'uin=123; qqmusic_key=fixture'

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

const jsonResponse = payload => ({ ok: true, status: 200, json: async() => payload })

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

test('list pages until complete', async() => {
  const rows = Array.from({ length: 650 }, (_, i) => ({ id: 1000 + i, mid: `m${i}`, type: i % 2, name: `n${i}`, singer: [{ name: 's' }], album: { mid: '', name: '' }, file: {} }))
  const requests = []
  const service = createQQMusicLikedSongService({
    getCookie: () => cookie,
    fetchImpl: async(url, options) => {
      const body = JSON.parse(options.body)
      requests.push({ url: String(url), body })
      const { song_begin: begin, song_num: num } = body.req_1.param
      const songlist = rows.slice(begin, begin + num)
      return jsonResponse({ code: 0, req_1: { code: 0, data: { total_song_num: rows.length, hasmore: begin + num < rows.length ? 1 : 0, songlist } } })
    },
  })
  const songs = await service.getLikedSongs()
  assert.equal(requests.length, 3)
  assert.ok(requests.every(({ url }) => url.startsWith('https://u.y.qq.com/cgi-bin/musicu.fcg')))
  assert.deepEqual(requests.map(({ body }) => body.req_1.param.song_begin), [0, 300, 600])
  const { module, method, param } = requests[0].body.req_1
  assert.equal(module, 'music.srfDissInfo.DissInfo')
  assert.equal(method, 'CgiGetDiss')
  assert.deepEqual(param, { disstid: 0, dirid: 201, tag: 1, song_begin: 0, song_num: 300, userinfo: 1, orderlist: 1, enc_host_uin: '' })
  assert.equal(requests[0].body.comm.qq, '123')
  assert.equal(songs.length, 650)
  assert.equal(songs[0].meta.songId, 'm0')
  assert.equal(songs[0].meta.id, 1000)
  assert.equal(songs[1].meta.songType, 1)
  assert.equal(songs[649].meta.id, 1649)
})

const pagedService = (respond) => {
  const begins = []
  const service = createQQMusicLikedSongService({
    getCookie: () => cookie,
    fetchImpl: async(url, options) => {
      const { song_begin: begin, song_num: num } = JSON.parse(options.body).req_1.param
      begins.push(begin)
      return jsonResponse({ code: 0, req_1: { code: 0, data: respond(begin, num, begins.length) } })
    },
  })
  return { service, begins }
}
const qqRows = count => Array.from({ length: count }, (_, i) => ({ id: 1000 + i, mid: `m${i}`, type: 0, name: `n${i}` }))
const qqPage = (rows, begin, num) => ({ total_song_num: rows.length, hasmore: begin + num < rows.length ? 1 : 0, songlist: rows.slice(begin, begin + num) })

test('getLikedSongs retries an empty page once while more songs are expected', async() => {
  const rows = qqRows(650)
  let emptyOnce = true
  const { service, begins } = pagedService((begin, num) => {
    if (begin == 300 && emptyOnce) {
      emptyOnce = false
      return { ...qqPage(rows, begin, num), songlist: [] }
    }
    return qqPage(rows, begin, num)
  })
  assert.equal((await service.getLikedSongs()).length, 650)
  assert.deepEqual(begins, [0, 300, 300, 600])
})

test('getLikedSongs throws instead of returning a partial list when a page stays empty', async() => {
  const rows = qqRows(650)
  const { service, begins } = pagedService((begin, num) => begin >= 300 ? { ...qqPage(rows, begin, num), songlist: [] } : qqPage(rows, begin, num))
  await assert.rejects(service.getLikedSongs(), { message: 'QQ 音乐"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(begins, [0, 300, 300])

  // 没有 total_song_num 时，上一页 hasmore 为 1 也说明还有歌
  let count = 0
  const noTotal = pagedService(() => {
    count++
    return { hasmore: 1, songlist: count == 1 ? [{ id: 1, mid: 'a', type: 0, name: 'a' }] : [] }
  })
  await assert.rejects(noTotal.service.getLikedSongs(), { message: 'QQ 音乐"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(noTotal.begins, [0, 300, 300])

  // 第一页就空但 total_song_num 说有歌
  const firstEmpty = pagedService(() => ({ total_song_num: 5, hasmore: 0, songlist: [] }))
  await assert.rejects(firstEmpty.service.getLikedSongs(), { message: 'QQ 音乐"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(firstEmpty.begins, [0, 0])

  // 第一页空、没有 total_song_num，但本页 hasmore 为 1
  const firstHasMore = pagedService(() => ({ hasmore: 1, songlist: [] }))
  await assert.rejects(firstHasMore.service.getLikedSongs(), { message: 'QQ 音乐"我喜欢"未能完整加载，请稍后重试' })
  assert.deepEqual(firstHasMore.begins, [0, 0])
})

test('getLikedSongs ends cleanly on an empty liked list and on an exact last page', async() => {
  const empty = pagedService(() => ({ total_song_num: 0, hasmore: 0, songlist: [] }))
  assert.deepEqual(await empty.service.getLikedSongs(), [])
  assert.deepEqual(empty.begins, [0])
  const rows = qqRows(600)
  const exact = pagedService((begin, num) => qqPage(rows, begin, num))
  assert.equal((await exact.service.getLikedSongs()).length, 600)
  assert.deepEqual(exact.begins, [0, 300])
})

test('getLikedSongs never loops forever', async() => {
  let endless = 0
  const endlessService = createQQMusicLikedSongService({
    getCookie: () => cookie,
    fetchImpl: async() => {
      endless++
      return jsonResponse({ code: 0, req_1: { code: 0, data: { hasmore: 1, songlist: [{ id: endless, mid: `m${endless}`, type: 0, name: 'x' }] } } })
    },
  })
  await assert.rejects(endlessService.getLikedSongs())
  assert.ok(endless < 10_000)
})

test('resolveSongIds sends only mids and types and maps tracks by mid', async() => {
  const requests = []
  const service = createQQMusicLikedSongService({
    getCookie: () => cookie,
    fetchImpl: async(url, options) => {
      requests.push(JSON.parse(options.body))
      return jsonResponse({ code: 0, req_1: { code: 0, data: { tracks: [{ mid: 'a', id: 7, type: 1 }, { mid: 'b', id: 0, type: 0 }] } } })
    },
  })
  const map = await service.resolveSongIds(['a', 'b'])
  assert.equal(requests.length, 1)
  const { module, method, param } = requests[0].req_1
  assert.equal(module, 'music.trackInfo.UniformRuleCtrl')
  assert.equal(method, 'CgiGetTrackInfo')
  assert.deepEqual(Object.keys(param).sort(), ['mids', 'types'])
  assert.deepEqual(param, { mids: ['a', 'b'], types: [0, 0] })
  assert.deepEqual([...map], [['a', { songId: 7, songType: 1 }]])
  assert.equal((await service.resolveSongIds([])).size, 0)
  assert.equal(requests.length, 1)
})

test('code 1000 throws QQMusicAuthError', async() => {
  const authFetch = async() => jsonResponse({ code: 0, req_1: { code: 1000 } })
  const liked = createQQMusicLikedSongService({ getCookie: () => cookie, fetchImpl: authFetch })
  await assert.rejects(liked.getLikedSongs(), { name: 'QQMusicAuthError' })
  await assert.rejects(liked.resolveSongIds(['a']), { name: 'QQMusicAuthError' })
  const feedback = qqFeedback.createQQMusicFeedbackService({ getCookie: () => cookie, fetchImpl: async() => jsonResponse({ code: 1000 }) })
  await assert.rejects(feedback.addLiked([{ songId: 1, songType: 0 }]), { name: 'QQMusicAuthError' })
  await assert.rejects(feedback.removeLiked([{ songId: 1, songType: 0 }]), { name: 'QQMusicAuthError' })
})

test('addLiked and removeLiked send one batch musicu request to dirId 201 with tid 0', async() => {
  const requests = []
  const feedback = qqFeedback.createQQMusicFeedbackService({
    getCookie: () => cookie,
    fetchImpl: async(url, options) => {
      requests.push({ url: String(url), body: JSON.parse(options.body) })
      return jsonResponse({ code: 0, req_1: { code: 0, data: { retCode: 0 } } })
    },
  })
  const items = [{ songId: 1, songType: 0 }, { songId: 2, songType: 5 }]
  await feedback.addLiked(items)
  await feedback.removeLiked(items)
  await feedback.likeMusic({ source: 'tx', meta: { id: 3, songType: 1 } })
  assert.equal(requests.length, 3)
  assert.ok(requests.every(({ url }) => url.startsWith('https://u.y.qq.com/cgi-bin/musicu.fcg')))
  assert.deepEqual(requests.map(({ body }) => [body.req_1.module, body.req_1.method]), [
    ['music.musicasset.PlaylistDetailWrite', 'AddSonglist'],
    ['music.musicasset.PlaylistDetailWrite', 'DelSonglist'],
    ['music.musicasset.PlaylistDetailWrite', 'AddSonglist'],
  ])
  assert.deepEqual(requests[0].body.req_1.param, { dirId: 201, tid: 0, bFmtUtf8: true, v_songInfo: items })
  assert.deepEqual(requests[1].body.req_1.param, { dirId: 201, tid: 0, bFmtUtf8: true, v_songInfo: items })
  assert.deepEqual(requests[2].body.req_1.param.v_songInfo, [{ songId: 3, songType: 1 }])
})

test('QQ created playlist with dirid 201 is marked liked', async() => {
  const service = qqList.createQQMusicUserPlaylistService({
    getCookie: () => cookie,
    getProfile: () => ({ uin: '123', nickname: '' }),
    fetchImpl: async raw => {
      const created = new URL(raw).pathname.includes('created')
      return jsonResponse(created
        ? { code: 0, data: { total: 2, disslist: [{ tid: '500', dirid: 201, diss_name: '我喜欢' }, { tid: '501', dirid: 1, diss_name: 'Other' }] } }
        : { code: 0, data: { totaldiss: 1, cdlist: [{ dissid: '9876', dirid: 201, dissname: 'Collected' }] } })
    },
  })
  const list = await service.getUserPlaylists()
  assert.deepEqual(list.map(item => [item.id, item.liked === true]), [['500', true], ['501', false], ['9876', false]])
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
