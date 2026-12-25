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
  const { i18n } = globalThis
  globalThis.i18n = { t: key => key }
  t.after(() => {
    globalThis.WebSocket = WebSocket
    globalThis.i18n = i18n
  })
  const toasts = []
  const appStateHandlers = []
  let appState = 'background'
  const { connect } = load('src/plugins/sync/client/client.ts', {
    './utils': { encryptMsg: async(_, text) => text, decryptMsg: async(_, text) => text }, './sync': { callObj }, '../utils': { aesEncrypt: text => text }, '../constants': load('src/plugins/sync/constants.ts'),
    '../log': { info() {}, warn() {}, error() {}, r_error() {} }, '@/core/sync': { setSyncStatus() {} },
    '@/utils/common': { dateFormat: () => '' }, '@/utils/tools': { toast: message => { toasts.push(message) }, isActive: () => appState == 'active' },
    'react-native': { AppState: { addEventListener: (_, handler) => { appStateHandlers.push(handler) } } },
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
    toasts,
    setAppState(state) {
      appState = state
      for (const handler of appStateHandlers) handler(state)
    },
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
  wait(44)
  assert.equal(sockets[0].closeCode, undefined)
  wait(1)
  // 只是消息来得晚的话，服务端会用同样的代码回应
  sockets[0].emit('close', { code: sockets[0].closeCode })
  wait(3)
  assert.equal(sockets.length, 2)
})

// 服务端 30 秒发一次。用移动网络时，手机从省电状态醒来就要一两秒
test('服务端的消息晚到几秒，不断开', t => {
  const { sockets, wait } = openInBackground(t)
  sockets[0].emit('open')
  for (const seconds of [30, 32, 40, 20]) {
    wait(seconds)
    sockets[0].emit('message', { data: 'ping' })
  }
  assert.deepEqual([sockets.length, sockets[0].closeCode], [1, undefined])
})

test('在后台重新连接成功时，不在别的应用上面弹出提示', async t => {
  const { sockets: [socket], toasts, setAppState } = openInBackground(t)
  const finish = async() => {
    socket.emit('message', { data: JSON.stringify({ name: 'finished', path: ['finished'], data: [] }) })
    await new Promise(resolve => { setImmediate(resolve) })
  }
  socket.emit('open')
  await finish()
  assert.deepEqual(toasts, [])
  setAppState('active')
  await finish()
  assert.deepEqual(toasts, ['sync_connected'])
})

// 比如同步服务在家里的电脑上，人带着手机出门听歌
test('在后台时很久都连不上，隔几分钟再试；回到应用里马上再试', t => {
  const { sockets, wait, setAppState } = openInBackground(t)
  const failFor = minutes => {
    const { length } = sockets
    for (let second = 0; second < minutes * 60; second++) {
      const socket = sockets.at(-1)
      if (!socket.failed) socket.emit('close', { code: 1006 })
      socket.failed = true
      wait(1)
    }
    return sockets.length - length
  }
  assert.ok(failFor(5) > 15)
  failFor(5)
  assert.equal(failFor(60), 12)

  const { length } = sockets
  setAppState('active')
  assert.equal(sockets.length, length + 1)
  assert.ok(failFor(5) >= 10)
})

test('连接着的时候回到应用里，不重新连接', t => {
  const { sockets, setAppState } = openInBackground(t)
  sockets[0].emit('open')
  setAppState('active')
  assert.equal(sockets.length, 1)
})

test('在后台时一直连不上，过一会儿再试', t => {
  const { sockets, wait } = openInBackground(t)
  wait(130)
  assert.deepEqual([sockets[0].closeCode, sockets.length], [4100, 2])
})

test('一起听的操作一个一个发给服务端，前一个没有成功，后面的照样发', async t => {
  const flush = async() => { for (let i = 0; i < 5; i++) await new Promise(resolve => { setImmediate(resolve) }) }
  let party
  const { sockets: [socket] } = openInBackground(t, { hello(client) { party = client.remoteQueueParty } })
  const receive = async message => {
    socket.emit('message', { data: JSON.stringify(message) })
    await flush()
  }
  const getCalls = () => socket.sent.filter(({ path }) => path).map(({ path, data }) => [path[0], ...data])
  socket.emit('open')
  await receive({ name: 'hello', path: ['hello'], data: [] })

  const update = assert.rejects(party.party_room_update({ controlMode: 'host' }), /only host/)
  const ping = party.party_ping({ isAway: true })
  await flush()
  assert.deepEqual(getCalls(), [['party_room_update', { controlMode: 'host' }]])
  await receive({ name: socket.sent.at(-1).name, error: 'only host can do this operation' })
  await update
  assert.deepEqual(getCalls().at(-1), ['party_ping', { isAway: true }])
  await receive({ name: socket.sent.at(-1).name, error: null, data: 'room' })
  assert.equal(await ping, 'room')
})

test('断线时，一起听还没有发出去的操作都算没有成功', async t => {
  let party
  const { sockets: [socket] } = openInBackground(t, { hello(client) { party = client.remoteQueueParty } })
  socket.emit('open')
  socket.emit('message', { data: JSON.stringify({ name: 'hello', path: ['hello'], data: [] }) })
  await new Promise(resolve => { setImmediate(resolve) })
  const results = Promise.allSettled([party.party_ping(), party.party_ping()])
  socket.emit('close', { code: 1006 })
  assert.deepEqual((await results).map(({ status }) => status), ['rejected', 'rejected'])
})
