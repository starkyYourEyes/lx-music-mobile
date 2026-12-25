// 听歌时间同步接到手机统计、存储、同步连接和页面上的部分。同步规则本身在 test/shared/listeningSync.test.cjs 里
const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')
const helpers = require('../../src/core/netease/helpers.js')

const constants = load('src/config/constant.ts')
const { listeningTimeStats: statsKey, listeningTimeSync: syncKey } = constants.storageDataPrefix
const today = helpers.getLocalDateKey(new Date())
const pcId = '00000001-0000-4000-8000-000000000001'
const song = id => ({ id, source: 'kw', name: `歌${id}`, singer: '歌手' })
const settle = async() => { for (let i = 0; i < 30; i++) await new Promise(resolve => { setImmediate(resolve) }) }
const createStats = (extra = {}) => ({ ...helpers.createDefaultListeningTimeStats(), countStartedAt: 1000, ...extra })
/** 听过一首歌 60 秒、播放 2 次 */
const heard = () => createStats({ totalSeconds: 60, totalPlayCount: 2, daily: { [today]: 60 }, songs: { 'kw:a': { ...song('a'), seconds: 60, playCount: 2 } } })

/** 手机上的数据库，应用重启后还在 */
const createDatabase = (data = {}) => {
  const rows = new Map(Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]))
  let recovery = new Map()
  return {
    get: key => rows.has(key) ? JSON.parse(rows.get(key)) : null,
    native: {
      initialized: async() => true,
      read: async key => rows.get(key) ?? null,
      async write(entries, removals, snapshot) {
        if (snapshot) recovery = new Map(rows)
        for (const [key, value] of entries) rows.set(key, value)
      },
      async recover() {
        rows.clear()
        for (const [key, value] of recovery) rows.set(key, value)
      },
    },
  }
}

/** 启动一次应用。之前那次就算没关干净，也只剩下存进数据库的东西 */
const launch = async database => {
  global.state_event = load('src/event/stateEvent.ts', { './Event': load('src/event/Event.ts') }).createStateEventHub()
  const logs = []
  const storage = load('src/plugins/storage.ts', {
    'react-native': { NativeModules: { UserData: database.native } }, './legacyStorage': {}, '@react-native-async-storage/async-storage': {}, '@/core/platform/credentials': {},
  })
  const data = {
    getListeningTimeStats: async() => storage.getData(statsKey),
    saveListeningTimeStats: async stats => storage.saveData(statsKey, stats),
    getRecentPlayList: async() => [], userApiRepository: { readAll: async() => [] },
  }
  const state = load('src/store/listeningTime/state.ts', { '@/core/netease/helpers': helpers }).default
  const player = { playMusicInfo: { musicInfo: song('a') } }
  const action = load('src/store/listeningTime/action.ts', {
    '@/store/player/state': player, '@/core/netease/helpers': helpers, '@/utils/data': data, '@/utils/common': load('src/utils/common.ts'), './state': state,
  })
  const listeningTimeSync = load('src/core/listeningTimeSync.ts', {
    'react-native-background-timer': { setTimeout: (callback, ms) => setTimeout(callback, ms), clearTimeout: timer => { clearTimeout(timer) } },
    '@/config/constant': constants, '@/plugins/storage': storage, '@/plugins/sync/log': { r_warn(...args) { logs.push(args) }, r_error(...args) { logs.push(args) } },
    '@/shared/listeningTime/sync': load('src/shared/listeningTime/sync.ts'), '@/store/listeningTime/action': action, '@/store/listeningTime/state': state,
  })
  const setting = { 'player.volume': 1 }
  const backup = load('src/core/backup/full.ts', {
    '@/plugins/storage': storage, '@/screens/Home/Views/Setting/settings/Backup/actions': { getAllListsForBackup: async() => [] }, '@/utils/data': data,
    '@/store/setting/state': { setting }, './fullHelpers': require('../../src/core/backup/fullHelpers.js'), '@/store/listeningTime/action': action,
    '@/core/listeningTimeSync': listeningTimeSync, '@/core/player/player': { pause: async() => {} }, '@/core/music/playbackSession': { playbackCoordinator: { invalidate() {} } },
    '@/core/sourceRuntime': { invalidateSourceRuntimes: async() => {} }, '@/theme/palette': {},
  })
  const handler = load('src/plugins/sync/client/modules/listeningTime/handler.ts', { '@/core/listeningTimeSync': listeningTimeSync }).default
  await action.initListeningTimeStats()
  return {
    ...listeningTimeSync, ...backup, handler, logs, action,
    /** 又听了一段时间 */
    async listen(id, seconds) {
      player.playMusicInfo.musicInfo = song(id)
      action.beginCurrentListeningSession(player.playMusicInfo.musicInfo)
      action.acceptCurrentListeningSession(action.getCurrentListeningSessionId())
      action.addCurrentListeningTime(seconds)
      await settle()
    },
    async summary() {
      const overview = await listeningTimeSync.getListeningOverview()
      return overview && [overview.totalSeconds, overview.totalPlayCount, Object.fromEntries(Object.entries(overview.songs).map(([key, { seconds, playCount }]) => [key, [seconds, playCount]])), overview.devices]
    },
  }
}
/** 同步服务的连接，按服务端的顺序走一遍 */
const connect = async(app, { revisions = {}, updates = [] } = {}) => {
  const closers = []
  const socket = {
    moduleReadys: {},
    uploads: [],
    onClose(callback) { closers.push(callback) },
    close() { for (const callback of closers) callback() },
    remoteQueueListeningTime: {
      async listening_sync_push(upload) {
        socket.uploads.push(upload)
        return `phone:${socket.uploads.length + 1}`
      },
    },
  }
  const { known } = await app.handler.listening_sync_get_state(socket)
  const uploads = await app.handler.listening_sync_apply(socket, { name: '手机', revisions: { ...revisions, ...Object.fromEntries(updates.map(({ id, revision }) => [id, revision])) }, updates })
  await app.handler.listening_sync_finished(socket, Object.fromEntries(uploads.map(({ id }) => [id, 'phone:1'])))
  return { socket, uploads, ids: Object.keys(known) }
}
const pcUpdate = { id: pcId, name: '电脑', revision: 'pc:1', ms: 5_900, plays: 1, days: { [today]: 5_900 }, songs: [{ ...song('a'), ms: 900, plays: 0 }, { ...song('b'), ms: 5_000, plays: 1 }] }

