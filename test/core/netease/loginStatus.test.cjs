const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')
const load = require('../../helpers/load-ts-module.cjs')
const zh = require('../../../src/lang/zh-cn.json')

const status = { isLoggedIn: true, profile: { userId: 1, nickname: 'Saved' } }
const deferred = () => {
  let complete
  const promise = new Promise(resolve => { complete = resolve })
  return { promise, resolve: complete }
}
const empty = { isLoggedIn: false, profile: null }
const account = { cookie: 'MUSIC_U=private', status, updatedAt: 1 }
global.i18n = { t: key => zh[key] }

test('简繁中文语言文件用汉字保存登录重试提示', () => {
  const { readFileSync } = require('node:fs')
  for (const [locale, expected] of [['zh-cn', '登录状态确认失败，请重试'], ['zh-tw', '登入狀態確認失敗，請重試']]) {
    const json = readFileSync(require.resolve(`../../../src/lang/${locale}.json`), 'utf8')
    assert.equal(json.match(/"netease_login_status_retry"\s*:\s*"([^"]*)"/)?.[1], expected, locale)
  }
})

for (const [name, statusCode, body, code, isObject] of [
  ['风控 code', 200, { code: -462, profile: status.profile }, '-462', true],
  ['字符串响应', 200, 'private', 'unknown', false],
  ['请求抛错', undefined, undefined, 'unknown', false],
  ['HTTP 服务器错误', 503, {}, 'unknown', true],
  ['数组响应', 200, [], 'unknown', false],
  ['非普通对象', 200, new Date(), 'unknown', false],
  ['异常 profile', 200, { code: 200, profile: {} }, '200', true],
  ['异常 code', 200, { code: 'private' }, 'invalid', true],
]) {
  test(name + '产生临时错误，仅记录脱敏诊断', async() => {
    const persisted = { value: account }
    const warnings = []
    const service = neteaseModule(async() => {
      if (statusCode == null) throw new Error('private')
      return { statusCode, body, headers: { 'set-cookie': 'token=private' } }
    }, persisted, (...args) => warnings.push(args.join(' ')))
    await assert.rejects(service.refreshLoginStatus(account.cookie), { kind: 'transient' })
    assert.equal(persisted.value, account)
    assert.equal(warnings.length, 1)
    assert.ok(warnings[0].includes('status=' + (statusCode ?? 'unknown')))
    assert.ok(warnings[0].includes('code=' + code))
    assert.ok(warnings[0].includes('bodyIsObject=' + isObject))
    assert.doesNotMatch(warnings[0], /private|token|MUSIC_U/)
  })
}

for (const body of [{ code: 200, profile: null }, {}]) {
  test('明确未登录时合并 cookie 并保存 ' + JSON.stringify(body), async() => {
    const persisted = { value: account }
    const service = neteaseModule(async() => ({ statusCode: 200, body, headers: { 'set-cookie': 'new=value' } }), persisted)
    assert.deepEqual(await service.refreshLoginStatus(account.cookie), empty)
    assert.deepEqual(persisted.value.status, empty)
    assert.match(persisted.value.cookie, /MUSIC_U=private/)
    assert.match(persisted.value.cookie, /new=value/)
    assert.ok(persisted.value.updatedAt > 1)
  })
}

test('确认 profile 后持久化登录状态', async() => {
  const persisted = { value: null }
  const service = neteaseModule(async() => ({ statusCode: 200, body: { code: 200, data: { profile: status.profile } } }), persisted)
  const confirmed = await service.refreshLoginStatus(account.cookie)
  assert.equal(confirmed.isLoggedIn, true)
  assert.equal(confirmed.profile.userId, 1)
  assert.deepEqual(persisted.value.status, confirmed)
})

test('刷新登录状态只合并响应头，移除过期和空值的凭据', async() => {
  const persisted = { value: account }
  const service = neteaseModule(async() => ({
    statusCode: 200,
    body: { code: 200, cookie: 'ignored=fixture' },
    headers: { 'Set-Cookie': ['old=expired; Max-Age=0', 'cleared=; Path=/', 'added=fresh'] },
  }), persisted)
  await service.refreshLoginStatus('keep=fixture; old=fixture; cleared=fixture')
  assert.ok(persisted.value.cookie === 'keep=fixture; added=fresh')
  await neteaseModule(async() => ({ statusCode: 200, body: { code: 200, cookie: 'ignored=fixture' } }), persisted)
    .refreshLoginStatus(persisted.value.cookie)
  assert.ok(persisted.value.cookie === 'keep=fixture; added=fresh')
})

