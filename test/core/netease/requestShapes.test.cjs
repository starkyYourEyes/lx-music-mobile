const test = require('node:test')
const assert = require('node:assert/strict')
const neteaseModule = require('../../helpers/netease-module.cjs')

const account = { cookie: 'MUSIC_U=fixture', status: { isLoggedIn: true, profile: { userId: 1 } }, updatedAt: 0 }
const song = { id: 'wy_123' }

// 记录实际调用的客户端方法，避免从地址反推模式。请求头不进入断言快照。
const capture = (bodies = [], extraExports) => {
  const requests = []
  const service = neteaseModule(async(url, { mode, form }) => {
    const { pathname, search } = new URL(url)
    const body = bodies[requests.length] ?? { code: 200 }
    requests.push({ mode, path: pathname + search, form })
    return { statusCode: 200, body }
  }, { value: account }, undefined, extraExports)
  return { service, requests }
}

test('getPrivateFm：DEFAULT 或没传模式时请求体是空对象', async() => {
  const { service, requests } = capture()
  await service.getPrivateFm({ mode: 'DEFAULT', limit: 7 })
  await service.getPrivateFm()
  assert.deepEqual(requests, [
    { mode: 'weapi', path: '/weapi/v1/radio/get', form: {} },
    { mode: 'weapi', path: '/weapi/v1/radio/get', form: {} },
  ])
})

test('getPrivateFm：其他模式发 mode 和 limit，limit 缺省是 3', async() => {
  const { service, requests } = capture()
  await service.getPrivateFm({ mode: 'FOCUS' })
  await service.getPrivateFm({ mode: 'EXPLORE', limit: 7 })
  assert.deepEqual(requests, [
    { mode: 'weapi', path: '/weapi/v1/radio/get', form: { mode: 'FOCUS', limit: 3 } },
    { mode: 'weapi', path: '/weapi/v1/radio/get', form: { mode: 'EXPLORE', limit: 7 } },
  ])
})

for (const [name, data] of [
  ['getDailySongCategorySongs：没有种子时先保存标签，再用空对象取歌', {}],
  ['getDailySongCategorySongs：种子的 songId 为空时同样按没有种子处理', { categoryId: '10', tagId: '20', songId: '' }],
]) {
  test(name, async t => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 0, 2, 3, 4, 5).getTime() })
    const { service, requests } = capture([{ code: 200, data }])
    await service.getDailySongCategorySongs('10', '20')
    assert.deepEqual(requests, [
      { mode: 'api', path: '/api/pc/daily/rcmd/block', form: { clientTime: '2026-01-02 03:04:05' } },
      { mode: 'weapi', path: '/weapi/homepage/daily/song/tag/save', form: { tags: '{"categoryId":10,"tagIds":[20]}' } },
      { mode: 'weapi', path: '/weapi/homepage/category/daily/song/list', form: {} },
    ])
  })
}

test('trashPrivateFmMusic：参数在地址里，time 是传入的值', async t => {
  t.mock.method(Date, 'now', () => 1234567890000)
  const { service, requests } = capture()
  await service.trashPrivateFmMusic({ musicInfo: song, time: 37 })
  await service.trashPrivateFmMusic({ musicInfo: song, time: 0 })
  await service.trashPrivateFmMusic({ musicInfo: song, time: undefined })
  await service.trashPrivateFmMusic(song)
  assert.deepEqual(requests, [37, 0, 1234567890000, 1234567890000].map(time => ({
    mode: 'weapi', path: `/weapi/radio/trash/add?alg=RT&songId=123&time=${time}`, form: {},
  })))
})

test('歌曲详情：超过 1000 个 id 时分批，每批不超过 1000', async() => {
  // 公开的歌单详情最多截取一页 1000 首。仅本次加载在内存中导出真实分批函数。
  const { service, requests } = capture([], ['getSongDetailList'])
  const ids = Array.from({ length: 1001 }, (_, i) => i + 1)
  await service.getSongDetailList(ids.map(String), account.cookie)
  assert.deepEqual(requests, [ids.slice(0, 1000), [1001]].map(batch => ({
    mode: 'weapi', path: '/weapi/v3/song/detail',
    form: { c: JSON.stringify(batch.map(id => ({ id }))), ids: JSON.stringify(batch) },
  })))
})

test('likeMusic：trackId、like 的值和类型', async() => {
  const { service, requests } = capture()
  await service.likeMusic({ meta: { songId: 123 } })
  await service.likeMusic({ id: 'wy_456' }, false)
  assert.deepEqual(requests, [
    { mode: 'weapi', path: '/weapi/radio/like', form: { alg: 'itembased', trackId: '123', like: true, time: '3' } },
    { mode: 'weapi', path: '/weapi/radio/like', form: { alg: 'itembased', trackId: '456', like: false, time: '3' } },
  ])
})

test('removeFromPlaylist：请求体的四个字段', async() => {
  const { service, requests } = capture([{ code: 512 }])
  await service.removeFromPlaylist('42', ['123', '456'])
  assert.deepEqual(requests, [
    { mode: 'weapi', path: '/weapi/playlist/manipulate/tracks', form: { op: 'del', pid: '42', trackIds: '["123","456"]', imme: 'true' } },
    { mode: 'weapi', path: '/weapi/playlist/manipulate/tracks', form: { op: 'del', pid: '42', trackIds: '["123","456","123","456"]', imme: 'true' } },
  ])
})
