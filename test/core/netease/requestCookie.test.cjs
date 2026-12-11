const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')
const { createNeteaseRequestCookie } = require('../../../src/core/netease/helpers.js')

const nuid = 'a'.repeat(32)
const nmtid = 'b'.repeat(16)
const now = 1700000000000
const pairs = cookie => new Map(cookie.split('; ').map(part => [part.slice(0, part.indexOf('=')), part.slice(part.indexOf('=') + 1)]))
const added = [
  `__remember_me=true`,
  `_ntes_nuid=${nuid}`,
  `_ntes_nnid=${nuid},${now}`,
  'WEVNSM=1.0.0',
  'osver=Microsoft-Windows-10-Professional-build-19045-64bit',
  'os=pc',
  'channel=netease',
  'appver=3.1.17.204416',
]

test('请求 cookie 在已存 cookie 后补上桌面库的设备字段', () => {
  assert.equal(
    createNeteaseRequestCookie('MUSIC_U=fixture; __csrf=fixturecsrf', { uri: '/weapi/radio/like', nuid, nmtid, now }),
    ['MUSIC_U=fixture', '__csrf=fixturecsrf', ...added, `NMTID=${nmtid}`].join('; '),
  )
})

test('请求 cookie 不覆盖已有字段，_ntes_nnid 跟随已有的 _ntes_nuid', () => {
  const cookie = createNeteaseRequestCookie('_ntes_nuid=keepnuid; NMTID=keepnmtid; os=android; appver=9.0; MUSIC_U=fixture', { uri: '/weapi/radio/like', nuid, nmtid, now })
  const map = pairs(cookie)
  assert.equal(map.get('_ntes_nuid'), 'keepnuid')
  assert.equal(map.get('_ntes_nnid'), `keepnuid,${now}`)
  assert.equal(map.get('NMTID'), 'keepnmtid')
  assert.equal(map.get('os'), 'android')
  assert.equal(map.get('appver'), '9.0')
  assert.equal(map.get('MUSIC_U'), 'fixture')
  assert.equal(map.get('channel'), 'netease')
  assert.ok(cookie.startsWith('_ntes_nuid=keepnuid; NMTID=keepnmtid; os=android; appver=9.0; MUSIC_U=fixture; '))
  assert.equal([...cookie.matchAll(/(?:^|; )NMTID=/g)].length, 1)
})

test('登录接口不加 NMTID；空 cookie 也补设备字段', () => {
  assert.equal(createNeteaseRequestCookie('', { uri: '/weapi/login/cellphone', nuid, nmtid, now }), added.join('; '))
  assert.equal(createNeteaseRequestCookie(undefined, { uri: '/weapi/user/playlist', nuid, nmtid, now }), [...added, `NMTID=${nmtid}`].join('; '))
})

const account = { cookie: 'MUSIC_U=fixture; __csrf=fixturecsrf', status: { isLoggedIn: true, profile: { userId: 1, nickname: 'n' } }, updatedAt: Date.now() }

const capture = (persisted = { value: account }) => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname + new URL(url).search, form: options.form, cookie: options.headers.Cookie })
    return { statusCode: 200, body: { code: 200, playlist: [] } }
  }, persisted)
  return { service, requests }
}

test('weapi 请求带补全后的 cookie，csrf_token 取 __csrf，设备字段每次相同', async() => {
  const { service, requests } = capture()
  await service.getUserPlaylists()
  await service.getUserPlaylists()
  assert.equal(requests.length, 2)
  const [first, second] = requests.map(request => pairs(request.cookie))
  assert.equal(first.get('MUSIC_U'), 'fixture')
  assert.equal(first.get('__csrf'), 'fixturecsrf')
  for (const name of ['__remember_me', 'WEVNSM', 'osver', 'os', 'channel', 'appver']) assert.ok(first.has(name), name)
  assert.match(first.get('_ntes_nuid'), /^[0-9a-f]{32}$/)
  assert.match(first.get('NMTID'), /^[0-9a-f]{16}$/)
  assert.match(first.get('_ntes_nnid'), new RegExp(`^${first.get('_ntes_nuid')},\\d{13}$`))
  assert.notEqual(first.get('_ntes_nuid').slice(0, 16), first.get('NMTID'))
  assert.equal(second.get('_ntes_nuid'), first.get('_ntes_nuid'))
  assert.equal(second.get('NMTID'), first.get('NMTID'))
  assert.equal(requests[0].form.csrf_token, 'fixturecsrf')
})

test('没有 __csrf 时 csrf_token 为空串', async() => {
  const { service, requests } = capture({ value: { ...account, cookie: 'MUSIC_U=fixture' } })
  await service.getUserPlaylists()
  assert.equal(requests[0].form.csrf_token, '')
})

test('likeMusic 把参数放在请求体里', async() => {
  const { service, requests } = capture()
  await service.likeMusic({ id: 'wy_123', source: 'wy', name: 'n', singer: 's', interval: null, meta: { songId: '123', albumName: '' } }, true)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/weapi/radio/like')
  assert.deepEqual(requests[0].form, { csrf_token: 'fixturecsrf', alg: 'itembased', trackId: '123', like: true, time: '3' })
  assert.ok(pairs(requests[0].cookie).has('NMTID'))
})
