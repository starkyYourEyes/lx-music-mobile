const test = require('node:test')
const assert = require('node:assert/strict')
const { loadPlatformApi } = require('../../helpers/load-platform-api.cjs')
const { resolveDailySongCategoryTagKeys } = require('../../../src/core/netease/helpers.js')
const {
  getDailySongCategoryTagKey,
  parseDailySongCategoryTagKey,
  getDailySongCategoryPlaylistId,
  parseDailySongCategoryPlaylistId,
} = loadPlatformApi('netease/dailyCategory')

test('标签键的格式是 分类id:标签id', () => {
  const key = getDailySongCategoryTagKey('1', '11')
  assert.equal(key, '1:11')
  assert.deepEqual(parseDailySongCategoryTagKey(key), { categoryId: '1', tagId: '11' })
})

test('分类歌单 id 的格式是 daily_song_category__分类id__标签id', () => {
  const id = getDailySongCategoryPlaylistId('1', '2')
  assert.equal(id, 'daily_song_category__1__2')
  assert.deepEqual(parseDailySongCategoryPlaylistId(id), { categoryId: '1', tagId: '2' })
})

test('resolveDailySongCategoryTagKeys 认副本函数生成的键', () => {
  const categories = [
    { categoryId: '1', tags: [{ categoryId: '1', tagId: '11' }] },
    { categoryId: '2', tags: [{ categoryId: '2', tagId: '21' }] },
  ]
  const savedKeys = [getDailySongCategoryTagKey('2', '21')]
  assert.deepEqual(resolveDailySongCategoryTagKeys(categories, savedKeys), ['2:21'])
})
