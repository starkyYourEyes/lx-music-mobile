const test = require('node:test')
const assert = require('node:assert/strict')

const { validateUserApiSyncData } = require('../../../src/core/userApiSync/helpers.js')

const desktopPayload = (apis, updatedAt = 1000) => ({
  source: 'desktop',
  updatedAt,
  apis,
})

const desktopApi = (id, script, overrides = {}) => ({
  id,
  name: `Name ${id}`,
  description: `Desc ${id}`,
  author: `Author ${id}`,
  homepage: '',
  version: '1.0.0',
  allowShowUpdateAlert: true,
  scriptEncoding: 'plain',
  script,
  ...overrides,
})

test('source data validation rejects unsupported source and script encoding', () => {
  assert.throws(() => {
    validateUserApiSyncData({ source: 'mobile', updatedAt: 1, apis: [] })
  }, /desktop/)

  assert.throws(() => {
    validateUserApiSyncData(desktopPayload([
      desktopApi('desktop_api', 'gz_xxx', { scriptEncoding: 'gzip' }),
    ]))
  }, /plain/)

  assert.throws(() => {
    validateUserApiSyncData(desktopPayload([
      desktopApi('desktop_api', 'const source = {}'),
    ]))
  }, /custom source script/)
})

test('source data validation rejects duplicate ids and invalid metadata', () => {
  const api = {
    id: 'remote-a',
    name: 'Remote A',
    description: '',
    author: '',
    homepage: '',
    version: '1.0.0',
    allowShowUpdateAlert: true,
    scriptEncoding: 'plain',
    script: '/* Remote A */\n',
  }

  assert.throws(() => validateUserApiSyncData({
    source: 'desktop',
    updatedAt: Date.now(),
    apis: [api, { ...api }],
  }), /Duplicate userApi id/)

  assert.throws(() => validateUserApiSyncData({
    source: 'desktop',
    updatedAt: Date.now(),
    apis: [{ ...api, name: 123 }],
  }), /Invalid userApi name/)

  assert.throws(() => validateUserApiSyncData({
    source: 'desktop',
    updatedAt: Number.NaN,
    apis: [],
  }), /Invalid userApi updatedAt/)
})
