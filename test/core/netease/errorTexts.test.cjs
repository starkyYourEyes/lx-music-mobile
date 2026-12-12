const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')
const { loadPlatformApi } = require('../../helpers/load-platform-api.cjs')
const { PlatformRequestError } = loadPlatformApi('errors')
const zh = require('../../../src/lang/zh-cn.json')

global.i18n = { t: key => zh[key] }
const account = {
  cookie: 'MUSIC_U=fixture-only',
  status: { isLoggedIn: true, profile: { userId: -1, nickname: 'fixture' } },
  updatedAt: 0,
}
const playlistId = 'fixture-playlist'
const musicInfo = { meta: { songId: '0' } }
const categoryId = 'fixture-category'
const tagId = 'fixture-tag'
const seed = { code: 200, data: { categoryId, tagId, songId: 'fixture-seed' } }
const noSeed = { code: 200, data: {} }
const tagSaved = { code: 200 }
const seedPath = '/api/pc/daily/rcmd/block'
const savePath = '/weapi/homepage/daily/song/tag/save'
const songsPath = '/weapi/homepage/category/daily/song/list'

// 只记录路径，不保留请求头或查询参数。所有请求（包括保存标签）都只消费这里的假响应。
const withBodies = (t, ...responses) => {
  const paths = []
  let unexpected = false
  t.after(() => assert.equal(unexpected, false, '出现预期外的请求'))
  const service = neteaseModule(async url => {
    paths.push(new URL(url).pathname)
    if (paths.length > responses.length) {
      unexpected = true
      return { statusCode: 500, body: { code: 500 } }
    }
    const response = responses[paths.length - 1]
    if (response instanceof Error) throw response
    if (Object.hasOwn(response, 'headers')) return { statusCode: 200, ...response }
    return { statusCode: 200, body: response }
  }, { value: account })
  return { service, paths }
}

const assertLoginRetry = async(service, promise) => {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof service.TransientLoginStatusError)
    assert.equal(error.name, 'Error')
    assert.equal(error.message, zh.netease_login_status_retry)
    assert.equal(String(error), 'Error: ' + zh.netease_login_status_retry)
    return true
  })
}

// 每行依次是导出函数、入参、默认提示，以及到达失败请求前需要的成功响应。
const loginRequired = [
  ['getUserPlaylists', [], '网易云歌单读取失败'],
  ['getRecommendSongs', [], 'Failed to load daily recommendations'],
  ['getDailyRecommendPlaylistDetail', [], 'Failed to load daily recommendations'],
  ['getPrivateFm', [], 'Failed to load private FM'],
  ['getPrivateFmSongs', [], 'Failed to load private FM'],
  ['getDailySongCategories', [], 'Failed to load daily song categories'],
  ['getDailySongCategoryPlaylists', [], 'Failed to load daily song categories'],
  ['getDailySongCategorySongs', [categoryId, tagId], 'Failed to load daily song category', [seed]],
  ['getDailySongCategoryPlaylistDetail', [categoryId, tagId], 'Failed to load daily song category', [noSeed, tagSaved]],
  ['likeMusic', [musicInfo], 'Failed to sync like'],
  ['removeFromPlaylist', [playlistId, ['fixture-song']], 'Failed to remove songs from playlist'],
  ['trashPrivateFmMusic', [musicInfo], 'Failed to trash private FM song'],
]

const errorCases = [
  ...loginRequired,
  ['createLoginQr', [], 'Failed to create login QR key'],
  ['getNewSongs', [], 'Failed to load new songs'],
  ['getCharts', [], 'Failed to load charts'],
  ['getPlaylistTrackIds', [playlistId], 'Failed to load playlist detail'],
  ['getPlaylistDetail', [playlistId], 'Failed to load playlist detail'],
]
const qrKey = { code: 200, unikey: 'fixture-key' }
const qrAuthorized = { body: { code: 803 }, headers: { 'set-cookie': account.cookie } }
const playlistWithSong = { code: 200, playlist: { trackIds: [{ id: '0' }] } }

