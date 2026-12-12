const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const keys = load('src/core/platform/liked/keys.ts')
const { createLikedSync } = load('src/core/platform/liked/sync.ts', { './keys': keys })
const { createLikedReporter } = load('src/core/platform/liked/report.ts')
const zhCn = require('../../../src/lang/zh-cn.json')

const song = (source, id, meta = {}) => ({ id: `${source}_${id}`, name: `${source}-${id}`, singer: 's', source, interval: null, meta: { songId: String(id), albumName: '', ...meta } })
const deferred = () => {
  let complete
  const promise = new Promise(resolve => { complete = resolve })
  return { promise, resolve: complete }
}
const tick = () => new Promise(resolve => setImmediate(resolve))
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const ok = (songs, extra = {}) => ({ done: songs, skipped: [], failed: [], ...extra })

const createHarness = (overrides = {}) => {
  const calls = []
  const reports = []
  const reportCalls = []
  const synced = []
  const applied = []
  const serviceFor = provider => ({
    locate: async() => { throw new Error('unexpected locate') },
    list: async() => [],
    add: async songs => { calls.push([provider, 'add', songs.map(item => item.id)]); return ok(songs) },
    remove: async songs => { calls.push([provider, 'remove', songs.map(item => item.id)]); return ok(songs) },
  })
  const services = new Map()
  const deps = {
    isLoggedIn: () => true,
    generation: () => 0,
    service: provider => {
      if (!services.has(provider)) services.set(provider, serviceFor(provider))
      calls.push([provider, 'service'])
      return services.get(provider)
    },
    run: async(provider, task) => task(),
    // report 每次收到一次操作的全部失败报告；reports 摊平方便断言
    report: batch => {
      reportCalls.push(batch)
      reports.push(...batch)
    },
    onSynced: provider => { synced.push(provider) },
    onApplied: (provider, action, songs) => { applied.push([provider, action, songs.map(item => item.id)]) },
    ...overrides,
  }
  return { sync: createLikedSync(deps), calls, reports, reportCalls, synced, applied, services }
}

const operations = calls => calls.filter(call => call[1] != 'service')

test('added groups songs by platform and ignores KuGou and Kuwo songs', async() => {
  const { sync, calls, reports } = createHarness()
  await sync.added([song('wy', 1), song('tx', 'a'), song('kg', 'h'), song('wy', 2), song('kw', 9)])
  assert.deepEqual(operations(calls).sort(), [
    ['netease', 'add', ['wy_1', 'wy_2']],
    ['qq_music', 'add', ['tx_a']],
  ])
  assert.ok(!calls.some(call => call[0] == 'kugou'))
  assert.deepEqual(reports, [])
})

test('added with no platform songs does nothing', async() => {
  const { sync, calls } = createHarness()
  await sync.added([song('kg', 'h'), song('local', 'x')])
  await sync.removed([song('kw', 1)], [])
  assert.deepEqual(calls, [])
})

test('platforms that are not logged in are skipped without calling the service or reporting', async() => {
  const checked = []
  const { sync, calls, reports } = createHarness({
    isLoggedIn: async provider => { checked.push(provider); return provider == 'qq_music' },
  })
  await sync.added([song('wy', 1), song('tx', 'a')])
  await sync.removed([song('wy', 2)], [])
  assert.deepEqual(checked.sort(), ['netease', 'netease', 'qq_music'])
  assert.ok(!calls.some(call => call[0] == 'netease'))
  assert.deepEqual(operations(calls), [['qq_music', 'add', ['tx_a']]])
  assert.deepEqual(reports, [])
})

test('a failing login check skips silently', async() => {
  const { sync, calls, reports } = createHarness({ isLoggedIn: () => { throw new Error('storage unavailable') } })
  await sync.added([song('wy', 1)])
  assert.deepEqual(calls, [])
  assert.deepEqual(reports, [])
})

test('removed keeps songs that still have a copy with the same platform key in the remaining list', async() => {
  const { sync, calls } = createHarness()
  const keptWy = { ...song('wy', 1), id: 'duplicate-copy' }
  const keptTx = { ...song('tx', 'b', { songId: 'other-mid', id: 77 }), id: 'tx_dup' }
  await sync.removed(
    [song('wy', 1), song('wy', 2), song('tx', 'a'), song('tx', 'c', { id: 77 })],
    [keptWy, keptTx, song('kg', 'h')],
  )
  assert.deepEqual(operations(calls).sort(), [
    ['netease', 'remove', ['wy_2']],
    ['qq_music', 'remove', ['tx_a']],
  ])
})

