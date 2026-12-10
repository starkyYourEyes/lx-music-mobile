const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')
const load = require('../../helpers/load-ts-module.cjs')
const zh = require('../../../src/lang/zh-cn.json')

const status = { isLoggedIn: true, profile: { userId: 1, nickname: 'Saved' } }
const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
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
      if (url.includes('client/login')) return { body: { code: 803, cookie } }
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
    if (url.includes('client/login')) return { body: { code: 803, cookie: 'MUSIC_U=new' } }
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
