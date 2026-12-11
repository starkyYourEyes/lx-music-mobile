const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const zhCn = require('../../../src/lang/zh-cn.json')
const { likedProvider, likedKeys, sameLikedSong } = load('src/core/platform/liked/keys.ts')
const { formatLikedReports, createLikedReporter } = load('src/core/platform/liked/report.ts')

const fill = (text, vars = {}) => text.replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(vars, name) ? String(vars[name]) : match)
const t = (key, vars) => {
  if (zhCn[key] == null) throw new Error(`missing i18n key: ${key}`)
  return fill(zhCn[key], vars)
}
const song = (source, id, meta = {}) => ({ id, name: `${source}-${id}`, singer: 's', source, interval: null, meta: { albumName: '', ...meta } })
const failures = (count, error = 'boom') => Array.from({ length: count }, (_, i) => ({ song: { ...song('wy', `wy_${i + 1}`), name: `歌${i + 1}` }, error }))
const deferred = () => {
  let complete
  const promise = new Promise(resolve => { complete = resolve })
  return { promise, resolve: complete }
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

test('likedKeys reads the numeric NetEase id from meta.songId or the wy_ prefixed id', () => {
  assert.deepEqual(likedKeys(song('wy', 'wy_123', { songId: '123' })), ['id:123'])
  assert.deepEqual(likedKeys(song('wy', 'wy_123', {})), ['id:123'])
  assert.deepEqual(likedKeys(song('wy', 'other', { songId: 456 })), ['id:456'])
  assert.equal(likedProvider(song('wy', 'wy_123')), 'netease')
})

test('likedKeys uses the QQ songmid and adds the numeric id only when it is a positive integer', () => {
  assert.deepEqual(likedKeys(song('tx', 'tx_mid1', { songId: 'mid1' })), ['mid:mid1'])
  assert.deepEqual(likedKeys(song('tx', 'tx_mid1', { songId: 'mid1', id: 764256 })), ['mid:mid1', 'id:764256'])
  assert.deepEqual(likedKeys(song('tx', 'tx_mid1', { songId: 'mid1', id: 0 })), ['mid:mid1'])
  assert.deepEqual(likedKeys(song('tx', 'tx_mid1', { songId: 'mid1', id: -3 })), ['mid:mid1'])
  assert.deepEqual(likedKeys(song('tx', 'tx_mid1', { songId: 'mid1', id: 1.5 })), ['mid:mid1'])
  assert.equal(likedProvider(song('tx', 'tx_mid1', { songId: 'mid1' })), 'qq_music')
})

test('likedKeys also gives legacy QQ songs whose songId is the numeric id an id key', () => {
  assert.deepEqual(likedKeys(song('tx', 'tx_300', { songId: '300' })), ['mid:300', 'id:300'])
  assert.deepEqual(likedKeys(song('tx', 'tx_300', { songId: '300', id: 300 })), ['mid:300', 'id:300'])
  assert.deepEqual(likedKeys(song('tx', 'tx_300', { songId: '0' })), ['mid:0'])
  assert.deepEqual(likedKeys(song('tx', 'tx_m3', { songId: '003a' })), ['mid:003a'])
  const platformRow = song('tx', 'tx_mid1', { songId: 'mid1', id: 300 })
  assert.equal(sameLikedSong(song('tx', 'tx_300', { songId: '300' }), platformRow), true)
})

test('KuGou and every other source have no liked provider or keys this round', () => {
  for (const source of ['kg', 'kw', 'mg', 'local', 'webdav']) {
    const item = song(source, `${source}_1`, { songId: '1', hash: 'ABC' })
    assert.equal(likedProvider(item), null, source)
    assert.deepEqual(likedKeys(item), [], source)
  }
})

test('sameLikedSong matches QQ songs by mid even when only one side has the numeric id', () => {
  const midOnly = song('tx', 'tx_mid1', { songId: 'mid1' })
  const withId = song('tx', 'tx_mid1', { songId: 'mid1', id: 764256 })
  assert.equal(sameLikedSong(midOnly, withId), true)
  assert.equal(sameLikedSong(midOnly, song('tx', 'tx_mid2', { songId: 'mid2', id: 764256 })), false)
})

test('sameLikedSong never matches songs from different platforms even with the same literal id', () => {
  const wy = song('wy', 'wy_123', { songId: '123' })
  const tx = song('tx', 'tx_x', { songId: 'x', id: 123 })
  assert.deepEqual(likedKeys(wy), ['id:123'])
  assert.ok(likedKeys(tx).includes('id:123'))
  assert.equal(sameLikedSong(wy, tx), false)
  assert.equal(sameLikedSong(song('kg', 'kg_1'), song('kg', 'kg_1')), false)
})

test('formatLikedReports lists five names and then the remaining count', () => {
  const { title, message } = formatLikedReports([{ provider: 'netease', action: 'add', failed: failures(7, '网络错误') }], t)
  assert.equal(title, "平台'我喜欢'同步失败")
  assert.equal(message, "网易云音乐：《歌1》、《歌2》、《歌3》、《歌4》、《歌5》等 2 首未能加入'我喜欢'：网络错误")
  assert.equal(message.includes('歌6'), false)
})

test('formatLikedReports wraps each name and joins them with the localised separator', () => {
  const overrides = { liked_sync_name: '“{name}”', liked_sync_separator: ' | ', liked_sync_more: ' and {count} more' }
  const custom = (key, vars) => Object.hasOwn(overrides, key) ? fill(overrides[key], vars) : t(key, vars)
  const { message } = formatLikedReports([{ provider: 'netease', action: 'remove', failed: failures(6, 'e') }], custom)
  assert.equal(message, "网易云音乐：“歌1” | “歌2” | “歌3” | “歌4” | “歌5” and 1 more未能从'我喜欢'移除：e")
})

test('formatLikedReports merges reports from two platforms into one title and a multi-line body', () => {
  const qqFailed = [{ song: { ...song('tx', 'tx_a', { songId: 'a' }), name: '一眼万年' }, error: '登录失效' }]
  const { title, message } = formatLikedReports([
    { provider: 'netease', action: 'add', failed: failures(1, '第一') },
    { provider: 'qq_music', action: 'remove', failed: qqFailed },
    { provider: 'netease', action: 'add', failed: failures(2, '第二').slice(1) },
  ], t)
  assert.equal(title, "平台'我喜欢'同步失败")
  assert.deepEqual(message.split('\n'), [
    "网易云音乐：《歌1》、《歌2》未能加入'我喜欢'：第一",
    "QQ 音乐：《一眼万年》未能从'我喜欢'移除：登录失效",
  ])
})

test('createLikedReporter shows reports arriving within the window in a single dialog', async() => {
  const calls = []
  const report = createLikedReporter(async(title, message) => { calls.push({ title, message }) }, t, 20)
  report({ provider: 'netease', action: 'add', failed: failures(1) })
  report({ provider: 'qq_music', action: 'add', failed: [{ song: song('tx', 'tx_a', { songId: 'a' }), error: 'x' }] })
  report({ provider: 'netease', action: 'remove', failed: failures(1) })
  await wait(60)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].message.split('\n').length, 3)
})