test('removed does not call a platform when every song still has a copy', async() => {
  const { sync, calls } = createHarness()
  await sync.removed([song('wy', 1)], [{ ...song('wy', 1), id: 'copy' }])
  assert.deepEqual(calls, [])
})

test('serializes add then remove for the same provider', async() => {
  const gate = deferred()
  const order = []
  const harness = createHarness()
  const { sync } = harness
  const service = harness.services
  const make = provider => ({
    add: async songs => {
      order.push(`${provider}:add:start`)
      if (provider == 'netease') await gate.promise
      order.push(`${provider}:add:end`)
      return ok(songs)
    },
    remove: async songs => {
      order.push(`${provider}:remove:start`)
      return ok(songs)
    },
  })
  service.set('netease', make('netease'))
  service.set('qq_music', make('qq_music'))

  const add = sync.added([song('wy', 1)])
  await tick()
  const remove = sync.removed([song('wy', 1)], [])
  const other = sync.added([song('tx', 'a')])
  await other
  await tick()
  assert.deepEqual(order, ['netease:add:start', 'qq_music:add:start', 'qq_music:add:end'])

  gate.resolve()
  await Promise.all([add, remove])
  assert.deepEqual(order, ['netease:add:start', 'qq_music:add:start', 'qq_music:add:end', 'netease:add:end', 'netease:remove:start'])
})

test('a failed operation does not block the next one for the same provider', async() => {
  const harness = createHarness()
  harness.services.set('netease', {
    add: async() => { throw new Error('network down') },
    remove: async songs => ok(songs),
  })
  await harness.sync.added([song('wy', 1)])
  await harness.sync.removed([song('wy', 2)], [])
  assert.equal(harness.reports.length, 1)
  assert.equal(harness.reports[0].action, 'add')
  assert.deepEqual(harness.synced, ['netease'])
})

test('jobs queued before an account switch are dropped silently instead of running on the new account', async() => {
  const gate = deferred()
  const accounts = { netease: 1, qq_music: 1 }
  const harness = createHarness({ generation: provider => accounts[provider] })
  const order = []
  harness.services.set('netease', {
    add: async songs => { order.push(['add', songs.map(item => item.id)]); await gate.promise; return ok(songs) },
    remove: async songs => { order.push(['remove', songs.map(item => item.id)]); return ok(songs) },
  })
  harness.services.set('qq_music', {
    add: async songs => { order.push(['tx-add', songs.map(item => item.id)]); return ok(songs) },
  })
  const first = harness.sync.added([song('wy', 1)])
  await tick()
  // 账号 A 的删除排在加入后面；这时用户退出 A 登录 B
  const queued = harness.sync.removed([song('wy', 2)], [])
  await tick()
  accounts.netease = 2
  gate.resolve()
  await Promise.all([first, queued])
  assert.deepEqual(order, [['add', ['wy_1']]])
  assert.deepEqual(harness.reports, [])

  // 切换之后新排的任务照常在新账号上执行；别的平台不受影响
  await harness.sync.removed([song('wy', 3)], [])
  await harness.sync.added([song('tx', 'a')])
  assert.deepEqual(order, [['add', ['wy_1']], ['remove', ['wy_3']], ['tx-add', ['tx_a']]])
})

test('a job whose account changes while it waits for the login check is dropped silently', async() => {
  const accounts = { netease: 1 }
  const harness = createHarness({
    generation: provider => accounts[provider],
    isLoggedIn: async() => { accounts.netease = 2; return true },
  })
  await harness.sync.added([song('wy', 1)])
  assert.deepEqual(operations(harness.calls), [])
  assert.deepEqual(harness.reports, [])
})

test('auth expiry reports but stale account is silent', async() => {
  let failure = new Error('平台登录已失效，请重新登录')
  const { sync, reports, synced } = createHarness({ run: async() => { throw failure } })
  const songs = [song('wy', 1), song('wy', 2)]
  await sync.added(songs)
  assert.equal(reports.length, 1)
  assert.equal(reports[0].provider, 'netease')
  assert.equal(reports[0].action, 'add')
  assert.deepEqual(reports[0].failed.map(item => item.song.id), ['wy_1', 'wy_2'])
  assert.deepEqual(reports[0].failed.map(item => item.error), ['平台登录已失效，请重新登录', '平台登录已失效，请重新登录'])

  failure = Object.assign(new Error('账号或登录请求已改变'), { name: 'StaleAccountError' })
  await sync.removed([song('tx', 'a')], [])
  assert.equal(reports.length, 1)
  assert.deepEqual(synced, [])
})

