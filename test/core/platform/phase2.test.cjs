const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash, randomInt } = require('node:crypto')
const load = require('../../helpers/load-ts-module.cjs')
const { createAccountSession, collectPages, playlistIdentity } = load('src/core/platform/session.ts')
const neteaseModule = require('../../helpers/netease-module.cjs')
const deferred = () => {
  let complete
  const promise = new Promise(resolve => { complete = resolve })
  return { promise, resolve: complete }
}
const makeStorage = () => {
  const values = new Map()
  return { values, read: async key => values.get(key) ?? null, write: async(key, value) => { values.set(key, value) }, remove: async key => { values.delete(key) } }
}
const account = id => ({ cookie: `token=test-only-${id}`, profile: { id, nickname: id }, updatedAt: 1 })

test('new account persists only via the injected secure store and restores after restart', async() => {
  const storage = makeStorage()
  const session = createAccountSession('qq_music', storage)
  await session.initialize()
  await session.save(account('A'), session.generation())
  assert.deepEqual(Object.keys(session.status()).sort(), ['loggedIn', 'profile', 'unavailable'])
  assert.equal(JSON.stringify(session.status()).includes('token'), false)
  const restart = createAccountSession('qq_music', storage)
  await restart.initialize()
  assert.equal(restart.status().profile.id, 'A')
  await restart.logout()
  assert.equal(storage.values.size, 0)
})

test('logout during native encryption cannot resurrect a credential or a private profile', async() => {
  const storage = makeStorage()
  const gate = deferred()
  const entered = deferred()
  storage.write = async(key, value) => { entered.resolve(); await gate.promise; storage.values.set(key, value) }
  const session = createAccountSession('qq_music', storage)
  const save = session.save(account('A'), session.generation())
  await entered.promise
  const logout = session.logout()
  gate.resolve()
  await assert.rejects(save, { name: 'StaleAccountError' })
  await logout
  assert.equal(storage.values.size, 0)
  assert.equal(session.status().loggedIn, false)
})

test('cancelled account switch restores the previous credential without overwriting the next login', async() => {
  const storage = makeStorage()
  const session = createAccountSession('qq_music', storage)
  await session.save(account('A'), 0)
  const gate = deferred()
  const entered = deferred()
  let writes = 0
  storage.write = async(key, value) => {
    if (++writes == 1) { entered.resolve(); await gate.promise }
    storage.values.set(key, value)
  }
  const first = session.save(account('B'), session.invalidate())
  await entered.promise
  const second = session.save(account('C'), session.invalidate())
  gate.resolve()
  await assert.rejects(first, { name: 'StaleAccountError' })
  await second
  assert.equal(session.status().profile.id, 'C')
  assert.equal(JSON.parse(storage.values.get('qq_music')).profile.id, 'C')
})

test('unreadable encrypted credentials never fall back to a logged-in or empty-secret account', async() => {
  const session = createAccountSession('kugou', { read: async() => { throw new Error('Keystore invalidated') }, write: async() => {}, remove: async() => {} })
  await session.initialize()
  assert.deepEqual(session.status(), { loggedIn: false, profile: null, unavailable: true })
})

test('playlist pagination loads 1,207 distinct tracks while deduplicating page overlaps', async() => {
  const calls = []
  const songs = Array.from({ length: 1207 }, (_, id) => ({ id }))
  const result = await collectPages(async page => {
    calls.push(page)
    return { items: songs.slice((page - 1) * 200, page * 200 + 1), total: songs.length }
  }, item => String(item.id))
  assert.equal(result.length, 1207)
  assert.equal(calls.length, 7)
})

test('pagination rejects repeated truncated pages and late account responses', async() => {
  await assert.rejects(collectPages(async() => ({ items: ['a'], total: 2 }), item => item), /分页未完整/)
  await assert.rejects(collectPages(async() => ({ items: ['a'], total: 1 }), item => item, () => false), { name: 'StaleAccountError' })
})

