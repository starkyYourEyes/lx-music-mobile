const load = require('./load-ts-module.cjs')
const { loadPlatformApi, loadWithPlatformApi } = require('./load-platform-api.cjs')

const { splitSetCookie } = loadPlatformApi('cookie')
const client = loadWithPlatformApi('src/core/netease/client.ts', {
  '@/utils/message': load('src/utils/message.ts'),
  '@/core/platform/credentials': { getDeviceProfile: async() => ({ KUGOU_API_GUID: 'fixture-device' }) },
  'react-native-background-timer': { setTimeout, clearTimeout },
})

const createClient = respond => {
  const request = async(mode, url, form, cookie) => {
    const { statusCode, body, headers } = await respond(url, { mode, form, headers: { Cookie: cookie } })
    const setCookie = headers?.['set-cookie'] ?? headers?.['Set-Cookie']
    return { status: statusCode, body, setCookie: splitSetCookie(setCookie ?? []) }
  }
  return {
    weapi: (path, form, cookie) => request('weapi', `https://music.163.com${path}`, form, cookie),
    api: (path, form, cookie) => request('api', `https://music.163.com${path}`, form, cookie),
    eapi: (path, form, cookie) => request('eapi', `https://interface.music.163.com/eapi/${path.slice(5)}`, form, cookie),
  }
}

module.exports = (respond, persisted = { value: null }, warn = () => {}, extraExports) => loadWithPlatformApi('src/core/netease/index.ts', {
  '@/utils/log': { log: { warn } },
  '@/utils/data': { getNeteaseAccountData: async() => persisted.value, saveNeteaseAccountData: async value => { if (persisted.write) await persisted.write(value); else persisted.value = value } },
  '@/utils': { formatPlayCount: String },
  '@/store/setting/state': { default: { setting: {} } },
  './client': { ...client, neteaseClient: createClient(respond) },
  './helpers': require('../../src/core/netease/helpers.js'),
}, extraExports)