test('skipped songs do not report', async() => {
  const harness = createHarness()
  const a = song('wy', 1)
  const b = song('tx', 'b')
  harness.services.set('netease', { add: async songs => ({ done: [], skipped: songs, failed: [] }) })
  harness.services.set('qq_music', { add: async songs => ({ done: [], skipped: [], failed: songs.map(item => ({ song: item, error: 'boom' })) }) })
  await harness.sync.added([a, b])
  assert.deepEqual(harness.reports, [{ provider: 'qq_music', action: 'add', failed: [{ song: b, error: 'boom' }] }])
  assert.deepEqual(harness.synced, [])

  harness.services.set('netease', { add: async songs => ({ done: songs.slice(0, 1), skipped: songs.slice(1), failed: [] }) })
  await harness.sync.added([a, song('wy', 2)])
  assert.equal(harness.reports.length, 1)
  assert.deepEqual(harness.synced, ['netease'])
})

test('one local operation reports every failed provider in a single call after all of them finish', async() => {
  const harness = createHarness()
  const gate = deferred()
  const [a, b] = [song('wy', 1), song('tx', 'b')]
  let wyFailed = false
  harness.services.set('netease', { add: async songs => { wyFailed = true; return { done: [], skipped: [], failed: songs.map(item => ({ song: item, error: 'wy down' })) } } })
  harness.services.set('qq_music', { add: async() => { await gate.promise; throw new Error('tx down') } })
  const pending = harness.sync.added([a, b])
  await tick()
  assert.ok(wyFailed)
  assert.deepEqual(harness.reportCalls, [])
  gate.resolve()
  await pending
  assert.equal(harness.reportCalls.length, 1)
  assert.deepEqual(harness.reportCalls[0].map(item => [item.provider, item.action, item.failed.map(f => [f.song.id, f.error])]).sort(), [
    ['netease', 'add', [['wy_1', 'wy down']]],
    ['qq_music', 'add', [['tx_b', 'tx down']]],
  ])
})

test('a platform that finishes long after another still ends up in the same dialog', async() => {
  const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(vars, name) ? String(vars[name]) : match)
  const t = (key, vars) => fill(zhCn[key], vars)
  const shown = []
  const reporter = createLikedReporter(async(title, message) => { shown.push({ title, message }) }, t, 10)
  const harness = createHarness({ report: reports => { for (const item of reports) reporter(item) } })
  harness.services.set('netease', { add: async() => { throw new Error('wy down') } })
  harness.services.set('qq_music', { add: async() => { await wait(60); throw new Error('tx down') } })
  await harness.sync.added([song('wy', 1), song('tx', 'b')])
  await wait(40)
  assert.equal(shown.length, 1)
  assert.match(shown[0].message, /wy down/)
  assert.match(shown[0].message, /tx down/)
})

// ---- src/event/listEvent.ts ----

const LIST_IDS = { DEFAULT: 'default', LOVE: 'love', TEMP: 'temp', WEBDAV: 'webdav' }

const loadListEvent = () => {
  const lists = new Map()
  const calls = []
  const getListMusics = async id => {
    if (!lists.has(id)) lists.set(id, [])
    return lists.get(id)
  }
  // 与 src/utils/listManage.ts 一样原地修改数组
  const listMusicRemove = async(id, ids) => {
    const list = await getListMusics(id)
    const next = list.filter(item => !ids.includes(item.id))
    list.splice(0, list.length, ...next)
    return [id]
  }
  const listMusicAdd = async(id, songs) => {
    const list = await getListMusics(id)
    for (const item of songs) if (!list.some(existing => existing.id == item.id)) list.push(item)
    return [id]
  }
  const listManage = {
    userLists: [],
    allMusicList: lists,
    getListMusics,
    listMusicAdd,
    listMusicRemove,
    listMusicMove: async(fromId, toId, songs) => [...await listMusicRemove(fromId, songs.map(item => item.id)), ...await listMusicAdd(toId, songs)],
    listMusicClear: async ids => { for (const id of ids) (await getListMusics(id)).length = 0; return ids },
    listMusicOverwrite: async(id, songs) => { lists.set(id, [...songs]); return [id] },
    listDataOverwrite: () => [],
    userListCreate() {},
    userListsUpdate() {},
    userListsRemove: () => [],
    userListsUpdatePosition() {},
    listMusicUpdateInfo: async() => [],
    listMusicUpdatePosition: async() => [],
  }
  global.app_event = { myListMusicUpdate() {} }
  const { createListEventHub } = load('src/event/listEvent.ts', {
    './Event': load('src/event/Event.ts'),
    '@/utils/data': { saveUserList: async() => {}, removeListMusics: async() => {}, saveListMusics: async() => {} },
    '@/utils/listManage': listManage,
    '@/config/constant': { LIST_IDS },
    '@/core/list': { setActiveList() {}, setUserList() {} },
    '@/store/list/state': { activeListId: '', allList: [] },
    '@/core/listProfile': { removeListProfiles: async() => {} },
    '@/core/platform/liked': {
      likedSync: {
        // 存原始数组，断言时再取 id：调度器拿到的数组之后不能再被本地操作改掉
        added: songs => { calls.push(['added', songs]); return Promise.resolve() },
        removed: (songs, remaining) => { calls.push(['removed', songs, remaining]); return Promise.resolve() },
      },
    },
  })
  const ids = () => calls.map(call => call.map(value => Array.isArray(value) ? value.map(item => item.id) : value))
  return { hub: createListEventHub(), lists, calls, ids }
}

