const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

test('shuffle and repeat buttons map onto the single play mode', () => {
  const { toggleShuffle, cycleRepeat, describePlayMode } = load('src/core/player/playModeButtons.ts')
  for (const [mode, repeat, next] of [
    ['listLoop', 'all', 'singleLoop'],
    ['singleLoop', 'one', 'list'],
    ['list', 'off', 'none'],
    ['none', 'stopAfter', 'listLoop'],
  ]) {
    assert.deepEqual(describePlayMode(mode), { shuffle: false, repeat })
    assert.equal(cycleRepeat(mode), next)
    const shuffled = toggleShuffle(mode, null)
    assert.deepEqual(shuffled, { mode: 'random', lastNonRandom: mode })
    assert.equal(toggleShuffle(shuffled.mode, shuffled.lastNonRandom).mode, mode)
  }
  assert.deepEqual(describePlayMode('random'), { shuffle: true, repeat: 'off' })
  assert.equal(toggleShuffle('random', null).mode, 'listLoop')
})

test('repeat from random goes to list loop', () => {
  const { cycleRepeat } = load('src/core/player/playModeButtons.ts')
  assert.equal(cycleRepeat('random'), 'listLoop')
})

test('external mode changes remember the previous mode while the player screen is closed', () => {
  const state = { setting: { 'player.togglePlayMethod': 'none' } }
  global.state_event = { configUpdated() {} }
  const { default: actions, getLastNonRandomMode } = load('src/store/setting/action.ts', {
    './state': state,
    '@/config/setting': { updateSetting: patch => ({
      setting: { ...state.setting, ...patch },
      updatedSettingKeys: Object.keys(patch),
      updatedSetting: patch,
    }) },
  })
  actions.updateSetting({ 'player.togglePlayMethod': 'random' })
  actions.updateSetting({ 'player.volume': 0.5 })
  assert.equal(getLastNonRandomMode(), 'none')
  actions.updateSetting({ 'player.togglePlayMethod': 'singleLoop' })
  actions.updateSetting({ 'player.togglePlayMethod': 'random' })
  assert.equal(getLastNonRandomMode(), 'singleLoop')
})