test('account-managed playlist identity separates providers, owners and categories including separator characters', () => {
  const base = { provider: 'netease', accountKey: 'a:b', kind: 'created', id: '123' }
  const ids = [base, { ...base, provider: 'qq_music' }, { ...base, accountKey: 'a' }, { ...base, kind: 'collected' }].map(playlistIdentity)
  assert.equal(new Set(ids).size, ids.length)
  assert.match(ids[0], /a%3Ab/)
})

const hashes = { md5: value => createHash('md5').update(value).digest('hex'), sha256Hex: value => createHash('sha256').update(value).digest('hex'), randomInt: () => 2 }
const qqAuth = load('src/shared/platform-api/qq/auth.ts')
const qqHeaders = load('src/shared/platform-api/qq/headers.ts')
const qqRuntime = load('src/shared/platform-api/runtime.ts')
qqRuntime.configurePlatformRuntime(hashes)
const qqSign = load('src/shared/platform-api/qq/request.ts', { '../runtime': qqRuntime })
const qqSong = load('src/shared/platform-api/qq/song.ts', { '../runtime': qqRuntime, './auth': qqAuth, './headers': qqHeaders, './request': qqSign, '../utils': { formatPlayTime: String, sizeFormate: String } })
const cookie = 'uin=123; qqmusic_key=fixture'

test('Netease cancelling while QR check is pending prevents service-side credential persistence', async() => {
  const gate = deferred()
  const persisted = { value: null }
  const service = neteaseModule(async url => {
    if (url.includes('unikey')) return { body: { code: 200, unikey: 'fixture' } }
    if (url.includes('client/login')) return gate.promise
    return { body: { code: 200, profile: { userId: 12, nickname: 'Fixture' } } }
  }, persisted)
  await service.createLoginQr()
  const check = service.checkLoginQr('fixture')
  service.cancelLoginQr()
  gate.resolve({ body: { code: 803 }, headers: { 'set-cookie': 'MUSIC_U=fixture' } })
  await assert.rejects(check, /取消/)
  assert.equal(persisted.value, null)
})

test('Netease directory pagination classifies by owner and rejects partial repeated pages', async() => {
  const persisted = { value: { cookie: 'MUSIC_U=fixture', status: { isLoggedIn: true, profile: { userId: 12, nickname: 'Fixture' } }, updatedAt: 1 } }
  const offsets = []
  const service = neteaseModule(async(url, options) => {
    offsets.push(options.form.offset)
    return { body: { code: 200, more: options.form.offset == 0, playlist: options.form.offset == 0 ? [{ id: 1, name: 'A', creator: { userId: 12 } }] : [{ id: 2, name: 'A', creator: { userId: 99 } }] } }
  }, persisted)
  const items = await service.getUserPlaylists()
  assert.deepEqual(offsets, [0, 100])
  assert.deepEqual(items.map(item => item.kind), ['created', 'collected'])
  const broken = neteaseModule(async() => ({ body: { code: 200, more: true, playlist: [{ id: 1, creator: { userId: 12 } }] } }), persisted)
  await assert.rejects(broken.getUserPlaylists(), /分页未完整/)
})

test('Netease status refresh started during logout waits for erasure instead of resurrecting the old cookie', async() => {
  const gate = deferred()
  const persisted = { value: { cookie: 'MUSIC_U=fixture', status: { isLoggedIn: true, profile: { userId: 12 } }, updatedAt: Date.now() } }
  persisted.write = async value => { await gate.promise; persisted.value = value }
  const service = neteaseModule(async() => ({ body: { code: 200 } }), persisted)
  const logout = service.logout()
  const status = service.getAccountStatus()
  gate.resolve()
  await logout
  assert.deepEqual(await status, { isLoggedIn: false, profile: null })
  assert.equal(persisted.value.cookie, '')
})

