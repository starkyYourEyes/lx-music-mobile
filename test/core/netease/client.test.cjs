const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { loadPlatformApi, loadWithPlatformApi } = require('../../helpers/load-platform-api.cjs')

const { parseCookie } = loadPlatformApi('cookie')
const { PlatformRequestError } = loadPlatformApi('errors')
const guid = 'fixture-install-guid'
const timerId = 42

const sha256Hex = text => createHash('sha256').update(text).digest('hex')
// 主检出 master 的 src/core/netease/index.ts:147–154（weapi）、203–209（eapi）。
const expectedDevice = installId => ({
  nuid: sha256Hex(`${installId}:netease:_ntes_nuid`).slice(0, 32),
  nmtid: sha256Hex(`${installId}:netease:NMTID`).slice(0, 16),
  deviceId: sha256Hex(`${installId}:netease`).slice(0, 52).toUpperCase(),
})

const loadClient = (t, profile = { KUGOU_API_GUID: guid }) => {
  const request = t.mock.method(global, 'fetch', async() => Response.json({ code: 200 }))
  const timer = {
    setTimeout: t.mock.fn(() => timerId),
    clearTimeout: t.mock.fn(),
  }
  const client = loadWithPlatformApi('src/core/netease/client.ts', {
    'react-native-background-timer': timer,
    '@/core/platform/credentials': { getDeviceProfile: async() => profile },
    '@/utils/message': loadWithPlatformApi('src/utils/message.ts'),
  })
  const cookies = () => parseCookie(request.mock.calls.at(-1).arguments[1].headers.Cookie)
  return { ...client, request, timer, cookies }
}

test('设备值由安装标识按原公式推出：weapi 的 _ntes_nuid 和 NMTID', async t => {
  const { neteaseClient, cookies } = loadClient(t)
  await neteaseClient.weapi('/weapi/fixture', {})
  const cookie = cookies()
  const expected = expectedDevice(guid)
  assert.ok(cookie.get('_ntes_nuid') === expected.nuid, '_ntes_nuid 与原公式不符')
  assert.ok(cookie.get('NMTID') === expected.nmtid, 'NMTID 与原公式不符')
})

test('设备值由安装标识按原公式推出：eapi 的 deviceId', async t => {
  const { neteaseClient, cookies } = loadClient(t)
  await neteaseClient.eapi('/api/fixture', {})
  assert.ok(cookies().get('deviceId') === expectedDevice(guid).deviceId, 'deviceId 与原公式不符')
})

test('设备值来自 KUGOU_API_GUID，不是别的字段', async t => {
  const profile = {
    KUGOU_API_GUID: 'another-install-guid',
    KUGOU_API_MID: 'fixture-mid',
    KUGOU_API_DEV: 'fixture-dev',
    KUGOU_API_WEBGL: 'fixture-webgl',
  }
  const { neteaseClient, cookies } = loadClient(t, profile)
  const expected = expectedDevice(profile.KUGOU_API_GUID)
  await neteaseClient.weapi('/weapi/fixture', {})
  const cookie = cookies()
  assert.ok(cookie.get('_ntes_nuid') === expected.nuid, '_ntes_nuid 未使用 GUID')
  assert.ok(cookie.get('NMTID') === expected.nmtid, 'NMTID 未使用 GUID')
  await neteaseClient.eapi('/api/fixture', {})
  assert.ok(cookies().get('deviceId') === expected.deviceId, 'eapi 未使用 GUID')
})

test('超时用后台定时器，15 秒', async t => {
  const globalTimer = t.mock.method(global, 'setTimeout')
  const { neteaseClient, timer } = loadClient(t)
  const pending = neteaseClient.api('/api/fixture', {})
  assert.equal(timer.clearTimeout.mock.callCount(), 0)
  await pending
  assert.equal(globalTimer.mock.callCount(), 0)
  assert.equal(timer.setTimeout.mock.callCount(), 1)
  assert.equal(timer.setTimeout.mock.calls[0].this, timer)
  assert.equal(timer.setTimeout.mock.calls[0].arguments[1], 15000)
  assert.equal(timer.clearTimeout.mock.callCount(), 1)
  assert.equal(timer.clearTimeout.mock.calls[0].this, timer)
  assert.equal(timer.clearTimeout.mock.calls[0].arguments[0], timerId)
})

test('超时提示"请求超时"，连不上提示"无法连接到服务器"', async t => {
  const { neteaseClient, callNetease, request, timer } = loadClient(t)
  const call = () => callNetease(() => neteaseClient.api('/api/fixture', {}))
  timer.setTimeout.mock.mockImplementationOnce(callback => {
    queueMicrotask(callback)
    return timerId
  })
  await assert.rejects(call, { name: 'Error', message: '请求超时' })
  assert.equal(request.mock.calls[0].arguments[1].signal.aborted, true)

  request.mock.mockImplementationOnce(async() => { throw new TypeError('offline') })
  await assert.rejects(call, { name: 'Error', message: '无法连接到服务器' })
})

test('其他错误原样抛出', async t => {
  const { callNetease } = loadClient(t)
  for (const error of [new Error('fixture'), new PlatformRequestError('http', 'fixture')]) {
    await assert.rejects(callNetease(async() => { throw error }), actual => actual === error)
  }
})
