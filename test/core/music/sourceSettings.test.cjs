const assert = require('node:assert/strict')
const test = require('node:test')
const load = require('../../helpers/load-ts-module.cjs')
const settings = () => load('src/core/music/sourceSettings.ts')
const input = () => ({
  'common.apiSource': 'user_api_A',
  'common.apiSourceByPlatform': { wy: 'gdstudio' },
  'player.fallbackSources': ['gdstudio', 'user_api_B', 'user_api_B'],
  'player.disabledFallbackSources': [],
})
test('platform source replaces global primary and deduplicates explicit fallbacks', () => {
  const { getOrderedSourceIds } = settings()
  const ids = new Set(['gdstudio', 'user_api_A', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(input(), 'wy', ids), ['gdstudio', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(input(), 'tx', ids), ['user_api_A', 'gdstudio', 'user_api_B'])
})
test('disabled fallback role does not disable primary or platform role', () => {
  const value = { ...input(), 'player.disabledFallbackSources': ['gdstudio', 'user_api_A'] }
  const { getOrderedSourceIds } = settings()
  const ids = new Set(['gdstudio', 'user_api_A', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(value, 'wy', ids), ['gdstudio', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(value, 'tx', ids), ['user_api_A', 'user_api_B'])
})
test('unknown registry preserves saved references; authoritative deletion reconciles them without mutation', () => {
  const { normalizeSourceSettings, getOrderedSourceIds } = settings()
  const original = input()
  const copy = structuredClone(original)
  assert.equal(normalizeSourceSettings(original)['common.apiSource'], 'user_api_A')
  assert.deepEqual(normalizeSourceSettings(original, new Set())['common.apiSourceByPlatform'], {})
  const ids = new Set(['user_api_A', 'user_api_B'])
  assert.deepEqual(getOrderedSourceIds(original, 'wy', ids), ['user_api_A', 'user_api_B'])
  assert.deepEqual(normalizeSourceSettings(original, ids)['player.fallbackSources'], ['user_api_B'])
  assert.deepEqual(original, copy)
})
test('old or malformed settings become safe new objects without installing a default source', () => {
  const { normalizeSourceSettings } = settings()
  assert.deepEqual(normalizeSourceSettings({ 'common.apiSource': 'user_api_A', 'player.fallbackSources': ['x', null, 'x'], 'common.apiSourceByPlatform': { wy: 'gdstudio', tx: 3, bad: 'x' } }), {
    'common.apiSource': 'user_api_A', 'common.apiSourceByPlatform': { wy: 'gdstudio' }, 'player.fallbackSources': ['x'], 'player.disabledFallbackSources': [],
  })
  assert.equal(normalizeSourceSettings({})['common.apiSource'], '')
})

test('unrelated settings updates do not invalidate source configuration through new array identities', () => {
  const current = { ...input(), version: '2.6', 'player.fallbackSources': ['user_api_B'], 'player.playbackRate': 1 }
  const config = load('src/config/setting.ts', {
    '@/config/constant': {}, '@/config/defaultSetting': current, '@/plugins/storage': {}, './migrateSetting': {},
    '@/store/setting/state': { setting: current }, './migrate': {}, '@/utils/tools': {}, '@/utils': {},
    '@/core/music/sourceSettings': settings(),
    '@/core/music/audioCacheSetting': {},
    '@/theme/palette': {},
  })
  assert.deepEqual(config.updateSetting({ 'player.playbackRate': 1.25 }).updatedSettingKeys, ['player.playbackRate'])
  const change = config.updateSetting({ 'common.apiSourceByPlatform': { tx: 'user_api_B' } })
  assert.deepEqual(change.updatedSettingKeys, ['common.apiSourceByPlatform'])
  assert.deepEqual(change.setting['common.apiSourceByPlatform'], { tx: 'user_api_B' })
})

test('full restore keeps built-in and surviving local selections without applying remote device preferences', () => {
  const backup = require('../../../src/core/backup/fullHelpers.js')
  const stats = require('../../../src/core/netease/helpers.js')
  const current = { ...input(), 'common.apiSource': 'gdstudio', 'common.apiSourceByPlatform': { wy: 'gdstudio', tx: 'user_api_A', kw: 'missing' } }
  const record = { type: 'allData_v2', playList: [], setting: { 'common.apiSource': 'remote', 'common.apiSourceByPlatform': { tx: 'remote' } }, mobile: { version: 1, userApis: [{ id: 'user_api_A', name: 'A', description: '', author: '', homepage: '', version: '1', script: '/* source */' }], recentPlay: [], listeningTime: stats.createDefaultListeningTimeStats() } }
  const restored = backup.prepareFullRestore(record, current)[0][1]
  assert.equal(restored['common.apiSource'], 'gdstudio')
  assert.deepEqual(restored['common.apiSourceByPlatform'], { wy: 'gdstudio', tx: 'user_api_A' })
  assert.deepEqual(restored['player.fallbackSources'], ['gdstudio'])
  assert.equal(Object.hasOwn(backup.portableSettings(current), 'common.apiSourceByPlatform'), false)
})