test('managed catalog preserves cached content on partial failure and isolates another account with the same list ID', async() => {
  const saved = new Map()
  let user = 'A'
  let epoch = 0
  let fail = false
  let calls = 0
  const { cachedPlatformPlaylists, refreshPlatformPlaylists } = load('src/core/platform/catalog.ts', {
    '@/utils/atomicSnapshot': { createAtomicSnapshot: key => ({ read: async() => saved.get(key), write: async value => { saved.set(key, value) } }) },
    './session': { collectPages, playlistIdentity },
    './index': {
      generation: () => epoch,
      assertGeneration: (provider, expected) => { if (expected != epoch) throw new Error('stale') },
      platformAccountId: async() => user,
      getPlatformPlaylists: async(provider, kind) => {
        calls++
        if (fail) throw new Error('second page failed')
        return [{ provider, accountKey: user, kind, id: 'same-id', sourceListId: 'same-id', name: user }]
      },
    },
  })
  await Promise.all([refreshPlatformPlaylists('netease', 'created'), refreshPlatformPlaylists('netease', 'created')])
  assert.equal(calls, 1)
  fail = true
  await assert.rejects(refreshPlatformPlaylists('netease', 'created'), /second page failed/)
  assert.equal((await cachedPlatformPlaylists('netease', 'created'))[0].name, 'A')
  user = 'B'
  epoch++
  assert.deepEqual(await cachedPlatformPlaylists('netease', 'created'), [])
  fail = false
  await refreshPlatformPlaylists('netease', 'created')
  assert.equal((await cachedPlatformPlaylists('netease', 'created'))[0].name, 'B')
  user = 'A'
  epoch++
  assert.equal((await cachedPlatformPlaylists('netease', 'created'))[0].name, 'A')
})

test('liked cache: null until fetched, patched in place, kept per account', async() => {
  const saved = new Map()
  let user = 'A'
  let epoch = 0
  const catalog = load('src/core/platform/catalog.ts', {
    '@/utils/atomicSnapshot': { createAtomicSnapshot: key => ({ read: async() => saved.get(key), write: async value => { saved.set(key, value) } }) },
    './session': { collectPages, playlistIdentity },
    './index': {
      generation: () => epoch,
      assertGeneration: (provider, expected) => { if (expected != epoch) throw new Error('stale') },
      platformAccountId: async() => user,
    },
  })
  const changes = []
  catalog.subscribeLikedSongs(provider => changes.push(provider))
  assert.equal(await catalog.cachedLikedSongs('qq_music'), null)
  await catalog.patchLikedSongs('qq_music', list => [{ id: 'never' }, ...list])
  assert.equal(await catalog.cachedLikedSongs('qq_music'), null)
  assert.deepEqual(changes, [])
  let fetches = 0
  const fetch = async() => { fetches++; return [{ id: user + '1' }] }
  await Promise.all([catalog.refreshLikedSongs('qq_music', fetch), catalog.refreshLikedSongs('qq_music', fetch)])
  assert.equal(fetches, 1)
  assert.deepEqual(changes, ['qq_music'])
  await catalog.patchLikedSongs('qq_music', list => [{ id: 'new' }, ...list])
  assert.deepEqual(await catalog.cachedLikedSongs('qq_music'), [{ id: 'new' }, { id: 'A1' }])
  assert.deepEqual(changes, ['qq_music', 'qq_music'])
  await catalog.patchLikedSongs('qq_music', list => list)
  assert.deepEqual(changes, ['qq_music', 'qq_music'])
  user = 'B'
  epoch++
  assert.equal(await catalog.cachedLikedSongs('qq_music'), null)
  user = 'A'
  epoch++
  assert.deepEqual((await catalog.cachedLikedSongs('qq_music')).map(item => item.id), ['new', 'A1'])
})

test('Netease pending preview cannot replace a newly started QQ continuous queue', async() => {
  const gate = deferred()
  const state = { isPrivateFmActive: false, privateFmMode: 'DEFAULT', privateFmList: [], isLoadingPrivateFm: false }
  const writes = []
  global.state_event = { privateFmUpdated: () => {} }
  const radio = load('src/store/privateFm/action.ts', {
    '@/core/netease': { getPrivateFm: async() => gate.promise, getNeteaseAccountGeneration: () => 0 },
    '@/core/list': { setTempList: async(id, songs) => { writes.push(songs) } },
    '@/core/player/player': { playList: async() => {} },
    './state': state,
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    './helpers': { appendUniqueMusicInfos: (a, b) => [...a, ...b], getMusicIdentity: item => item.id },
  })
  const preview = radio.preparePrivateFmQueue()
  const songs = [{ id: 'QQ-1', source: 'tx' }]
  await radio.enterPlatformRadio({ provider: 'qq_music', current: () => true, load: async() => [] }, songs)
  gate.resolve([{ id: 'WY-1', source: 'wy' }])
  await preview
  assert.equal(state.privateFmList[0].id, 'QQ-1')
  assert.equal(writes.length, 1)
})