for (const [kind, rawMessage, message] of [
  ['timeout', 'Request timed out', '请求超时'],
  ['network', 'Network request failed', '无法连接到服务器'],
]) {
  const failure = () => new PlatformRequestError(kind, rawMessage)
  const rejectRequest = async() => { throw failure() }

  test.describe(`传输错误：${rawMessage}`, () => {
    for (const [method, args] of errorCases) {
      test(`${method}：提示"${message}"`, async() => {
        const service = neteaseModule(rejectRequest, { value: account })
        await assert.rejects(service[method](...args), { name: 'Error', message })
      })
    }

    test(`getPlaylistDetail：歌曲详情请求失败时提示"${message}"`, async t => {
      const { service, paths } = withBodies(t, playlistWithSong, failure())
      await assert.rejects(service.getPlaylistDetail(playlistId), { name: 'Error', message })
      assert.deepEqual(paths, ['/weapi/v3/playlist/detail', '/weapi/v3/song/detail'])
    })

    test(`getDailySongCategorySongs：有种子时取歌失败提示"${message}"`, async t => {
      const { service, paths } = withBodies(t, seed, failure())
      await assert.rejects(service.getDailySongCategorySongs(categoryId, tagId), { name: 'Error', message })
      assert.deepEqual(paths, [seedPath, songsPath])
    })

    test(`getDailySongCategorySongs：保存标签后取歌失败提示"${message}"`, async t => {
      const { service, paths } = withBodies(t, noSeed, tagSaved, failure())
      await assert.rejects(service.getDailySongCategorySongs(categoryId, tagId), { name: 'Error', message })
      assert.deepEqual(paths, [seedPath, savePath, songsPath])
    })

    test(`checkLoginQr：轮询失败时提示"${message}"`, async t => {
      const { service, paths } = withBodies(t, qrKey, failure())
      const { key } = await service.createLoginQr()
      await assert.rejects(service.checkLoginQr(key), { name: 'Error', message })
      assert.deepEqual(paths, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login'])
    })

    test('checkLoginQr：803 后确认账号请求失败时提示登录重试', async t => {
      const { service, paths } = withBodies(t, qrKey, qrAuthorized, failure())
      const { key } = await service.createLoginQr()
      await assertLoginRetry(service, service.checkLoginQr(key))
      assert.deepEqual(paths, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login', '/weapi/w/nuser/account/get'])
    })

    test(`refreshLoginStatus：收到"${message}"时提示登录重试`, async() => {
      const service = neteaseModule(rejectRequest)
      await assertLoginRetry(service, service.refreshLoginStatus(account.cookie))
    })

    test('getAccountStatus：刷新失败时返回已存状态', async t => {
      const { service, paths } = withBodies(t, failure())
      assert.ok(await service.getAccountStatus() === account.status)
      assert.deepEqual(paths, ['/weapi/w/nuser/account/get'])
    })

    test('getAccountStatus：刷新期间账号改变且请求失败时提示登录重试', async() => {
      const service = neteaseModule(async() => {
        service.cancelLoginQr()
        throw failure()
      }, { value: account })
      await assertLoginRetry(service, service.getAccountStatus())
    })
  })
}

test.describe('网易云返回错误码时显示它的文字', () => {
  for (const [method, args, fallback, before = []] of errorCases) {
    test(`${method}：500 没有文字时提示"${fallback}"`, async t => {
      const { service } = withBodies(t, ...before, { code: 500 })
      await assert.rejects(service[method](...args), { name: 'Error', message: fallback })
    })

    test(`${method}：500 带 message 时显示平台的文字`, async t => {
      const { service } = withBodies(t, ...before, { code: 500, message: '平台的文字' })
      await assert.rejects(service[method](...args), { name: 'Error', message: '平台的文字' })
    })
  }

  for (const [body, message] of [
    [{ code: 500 }, 'Failed to load song details'],
    [{ code: 500, message: '平台的文字' }, '平台的文字'],
  ]) {
    test(`getPlaylistDetail：歌曲详情返回 500 时提示"${message}"`, async t => {
      const { service, paths } = withBodies(t, playlistWithSong, body)
      await assert.rejects(service.getPlaylistDetail(playlistId), { name: 'Error', message })
      assert.deepEqual(paths, ['/weapi/v3/playlist/detail', '/weapi/v3/song/detail'])
    })
  }
})

test('文字依次取 message、msg、data.message、data.msg', async t => {
  const data = { message: '第三', msg: '第四' }
  const { service } = withBodies(t,
    { code: 500, message: '第一', msg: '第二', data },
    { code: 500, msg: '第二', data },
    { code: 500, data },
    { code: 500, data: { msg: '第四' } },
  )
  for (const message of ['第一', '第二', '第三', '第四']) {
    await assert.rejects(service.getCharts(), { name: 'Error', message })
  }
})

test('没有 code 的响应不算错', async t => {
  const { service } = withBodies(t,
    { result: [{ song: { id: 'fixture-song', name: '测试新歌' } }] },
    { list: [{ id: 'fixture-chart', name: '测试榜单' }] },
  )
  assert.equal((await service.getNewSongs())[0].name, '测试新歌')
  assert.equal((await service.getCharts())[0].name, '测试榜单')
})

test('从歌单移除：没有 code 的响应算失败', async t => {
  const { service } = withBodies(t, {})
  await assert.rejects(service.removeFromPlaylist(playlistId, ['fixture-song']), { name: 'Error', message: 'Failed to remove songs from playlist' })
})

test('从歌单移除：512 时用重复两遍的 id 再发一次', async() => {
  const sent = []
  const service = neteaseModule(async(url, options) => {
    sent.push(JSON.parse(options.form.trackIds))
    return { statusCode: 200, body: sent.length == 1 ? { code: 512 } : { code: 500, message: '重试失败' } }
  }, { value: account })
  const ids = ['fixture-a', 'fixture-b']
  await assert.rejects(service.removeFromPlaylist(playlistId, ids), { name: 'Error', message: '重试失败' })
  assert.deepEqual(sent, [['fixture-a', 'fixture-b'], ['fixture-a', 'fixture-b', 'fixture-a', 'fixture-b']])
})

test.describe('未登录时', () => {
  for (const [method, args] of loginRequired) {
    const message = method == 'getUserPlaylists' ? '请先登录网易云音乐' : 'Not logged in'
    test(`${method}：未登录时提示"${message}"`, async() => {
      let requests = 0
      const service = neteaseModule(async() => {
        requests++
        return { statusCode: 200, body: { code: 200 } }
      })
      await assert.rejects(service[method](...args), { name: 'Error', message })
      assert.equal(requests, 0)
    })
  }
})

test.describe('用户歌单的四句中文提示', () => {
  test('getUserPlaylists：后续页返回错误码时提示读取失败', async t => {
    const { service } = withBodies(t,
      { code: 200, playlist: [{ id: playlistId }], more: true },
      { code: 500 },
    )
    await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单读取失败' })
  })

  test('getUserPlaylists：playlist 不是数组时提示响应无效', async t => {
    const { service } = withBodies(t, { code: 200, playlist: {} })
    await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单响应无效' })
  })

  test('getUserPlaylists：歌单没有 id 时提示缺少标识', async t => {
    const { service } = withBodies(t, { code: 200, playlist: [{ name: '测试歌单' }] })
    await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单缺少标识' })
  })

  test('getUserPlaylists：原始行是 null 时提示网易云歌单缺少标识', async t => {
    const { service } = withBodies(t, { code: 200, playlist: [null] })
    await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单缺少标识' })
  })

  test('getUserPlaylists：请求期间切换账号时提示账号已改变', async() => {
    const service = neteaseModule(async() => {
      service.cancelLoginQr()
      return { statusCode: 200, body: { code: 200, playlist: [] } }
    }, { value: account })
    await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '账号已改变' })
  })
})

