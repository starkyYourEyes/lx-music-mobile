const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../../helpers/load-ts-module.cjs')

const State = { None: 0, Stopped: 1, Paused: 2, Playing: 3, Buffering: 6, Connecting: 8 }
const settle = async() => new Promise(resolve => { setImmediate(resolve) })

/** 原生播放器发来事件，seen 是界面收到的 */
const setup = async() => {
  const listeners = new Map()
  const lookups = []
  const seen = []
  const exits = []
  let register
  const events = global.app_event = new EventEmitter()
  for (const name of ['playerPlaying', 'play', 'playerPause', 'pause', 'playerWaiting', 'playerLoadstart', 'playerEnded', 'playerEmptied']) events[name] = () => { seen.push(name) }
  global.lx = { playerStatus: {}, gettingUrlId: '', isPlayedStop: false, playerTrackId: 'a__//1__//default' }
  load('src/plugins/player/service.ts', {
    'react-native-track-player': { __esModule: true, default: {
      registerPlaybackService: fn => { register = fn() },
      addEventListener: (event, fn) => { listeners.set(event, fn) },
      pause: async() => {},
    }, Event: { PlaybackState: 'state', PlaybackTrackChanged: 'track', RemoteDuck: 'duck' }, State },
    './utils': { isEmpty: () => !global.lx.playerTrackId || global.lx.playerTrackId.endsWith('//default'), isTempId: () => !global.lx.playerTrackId || global.lx.playerTrackId.endsWith('//default') },
    './playList': { getCurrentTrackId: async() => new Promise((resolve, reject) => { lookups.push({ resolve, reject }) }), getLoadedMusicIdentity: () => '' },
    '@/core/common': { exitApp: reason => { exits.push(reason) } }, '@/core/player/player': {
      handleInterrupted: isTemporary => { seen.push(isTemporary ? 'interrupted for a moment' : 'interrupted') },
      handleInterruptionEnd: () => { seen.push('interruption ended') },
    }, '@/core/player/audioQuality': {}, '@/core/player/playInfo': {}, '@/core/player/playingFavorite': {},
  }).default()
  await register()
  const send = (name, info) => { listeners.get(name)(info).catch(() => {}) }
  return { seen, exits, lookups, state: name => { send('state', { state: State[name] }) }, change: () => { send('track', { track: 0 }) },
    interrupt: info => { listeners.get('duck')({ paused: false, permanent: false, ducking: false, ...info }) } }
}

test('刚换到新歌就开始出声，还没查到是哪条音轨，播放状态也不能丢', async() => {
  const { seen, lookups, state, change } = await setup()
  change()
  state('Buffering')
  state('Playing')
  await settle()
  assert.deepEqual(seen, [])
  lookups[0].resolve('b__//2__//audio')
  await settle()
  assert.deepEqual(seen, ['playerWaiting', 'playerPlaying', 'play'])
  state('Paused')
  assert.deepEqual(seen.slice(3), ['playerPause', 'pause'])
})

test('换到的是占位音轨，它的播放状态还是不理会', async() => {
  const { seen, lookups, state, change } = await setup()
  global.lx.playerTrackId = 'a__//1__//audio'
  change()
  state('Playing')
  lookups[0].resolve('a__//1__//default')
  await settle()
  assert.ok(!seen.includes('play'))
})

test('没查到音轨，后面的播放状态照常处理', async() => {
  const { seen, lookups, state, change } = await setup()
  global.lx.playerTrackId = 'a__//1__//audio'
  change()
  state('Playing')
  lookups[0].reject(new Error('no player'))
  await settle()
  assert.deepEqual(seen, ['playerPlaying', 'play'])
  state('Paused')
  assert.deepEqual(seen.slice(2), ['playerPause', 'pause'])
})

test('分清暂时的打断和不会恢复的：来电话、挂断，拔掉耳机、别的应用放歌', async() => {
  const { seen, interrupt } = await setup()
  interrupt({ paused: true, ducking: true })
  interrupt()
  assert.deepEqual(seen.splice(0), ['interrupted for a moment', 'interruption ended'])
  interrupt({ paused: true })
  interrupt({ paused: true, permanent: true })
  assert.deepEqual(seen, ['interrupted', 'interrupted'])
})

test('定时关闭到点以后：别人拖动进度、网络卡一下都不算放完，停下来才退出', async() => {
  const { exits, state } = await setup()
  global.lx.playerTrackId = 'a__//1__//audio'
  global.lx.isPlayedStop = true
  for (const name of ['Buffering', 'Connecting', 'Playing']) state(name)
  await settle()
  assert.deepEqual(exits, [])
  state('Paused')
  await settle()
  assert.deepEqual(exits, ['Timeout Exit'])
})

test('定时关闭到点以后，放完这首就退出', async() => {
  const { exits, lookups, change } = await setup()
  global.lx.playerTrackId = 'a__//1__//audio'
  global.lx.isPlayedStop = true
  change()
  lookups[0].resolve('a__//1__//default')
  await settle()
  assert.deepEqual(exits, ['Timeout Exit'])
})