test('late QQ continuous recommendations cannot append after leaving that account', async() => {
  const gate = deferred()
  const state = { isPrivateFmActive: false, privateFmMode: 'DEFAULT', privateFmList: [], isLoadingPrivateFm: false }
  const writes = []
  global.state_event = { privateFmUpdated: () => {} }
  const radio = load('src/store/privateFm/action.ts', {
    '@/core/netease': {},
    '@/core/list': { setTempList: async(id, songs) => { writes.push(songs) } },
    '@/core/player/player': { playList: async() => {} },
    './state': state,
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    './helpers': { appendUniqueMusicInfos: (a, b) => [...a, ...b], getMusicIdentity: item => item.id },
  })
  const first = { id: 'QQ-1', source: 'tx' }
  await radio.enterPlatformRadio({ provider: 'qq_music', current: () => true, load: async() => gate.promise }, [first])
  const append = radio.ensurePrivateFmNextSongs(first)
  radio.exitPlatformRadio('qq_music')
  gate.resolve([{ id: 'QQ-old-response', source: 'tx' }])
  await append
  assert.equal(writes.length, 1)
  assert.equal(state.isPrivateFmActive, false)
})

const kgRuntime = { getPlatformRuntime: () => ({ ...hashes, randomInt }) }
const kgDevice = load('src/shared/platform-api/kugou/device.ts', { '../runtime': kgRuntime })
const platformEncoding = load('src/shared/platform-api/crypto/encoding.ts')
const kgSign = load('src/shared/platform-api/kugou/sign.ts', {
  '../runtime': kgRuntime,
  '../crypto/encoding': platformEncoding,
  '../crypto/rsa': load('src/shared/platform-api/crypto/rsa.ts', { './encoding': platformEncoding }),
})
const kgApi = load('src/shared/platform-api/kugou/api.ts', { './sign': kgSign })
const kgAccount = load('src/shared/platform-api/kugou/account.ts')
const kgRecommend = load('src/shared/platform-api/kugou/recommend.ts', { '../utils': load('src/shared/platform-api/utils.ts') })
const kgPlaylists = load('src/shared/platform-api/kugou/userPlaylists.ts', { './recommend': kgRecommend })
const loadCredentials = storage => load('src/core/platform/credentials.ts', {
  './runtime': {},
  './crypto': { randomHex: length => 'ab'.repeat(length) },
  '@/core/music/playbackSession': { playbackCoordinator: { invalidate() {} } },
  'react-native': { NativeModules: { PlatformCredentials: storage } },
  '@/shared/platform-api/kugou/device': kgDevice,
})
const loadPlatform = (storage, native, options = {}) => load('src/core/platform/index.ts', {
  './runtime': {},
  'react-native': { NativeModules: { PlatformLogin: native } },
  './session': { ...load('src/core/platform/session.ts') },
  './credentials': loadCredentials(storage),
  './http': load('src/core/platform/http.ts'),
  '@/shared/platform-api/qq/auth': qqAuth,
  '@/shared/platform-api/qq/song': { createQQMusicSongService: () => ({}) },
  '@/shared/platform-api/qq/dailyRecommend': { createQQMusicDailyRecommendService: () => ({}) },
  '@/shared/platform-api/qq/homeRecommend': { createQQMusicHomeRecommendService: () => ({}) },
  '@/shared/platform-api/qq/playlistDetail': { createQQMusicPlaylistDetailService: () => ({}) },
  '@/shared/platform-api/qq/userPlaylists': { createQQMusicUserPlaylistService: () => ({ getUserPlaylists: async() => [] }) },
  '@/shared/platform-api/qq/feedback': { createQQMusicFeedbackService: () => ({}) },
  '@/shared/platform-api/qq/likedSongs': { createQQMusicLikedSongService: () => ({}) },
  '@/shared/platform-api/qq/credential': { createQQMusicCredentialService: () => ({ getRefreshDueAt: () => null, refresh: options.refresh ?? (async cookie => cookie) }) },
  '@/shared/platform-api/kugou/api': kgApi,
  '@/shared/platform-api/kugou/account': kgAccount,
  '@/shared/platform-api/kugou/recommend': kgRecommend,
  '@/shared/platform-api/kugou/userPlaylists': kgPlaylists,
  '@/core/netease': {},
  '@/store/netease/action': {},
  '@/utils/musicSdk': {},
  '@/core/netease/helpers': { createLoginQrImage: () => 'qr-image' },
  '@/utils': {},
})

