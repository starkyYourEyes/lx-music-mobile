const test = require('node:test')
const assert = require('node:assert/strict')

const {
  getDailySongCategoryTagKey,
  parseDailySongCategoryTagKey,
  getDailySongCategoryPlaylistId,
  parseDailySongCategoryPlaylistId,
  normalizeRecommendHomeSectionOrder,
  moveRecommendHomeSection,
  createRecentPlayList,
  createDefaultListeningTimeStats,
  addListeningTime,
  normalizeNeteaseSong,
} = require('../../../src/core/netease/helpers.js')

test('daily song category tag and playlist IDs round trip', () => {
  assert.equal(getDailySongCategoryTagKey('10', '20'), '10:20')
  assert.deepEqual(parseDailySongCategoryTagKey('10:20'), { categoryId: '10', tagId: '20' })
  assert.equal(getDailySongCategoryPlaylistId('10', '20'), 'daily_song_category__10__20')
  assert.deepEqual(parseDailySongCategoryPlaylistId('daily_song_category__10__20'), { categoryId: '10', tagId: '20' })
  assert.equal(parseDailySongCategoryPlaylistId('normal__10__20'), null)
})

test('recommend home section order is normalized and movable', () => {
  const defaultOrder = ['radarPlaylists', 'styleSongs', 'dailySongCategories', 'similarSongs', 'recommendPlaylists', 'charts']
  assert.deepEqual(normalizeRecommendHomeSectionOrder(['charts', 'unknown', 'charts', 'styleSongs']), [
    'charts',
    'styleSongs',
    'radarPlaylists',
    'dailySongCategories',
    'similarSongs',
    'recommendPlaylists',
  ])
  assert.deepEqual(moveRecommendHomeSection(defaultOrder, 'styleSongs', -1), [
    'styleSongs',
    'radarPlaylists',
    'dailySongCategories',
    'similarSongs',
    'recommendPlaylists',
    'charts',
  ])
  assert.deepEqual(moveRecommendHomeSection(defaultOrder, 'radarPlaylists', -1), defaultOrder)
})

test('recent play de-duplicates by source identity and caps length', () => {
  const a = { id: '1', source: 'wy', name: 'A', singer: 'S' }
  const b = { id: '1', source: 'kw', name: 'A', singer: 'S' }
  const next = createRecentPlayList([a, b], a, 2)
  assert.deepEqual(next.map(item => `${item.source}:${item.id}`), ['wy:1', 'kw:1'])
  const capped = createRecentPlayList([a, b], { id: '2', source: 'kg', name: 'C', singer: 'D' }, 2)
  assert.deepEqual(capped.map(item => `${item.source}:${item.id}`), ['kg:2', 'wy:1'])
})

test('listening time accumulates total daily and song stats', () => {
  const stats = createDefaultListeningTimeStats()
  addListeningTime(stats, 65, { id: '1', source: 'wy', name: 'A', singer: 'S' }, new Date('2026-05-31T09:00:00+08:00'))
  addListeningTime(stats, 5, { id: '1', source: 'wy', name: 'A2', singer: 'S2' }, new Date('2026-05-31T09:01:00+08:00'))
  assert.equal(stats.totalSeconds, 70)
  assert.equal(stats.daily['2026-05-31'], 70)
  assert.equal(stats.songs['wy:1'].seconds, 70)
  assert.equal(stats.songs['wy:1'].name, 'A2')
})

test('WY song normalization creates LX online music info', () => {
  const song = {
    id: 123,
    name: 'Song',
    dt: 245000,
    ar: [{ name: 'Singer A' }, { name: 'Singer B' }],
    al: { id: 456, name: 'Album', picUrl: 'https://img.example/a.jpg' },
    h: { size: 1000 },
    l: { size: 500 },
  }
  const privilege = { maxbr: 320000 }
  assert.deepEqual(normalizeNeteaseSong(song, privilege), {
    id: 'wy_123',
    name: 'Song',
    singer: 'Singer A\u3001Singer B',
    source: 'wy',
    interval: '04:05',
    meta: {
      songId: 123,
      albumName: 'Album',
      albumId: 456,
      picUrl: 'https://img.example/a.jpg',
      qualitys: [{ type: '128k', size: '500.00B' }, { type: '320k', size: '1000.00B' }],
      _qualitys: { '128k': { size: '500.00B' }, '320k': { size: '1000.00B' } },
    },
  })
})
