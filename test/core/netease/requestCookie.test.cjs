const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')

const account = { cookie: 'MUSIC_U=fixture; __csrf=fixturecsrf', status: { isLoggedIn: true, profile: { userId: 1, nickname: 'n' } }, updatedAt: Date.now() }

test('likeMusic 把参数放在请求体里', async() => {
  const requests = []
  const service = neteaseModule(async(url, options) => {
    requests.push({ path: new URL(url).pathname, form: options.form, hasStoredCookie: options.headers.Cookie === account.cookie })
    return { statusCode: 200, body: { code: 200 } }
  }, { value: account })
  await service.likeMusic({ id: 'wy_123', source: 'wy', name: 'n', singer: 's', interval: null, meta: { songId: '123', albumName: '' } }, true)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].path, '/weapi/radio/like')
  assert.deepEqual(requests[0].form, { alg: 'itembased', trackId: '123', like: true, time: '3' })
  assert.ok(requests[0].hasStoredCookie)
})
