const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

function setup(getPrivateFm, writeQueue = async() => {}) {
  const state = load('src/store/privateFm/state.ts').default
  const played = []
  const writes = []
  global.state_event = { privateFmUpdated() {} }
  let account = 1
  const radio = load('src/store/privateFm/action.ts', {
    '@/core/netease': { getPrivateFm, getNeteaseAccountGeneration: () => account },
    '@/core/list': { setTempList: async(_, songs) => { await writeQueue(songs); writes.push(songs) } },
    '@/core/player/player': { playList: async(_, index) => { played.push(writes.at(-1)[index].id) } },
    './state': state, '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
  })
  return { state, radio, played, writes, switchAccount: () => { account++ } }
}

const track = (id, source = 'wy') => ({ id, source, meta: { picUrl: id + '.jpg' } })

test('网易云 FM 预取不播放，点击后直接播放预取首曲', async() => {
  let requests = 0
  const { radio, played, writes } = setup(async() => [track('first-' + ++requests), track('next')])
  const songs = await radio.preparePrivateFmQueue()
  assert.deepEqual([played, writes], [[], []])
  await radio.enterPrivateFmMode()
  assert.equal(requests, 1)
  assert.deepEqual(played, [songs[0].id])
  assert.deepEqual(writes, [songs])
})

test('网易云 FM 切换模式后丢弃旧批次及迟到的响应', async() => {
  const requests = []
  const { radio, played } = setup(({ mode }) => new Promise(resolve => requests.push({ mode, resolve })))
  const old = radio.preparePrivateFmQueue()
  radio.setPrivateFmMode('FOCUS')
  const start = radio.enterPrivateFmMode()
  assert.deepEqual(requests.map(r => r.mode), ['DEFAULT', 'FOCUS'])
  requests[1].resolve([track('focus')])
  await start
  requests[0].resolve([track('old')])
  await old
  assert.deepEqual(played, ['focus'])
  radio.exitPrivateFmMode()
  const ready = radio.preparePrivateFmQueue()
  requests[2].resolve([track('second-focus')])
  await ready
  radio.setPrivateFmMode('DEFAULT')
  const restart = radio.enterPrivateFmMode()
  assert.equal(requests[3].mode, 'DEFAULT')
  requests[3].resolve([track('new')])
  await restart
  assert.deepEqual(played, ['focus', 'new'])

  radio.exitPrivateFmMode()
  const pending = radio.preparePrivateFmQueue()
  requests[4].resolve([track('discard')])
  await pending
  const staleStart = radio.enterPrivateFmMode()
  radio.setPrivateFmMode('FOCUS')
  radio.setPrivateFmMode('DEFAULT')
  await staleStart
  assert.deepEqual(played, ['focus', 'new'])
})

test('播放平台电台期间保留网易云预取批次，切回后复用首曲', async() => {
  const { radio, state, played } = setup(async() => [track('wy-preview')])
  const expected = await radio.preparePrivateFmQueue()
  await radio.enterPlatformRadio({ provider: 'kugou', current: () => true }, [track('kg-radio', 'kg')])
  assert.deepEqual(await radio.preparePrivateFmQueue(), expected)
  assert.equal(state.privateFmList[0].id, 'kg-radio')
  assert.deepEqual(played, ['kg-radio'])
  await radio.enterPrivateFmMode()
  assert.deepEqual(played, ['kg-radio', 'wy-preview'])
})

test('网易云 FM 切换账号后重新预取', async() => {
  let requests = 0
  const { radio, played, switchAccount } = setup(async() => [track('account-' + ++requests)])
  await radio.preparePrivateFmQueue()
  switchAccount()
  assert.deepEqual((await radio.preparePrivateFmQueue()).map(s => s.id), ['account-2'])
  await radio.enterPrivateFmMode()
  assert.deepEqual(played, ['account-2'])
})

test('点击时复用在途预取，迟到的网易云播放请求不会抢占平台队列', async() => {
  const requests = []
  const { radio, played } = setup(() => new Promise(resolve => requests.push(resolve)))
  const preview = radio.preparePrivateFmQueue()
  const start = radio.enterPrivateFmMode()
  await radio.enterPlatformRadio({ provider: 'qq_music', current: () => true }, [track('qq', 'tx')])
  requests[0]([track('wy')])
  await Promise.all([preview, start])
  assert.deepEqual(played, ['qq'])
  const resume = radio.enterPrivateFmMode()
  assert.equal(requests.length, 1)
  await resume
  assert.deepEqual(played, ['qq', 'wy'])
})

test('网易云 FM 队列写入失败可复用预取重试，并保留正在播放的平台电台', async() => {
  let fail = true
  let requests = 0
  const { radio, played, state } = setup(async() => [track('preview-' + ++requests)], async songs => {
    if (fail && songs[0].source == 'wy') throw new Error('write failed')
  })
  await radio.preparePrivateFmQueue()
  await radio.enterPlatformRadio({ provider: 'qq_music', current: () => true }, [track('qq', 'tx')])
  await assert.rejects(radio.enterPrivateFmMode(), /write failed/)
  assert.equal(state.privateFmList[0].id, 'qq')
  assert.equal(state.isPrivateFmActive, true)
  fail = false
  await radio.enterPrivateFmMode()
  assert.deepEqual(played, ['qq', 'preview-1'])
})
