const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { getFallbackEdit, getManagementRows } = load('src/screens/Home/Views/Setting/settings/Source/useSources.ts', {
  '@/store/userApi': {},
  '@/utils/musicSdk/api-source-info': [],
  '@/core/userApiSync/repos': require('../../src/core/userApiSync/repos'),
})

const order = 'player.fallbackSources'
const disabled = 'player.disabledFallbackSources'
const settings = { [order]: ['a', 'b', 'c'], [disabled]: ['a', 'c'] }

test('fallback menu actions apply to the source ID in the current order', () => {
  assert.equal(typeof getFallbackEdit, 'function', 'the fallback menu needs an ID-based edit')
  assert.deepEqual(getFallbackEdit(settings, 'b', 'up'), { [order]: ['b', 'a', 'c'] })
  assert.deepEqual(getFallbackEdit(settings, 'b', 'down'), { [order]: ['a', 'c', 'b'] })
  assert.equal(getFallbackEdit(settings, 'a', 'up'), null)
  assert.equal(getFallbackEdit(settings, 'c', 'down'), null)
  assert.equal(getFallbackEdit(settings, 'gone', 'up'), null)
  assert.deepEqual(settings[order], ['a', 'b', 'c'])
})

test('removing a fallback clears its disabled flag and retains the other entries', () => {
  assert.equal(typeof getFallbackEdit, 'function', 'the remove action needs an ID-based edit')
  assert.deepEqual(getFallbackEdit(settings, 'a', 'remove'), { [order]: ['b', 'c'], [disabled]: ['c'] })
  assert.equal(getFallbackEdit(settings, 'gone', 'remove'), null)
})

test('repository rows retain each group, including empty and collapsed groups, at a stable list index', () => {
  assert.equal(typeof getManagementRows, 'function', 'repository rows need a flat list of visible records')
  const groups = [
    { key: 'pdone', items: [{ id: 'a' }, { id: 'b' }] },
    { key: 'ikun', items: [] },
    { key: 'guoyue', items: [{ id: 'c' }] },
    { key: 'other', items: [] },
  ]
  assert.deepEqual(getManagementRows(groups, ['pdone', 'ikun']).map(row => row.id), [
    'group-pdone', 'script-a', 'script-b', 'group-ikun', 'empty-ikun', 'group-guoyue', 'group-other',
  ])
})
