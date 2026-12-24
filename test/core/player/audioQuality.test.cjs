const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const { qualityFromFormat } = load('src/core/player/audioQuality.ts')

test('lossless streams are labelled by sample rate and bit depth', () => {
  assert.equal(qualityFromFormat({ mimeType: 'audio/flac', sampleRate: 44100, bitsPerSample: 16 }), 'flac')
  assert.equal(qualityFromFormat({ mimeType: 'audio/flac', sampleRate: 44100, bitsPerSample: 24 }), 'flac24bit')
  assert.equal(qualityFromFormat({ mimeType: 'audio/flac', sampleRate: 96000, bitsPerSample: 0 }), 'flac24bit')
  assert.equal(qualityFromFormat({ mimeType: 'audio/raw', sampleRate: 44100, bitsPerSample: 16 }), 'wav')
})

test('lossy streams are labelled by their bitrate', () => {
  assert.equal(qualityFromFormat({ mimeType: 'audio/mpeg', bitrate: 320000 }), '320k')
  assert.equal(qualityFromFormat({ mimeType: 'audio/mpeg', bitrate: 192000 }), '192k')
  assert.equal(qualityFromFormat({ mimeType: 'audio/mpeg', bitrate: 128000 }), '128k')
  assert.equal(qualityFromFormat({ mimeType: 'audio/mp4a-latm', bitrate: 96000 }), '128k')
  // VBR 320k 的平均码率常在 300k 上下
  assert.equal(qualityFromFormat({ mimeType: 'audio/mpeg', bitrate: 296000 }), '320k')
})

test('unknown format or bitrate is left to the source report', () => {
  assert.equal(qualityFromFormat({ mimeType: 'audio/mpeg', bitrate: -1 }), null)
  assert.equal(qualityFromFormat({ mimeType: null }), null)
  assert.equal(qualityFromFormat({}), null)
})

test('the player applies the detected quality only to the track that is loaded now', async() => {
  const events = new Map()
  const updates = []
  let register
  let loadedTrack = 'song-1__//0.1__//audio'
  global.app_event = { on() {}, off() {} }
  global.lx = { ...global.lx, playerStatus: { isInitialized: false } }
  load('src/plugins/player/service.ts', {
    'react-native-track-player': { __esModule: true, default: {
      registerPlaybackService: fn => { register = fn() },
      addEventListener: (event, fn) => events.set(event, fn),
    }, Event: { PlaybackAudioFormat: 'playback-audio-format' }, State: {} },
    './utils': { isEmpty: () => true }, '@/core/common': {}, '@/core/player/player': {}, '@/core/player/playingFavorite': {},
    './playList': { getCurrentTrackId: async() => '', getLoadedMusicIdentity: () => '', getLoadedTrackId: () => loadedTrack },
    '@/core/player/audioQuality': load('src/core/player/audioQuality.ts'),
    '@/core/player/playInfo': { setMusicInfo: info => updates.push(info) },
  }).default()
  await register()
  const onFormat = events.get('playback-audio-format')
  onFormat({ track: 'song-1__//0.1__//audio', mimeType: 'audio/flac', sampleRate: 44100, bitsPerSample: 16, bitrate: -1 })
  // 切歌后迟到的上一首事件、占位音轨、判断不了的格式都不改音质
  loadedTrack = 'song-2__//0.2__//audio'
  onFormat({ track: 'song-1__//0.1__//audio', mimeType: 'audio/mpeg', bitrate: 128000 })
  onFormat({ track: 'song-2__//0.3__//default', mimeType: 'audio/mpeg', bitrate: 128000 })
  onFormat({ track: 'song-2__//0.2__//audio', mimeType: 'audio/mpeg', bitrate: -1 })
  assert.deepEqual(updates, [{ quality: 'flac' }])
})