test('已保存的设备标识原样用于请求', async t => {
  const storage = makeStorage()
  const device = { KUGOU_API_GUID: 'abcdef', KUGOU_API_MID: '12345678901234567890', KUGOU_API_DEV: 'ABCDEF', KUGOU_API_WEBGL: '42' }
  storage.values.set('device', JSON.stringify(device))
  storage.values.set('kugou', JSON.stringify({ ...account('7'), cookie: 'userid=7;token=fixture' }))
  const write = t.mock.method(storage, 'write')
  const request = t.mock.method(global, 'fetch', async() => Response.json({ data: { qrcode: 'fixture+qr', status: 1 } }))
  const platform = loadPlatform(storage)
  const qr = await platform.createKugouLoginQr()
  assert.ok(qr.url.endsWith('qrcode=fixture%2Bqr'))
  assert.equal(await platform.checkKugouLoginQr(), 'waiting')
  await platform.getPlatformRecommendation('kugou', 'daily')
  assert.equal(request.mock.callCount(), 3)
  for (const { arguments: [url, options] } of request.mock.calls) {
    assert.equal(new URL(url).searchParams.get('mid'), device.KUGOU_API_MID)
    assert.equal(options.headers.get('mid'), device.KUGOU_API_MID)
    assert.equal(options.headers.get('Content-Type'), options.body ? 'application/json' : null)
    assert.equal(options.credentials, 'omit')
  }
  assert.equal(new URL(request.mock.calls[1].arguments[0]).searchParams.get('dev'), device.KUGOU_API_DEV)
  assert.equal(JSON.parse(request.mock.calls[2].arguments[1].body).userid, '7')
  assert.equal(write.mock.callCount(), 0)
  assert.deepEqual(await loadCredentials(storage).getDeviceProfile(), device)
})

test('新设备按原字段保存，重启后仍可供网易云和酷狗复用', async() => {
  const storage = makeStorage()
  const device = await loadCredentials(storage).getDeviceProfile()
  assert.match(device.KUGOU_API_GUID, /^[a-f0-9]{32}$/)
  assert.match(device.KUGOU_API_MID, /^\d+$/)
  assert.match(device.KUGOU_API_DEV, /^[A-F0-9]{10}$/)
  assert.equal(device.KUGOU_API_WEBGL, BigInt('0xabababababababab').toString())
  assert.deepEqual(JSON.parse(storage.values.get('device')), device)
  assert.deepEqual(await loadCredentials(storage).getDeviceProfile(), device)
})

test('酷狗二维码状态只读 body.data，缺失时不回退到顶层状态', async t => {
  const platform = loadPlatform(makeStorage())
  const request = t.mock.method(global, 'fetch', async() => Response.json({ status: 1 }))
  request.mock.mockImplementationOnce(async() => Response.json({ data: { qrcode: 'fixture' } }))
  await platform.createKugouLoginQr()
  assert.equal(await platform.checkKugouLoginQr(), 'expired')
  assert.equal(request.mock.callCount(), 2)
})

const mockKugouQrLogin = (t, responses) => {
  const auth = { status: 4, userid: 7, token: 'fixture' }
  t.mock.method(global, 'fetch', async url => {
    switch (new URL(url).pathname) {
      case '/v2/qrcode': return Response.json({ data: { qrcode: 'fixture' } })
      case '/v2/get_userinfo_qrcode': return Response.json({ data: auth })
      case '/v3/get_my_info': return responses.shift()
      default: throw new Error('unexpected request')
    }
  })
}

