const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { loadPlatformApi, loadWithPlatformApi } = require('../../helpers/load-platform-api.cjs')
const { getDailySongCategoryPlaylistId } = loadPlatformApi('netease/dailyCategory')
const helpers = require('../../../src/core/netease/helpers.js')
const logic = () => loadWithPlatformApi('src/store/recommend/recentPlaylists.ts', { '@/core/netease/helpers': helpers })
const playlist = (id, source = 'tx', platformDetail = false) => ({ id, source, name: id, author: '', platformDetail })

test('重播同一歌单更新资料和时间并移到最前', () => {
  const { addPlaylistPlay } = logic()
  let rows = addPlaylistPlay([], playlist('a'), 'alice', 10)
  rows = addPlaylistPlay(rows, playlist('b'), 'alice', 11)
  rows = addPlaylistPlay(rows, { ...playlist('a'), name: 'New' }, 'bob', 12)
  assert.deepEqual(rows.map(({ list, scope, lastPlayedAt }) => [list.name, scope, lastPlayedAt]), [['New', 'tx', 12], ['b', 'tx', 11]])
})

test('播放正好七天仍可见，超过一毫秒过期', () => {
  const { addPlaylistPlay, selectRecentPlaylists } = logic()
  const rows = addPlaylistPlay([], playlist('a'), 'public', 100)
  const end = 100 + 7 * 24 * 60 * 60 * 1000
  assert.deepEqual(selectRecentPlaylists(rows, 'tx', 'bob', end), [playlist('a')])
  assert.deepEqual(selectRecentPlaylists(rows, 'tx', 'bob', end + 1), [])
})

test('每个平台跨账号共保留最新二十条', () => {
  const { addPlaylistPlay } = logic()
  let rows = addPlaylistPlay([], playlist('wy1', 'wy'), 'public', 0)
  for (let i = 1; i <= 22; i++) rows = addPlaylistPlay(rows, playlist(String(i), 'tx', true), i % 2 ? 'a' : 'b', i)
  assert.equal(rows.length, 21)
  assert.deepEqual(rows.map(row => row.list.id), [...Array.from({ length: 20 }, (_, i) => String(22 - i)), 'wy1'])
})

test('按来源和账号合并可见记录，同 ID 显示最新一条', () => {
  const { addPlaylistPlay, selectRecentPlaylists } = logic()
  let rows = []
  for (const [list, account] of [
    [playlist('public'), 'alice'], [playlist('shared'), 'alice'], [playlist('shared', 'tx', true), 'alice'],
    [playlist('private', 'tx', true), 'bob'], [playlist('other', 'wy'), 'alice'],
  ]) rows = addPlaylistPlay(rows, list, account, rows.length)
  assert.deepEqual(selectRecentPlaylists([...rows].reverse(), 'tx', 'alice', 10), [playlist('shared', 'tx', true), playlist('public')])
  assert.deepEqual(selectRecentPlaylists(rows, 'tx', 'bob', 10), [playlist('private', 'tx', true), playlist('shared'), playlist('public')])
})

test('详情记录覆盖四类歌单并排除本地和虚拟歌曲队列', () => {
  const { playlistFromDetail } = logic()
  const display = { title: 'From detail', cover: 'cover.jpg', byline: 'Author' }
  for (const params of [
    { kind: 'my', listId: 'local' }, ...['love', 'recent', 'daily', 'guess'].map(id => ({ kind: 'virtual', id, provider: 'qq_music' })),
    { kind: 'online', id: helpers.DAILY_RECOMMEND_CARD_ID, source: 'wy' },
  ]) assert.equal(playlistFromDetail(params, display), null)
  const category = getDailySongCategoryPlaylistId('1', '2')
  for (const params of [
    { kind: 'online', id: 'a', source: 'wy' }, { kind: 'virtual', id: category, source: 'wy' },
    { kind: 'leaderboard', boardId: 'wy__12', source: 'wy' },
  ]) {
    const list = playlistFromDetail(params, display)
    assert.deepEqual([list.id, list.source, list.name, list.img, list.author, list.kind], [
      params.id ?? params.boardId, 'wy', 'From detail', 'cover.jpg', 'Author', params.kind == 'leaderboard' ? 'leaderboard' : undefined,
    ])
  }
  assert.deepEqual(playlistFromDetail({ kind: 'platform', provider: 'qq_music', playlist: { id: 'a', name: 'A' } }, display), {
    id: 'a', name: 'A', author: '', source: 'tx', platformDetail: true,
  })
})

test('首次读取与连续播放共享已存记录，写入完成即可冷启动恢复', async() => {
  const now = Date.now()
  let saved = [{ scope: 'tx', list: playlist('old'), lastPlayedAt: now - 10 }]
  const store = () => load('src/store/recommend/recentLists.ts', {
    react: { useSyncExternalStore: (_, snapshot) => snapshot(), useEffect() {} },
    './recentPlaylists': logic(),
    '@/utils/data': { getRecentPlaylists: async() => structuredClone(saved), saveRecentPlaylists: async rows => { saved = structuredClone(rows) } },
    '@/utils/log': { log: { warn: assert.fail } },
  })
  const first = store()
  await Promise.all([first.loadRecentPlaylists(), first.recordPlaylistPlay(playlist('a')), first.recordPlaylistPlay(playlist('b'))])
  const restarted = store()
  await restarted.loadRecentPlaylists()
  assert.deepEqual(restarted.useRecentPlaylists('tx', 'public').map(list => list.id), ['b', 'a', 'old'])
})

test('分页播放成功后立即记录，空队列和起播失败都不写入', async() => {
  const page = [{ id: '1' }]
  const list = playlist('a')
  const writes = []
  let fail = false
  const actions = load('src/core/player/playlistPlayback.ts', {
    '@/config/constant': { LIST_IDS: { TEMP: 'temp' } },
    '@/core/list': { setTempList: async() => {} },
    '@/core/player/player': { playList: async() => { if (fail) throw new Error('play failed') } },
    '@/store/list/state': { tempListMeta: { id: 'queue' } },
    '@/store/recommend/recentLists': { recordPlaylistPlay: async item => writes.push(item) },
  })
  const play = (songs, full) => actions.playPagedPlaylist('queue', songs, 0, full, list)
  await assert.rejects(play(page, async() => { throw new Error('page 2 failed') }), /page 2 failed/)
  assert.deepEqual(writes, [list])
  assert.equal(await play([], async() => []), false)
  fail = true
  await assert.rejects(play(page, async() => page), /play failed/)
  assert.equal(writes.length, 1)
})