test.beforeEach(() => { test.mock.timers.enable({ apis: ['setTimeout'] }) })
test.afterEach(() => { test.mock.timers.reset(); delete global.state_event })

test('连接后上传手机的统计，合计里有其他设备的；重启后没连上时也有上次的合计', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  assert.equal(await app.getListeningOverview(), null)
  assert.equal(database.get(syncKey), null, '没有同步过时不留下任何东西')

  const { uploads, ids } = await connect(app, { updates: [pcUpdate] })
  assert.match(ids[0], /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.deepEqual(uploads, [{ id: ids[0], from: '', ms: 60_000, plays: 2, since: 1000, days: { [today]: 60_000 }, songs: [{ ...song('a'), ms: 60_000, plays: 2 }] }])
  const summary = [65, 3, { 'kw:a': [60, 2], 'kw:b': [5, 1] }, [{ name: '电脑', seconds: 5 }]]
  assert.deepEqual(await app.summary(), summary)
  const overview = await app.getListeningOverview()
  assert.deepEqual([overview.countStartedAt, overview.daily, overview.songs['kw:b'].name], [1000, { [today]: 65 }, '歌b'])

  const again = await launch(database)
  assert.deepEqual(await again.summary(), summary)
  assert.deepEqual((await connect(again, { revisions: { [ids[0]]: 'phone:1', [pcId]: 'pc:1' } })).uploads, [], '编号没有变，服务端都有了')
})

test('播放时隔 30 秒上传变化的部分，断开以后不再上传', async() => {
  const app = await launch(createDatabase({ [statsKey]: heard() }))
  const { socket, ids } = await connect(app)
  const wait = async() => {
    test.mock.timers.tick(30_000)
    await settle()
  }
  await app.listen('a', 1)
  app.action.addCurrentListeningTime(1)
  await app.listen('b', 14)
  await wait()
  await wait()
  await app.listen('b', 5)
  await wait()
  assert.deepEqual(socket.uploads.map(({ id, from, ms, plays, songs }) => [id, from, ms, plays, songs.map(({ id, ms, plays }) => [id, ms, plays])]), [
    [ids[0], 'phone:1', 76_000, 4, [['a', 62_000, 3], ['b', 14_000, 1]]],
    [ids[0], 'phone:2', 81_000, 5, [['b', 19_000, 2]]],
  ])
  socket.close()
  await app.listen('b', 5)
  await wait()
  assert.equal(socket.uploads.length, 2)
  assert.deepEqual(app.logs, [])
})

test('上传的都已经存盘，应用崩溃后不会比服务端少', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  app.action.addCurrentListeningTime(7) // 平时隔 2 秒才存
  assert.equal(database.get(statsKey).totalSeconds, 60)
  const { uploads } = await connect(app)
  assert.deepEqual([uploads[0].ms, database.get(statsKey).totalSeconds], [67_000, 67])
})

test('存储出错时不上传，页面仍显示本机的', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  database.native.read = async() => { throw new Error('storage failed') }
  await assert.rejects(connect(app), /storage failed/)
  assert.equal(await app.getListeningOverview(), null)
  assert.equal(app.logs.length, 1)
})

