const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('the user reads what was written for them, the rest goes into the log', t => {
  const logged = []
  const i18n = global.i18n
  global.i18n = { t: key => key }
  t.after(() => { global.i18n = i18n })
  const { errorText, loadErrorText } = load('src/utils/errorText.ts', { '@/utils/log': { log: { warn: error => { logged.push(error) } } } })
  assert.equal(errorText(new Error('QQ 登录已过期，请重新授权')), 'QQ 登录已过期，请重新授权')
  assert.equal(errorText('Error: 平台登录已失效'), '平台登录已失效')
  assert.equal(errorText({ message: '歌单数量无效' }), '歌单数量无效')
  assert.deepEqual(logged, [])
  const failures = [new TypeError('Network request failed'), 'Error: QQ Music home recommendation request failed', null, undefined, {}]
  for (const failure of failures) assert.equal(errorText(failure), 'ui_request_failed')
  assert.deepEqual(logged, failures, 'nothing gets lost')
  assert.equal(errorText(new Error('timeout'), 'instead'), 'instead')
  assert.equal(loadErrorText(new Error('timeout')), 'ui_load_failed')
  assert.equal(loadErrorText(new Error('平台网络请求失败，请重试')), '平台网络请求失败', 'the button beside it says that already')
})
