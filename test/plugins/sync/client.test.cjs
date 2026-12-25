const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const urlInfo = { wsProtocol: 'ws:', hostPath: 'localhost' }
const keyInfo = { clientId: 'phone', key: 'key' }

/** 应用在后台：系统不再执行普通的定时器，只有 react-native-background-timer 还在走。callObj 是服务端能调用的方法 */
const openInBackground = (t, callObj = {}) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const timers = new Map()
  let now = 0
  let lastId = 0
  const sockets = []
  const { WebSocket } = globalThis
  globalThis.WebSocket = class {
    constructor() {
      this.handlers = {}
      sockets.push(this)
    }

    addEventListener(name, handler) { (this.handlers[name] ??= []).push(handler) }

    emit(name, event = {}) { for (const handler of this.handlers[name]) handler(event) }

    sent = []
    send(text) { this.sent.push(JSON.parse(text)) }

    close(code = 1000) { this.closeCode = code }
  }
  t.after(() => { globalThis.WebSocket = WebSocket })
  const { connect } = load('src/plugins/sync/client/client.ts', {
    './utils': { encryptMsg: async(_, text) => text, decryptMsg: async(_, text) => text }, './sync': { callObj }, '../utils': { aesEncrypt: text => text }, '../constants': load('src/plugins/sync/constants.ts'),
    '../log': { info() {}, warn() {}, error() {}, r_error() {} }, '@/core/sync': { setSyncStatus() {} },
    '@/utils/common': { dateFormat: () => '' }, '@/utils/tools': { toast() {} },
    'react-native-background-timer': {
      setTimeout(callback, ms) {
        timers.set(++lastId, { callback, at: now + ms })
        return lastId
      },
      clearTimeout: id => { timers.delete(id) },
    },
  }, [], load.compileAsReleased)
  connect(urlInfo, keyInfo)
  return {
    sockets,
    wait(seconds) {
      const end = now + seconds * 1000
      for (;;) {
        const [id, timer] = [...timers].sort(([, a], [, b]) => a.at - b.at)[0] ?? []
        if (!timer || timer.at > end) break
        timers.delete(id)
        now = timer.at
        timer.callback()
      }
      now = end
    },
  }
}

test('在后台时断线，自己重新连接', t => {
  const { sockets, wait } = openInBackground(t)
  sockets[0].emit('open')
  sockets[0].emit('close', { code: 1006 })
  wait(3)
  assert.equal(sockets.length, 2)
})

test('在后台时服务端很久没有消息，断开重新连接', t => {
  const { sockets, wait } = openInBackground(t)
  sockets[0].emit('open')
  wait(30)
  sockets[0].emit('message', { data: 'ping' })
  wait(30)
  assert.equal(sockets[0].closeCode, undefined)
  wait(1)
  // 只是消息来得晚的话，服务端会用同样的代码回应
  sockets[0].emit('close', { code: sockets[0].closeCode })
  wait(3)
  assert.equal(sockets.length, 2)
})

test('在后台时一直连不上，过一会儿再试', t => {
  const { sockets, wait } = openInBackground(t)
  wait(130)
  assert.deepEqual([sockets[0].closeCode, sockets.length], [4100, 2])
})
