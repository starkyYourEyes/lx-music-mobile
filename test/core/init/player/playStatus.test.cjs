const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const load = require('../../../helpers/load-ts-module.cjs')

/** 每次更新通知栏记一条：在不在放、是不是一定要更新 */
const setup = () => {
  const updates = []
  const events = global.app_event = new EventEmitter()
  const player = { playMusicInfo: { musicInfo: { id: 'a' } }, musicInfo: { id: 'a' }, isPlay: false, lastLyric: '' }
  load('src/core/init/player/playStatus.ts', {
    '@/plugins/player': { updateMetaData: async(_info, isPlay, _lyric, force = false) => { updates.push({ isPlay, force }) } },
    '@/store/player/state': player,
  }).default()
  const send = (...names) => { for (const name of names) { if (name == 'play' || name == 'pause') player.isPlay = name == 'play'; events.emit(name) } return updates.splice(0) }
  return { send }
}

test('播放和暂停时更新通知栏，状态没变就不更新', () => {
  const { send } = setup()
  assert.deepEqual(send('play'), [{ isPlay: true, force: false }])
  assert.deepEqual(send('play'), [])
  assert.deepEqual(send('pause'), [{ isPlay: false, force: false }])
  assert.deepEqual(send('pause'), [])
})

test('拖动进度或缓冲以后，通知栏的进度和按钮要重新报一次', () => {
  const { send } = setup()
  send('play')
  // 通知栏可能正好在缓冲时更新过，那时它显示的是没有在放
  assert.deepEqual(send('playerWaiting', 'play'), [{ isPlay: true, force: true }])
  assert.deepEqual(send('play'), [])
  send('pause')
  // 暂停时拖动
  assert.deepEqual(send('playerLoadstart', 'pause'), [{ isPlay: false, force: true }])
  assert.deepEqual(send('pause'), [])
})
