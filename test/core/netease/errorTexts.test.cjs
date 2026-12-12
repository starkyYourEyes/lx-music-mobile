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
const withBodies = (...bodies) => {
  const paths = []
  const service = neteaseModule(async url => {
    paths.push(new URL(url).pathname)
    assert.ok(paths.length <= bodies.length, '出现预期外的请求')
    return { statusCode: 200, body: bodies[paths.length - 1] }
  }, { value: account })
  return { service, paths }
}

const assertLoginRetry = async(service, promise) => {
  await assert.rejects(promise, error => {
    assert.ok(error instanceof service.TransientLoginStatusError)
    assert.equal(error.message, zh.netease_login_status_retry)
    return true
  })
}

// 假客户端抛出共享库的传输错误，由真实的 callNetease 还原原有提示。
for (const [name, kind, message] of [
  ['请求超时：httpFetch 报 Aborted 时提示"请求超时"', 'timeout', '请求超时'],
  ['连不上：报 Network request failed 时提示"无法连接到服务器"', 'network', '无法连接到服务器'],
]) {
  const rejectRequest = async() => { throw new PlatformRequestError(kind, 'transport failure') }

  test(name, async() => {
    const service = neteaseModule(rejectRequest)
    await assert.rejects(service.getNewSongs(), { message })
  })

  test(`refreshLoginStatus：收到"${message}"时提示登录重试`, async() => {
    const service = neteaseModule(rejectRequest)
    await assertLoginRetry(service, service.refreshLoginStatus(account.cookie))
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

test.describe('网易云返回错误码时显示它的文字', () => {
  for (const [method, args, fallback, before = []] of [
    ...loginRequired,
    ['createLoginQr', [], 'Failed to create login QR key'],
    ['getNewSongs', [], 'Failed to load new songs'],
    ['getCharts', [], 'Failed to load charts'],
    ['getPlaylistTrackIds', [playlistId], 'Failed to load playlist detail'],
    ['getPlaylistDetail', [playlistId], 'Failed to load playlist detail'],
    ['getMusicUrl', [{ musicInfo, quality: '128k' }], 'Failed to load WY music URL'],
  ]) {
    test(`${method}：500 没有文字时提示"${fallback}"`, async() => {
      const { service } = withBodies(...before, { code: 500 })
      await assert.rejects(service[method](...args), { message: fallback })
    })

    test(`${method}：500 带 message 时显示平台的文字`, async() => {
      const { service } = withBodies(...before, { code: 500, message: '平台的文字' })
      await assert.rejects(service[method](...args), { message: '平台的文字' })
    })
  }

  for (const [body, message] of [
    [{ code: 500 }, 'Failed to load song details'],
    [{ code: 500, message: '平台的文字' }, '平台的文字'],
  ]) {
    test(`getPlaylistDetail：歌曲详情返回 500 时提示"${message}"`, async() => {
      const { service, paths } = withBodies({ code: 200, playlist: { trackIds: [{ id: '0' }] } }, body)
      await assert.rejects(service.getPlaylistDetail(playlistId), { message })
      assert.deepEqual(paths, ['/weapi/v3/playlist/detail', '/weapi/v3/song/detail'])
    })
  }
})

test('文字依次取 message、msg、data.message、data.msg', async() => {
  const data = { message: '第三', msg: '第四' }
  const { service } = withBodies(
    { code: 500, message: '第一', msg: '第二', data },
    { code: 500, msg: '第二', data },
    { code: 500, data },
    { code: 500, data: { msg: '第四' } },
  )
  for (const message of ['第一', '第二', '第三', '第四']) {
    await assert.rejects(service.getCharts(), { message })
  }
})

test('没有 code 的响应不算错', async() => {
  const { service } = withBodies(
    { result: [{ song: { id: 'fixture-song', name: '测试新歌' } }] },
    { list: [{ id: 'fixture-chart', name: '测试榜单' }] },
  )
  assert.equal((await service.getNewSongs())[0].name, '测试新歌')
  assert.equal((await service.getCharts())[0].name, '测试榜单')
})

test('从歌单移除：没有 code 的响应算失败', async() => {
  const { service } = withBodies({})
  await assert.rejects(service.removeFromPlaylist(playlistId, ['fixture-song']), { message: 'Failed to remove songs from playlist' })
})

test('从歌单移除：512 时用重复两遍的 id 再发一次', async() => {
  const sent = []
  const service = neteaseModule(async(url, options) => {
    sent.push(JSON.parse(options.form.trackIds))
    return { statusCode: 200, body: sent.length == 1 ? { code: 512 } : { code: 500, message: '重试失败' } }
  }, { value: account })
  const ids = ['fixture-a', 'fixture-b']
  await assert.rejects(service.removeFromPlaylist(playlistId, ids), { message: '重试失败' })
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
      await assert.rejects(service[method](...args), { message })
      assert.equal(requests, 0)
    })
  }
})