test('酷狗扫码拒绝资料请求失败或账号不符，资料缺少账号时使用扫码账号', async t => {
  const storage = makeStorage()
  const platform = loadPlatform(storage)
  const profile = { status: 1, error_code: 0, data: { nickname: 'fixture-name', k_nickname: 'k', pic: 'portrait', gender: 1, vip_type: 0 } }
  mockKugouQrLogin(t, [
    Response.json({ status: 0, data: { nickname: 'n' } }),
    Response.json({ status: 1, data: { userid: 8, nickname: 'n' } }),
    Response.json(profile, { status: 403 }),
    Response.json(profile, { headers: { 'Set-Cookie': 'extra=ignored' } }),
  ])
  await platform.createKugouLoginQr()
  for (let i = 0; i < 2; i++) {
    await assert.rejects(platform.checkKugouLoginQr(), /酷狗账号校验失败/)
    assert.equal(storage.values.has('kugou'), false)
  }
  await assert.rejects(platform.checkKugouLoginQr(), { message: '酷狗请求失败（HTTP 403）' })
  assert.equal(storage.values.has('kugou'), false)
  assert.equal(await platform.checkKugouLoginQr(), 'success')
  const saved = JSON.parse(storage.values.get('kugou'))
  assert.equal(saved.cookie, 'userid=7;token=fixture')
  assert.deepEqual(saved.profile, { id: '7', nickname: 'fixture-name', avatarUrl: 'portrait' })
})

test('酷狗扫码接受账号匹配的 userInfo 和空资料，缺少昵称时使用扫码账号', async t => {
  mockKugouQrLogin(t, [
    Response.json({ status: 1, data: { userInfo: { userid: 7, pic: 'portrait' } } }),
    Response.json({ status: 1, data: {} }),
  ])
  for (const avatarUrl of ['portrait', '']) {
    const storage = makeStorage()
    const platform = loadPlatform(storage)
    await platform.createKugouLoginQr()
    assert.equal(await platform.checkKugouLoginQr(), 'success')
    assert.deepEqual(JSON.parse(storage.values.get('kugou')).profile, { id: '7', nickname: '7', avatarUrl })
  }
})

const loadLoggedInKugou = async() => {
  const storage = makeStorage()
  storage.values.set('kugou', JSON.stringify({ ...account('7'), cookie: 'userid=7;token=fixture' }))
  const platform = loadPlatform(storage)
  await platform.initPlatformAccount('kugou')
  return { platform, storage }
}

test('酷狗私有推荐返回 HTTP 401：报"酷狗请求失败（HTTP 401）"，不退出登录', async t => {
  const { platform, storage } = await loadLoggedInKugou()
  t.mock.method(global, 'fetch', async() => Response.json({ error_code: 1001 }, { status: 401 }))
  await assert.rejects(platform.getPlatformRecommendation('kugou', 'daily'), { name: 'Error', message: '酷狗请求失败（HTTP 401）' })
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, true)
  assert.equal(storage.values.has('kugou'), true)
})

test('酷狗公开推荐与用户歌单并发失败时分别报告 401、403 并保留账号', async t => {
  const { platform, storage } = await loadLoggedInKugou()
  const request = t.mock.method(global, 'fetch', async url => new Response('denied', {
    status: new URL(url).pathname == '/ocean/v6/rank/list' ? 401 : 403,
  }))
  await Promise.all([
    assert.rejects(platform.getPlatformRecommendation('kugou', 'rank'), { message: '酷狗请求失败（HTTP 401）' }),
    assert.rejects(platform.getPlatformPlaylists('kugou', 'created'), { message: '酷狗请求失败（HTTP 403）' }),
  ])
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, true)
  assert.equal(request.mock.callCount(), 2)
  assert.equal(storage.values.has('kugou'), true)
})

