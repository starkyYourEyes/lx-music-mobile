const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

/** playing：应用里的歌词和桌面歌词从哪里（毫秒）开始往下走，停着时是 null */
const createLyric = t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const state = { isPlay: true, musicInfo: {}, progress: {} }
  const playing = { app: null, desktop: null }
  let setPosition
  const lyric = load('src/core/lyric.ts', {
    '@/plugins/lyric': { play(time) { playing.app = time }, pause() { playing.app = null }, setPlaybackRate() {} },
    '@/core/desktopLyric': {
      async playDesktopLyric(time) { playing.desktop = time }, async pauseDesktopLyric() { playing.desktop = null }, async setDesktopLyricPlaybackRate() {},
    },
    '@/plugins/player': { getPosition: async() => new Promise(resolve => { setPosition = resolve }) },
    '@/store/player/state': state,
  })
  return {
    lyric,
    playing,
    pause() {
      state.isPlay = false
      lyric.pause()
    },
    async answerPosition(seconds) {
      setPosition(seconds)
      await new Promise(resolve => { setImmediate(resolve) })
    },
  }
}

test('问到放到哪里以后，歌词从那里往下走；这之前就暂停了的话停着不动', async t => {
  const { lyric, playing, pause, answerPosition } = createLyric(t)
  lyric.play()
  await answerPosition(12)
  assert.deepEqual(playing, { app: 12000, desktop: 12000 })
  lyric.play()
  pause()
  await answerPosition(13)
  assert.deepEqual(playing, { app: null, desktop: null })
})

test('换了倍速以后，歌词从现在的位置往下走；马上又暂停的话停着不动', async t => {
  const { lyric, playing, pause, answerPosition } = createLyric(t)
  await lyric.setPlaybackRate(1.5)
  t.mock.timers.tick(1)
  await answerPosition(12)
  assert.deepEqual(playing, { app: 12000, desktop: 12000 })
  await lyric.setPlaybackRate(1)
  pause()
  t.mock.timers.tick(1)
  await answerPosition(13)
  assert.deepEqual(playing, { app: null, desktop: null })
})