test('listEvent sends local LOVE additions, moves and removals to the liked sync', async() => {
  const { hub, lists, ids } = loadListEvent()
  const [a, b, c] = [song('wy', 1), song('tx', 'b'), song('wy', 3)]
  await hub.list_music_add(LIST_IDS.LOVE, [a, b], 'bottom')
  await hub.list_music_add('user_1', [c], 'bottom')
  await hub.list_music_move('user_1', LIST_IDS.LOVE, [c], 'bottom')
  await hub.list_music_move(LIST_IDS.LOVE, 'user_2', [a], 'bottom')
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id, 'missing'])
  assert.deepEqual(ids(), [
    ['added', ['wy_1', 'tx_b']],
    ['added', ['wy_3']],
    ['removed', ['wy_1'], ['tx_b', 'wy_3']],
    ['removed', ['tx_b'], ['wy_3']],
  ])
  assert.deepEqual(lists.get(LIST_IDS.LOVE).map(item => item.id), ['wy_3'])
})

test('listEvent hands the liked sync a snapshot of LOVE that later local changes do not alter', async() => {
  const { hub, lists, ids } = loadListEvent()
  lists.set(LIST_IDS.LOVE, [song('wy', 1), song('wy', 2), song('wy', 3)])
  await hub.list_music_remove(LIST_IDS.LOVE, ['wy_1'])
  await hub.list_music_remove(LIST_IDS.LOVE, ['wy_2'])
  await hub.list_music_add(LIST_IDS.LOVE, [song('tx', 'z')], 'bottom')
  assert.deepEqual(ids(), [
    ['removed', ['wy_1'], ['wy_2', 'wy_3']],
    ['removed', ['wy_2'], ['wy_3']],
    ['added', ['tx_z']],
  ])
})

test('listEvent ignores remote operations, clear, overwrite and removals that skip platform sync', async() => {
  const { hub, lists, calls } = loadListEvent()
  const [a, b] = [song('wy', 1), song('tx', 'b')]
  await hub.list_music_add(LIST_IDS.LOVE, [a, b], 'bottom', true)
  await hub.list_music_move(LIST_IDS.LOVE, 'user_1', [a], 'bottom', true)
  await hub.list_music_move('user_1', LIST_IDS.LOVE, [a], 'bottom', true)
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id], true)
  await hub.list_music_add(LIST_IDS.LOVE, [b], 'bottom', true)
  await hub.list_music_remove(LIST_IDS.LOVE, [b.id], false, { platformSync: false })
  await hub.list_music_remove('user_1', ['wy_1'])
  await hub.list_music_overwrite(LIST_IDS.LOVE, [a, b])
  await hub.list_music_clear([LIST_IDS.LOVE])
  await hub.list_data_overwrite({ defaultList: [], loveList: [], userList: [] })
  assert.deepEqual(calls, [])
  assert.deepEqual(lists.get(LIST_IDS.LOVE), [])
})

test('onApplied reports songs the platform now matches (done and skipped) but not failed ones', async() => {
  const harness = createHarness()
  harness.services.set('netease', {
    add: async songs => ({ done: songs.slice(0, 1), skipped: songs.slice(1, 2), failed: songs.slice(2).map(item => ({ song: item, error: 'x' })) }),
    remove: async songs => ({ done: [], skipped: [], failed: songs.map(item => ({ song: item, error: 'x' })) }),
  })
  await harness.sync.added([song('wy', 1), song('wy', 2), song('wy', 3)])
  await harness.sync.removed([song('wy', 4)], [])
  assert.deepEqual(harness.applied, [['netease', 'add', ['wy_1', 'wy_2']]])
})
