const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')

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