test.describe('用户歌单的四句中文提示', () => {
  test('getUserPlaylists：后续页返回错误码时提示读取失败', async() => {
    const { service } = withBodies(
      { code: 200, playlist: [{ id: playlistId }], more: true },
      { code: 500 },
    )
    await assert.rejects(service.getUserPlaylists(), { message: '网易云歌单读取失败' })
  })

  test('getUserPlaylists：playlist 不是数组时提示响应无效', async() => {
    const { service } = withBodies({ code: 200, playlist: {} })
    await assert.rejects(service.getUserPlaylists(), { message: '网易云歌单响应无效' })
  })

  test('getUserPlaylists：歌单没有 id 时提示缺少标识', async() => {
    const { service } = withBodies({ code: 200, playlist: [{ name: '测试歌单' }] })
    await assert.rejects(service.getUserPlaylists(), { message: '网易云歌单缺少标识' })
  })

  test('getUserPlaylists：请求期间切换账号时提示账号已改变', async() => {
    const service = neteaseModule(async() => {
      service.cancelLoginQr()
      return { statusCode: 200, body: { code: 200, playlist: [] } }
    }, { value: account })
    await assert.rejects(service.getUserPlaylists(), { message: '账号已改变' })
  })
})

test('getUserPlaylists：还有下一页但没有新标识时提示分页未完整返回', async() => {
  const page = { code: 200, playlist: [{ id: playlistId }], more: true }
  const { service } = withBodies(page, page)
  await assert.rejects(service.getUserPlaylists(), { message: '网易云歌单分页未完整返回，已保留上次内容' })
})

test('getUserPlaylists：连续 1000 页仍有下一页时提示分页超过上限', async() => {
  let pages = 0
  const service = neteaseModule(async() => {
    pages++
    assert.ok(pages <= 1000, '超过分页上限后仍在请求')
    return { statusCode: 200, body: { code: 200, playlist: [{ id: `fixture-page-${pages}` }], more: true } }
  }, { value: account })
  await assert.rejects(service.getUserPlaylists(), { message: '网易云歌单分页超过上限' })
  assert.equal(pages, 1000)
})

const qrKey = { code: 200, unikey: 'fixture-key' }
test.describe('登录状态确认失败的提示', () => {
  for (const [scenario, body, pollMessage] of [
    ['500 没有文字', { code: 500 }, ''],
    ['500 带平台文字', { code: 500, message: '平台的文字' }, '平台的文字'],
  ]) {
    test(`refreshLoginStatus：${scenario}时提示登录重试`, async() => {
      const { service, paths } = withBodies(body)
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

    test(`checkLoginQr：轮询返回 ${scenario}时返回状态和文字`, async() => {
      const { service } = withBodies(qrKey, body)
      const { key } = await service.createLoginQr()
      const result = await service.checkLoginQr(key)
      assert.equal(result.code, 500)
      assert.equal(result.message, pollMessage)
      assert.equal(result.isLoggedIn, false)
    })

    test(`checkLoginQr：803 后确认账号返回 ${scenario}时提示登录重试`, async() => {
      const { service, paths } = withBodies(qrKey, { code: 803, cookie: account.cookie }, body)
      const { key } = await service.createLoginQr()
      await assertLoginRetry(service, service.checkLoginQr(key))
      assert.deepEqual(paths, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login', '/weapi/w/nuser/account/get'])
    })
  }
})

test.describe('登录已取消', () => {
  test('createLoginQr：请求二维码期间取消', async() => {
    const { service } = withBodies(qrKey)
    const pending = service.createLoginQr()
    service.cancelLoginQr()
    await assert.rejects(pending, { message: '登录已取消' })
  })

  test('checkLoginQr：取消后再查询原二维码', async() => {
    const { service } = withBodies(qrKey)
    const { key } = await service.createLoginQr()
    service.cancelLoginQr()
    await assert.rejects(service.checkLoginQr(key), { message: '登录已取消' })
  })

  test('checkLoginQr：轮询期间取消', async() => {
    const { service } = withBodies(qrKey, { code: 801 })
    const { key } = await service.createLoginQr()
    const pending = service.checkLoginQr(key)
    service.cancelLoginQr()
    await assert.rejects(pending, { message: '登录已取消' })
  })
})

test('getAccountStatus：读取本地账号期间切换账号', async() => {
  const { service } = withBodies()
  const pending = service.getAccountStatus()
  service.cancelLoginQr()
  await assert.rejects(pending, { message: '账号已改变' })
})

test('saveAccountData：账号改变后取消旧账号的写入', async() => {
  const { service } = withBodies()
  const previous = service.getNeteaseAccountGeneration()
  service.cancelLoginQr()
  await assert.rejects(service.saveAccountData(null, previous), { message: '账号请求已取消' })
})

test('每日分类：被降级时退回保存标签再取', async() => {
  const { service, paths } = withBodies(
    seed,
    { code: 200, data: { demote: true } },
    tagSaved,
    { code: 200, data: { dailySongs: [{ id: 'fixture-song', name: '重新获取的歌曲' }] } },
  )
  const songs = await service.getDailySongCategorySongs(categoryId, tagId)
  assert.deepEqual(paths, [seedPath, songsPath, savePath, songsPath])
  assert.equal(songs[0].name, '重新获取的歌曲')
})

test('每日分类歌曲报 Daily song category returned demoted songs 的条件', async() => {
  const { service, paths } = withBodies(noSeed, tagSaved, { code: 200, data: { demote: true } })
  await assert.rejects(service.getDailySongCategorySongs(categoryId, tagId), { message: 'Daily song category returned demoted songs' })
  assert.deepEqual(paths, [seedPath, savePath, songsPath])
})