test('getUserPlaylists：还有下一页但没有新标识时提示分页未完整返回', async t => {
  const page = { code: 200, playlist: [{ id: playlistId }], more: true }
  const { service } = withBodies(t, page, page)
  await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单分页未完整返回，已保留上次内容' })
})

test('getUserPlaylists：连续 1000 页仍有下一页时提示分页超过上限', async() => {
  let pages = 0
  const service = neteaseModule(async() => {
    pages++
    assert.ok(pages <= 1000, '超过分页上限后仍在请求')
    return { statusCode: 200, body: { code: 200, playlist: [{ id: `fixture-page-${pages}` }], more: true } }
  }, { value: account })
  await assert.rejects(service.getUserPlaylists(), { name: 'Error', message: '网易云歌单分页超过上限' })
  assert.equal(pages, 1000)
})

test.describe('登录状态确认失败的提示', () => {
  for (const [scenario, body, pollMessage] of [
    ['500 没有文字', { code: 500 }, ''],
    ['500 带平台文字', { code: 500, message: '平台的文字' }, '平台的文字'],
  ]) {
    test(`refreshLoginStatus：${scenario}时提示登录重试`, async t => {
      const { service, paths } = withBodies(t, body)
      await assertLoginRetry(service, service.refreshLoginStatus(account.cookie))
      assert.deepEqual(paths, ['/weapi/w/nuser/account/get'])
    })

    test(`getAccountStatus：刷新期间账号改变且返回 ${scenario}时抛出登录重试提示`, async() => {
      const service = neteaseModule(async() => {
        service.cancelLoginQr()
        return { statusCode: 200, body }
      }, { value: account })
      await assertLoginRetry(service, service.getAccountStatus())
    })

    test(`checkLoginQr：轮询返回 ${scenario}时返回状态和文字`, async t => {
      const { service } = withBodies(t, qrKey, body)
      const { key } = await service.createLoginQr()
      const result = await service.checkLoginQr(key)
      assert.equal(result.code, 500)
      assert.equal(result.message, pollMessage)
      assert.equal(result.isLoggedIn, false)
    })

    test(`checkLoginQr：803 后确认账号返回 ${scenario}时提示登录重试`, async t => {
      const { service, paths } = withBodies(t, qrKey, qrAuthorized, body)
      const { key } = await service.createLoginQr()
      await assertLoginRetry(service, service.checkLoginQr(key))
      assert.deepEqual(paths, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login', '/weapi/w/nuser/account/get'])
    })
  }
})

test('checkLoginQr：803 但响应头里没有 cookie 时走"没有 cookie"的那条路（正文里的 cookie 字段不再被读取）', async t => {
  const { service, paths } = withBodies(t, qrKey, { code: 803, cookie: account.cookie })
  const { key } = await service.createLoginQr()
  await assertLoginRetry(service, service.checkLoginQr(key))
  assert.deepEqual(paths, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login'])
})

test.describe('登录已取消', () => {
  test('createLoginQr：请求二维码期间取消', async t => {
    const { service } = withBodies(t, qrKey)
    const pending = service.createLoginQr()
    service.cancelLoginQr()
    await assert.rejects(pending, { name: 'Error', message: '登录已取消' })
  })

  test('checkLoginQr：取消后再查询原二维码', async t => {
    const { service } = withBodies(t, qrKey)
    const { key } = await service.createLoginQr()
    service.cancelLoginQr()
    await assert.rejects(service.checkLoginQr(key), { name: 'Error', message: '登录已取消' })
  })

  test('checkLoginQr：轮询期间取消', async t => {
    const { service } = withBodies(t, qrKey, { code: 801 })
    const { key } = await service.createLoginQr()
    const pending = service.checkLoginQr(key)
    service.cancelLoginQr()
    await assert.rejects(pending, { name: 'Error', message: '登录已取消' })
  })
})

test('getAccountStatus：读取本地账号期间切换账号', async t => {
  const { service } = withBodies(t)
  const pending = service.getAccountStatus()
  service.cancelLoginQr()
  await assert.rejects(pending, { name: 'Error', message: '账号已改变' })
})

test('saveAccountData：账号改变后取消旧账号的写入', async t => {
  const { service } = withBodies(t)
  const previous = service.getNeteaseAccountGeneration()
  service.cancelLoginQr()
  await assert.rejects(service.saveAccountData(null, previous), { name: 'Error', message: '账号请求已取消' })
})

test('每日分类：被降级时退回保存标签再取', async t => {
  const { service, paths } = withBodies(t,
    seed,
    { code: 200, data: { demote: true } },
    tagSaved,
    { code: 200, data: { dailySongs: [{ id: 'fixture-song', name: '重新获取的歌曲' }] } },
  )
  const songs = await service.getDailySongCategorySongs(categoryId, tagId)
  assert.deepEqual(paths, [seedPath, songsPath, savePath, songsPath])
  assert.equal(songs[0].name, '重新获取的歌曲')
})

test('每日分类歌曲报 Daily song category returned demoted songs 的条件', async t => {
  const { service, paths } = withBodies(t, noSeed, tagSaved, { code: 200, data: { demote: true } })
  await assert.rejects(service.getDailySongCategorySongs(categoryId, tagId), { name: 'Error', message: 'Daily song category returned demoted songs' })
  assert.deepEqual(paths, [seedPath, savePath, songsPath])
})
