const { createHash } = require('node:crypto')
const load = require('./load-ts-module.cjs')

module.exports = (respond, persisted = { value: null }, warn = () => {}) => load('src/core/netease/index.ts', {
  '@/utils/log': { log: { warn } },
  '@/utils/request': { httpFetch: (url, options) => ({ promise: respond(url, options) }) },
  '@/utils/musicSdk/wy/utils/crypto': { weapi: data => data, eapi: (path, data) => data },
  '@/utils/data': { getNeteaseAccountData: async() => persisted.value, saveNeteaseAccountData: async value => { if (persisted.write) await persisted.write(value); else persisted.value = value } },
  '@/utils': { formatPlayCount: String },
  '@/store/setting/state': { default: { setting: {} } },
  '@/core/platform/credentials': { getDeviceProfile: async() => ({ KUGOU_API_GUID: 'fixture-device' }) },
  '@/core/platform/crypto': { sha256Hex: value => createHash('sha256').update(value).digest('hex') },
  './helpers': require('../../src/core/netease/helpers.js'),
})
