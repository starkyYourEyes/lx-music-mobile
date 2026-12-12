const load = require('./load-ts-module.cjs')
const { loadPlatformApi, loadWithPlatformApi } = require('./load-platform-api.cjs')

const { splitSetCookie } = loadPlatformApi('cookie')
const { callNetease } = loadWithPlatformApi('src/core/netease/client.ts', {
  '@/utils/message': load('src/utils/message.ts'),
  '@/core/platform/credentials': { getDeviceProfile: async() => ({ KUGOU_API_GUID: 'fixture-device' }) },
  'react-native-background-timer': { setTimeout, clearTimeout },
})

const createClient = respond => {
  const request = async(url, form, cookie = '') => {
    const { statusCode, body, headers } = await respond(url, { form, headers: { Cookie: cookie } })
    // errorTexts 中的扫码成功夹具用 body.cookie 简写响应头。显式传 headers（含 {}）可模拟原始响应。
    const legacyQr = headers == null && url.endsWith('/qrcode/client/login') && body?.code === 803
    const setCookie = legacyQr ? body.cookie : headers?.['set-cookie'] ?? headers?.['Set-Cookie']
    return { status: statusCode, body, setCookie: splitSetCookie(setCookie ?? []) }
  }
  const web = (path, form, cookie) => request(`https://music.163.com${path}`, form, cookie)
  return {
    weapi: web,
    api: web,
    eapi: (path, form, cookie) => request(`https://interface.music.163.com/eapi/${path.slice(5)}`, form, cookie),
  }
}

module.exports = (respond, persisted = { value: null }, warn = () => {}) => loadWithPlatformApi('src/core/netease/index.ts', {
  '@/utils/log': { log: { warn } },
  '@/utils/data': { getNeteaseAccountData: async() => persisted.value, saveNeteaseAccountData: async value => { if (persisted.write) await persisted.write(value); else persisted.value = value } },
  '@/utils': { formatPlayCount: String },
  '@/store/setting/state': { default: { setting: {} } },
  './client': { neteaseClient: createClient(respond), callNetease },
  './helpers': require('../../src/core/netease/helpers.js'),
})
