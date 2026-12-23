const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { fixture, settle } = require('../../helpers/preload-playback.cjs')

test('the status says in one line that no source can play a song, and passes on what a source has to say', async t => {
  const f = fixture()
  t.after(f.dispose)
  f.state.isPlay = false
  global.app_event.on('error', () => {})
  const { resolveInOrder } = load('src/core/music/playbackSession.ts')
  const status = async attempt => {
    f.calls.length = 0
    f.resolver(async() => resolveInOrder(['one', 'two'], attempt))
    await f.player.setMusicUrl(f.songs[0])
    await settle()
    return f.calls.filter(call => !call.startsWith('resolve:')).at(-1)
  }
  assert.equal(await status(async() => { throw new Error('HTTP 500') }), 'player__no_source')
  assert.equal(await status(async() => { throw Object.assign(new Error('请先登录'), { scope: 'source' }) }), '请先登录')
})
