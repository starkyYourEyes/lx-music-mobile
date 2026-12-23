const assert = require('node:assert/strict')
const test = require('node:test')
const load = require('../helpers/load-ts-module.cjs')

const { SYNC_CODE } = load('src/plugins/sync/constants.ts')
const { syncStatusText } = load('src/utils/syncText.ts', { '@/plugins/sync/constants': { SYNC_CODE } })
const messages = require('../../src/lang/zh-cn.json')
const text = (message, status = false) => syncStatusText({ status, message }, key => messages[key])

test('the state of the sync connection is never shown as an internal code', () => {
  assert.equal(text('', true), '已连接')
  assert.equal(text(''), '未连接')
  assert.equal(text(SYNC_CODE.connecting), '正在连接…')
  assert.equal(text(SYNC_CODE.syncing), '正在同步…')
  assert.equal(text(`${SYNC_CODE.reconnecting} (3)`), '连接断开，正在重试…')
  assert.equal(text(SYNC_CODE.missingAuthCode), '等待输入连接码')
  assert.equal(text(SYNC_CODE.authFailed), '连接码无效')
  for (const code of Object.values(SYNC_CODE)) assert.match(text(code), /[\u4e00-\u9fff]/, code)
})

test('an error of the network layer reads as a server that can not be reached', () => {
  assert.equal(text('failed to connect to /10.0.2.2 (port 9527) after 10000ms'), '连不上服务器，请检查地址和网络')
})
