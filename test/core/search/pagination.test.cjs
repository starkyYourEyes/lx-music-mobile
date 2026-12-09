const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

test('aggregate pagination keeps results from providers that answered', async() => {
  const { createPagedSearch } = load('src/core/search/pagedSearch.ts')
  const state = { sources: ['kw', 'kg', 'all'], maxPages: { kw: 3, kg: 3 }, listInfos: { all: { limit: 10, page: 1, list: [], key: 'live' } } }
  let bothOffline = false
  const search = createPagedSearch(state, async(source, text, page) => {
    if (bothOffline || source === 'kw') throw new Error('offline')
    return source + page
  }, results => results)
  assert.deepEqual(await search('live', 2, 'all'), ['kg2'])
  bothOffline = true
  await assert.rejects(search('live', 3, 'all'), /offline/)
})

test('an older response cannot replace the results of a newer request for the same query', async() => {
  for (const type of ['music', 'songlist']) {
    const info = { list: [], key: null, limit: 10 }
    let pending = []
    const api = { search: () => new Promise(resolve => pending.push(resolve)) }
    const { search } = load(`src/core/search/${type}.ts`, {
      [`@/store/search/${type}/state`]: { listInfos: { kw: info } },
      [`@/store/search/${type}/action`]: { setListInfo(result) { return (info.list = result.list) } },
      './pagedSearch': load('src/core/search/pagedSearch.ts'),
      '@/utils/musicSdk': { kw: { musicSearch: api, songList: api } },
    })
    const older = search('query', 1, 'kw')
    const current = search('query', 1, 'kw', true)
    pending[1]({ list: ['current'], source: 'kw' })
    await current
    pending[0]({ list: ['old'], source: 'kw' })
    await older
    assert.deepEqual(info.list, ['current'])
  }
})

test('playlist search reaches the longest provider and remembers its own page count', () => {
  const state = { listInfos: { all: { list: [] }, kw: { list: [] } }, maxPages: {} }
  const actions = load('src/store/search/songlist/action.ts', {
    './state': state,
    '@/utils/common': { sortInsert: (array, item) => array.push(item), similar: () => 1 },
  }).default
  const result = (source, total, limit) => ({ list: [{ id: source, name: source }], source, total, limit })
  actions.setListInfo([result('kw', 10, 10), result('wy', 19, 6)], 1, 'query')
  assert.equal(state.maxPages.all, 4)
  actions.setListInfo(result('kw', 21, 10), 1, 'different')
  assert.equal(state.listInfos.kw.maxPage, 3)
  assert.equal(state.maxPages.kw, 1)
})

test('a partial aggregate response preserves page counts from the previous page', () => {
  for (const type of ['music', 'songlist']) {
    const state = { listInfos: { all: { list: [] } }, maxPages: {} }
    const actions = load(`src/store/search/${type}/action.ts`, {
      './state': state,
      '@/utils/common': { sortInsert() {}, similar() {}, arrPush() {} },
      '@/utils': { deduplicationList: list => list, toNewMusicInfo: song => song },
    }).default
    const result = (source, pages) => ({ source, total: pages * 10, limit: 10, allPage: pages, list: [] })
    actions.setListInfo([result('kw', 5), result('kg', 2)], 1, 'query')
    actions.setListInfo([result('kg', 2)], 2, 'query')
    assert.equal(state.listInfos.all.maxPage, 5)
  }
})

test('refresh supersedes a pending page and the footer retries the failed refresh', async() => {
  let mount
  const { useSearchResults } = load('src/screens/Home/Views/Search/useSearchResults.ts', {
    react: { useEffect: effect => { mount = effect }, useRef: current => ({ current }) },
  })
  const requests = []
  const visible = []
  const statuses = []
  const props = useSearchResults({ text: 'query', source: 'kw' }, {
    listInfos: { kw: { page: 1, maxPage: 2 } },
    search: (_, page, source, force) => new Promise((resolve, reject) => requests.push({ page, force, resolve, reject })),
    setList: (_, list) => visible.push(...list),
  })
  props.ref.current = { setStatus: status => statuses.push(status) }
  const unmount = mount()
  requests[0].resolve(['first'])
  await Promise.resolve()
  props.onLoadMore()
  props.onRefresh()
  assert.deepEqual(requests.map(r => [r.page, r.force]), [[1, false], [2, false], [1, true]])

  requests[1].resolve(['superseded'])
  requests[2].reject(new Error('offline'))
  await Promise.resolve()
  assert.deepEqual(visible, ['first'])
  assert.equal(statuses.at(-1), 'error')
  props.onLoadMore()
  assert.deepEqual([requests[3].page, requests[3].force], [1, true])
  requests[3].resolve(['fresh'])
  await Promise.resolve()
  assert.deepEqual(visible, ['first', 'fresh'])
  unmount()
})
