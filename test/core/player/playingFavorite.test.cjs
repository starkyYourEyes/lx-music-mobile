const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../../helpers/load-ts-module.cjs')

const LOVE = 'love'
const song = id => ({ id: `kw_${id}`, source: 'kw', name: id, singer: 'Singer', meta: { songId: id, albumName: 'Album' } })
const settle = async() => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }

/**
 * The real code between the heart the system shows (the island of vivo phones) and the liked songs.
 * Only the native player, the timers and the storage of the lists are stand-ins.
 */
const fixture = async({ liked = [], playing = song('a'), save = async() => {} } = {}) => {
  const love = [...liked]
  const sent = []
  const toasts = []
  const events = new Map()
  let timers = []
  let register
  global.app_event = new EventEmitter()
  global.i18n = { t: key => key }
  global.lx = { playerStatus: {}, restorePlayInfo: null }

  const constant = { LIST_IDS: { LOVE } }
  const helpers = require('../../../src/core/player/helpers')
  const target = helpers.getTargetMusicInfo(playing)
  const playerState = {
    playMusicInfo: { musicInfo: playing, listId: 'list', isTempPlay: false },
    musicInfo: { id: playing.id, name: target.name, singer: target.singer, album: 'Album', pic: 'file:///cover.jpg' },
    isPlay: true,
    lastLyric: undefined,
  }
  const changed = async() => { await save(); global.app_event.emit('myListMusicUpdate', [LOVE]) }
  const lists = {
    getListMusics: async id => id == LOVE ? love : [],
    async addListMusics(id, songs) {
      assert.equal(id, LOVE)
      await save()
      love.unshift(...songs.filter(item => !love.some(saved => saved.id == item.id)))
      await changed()
    },
    async removeListMusics(id, ids) {
      assert.equal(id, LOVE)
      await save()
      love.splice(0, love.length, ...love.filter(item => !ids.includes(item.id)))
      await changed()
    },
  }
  const nativePlayer = {
    __esModule: true,
    default: {
      getState: async() => 'playing',
      getDuration: async() => 200,
      getCurrentTrack: async() => 0,
      getTrack: async() => ({ id: 'track' }),
      updateNowPlayingMetadata: async(info, isPlaying) => { sent.push({ ...info, isPlaying }) },
      addEventListener: (event, listener) => { events.set(event, listener) },
      registerPlaybackService: fn => { register = fn() },
    },
    State: { Playing: 'playing' },
    Event: { RemoteSetRating: 'remote-set-rating' },
  }

  const favorite = load('src/core/favorite.ts', {
    '@/config/constant': constant,
    '@/core/list': lists,
    '@/core/player/helpers': helpers,
    '@/store/player/state': playerState,
    '@/store/setting/state': { setting: { 'list.addMusicLocationType': 'top' } },
    '@/utils/errorText': { errorText: error => error.message },
    '@/utils/tools': { toast: message => { toasts.push(message) } },
  })
  const playList = load('src/plugins/player/playList.ts', {
    'react-native-track-player': nativePlayer,
    'react-native-background-timer': { setTimeout: fn => timers.push(fn), clearTimeout: id => { timers[id - 1] = null } },
    '@/config': {},
    '@/core/favorite': favorite,
    '@/core/music/audioCacheKey': {},
    '@/store/setting/state': { setting: { 'player.isShowNotificationImage': true } },
    './audioCache': {},
  })
  const playingFavorite = load('src/core/player/playingFavorite.ts', {
    '@/core/favorite': favorite,
    '@/core/player/helpers': helpers,
    '@/plugins/player': { updateMetaData: playList.updateMetaData },
    '@/plugins/player/playList': playList,
    '@/store/player/state': playerState,
  })
  load('src/plugins/player/service.ts', {
    'react-native-track-player': nativePlayer,
    '@/core/common': {}, '@/core/player/audioQuality': {}, '@/core/player/playInfo': {}, '@/core/player/player': {},
    '@/core/player/playingFavorite': playingFavorite,
    './utils': {}, './playList': playList,
  }).default()
  await register()
  playingFavorite.watchPlayingFavorite()

  return {
    love, sent, toasts, lists,
    /** What the app does as a song starts. */
    async start() {
      await playList.updateMetaData(playerState.musicInfo, true, undefined, true)
      await this.wait()
    },
    async tapHeart(event) {
      events.get('remote-set-rating')(event)
      await this.wait()
    },
    /** Lets everything that was started finish, also what the player holds back for half a second. */
    async wait() {
      for (let i = 0; i < 3; i++) {
        await settle()
        const due = timers
        timers = []
        for (const run of due) run?.()
      }
      await settle()
    },
  }
}