const kgPlaylistUrl = 'https://www.kugou.com/songlist/?global_collection_id=42'
test('登录状态下打开公共歌单返回 HTTP 403：报"酷狗请求失败（HTTP 403）"，不退出登录', async t => {
  const { platform, storage } = await loadLoggedInKugou()
  t.mock.method(global, 'fetch', async() => new Response('denied', { status: 403 }))
  await assert.rejects(platform.getPlatformPlaylistPage('kugou', kgPlaylistUrl, 1), { name: 'Error', message: '酷狗请求失败（HTTP 403）' })
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, true)
  assert.equal(storage.values.has('kugou'), true)
})

test('酷狗榜单和歌单详情的 401 都保留账号', async t => {
  const { platform, storage } = await loadLoggedInKugou()
  t.mock.method(global, 'fetch', async() => new Response('denied', { status: 401 }))
  for (const id of ['rank_1', kgPlaylistUrl]) {
    await assert.rejects(platform.getPlatformPlaylistPage('kugou', id, 1), { message: '酷狗请求失败（HTTP 401）' })
  }
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, true)
  assert.equal(storage.values.has('kugou'), true)
})

test('酷狗请求网络失败：报"平台网络请求失败，请重试"', async t => {
  const { platform, storage } = await loadLoggedInKugou()
  t.mock.method(global, 'fetch', async() => { throw new Error('offline') })
  const expected = { message: '平台网络请求失败，请重试' }
  await assert.rejects(platform.createKugouLoginQr(), expected)
  await assert.rejects(platform.getPlatformRecommendation('kugou', 'daily'), expected)
  await assert.rejects(platform.getPlatformPlaylists('kugou', 'created'), expected)
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, true)
  assert.equal(storage.values.has('kugou'), true)
})

test('酷狗客户端读取设备标识时抛出的错误原样返回', async t => {
  const storage = makeStorage()
  const failure = new Error('device unavailable')
  storage.read = async key => {
    if (key == 'device') throw failure
    return null
  }
  const request = t.mock.method(global, 'fetch', async() => Response.json({}))
  await assert.rejects(loadPlatform(storage).createKugouLoginQr(), error => error === failure)
  assert.equal(request.mock.callCount(), 0)
})

test('响应正文里的登录失效码仍然触发退出登录', async t => {
  const request = t.mock.method(global, 'fetch', async() => Response.json({ error_code: 1001 }))
  for (const loadPrivate of [
    platform => platform.getPlatformRecommendation('kugou', 'daily'),
    platform => platform.getPlatformPlaylists('kugou', 'created'),
  ]) {
    const { platform, storage } = await loadLoggedInKugou()
    await assert.rejects(loadPrivate(platform), { message: '平台登录已失效，请重新登录' })
    assert.equal(platform.getPlatformStatus('kugou').loggedIn, false)
    assert.equal(storage.values.has('kugou'), false)
  }
  assert.equal(request.mock.callCount(), 2)
})

test('一次调用里先有请求失败、之后出现登录失效：以登录失效为准', async t => {
  const request = t.mock.method(global, 'fetch', async() => Response.json({ error_code: 1001 }))
  request.mock.mockImplementationOnce(async() => new Response('unavailable', { status: 503 }))
  const createService = kgRecommend.createKugouRecommendationService
  t.mock.method(kgRecommend, 'createKugouRecommendationService', options => ({
    getDailyRecommendSongs: async() => {
      await assert.rejects(options.api.rankList(), { message: '酷狗请求失败（HTTP 503）' })
      return createService(options).getDailyRecommendSongs()
    },
  }))
  const { platform, storage } = await loadLoggedInKugou()
  await assert.rejects(platform.getPlatformRecommendation('kugou', 'daily'), { message: '平台登录已失效，请重新登录' })
  assert.equal(request.mock.callCount(), 2)
  assert.equal(platform.getPlatformStatus('kugou').loggedIn, false)
  assert.equal(storage.values.has('kugou'), false)
})

