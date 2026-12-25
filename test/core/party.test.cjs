const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const texts = require('../../src/lang/zh-cn.json')
const room = (extra = {}) => ({
  roomId: 'room', roomCode: 'ABCD', revision: 1, serverTime: Date.now(), ownerClientId: 'host',
  settings: { controlMode: 'all' }, members: [], playback: { queue: [], progressAt: 0 }, ...extra,
})

function setup() {
  const state = { room: null, selfClientId: null, isConnected: false }
  const toasts = []
  const copied = []
  const updates = []
  const party = load('src/core/party.ts', {
    'react-native-background-timer': { setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} },
    '@/core/player/party': { partyPlayer: { update: value => { updates.push(value) }, enter: async request => request() } },
    '@/core/player/helpers': require('../../src/core/player/helpers'),
    '@/plugins/sync/log': { r_error() {} },
    '@/shared/party/connection': load('src/shared/party/connection.ts', { './room': load('src/shared/party/room.ts') }),
    '@/shared/party/room': load('src/shared/party/room.ts'),
    '@/store/party/action': { setParty: value => { Object.assign(state, value) } }, '@/store/party/state': state,
    '@/utils/tools': { clipboardWriteText: text => { copied.push(text) }, toast: text => { toasts.push(text) } },
  })
  /** 连上同步服务。remote 是服务端的方法 */
  const connect = (remote = {}) => {
    const handlers = []
    party.partyConnection.handleReady({ data: { keyInfo: { clientId: 'me' } }, onClose: handler => { handlers.push(handler) }, remoteQueueParty: remote })
    return () => { for (const handler of handlers) handler() }
  }
  return { ...party, state, toasts, copied, updates, connect }
}

test.before(() => { global.i18n = { t: key => texts[key] ?? key } })
test.after(() => { delete global.i18n })

test('服务端的错误换成看得懂的话，每一条都有文案', () => {
  const { getPartyErrorMessage } = setup()
  for (const message of ['room not found', 'invalid room password', 'room is full', 'member is not in any room', 'only host can do this operation',
    'target member not found', 'target member is offline', 'queue item not found', 'queue is full', 'invalid music info',
    'maxMembers can not be smaller than current member count', 'roomCode must be 4-12 chars of A-Z or 0-9', 'roomCode already exists',
    'sync server is outdated', 'Sync service is not connected', 'disconnected', 'destroy', 'timeout']) {
    assert.match(getPartyErrorMessage(new Error(message)), /[\u4e00-\u9fff]/, message)
  }
  assert.equal(getPartyErrorMessage(new Error('something else')), 'something else')
})

test('歌曲菜单：不在房间里不显示，断线或只有房主能点歌时不能选', () => {
  const { canAddToPartyQueue, state } = setup()
  assert.equal(canAddToPartyQueue(), undefined)
  Object.assign(state, { room: room(), selfClientId: 'me' })
  assert.equal(canAddToPartyQueue(), false)
  state.isConnected = true
  assert.equal(canAddToPartyQueue(), true)
  state.room = room({ settings: { controlMode: 'host' } })
  assert.equal(canAddToPartyQueue(), false)
  state.selfClientId = 'host'
  assert.equal(canAddToPartyQueue(), true)
})

test('从歌曲菜单加入共享队列，下载的歌换成原来的歌曲信息', async() => {
  const f = setup()
  const sent = []
  const music = { id: '1', source: 'kw', name: 'One', meta: {} }
  f.connect({ party_queue_append: async queue => { sent.push(queue); return room() } })
  await f.addToPartyQueue([music, { id: 'download', progress: 100, metadata: { musicInfo: music } }])
  assert.deepEqual(sent, [[{ musicInfo: music }, { musicInfo: music }]])
  assert.deepEqual(f.toasts, [texts.party_queue_added])
  const full = setup()
  full.connect({ party_queue_append: async() => { throw new Error('queue is full') } })
  await full.addToPartyQueue([music])
  assert.deepEqual(full.toasts, [texts.party_error_queue_full])
})

test('退出应用时离开房间，网络不通也不会一直等', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = setup()
  let left = 0
  f.connect({ party_room_leave: async() => { left++; return new Promise(() => {}) } })
  await f.exitPartyRoom()
  assert.equal(left, 0, '没有在房间里')
  f.state.room = room()
  const exiting = f.exitPartyRoom()
  await new Promise(resolve => setImmediate(resolve))
  t.mock.timers.tick(1_500)
  await exiting
  assert.equal(left, 1)
})