test('恢复完整备份以后先停止同步，重启后合计不变，再听的照样往上加', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  const { socket, ids } = await connect(app, { updates: [pcUpdate] })
  const backup = JSON.parse(JSON.stringify(await app.createFullBackup()))
  assert.deepEqual([backup.mobile.listeningTime.totalSeconds, backup.mobile.listeningTimeSync.id, backup.mobile.listeningTimeSync.devices], [60, ids[0], {}], '不带其他设备的')

  await app.listen('c', 40)
  test.mock.timers.tick(30_000)
  await settle()
  const summary = [105, 4, { 'kw:a': [60, 2], 'kw:b': [5, 1], 'kw:c': [40, 1] }, [{ name: '电脑', seconds: 5 }]]
  assert.deepEqual(await app.summary(), summary)
  await app.restoreFullBackup(backup)
  assert.equal(database.get(statsKey).totalSeconds, 60)
  // 提示重启的这段时间，内存里还是旧的统计
  await app.listen('c', 40)
  test.mock.timers.tick(60_000)
  await settle()
  assert.equal(socket.uploads.length, 1)
  await assert.rejects(connect(app), /restart/)

  const again = await launch(database)
  assert.deepEqual(await again.summary(), summary)
  const revisions = { [ids[0]]: 'phone:2', [pcId]: 'pc:1' }
  assert.deepEqual((await connect(again, { revisions })).uploads, [], '以前的都在服务端了')
  await again.listen('c', 10)
  test.mock.timers.tick(30_000)
  await settle()
  assert.deepEqual([(await again.summary())[0], database.get(syncKey).id == ids[0]], [115, false])
  assert.deepEqual(again.logs, [])
})

test('恢复没有同步数据的旧备份、只恢复设置、撤销恢复', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  await connect(app, { updates: [pcUpdate] })
  const { mobile: { listeningTimeSync, ...mobile }, ...backup } = JSON.parse(JSON.stringify(await app.createFullBackup()))
  await app.listen('c', 40)
  await app.action.saveListeningTimeStatsNow()
  const before = [database.get(statsKey).totalSeconds, database.get(syncKey)]
  await app.restoreFullBackup({ ...backup, mobile })
  assert.deepEqual([database.get(statsKey).totalSeconds, database.get(syncKey).base.ms], [60, 60_000])

  const reverted = await launch(database)
  assert.equal((await reverted.summary())[0], 105)
  await reverted.revertBackup()
  assert.deepEqual([database.get(statsKey).totalSeconds, database.get(syncKey)], before)
  await assert.rejects(connect(reverted), /restart/)

  const last = await launch(database)
  await last.restoreFullBackup(await last.createFullBackup(true))
  assert.deepEqual([database.get(statsKey).totalSeconds, database.get(syncKey)], before)
  await assert.rejects(connect(last), /restart/, '存储已经停写，统计存不下来')
})

test('没有同步过的手机恢复没有同步数据的备份，不留下同步数据', async() => {
  const database = createDatabase({ [statsKey]: heard() })
  const app = await launch(database)
  const backup = await app.createFullBackup()
  assert.equal(backup.mobile.listeningTimeSync, null)
  await app.restoreFullBackup(backup)
  assert.deepEqual([database.get(statsKey).totalSeconds, database.get(syncKey)], [60, null])
})

test('听歌时间页面：关着同步时只有本机的，开着时算好合计才显示，之后跟着变化更新', async() => {
  const app = await launch(createDatabase({ [statsKey]: heard() }))
  await connect(app, { updates: [pcUpdate] })
  const setting = { 'sync.enable': false }
  let effects = []
  const { useListeningOverview } = load('src/store/listeningTime/hook.ts', {
    react: { ...React, useEffect: (effect, deps) => { React.useMemo(() => { effects.push(effect) }, deps) } },
    '@/core/listeningTimeSync': app, '@/store/setting/hook': { useSettingValue: key => setting[key] },
    './state': { listeningTimeStats: heard() },
  })
  const renderer = new Renderer()
  const closers = []
  const Page = () => React.createElement('Page', { overview: useListeningOverview() })
  const show = () => {
    renderer.render(React.createElement(Page))
    const mounted = effects
    effects = []
    closers.push(...mounted.map(effect => effect()).filter(Boolean))
    return renderer.getRenderOutput().props.overview
  }
  const summarize = overview => overview && [overview.totalSeconds, overview.devices.length]
  assert.deepEqual(summarize(show()), [60, 0])
  setting['sync.enable'] = true
  assert.equal(show(), null, '不先显示本机的数字再跳成合计')
  await settle()
  assert.deepEqual(summarize(show()), [65, 1])

  await app.listen('a', 10)
  assert.deepEqual(summarize(show()), [65, 1])
  test.mock.timers.tick(5_000)
  await settle()
  assert.deepEqual(summarize(show()), [75, 1])
  await app.handler.onListeningSyncUpdate({}, [{ ...pcUpdate, revision: 'pc:2', from: 'pc:1', ms: 7_000, songs: [] }])
  await settle()
  assert.deepEqual(summarize(show()), [77, 1])

  for (const close of closers) close()
  await app.listen('a', 10)
  test.mock.timers.tick(5_000)
  await settle()
  assert.deepEqual(summarize(renderer.getRenderOutput().props.overview), [77, 1])
  setting['sync.enable'] = false
  assert.equal(show().devices.length, 0)
})