test('扫码请求不传 cookie，803 后用规范化的 cookie 确认并保存账号', async() => {
  const joined = 'NMTID=n1; Max-Age=315360000; Path=/, MUSIC_U=00SECRET; Path=/; HTTPOnly, __csrf=abc; Path=/'
  const expectedCookie = 'NMTID=n1; MUSIC_U=00SECRET; __csrf=abc'
  const persisted = { value: null }
  const requests = []
  const service = neteaseModule(async(url, options) => {
    const path = new URL(url).pathname
    requests.push({ path, options })
    if (path.endsWith('/unikey')) return { body: { code: 200, unikey: 'key' } }
    if (path.endsWith('/client/login')) return { body: { code: 803 }, headers: { 'set-cookie': joined } }
    return { statusCode: 200, body: { code: 200, profile: status.profile } }
  }, persisted)
  const { key } = await service.createLoginQr()
  const result = await service.checkLoginQr(key)
  assert.deepEqual(requests.map(({ path }) => path), ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login', '/weapi/w/nuser/account/get'])
  assert.ok(requests[0].options.headers.Cookie === '')
  assert.ok(requests[1].options.headers.Cookie === '')
  assert.ok(requests[2].options.headers.Cookie === expectedCookie)
  assert.equal(result.isLoggedIn, true)
  assert.equal(persisted.value.cookie, expectedCookie)
})

test('歌单和每日推荐的 weapi 与 api 请求都传入已存 cookie', async() => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, hasStoredCookie: options.headers.Cookie === account.cookie })
    return { body: { code: 200, playlist: [] } }
  }, { value: account })
  await service.getUserPlaylists()
  await service.getDailySongCategorySongs('1', '2')
  assert.ok(requests.some(({ path }) => path == '/weapi/user/playlist'))
  assert.ok(requests.some(({ path }) => path == '/api/pc/daily/rcmd/block'))
  for (const { path, hasStoredCookie } of requests) assert.ok(hasStoredCookie, path)
})

test.describe('每个请求都带着已保存的 cookie', () => {
  const stored = { ...account, cookie: 'MUSIC_U=fixture%2Bcookie; Path=/; HttpOnly, __csrf=fixturecsrf' }
  const normalized = 'MUSIC_U=fixture%2Bcookie; __csrf=fixturecsrf'
  const seedPath = '/api/pc/daily/rcmd/block'
  const categorySongs = '/weapi/homepage/category/daily/song/list'
  const playlist = '/weapi/v3/playlist/detail'
  const category = { categoryId: '10', tagId: '20', songId: '30' }
  const song = { id: 'wy_123' }
  // 每个步骤都必须实际到达。部分首页请求会吞掉错误，统一在导出函数返回后断言。
  const cases = [
    ['getAccountStatus', [], [['/weapi/w/nuser/account/get', { profile: status.profile }]]],
    ['logout', [], [['/weapi/logout']]],
    ['getUserPlaylists', [], [['/weapi/user/playlist', { playlist: [] }]]],
    ['getHomeRecommendation', [{ sections: ['styleSongs'] }], [
      ['/eapi/batch'], ['/eapi/batch'], ['/weapi/homepage/block/page'],
    ]],
    ['getRecommendSongs', [], [['/weapi/v3/discovery/recommend/songs']]],
    ['getPrivateFm', [], [['/weapi/v1/radio/get']], '默认模式'],
    ['getPrivateFm', [{ mode: 'FOCUS' }], [['/weapi/v1/radio/get']], '指定模式'],
    ['getDailySongCategories', [], [['/weapi/homepage/daily/song/config/get']]],
    ['getDailySongCategorySongs', ['10', '20'], [
      [seedPath], ['/weapi/homepage/daily/song/tag/save'], [categorySongs],
    ], '无种子'],
    ['getDailySongCategorySongs', ['10', '20'], [[seedPath, { data: category }], [categorySongs]], '有种子'],
    ['getRecommendPlaylists', [], [
      ['/weapi/personalized/playlist'],
      ['/weapi/v1/discovery/recommend/resource', { recommend: [{ id: '3136952023' }] }],
      [playlist],
    ]],
    ['getNewSongs', [], [['/weapi/personalized/newsong']]],
    ['getCharts', [], [['/weapi/toplist/detail']]],
    ['getPlaylistTrackIds', ['10'], [[playlist]]],
    ['getPlaylistDetail', ['10'], [[playlist, { playlist: { trackIds: [{ id: 123 }] } }], ['/weapi/v3/song/detail']]],
    ['likeMusic', [song], [['/weapi/radio/like']]],
    ['removeFromPlaylist', ['10', ['123']], [
      ['/weapi/playlist/manipulate/tracks', { code: 512 }], ['/weapi/playlist/manipulate/tracks'],
    ]],
    ['trashPrivateFmMusic', [{ musicInfo: song, time: 37 }], [['/weapi/radio/trash/add']]],
  ]

  for (const [method, args, steps, branch = ''] of cases) {
    test(`${method}${branch}：每次请求均传入规范化后的已存凭据`, async() => {
      const requests = []
      const service = neteaseModule(async(url, options) => {
        const [, body] = steps[requests.length] ?? []
        requests.push([new URL(url).pathname, options.headers.Cookie === normalized])
        return { statusCode: 200, body: { code: 200, ...body } }
      }, { value: stored })
      await service[method](...args)
      assert.deepEqual(requests, steps.map(([path]) => [path, true]))
    })
  }

  test('createLoginQr 和 checkLoginQr：已有登录时仍传空串', async() => {
    const requests = []
    const service = neteaseModule(async(url, options) => {
      requests.push([new URL(url).pathname, options.headers.Cookie === ''])
      return { statusCode: 200, body: requests.length === 1 ? { unikey: 'fixture-key' } : { code: 801 } }
    }, { value: stored })
    const { key } = await service.createLoginQr()
    await service.checkLoginQr(key)
    assert.deepEqual(requests, [['/eapi/login/qrcode/unikey', true], ['/eapi/login/qrcode/client/login', true]])
  })
})