test('createLikedReporter holds reports while a dialog is open and shows them after it closes', async() => {
  const calls = []
  const dialogs = []
  const report = createLikedReporter((title, message) => {
    calls.push({ title, message })
    const dialog = deferred()
    dialogs.push(dialog)
    return dialog.promise
  }, t, 10)
  report({ provider: 'netease', action: 'add', failed: failures(1, 'first') })
  await wait(40)
  assert.equal(calls.length, 1)
  report({ provider: 'qq_music', action: 'add', failed: [{ song: song('tx', 'tx_a', { songId: 'a' }), error: 'second' }] })
  report({ provider: 'netease', action: 'remove', failed: failures(1, 'third') })
  await wait(40)
  assert.equal(calls.length, 1)
  dialogs[0].resolve()
  await wait(40)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[1].message.split('\n').map(line => line.split('：').at(-1)), ['second', 'third'])
  dialogs[1].resolve()
})

test('createLikedReporter stops waiting for a dialog that never closes and a late close does not show twice', async() => {
  const calls = []
  const dialogs = []
  const report = createLikedReporter((title, message) => {
    calls.push(message)
    const dialog = deferred()
    dialogs.push(dialog)
    return dialog.promise
  }, t, 5, 150)
  report({ provider: 'netease', action: 'add', failed: failures(1, 'first') })
  await wait(20)
  assert.equal(calls.length, 1)
  // 第一个框一直不回调：超时后，之后的报告照常弹出
  report({ provider: 'netease', action: 'add', failed: failures(1, 'second') })
  await wait(100)
  assert.equal(calls.length, 1)
  await wait(70)
  assert.equal(calls.length, 2)
  assert.match(calls[1], /second/)
  // 第一个框迟到的关闭不能放行第二个框还开着时到达的报告
  report({ provider: 'netease', action: 'remove', failed: failures(1, 'third') })
  dialogs[0].resolve()
  await wait(20)
  assert.equal(calls.length, 2)
  dialogs[1].resolve()
  await wait(20)
  assert.equal(calls.length, 3)
  assert.match(calls[2], /third/)
  dialogs[2].resolve()
})
