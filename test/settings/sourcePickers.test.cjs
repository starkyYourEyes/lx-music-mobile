const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const repos = require('../../src/core/userApiSync/repos')

const scripts = [
  { id: 'user_api_first', name: 'Radio', remote: { repository: 'Macrohard0001/lx-ikun-music-sources' } },
  { id: 'user_api_local', name: 'Local' },
  { id: 'user_api_second', name: 'Radio `https://example.test`', remote: { repository: 'pdone/lx-music-source' } },
  { id: 'user_api_third', name: 'Jazz', remote: { repository: 'guoyue2010/lxmusic-' } },
]
const { useSources, countLocalUserApis, groupSourcesByRepository, getDefaultExpandedGroups, resolvePrimaryGroup, getFallbackPickerItems, toSourceMenuItem } = load(
  'src/screens/Home/Views/Setting/settings/Source/useSources.ts', {
    '@/store/userApi': { useUserApiList: () => scripts },
    '@/utils/musicSdk/api-source-info': require('../../src/core/music/builtinSources').builtinSources,
    '@/core/userApiSync/repos': repos,
  })

test('import limit counts only locally imported sources', () => {
  const local = Array.from({ length: 19 }, (_, i) => ({ id: `local-${i}` }))
  const unregistered = { id: 'custom', remote: { repository: 'example/custom-sources' } }
  const registered = repos.GITHUB_USER_API_REPOS.map(({ key, repository }) => ({ id: key, remote: { repository } }))

  assert.equal(countLocalUserApis([...local, unregistered, ...registered]), 20)
  assert.equal(countLocalUserApis(registered), 0)
})

test('groups by repository with builtin and local in other', () => {
  const builtin = { id: 'builtin', name: 'Built-in' }
  const gd = { id: 'gdstudio', name: 'GD 音乐台' }
  assert.deepEqual(groupSourcesByRepository([builtin, ...scripts, gd]), [
    { key: 'pdone', items: [scripts[2]] },
    { key: 'ikun', items: [scripts[0]] },
    { key: 'guoyue', items: [scripts[3]] },
    { key: 'other', items: [builtin, scripts[1], gd] },
  ])
  assert.deepEqual(groupSourcesByRepository([]).map(group => [group.key, group.items.length]),
    [['pdone', 0], ['ikun', 0], ['guoyue', 0], ['other', 0]])
})

test('only the primary source group starts expanded', () => {
  const groups = groupSourcesByRepository(scripts)
  for (const [primaryId, expectedGroup] of [
    ['user_api_first', 'ikun'],
    ['user_api_second', 'pdone'],
    ['user_api_third', 'guoyue'],
    ['user_api_local', 'other'],
    ['gdstudio', 'other'],
    ['missing', 'other'],
    ['', 'other'],
  ]) {
    assert.deepEqual(getDefaultExpandedGroups(groups, primaryId), [expectedGroup])
  }
  assert.deepEqual(getDefaultExpandedGroups(groupSourcesByRepository([]), ''), ['other'])
})

test('picker labels distinguish same-named scripts by repository', () => {
  assert.deepEqual(useSources().map(source => source.label), [
    'GD 音乐台', 'Radio · ikun', 'Local', 'Radio · pdone', 'Jazz · guoyue',
  ])
})

test('single-line picker options preserve the repository suffix when long names are truncated', () => {
  const name = 'Long source name '.repeat(12)
  for (const repo of ['ikun', 'pdone']) {
    const label = name + '· ' + repo
    const option = toSourceMenuItem({ id: repo, label })
    assert.equal(option.label, label)
    assert.equal(option.ellipsizeMode, 'middle')
  }
})

test('primary group follows the initial source and stays put after removal or fallback', () => {
  const groups = groupSourcesByRepository(useSources())
  assert.equal(resolvePrimaryGroup(null, 'user_api_first', groups), 'ikun')
  assert.equal(resolvePrimaryGroup(null, 'gdstudio', groups), 'other')
  assert.equal(resolvePrimaryGroup(null, 'missing', groups), 'other')
  assert.equal(resolvePrimaryGroup('pdone', 'user_api_first', groups), 'pdone')
  const afterRemoval = groupSourcesByRepository(useSources().filter(source => source.id != 'user_api_first'))
  assert.equal(resolvePrimaryGroup('ikun', 'user_api_first', afterRemoval), 'ikun')
  assert.equal(resolvePrimaryGroup('ikun', 'gdstudio', afterRemoval), 'ikun')
})

test('fallback search preserves hidden selections and adds only available sources in list order', () => {
  const sources = useSources()
  const existing = ['user_api_local']
  const checked = ['user_api_second', 'removed', 'user_api_local', 'user_api_first']
  const result = getFallbackPickerItems(sources, existing, ' PDONE  radio ', checked)
  assert.deepEqual(result.visible.map(item => item.id), ['user_api_second'])
  assert.deepEqual(result.selectedIds, ['user_api_first', 'user_api_second'])
  assert.deepEqual(getFallbackPickerItems(sources, existing, 'Local', checked).visible, [])
  assert.deepEqual(getFallbackPickerItems(sources, existing, '', []).selectedIds, [])
})