test('旧格式 cookie 在读时修复，首次账号确认直接使用修复后的值', async() => {
  const legacy = 'MUSIC_R_T=111; HTTPOnly, MUSIC_U=00SECRET; HTTPOnly, __csrf=abc'
  const expectedCookie = 'MUSIC_R_T=111; MUSIC_U=00SECRET; __csrf=abc'
  const persisted = { value: { ...account, cookie: legacy } }
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push([new URL(url).pathname, options.headers.Cookie === expectedCookie])
    return { statusCode: 200, body: { code: 200, profile: status.profile } }
  }, persisted)
  assert.equal((await service.getAccountData()).cookie, expectedCookie)
  assert.equal(persisted.value.cookie, legacy)
  await service.getAccountStatus()
  assert.deepEqual(requests, [['/weapi/w/nuser/account/get', true]])
})

test('登出使用规范化后的旧 cookie，请求失败仍清空账号', async() => {
  const persisted = { value: { ...account, cookie: 'MUSIC_R_T=111; HTTPOnly, MUSIC_U=00SECRET; HTTPOnly, __csrf=abc' } }
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, normalized: options.headers.Cookie === 'MUSIC_R_T=111; MUSIC_U=00SECRET; __csrf=abc' })
    throw new Error('offline')
  }, persisted)
  await service.logout()
  assert.deepEqual(requests, [{ path: '/weapi/logout', normalized: true }])
  assert.deepEqual(persisted.value, { cookie: '', status: empty, updatedAt: 0 })
})

test('登出时旧 cookie 仅含属性则跳过请求并清空账号', async() => {
  const persisted = { value: { ...account, cookie: 'Path=/; HTTPOnly' } }
  const requests = []
  const service = neteaseModule(async url => {
    requests.push(url)
    return { body: { code: 200 } }
  }, persisted)
  await service.logout()
  assert.deepEqual(requests, [])
  assert.deepEqual(persisted.value, { cookie: '', status: empty, updatedAt: 0 })
})