test('酷狗歌单分页去重时保留不同的屏蔽歌曲', async t => {
  const platform = loadPlatform(makeStorage())
  t.mock.method(global, 'fetch', async() => Response.json({ status: 1, data: { songs: [{ fileid: 11, shield: 1 }, { fileid: 12, shield: 1 }] } }))
  const songs = await collectPages(async page => {
    const { list, total } = await platform.getPlatformPlaylistPage('kugou', kgPlaylistUrl, page)
    return { items: list, total }
  }, song => song.id)
  assert.equal(songs.length, 2)
})

test('closing QQ login during secure-store initialization prevents opening a late native authorization window', async() => {
  const storage = makeStorage()
  const gate = deferred()
  storage.read = async() => gate.promise
  let windows = 0
  const platform = loadPlatform(storage, { openQQ: async() => { windows++; return cookie }, cancel: async() => {} })
  const pending = platform.loginQQ()
  await platform.cancelPlatformLogin('qq_music')
  gate.resolve(null)
  await assert.rejects(pending, { name: 'StaleAccountError' })
  assert.equal(windows, 0)
  assert.equal(storage.values.size, 0)
})

test('completed QQ login survives login-component cleanup, while logout removes that credential', async() => {
  const storage = makeStorage()
  const platform = loadPlatform(storage, { openQQ: async() => cookie, cancel: async() => {} })
  await platform.loginQQ()
  const before = platform.generation('qq_music')
  await platform.cancelPlatformLogin('qq_music')
  assert.equal(platform.generation('qq_music'), before)
  assert.equal(platform.getPlatformStatus('qq_music').profile.id, '123')
  await platform.logoutPlatform('qq_music')
  assert.equal(storage.values.size, 0)
  assert.equal(platform.getPlatformStatus('qq_music').loggedIn, false)
})

test('late auth failure after account replacement cannot clear the new account', async() => {
  const storage = makeStorage()
  let nextCookie = cookie
  const platform = loadPlatform(storage, { openQQ: async() => nextCookie, cancel: async() => {} })
  await platform.loginQQ()
  const gate = deferred()
  const pending = platform.accountCall('qq_music', async() => { await gate.promise; throw new qqSong.QQMusicAuthError() })
  await platform.logoutPlatform('qq_music')
  nextCookie = 'uin=456; qqmusic_key=fixture-second'
  await platform.loginQQ()
  gate.resolve()
  await assert.rejects(pending, { name: 'StaleAccountError' })
  assert.equal(platform.getPlatformStatus('qq_music').profile.id, '456')
})

test('platform fetch forwards only explicit headers and omits native credentials', async t => {
  const { platformFetch } = load('src/core/platform/http.ts')
  const request = t.mock.method(global, 'fetch', async() => ({ ok: true }))
  await platformFetch('https://u.y.qq.com/cgi-bin/musicu.fcg', { headers: { Cookie: cookie } })
  const [, captured] = request.mock.calls[0].arguments
  assert.equal(captured.credentials, 'omit')
  assert.ok(captured.headers.get('Cookie') === cookie)
  assert.deepEqual([...captured.headers.keys()], ['cookie'])
})

test('QQ daily recommendations send the shared headers through platform fetch', async t => {
  const { platformFetch } = load('src/core/platform/http.ts')
  const { createQQMusicDailyRecommendService } = load('src/shared/platform-api/qq/dailyRecommend.ts', {
    '../runtime': qqRuntime,
    './auth': qqAuth,
    './headers': qqHeaders,
    './request': qqSign,
    './song': qqSong,
  })
  const request = t.mock.method(global, 'fetch', async() => Response.json({ code: 0, req_1: { code: 0, data: { songlist: [] } } }))
  const service = createQQMusicDailyRecommendService({ fetchImpl: platformFetch, getCookie: () => cookie })
  await service.getDailyRecommendSongs()

  assert.equal(request.mock.callCount(), 1)
  const { headers } = request.mock.calls[0].arguments[1]
  assert.equal(headers.get('User-Agent'), load('src/shared/platform-api/qq/headers.ts').QQ_RPC_USER_AGENT)
  assert.match(headers.get('User-Agent'), /QQMusic\/21\.16/)
  assert.equal(headers.get('Referer'), 'https://y.qq.com/')
  assert.equal(headers.get('Origin'), 'https://y.qq.com')
})