test('the system is told which song plays and if it is liked', async() => {
  const liked = await fixture({ liked: [song('b'), song('a')] })
  await liked.start()
  assert.equal(liked.sent.at(-1).id, 'kw_a')
  assert.equal(liked.sent.at(-1).rating, true)

  const other = await fixture({ liked: [song('b')] })
  await other.start()
  assert.equal(other.sent.at(-1).rating, false)
})

test('the heart of the system likes the song that plays, and is filled', async() => {
  const f = await fixture()
  await f.start()
  await f.tapHeart({ rating: true })
  assert.deepEqual(f.love.map(item => item.id), ['kw_a'])
  assert.equal(f.sent.at(-1).rating, true)
  assert.deepEqual(f.toasts, [], 'the heart itself shows that it worked')
})

test('the heart of the system takes the like back, and is emptied', async() => {
  // Android leaves the value out for a heart that was never set.
  for (const event of [{ rating: false }, {}]) {
    const f = await fixture({ liked: [song('a'), song('b')] })
    await f.start()
    await f.tapHeart(event)
    assert.deepEqual(f.love.map(item => item.id), ['kw_b'])
    assert.equal(f.sent.at(-1).rating, false)
  }
})

test('a like that could not be saved does not stay on the heart', async() => {
  const f = await fixture({ save: async() => { throw new Error('disk full') } })
  await f.start()
  const before = f.sent.length
  await f.tapHeart({ rating: true })
  assert.ok(f.sent.length > before, 'the system is told again')
  assert.equal(f.sent.at(-1).rating, false)
  assert.deepEqual(f.toasts, ['disk full'])
})

test('a tap on the heart sends the song information once', async() => {
  // The player holds a second time back for half a second. With the lyrics as the title that would bring back an old line.
  const f = await fixture()
  await f.start()
  for (const rating of [true, false]) {
    const before = f.sent.length
    await f.tapHeart({ rating })
    assert.equal(f.sent.length, before + 1)
    assert.equal(f.sent.at(-1).rating, rating)
  }
})

test('a downloaded song is liked as the song it is a download of', async() => {
  const f = await fixture({ playing: { id: 'download_1', progress: {}, metadata: { musicInfo: song('a') } } })
  await f.start()
  assert.equal(f.sent.at(-1).rating, false)
  await f.tapHeart({ rating: true })
  assert.deepEqual(f.love, [song('a')])
  assert.equal(f.sent.at(-1).rating, true)
})

test('liking the song in the app changes the heart of the system too', async() => {
  const f = await fixture()
  await f.start()
  await f.lists.addListMusics(LOVE, [song('a')])
  await f.wait()
  assert.equal(f.sent.at(-1).rating, true)
  await f.lists.removeListMusics(LOVE, ['kw_a'])
  await f.wait()
  assert.equal(f.sent.at(-1).rating, false)
})

test('the song information is not sent again for changes that do not concern the heart', async() => {
  const f = await fixture()
  await f.start()
  const before = f.sent.length
  await f.lists.addListMusics(LOVE, [song('b')])
  global.app_event.emit('myListMusicUpdate', ['another list'])
  await f.wait()
  assert.equal(f.sent.length, before)
})

test('liking a song before anything was played does not bring up the media controls', async() => {
  const f = await fixture()
  await f.lists.addListMusics(LOVE, [song('a')])
  await f.wait()
  assert.deepEqual(f.sent, [])
})

test('the player offers the heart to the system', async() => {
  let options
  const { updateOptions } = load('src/plugins/player/utils.ts', {
    'react-native-track-player': {
      __esModule: true,
      default: { updateOptions: async value => { options = value } },
      Capability: { Play: 'play', SetRating: 'rate' }, RatingType: { Heart: 'heart' }, Event: {}, State: {}, RepeatMode: {},
    },
    'react-native-background-timer': {}, './playList': {}, './hook': {}, '@/utils/fs': {}, '@/utils/tools': {}, '@/config': {},
  })
  await updateOptions()
  assert.equal(options.ratingType, 'heart')
  assert.ok(options.capabilities.includes('rate'))
  assert.ok(options.notificationCapabilities.includes('rate'), 'the notification has a heart as well')
})