test('扫码 803 只有正文提供凭据时提示重试并跳过账号确认', async() => {
  const requests = []
  const service = neteaseModule(async url => {
    requests.push(new URL(url).pathname)
    if (url.endsWith('/unikey')) return { body: { unikey: 'key' } }
    return { body: { code: 803, cookie: 'ignored=fixture' }, headers: {} }
  })
  const { key } = await service.createLoginQr()
  await assert.rejects(service.checkLoginQr(key), { kind: 'transient' })
  assert.deepEqual(requests, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login'])
})

test('扫码 803 仅返回 cookie 属性时提示重试并跳过账号确认', async() => {
  const persisted = { value: account }
  const requests = []
  const service = neteaseModule(async url => {
    requests.push(new URL(url).pathname)
    if (url.endsWith('/unikey')) return { body: { unikey: 'key' } }
    if (url.endsWith('/client/login')) return { body: { code: 803 }, headers: { 'set-cookie': 'Path=/; HTTPOnly' } }
    return { statusCode: 200, body: { code: 200, profile: status.profile } }
  }, persisted)
  const { key } = await service.createLoginQr()
  await assert.rejects(service.checkLoginQr(key), { kind: 'transient' })
  assert.deepEqual(requests, ['/eapi/login/qrcode/unikey', '/eapi/login/qrcode/client/login'])
  assert.equal(persisted.value, account)
})

test('联网临时失败时返回已存状态并保留时间戳', async() => {
  const persisted = { value: account }
  const service = neteaseModule(async() => ({ statusCode: 200, body: { code: -462 } }), persisted)
  assert.deepEqual(await service.getAccountStatus(), status)
  assert.equal(persisted.value, account)
  persisted.value = { cookie: account.cookie }
  assert.deepEqual(await service.getAccountStatus(), empty)
})

for (const cookie of ['MUSIC_U=new', '']) {
  test('扫码 803 后' + (cookie ? '确认失败' : '缺少凭据') + '时抛出可显示的重试提示', async() => {
    const persisted = { value: account }
    const service = neteaseModule(async url => {
      if (url.includes('unikey')) return { body: { code: 200, unikey: 'key' } }
      if (url.includes('client/login')) return { body: { code: 803 }, headers: { 'set-cookie': cookie } }
      return { statusCode: 200, body: { code: -462 } }
    }, persisted)
    const { key } = await service.createLoginQr()
    await assert.rejects(service.checkLoginQr(key), { message: '登录状态确认失败，请重试' })
    assert.equal(persisted.value, account)
  })
}

test('只读本地状态要求同时具有 cookie、登录标记和 profile', async() => {
  const persisted = { value: account }
  const service = neteaseModule(assert.fail, persisted)
  assert.deepEqual(await service.getSavedAccountStatus(), status)
  for (const value of [null, { cookie: account.cookie }, { ...account, cookie: '' }, { ...account, status: { ...status, isLoggedIn: false } }, { ...account, status: { ...status, profile: null } }]) {
    persisted.value = value
    assert.deepEqual(await service.getSavedAccountStatus(), empty)
  }
})

for (const changed of [false, true]) {
  test(changed ? '账号切换后丢弃迟到的确认结果' : '启动先发布已存状态，再发布联网确认结果', async() => {
    const state = load('src/store/netease/state.ts')
    const events = []
    global.state_event = { neteaseAccountStatusUpdated: next => events.push(next) }
    let generation = 0
    const request = deferred()
    const started = deferred()
    const actions = load('src/store/netease/action.ts', {
      './state': state,
      '@/core/netease': {
        getNeteaseAccountGeneration: () => generation,
        getSavedAccountStatus: async() => status,
        getAccountStatus: () => { started.resolve(); return request.promise },
      },
    })
    const init = actions.initNeteaseAccount()
    await started.promise
    assert.deepEqual(events, [status])
    if (changed) {
      generation++
      actions.setNeteaseAccountStatus({ ...status, profile: { userId: 2 } })
    }
    request.resolve(empty)
    await init
    assert.equal(events.length, 2)
    assert.deepEqual(state.default.accountStatus, changed ? { ...status, profile: { userId: 2 } } : empty)
  })
}

test('扫码期间启动的旧账号确认不能覆盖新账号', async() => {
  const persisted = { value: account }
  const started = deferred()
  const response = deferred()
  const service = neteaseModule(async(url, options) => {
    if (url.includes('unikey')) return { body: { code: 200, unikey: 'key' } }
    if (url.includes('client/login')) return { body: { code: 803 }, headers: { 'set-cookie': 'MUSIC_U=new' } }
    if (options.headers.Cookie == account.cookie) {
      started.resolve()
      return response.promise
    }
    return { statusCode: 200, body: { code: 200, profile: { userId: 2 } } }
  }, persisted)
  const { key } = await service.createLoginQr()
  const stale = service.getAccountStatus()
  await started.promise
  await service.checkLoginQr(key)
  response.resolve({ statusCode: 200, body: { code: 200, profile: null } })
  await assert.rejects(stale)
  assert.equal(persisted.value.status.profile.userId, 2)
})
