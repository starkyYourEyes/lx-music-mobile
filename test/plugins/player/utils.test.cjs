const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const setup = playerTrackId => {
  const calls = []
  global.lx = { playerStatus: {}, playerTrackId }
  const player = load('src/plugins/player/utils.ts', {
    'react-native-track-player': { __esModule: true, Capability: {}, Event: {}, RepeatMode: {}, State: {}, default: {
      stop: async() => { calls.push('stop') },
      pause: async() => { calls.push('pause') },
      skipToNext: async() => { calls.push('skip'); throw new Error('There is no tracks left to play') },
    } },
    'react-native-background-timer': {}, './playList': { resetLoadedMusicIdentity: () => { calls.push('reset') } },
    './hook': {}, '@/utils/fs': {}, '@/utils/tools': {}, '@/config': {},
  })
  return { ...player, calls }
}

test('刚停过又停一次：原生已经在占位音轨上，本机还不知道，不能因此报错', async() => {
  const { setStop, calls } = setup('a__//1__//audio')
  await setStop()
  assert.deepEqual(calls, ['reset', 'stop', 'skip'])
})

test('已经在占位音轨上，就不用再往后跳', async() => {
  const { setStop, calls } = setup('a__//1__//default')
  await setStop()
  assert.deepEqual(calls, ['reset', 'stop'])
})

test('来电话时只暂停，不停掉播放器，不然系统不会告诉我们电话挂断了', async() => {
  const { setStop, calls } = setup('a__//1__//audio')
  await setStop(true)
  assert.deepEqual(calls, ['reset', 'pause', 'skip'])
})
