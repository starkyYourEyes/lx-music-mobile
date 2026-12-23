const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const messages = require('../../../src/lang/zh-cn.json')

test('the platforms are named in the style of the settings', () => {
  let type = 'alias'
  const { useSourceNames } = load('src/store/common/hook.ts', {
    react: { useMemo: create => create() }, './state': {},
    '@/lang': { useI18n: () => key => messages[key] }, '@/store/setting/hook': { useSettingValue: () => type },
  })
  assert.deepEqual(useSourceNames(), { kw: '小蜗音乐', kg: '小枸音乐', tx: '小秋音乐', wy: '小芸音乐', mg: '小蜜音乐' })
  type = 'real'
  assert.deepEqual(useSourceNames(), { kw: '酷我音乐', kg: '酷狗音乐', tx: '企鹅音乐', wy: '网易音乐', mg: '咪咕音乐' })
})
