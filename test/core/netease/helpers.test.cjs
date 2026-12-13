const test = require('node:test')
const assert = require('node:assert/strict')

const {
  resolveDailySongCategoryTagKeys,
  normalizeRecommendHomeSectionOrder,
  moveRecommendHomeSection,
  createRecentPlayList,
  normalizeRecentPlayList,
  createDefaultListeningTimeStats,
  normalizeListeningTimeStats,
  addListeningTime,
  createLoginQrImage,
  createLoginQrRenderSpec,
} = require('../../../src/core/netease/helpers.js')

test('daily song category tag keys resolve defaults explicit order and hidden state', () => {
  const categories = [
    {
      categoryId: '1',
      tags: [
        { categoryId: '1', tagId: '11' },
        { categoryId: '1', tagId: '12' },
      ],
    },
    {
      categoryId: '2',
      tags: [
        { categoryId: '2', tagId: '21' },
        { categoryId: '2', tagId: '22' },
      ],
    },
  ]

  assert.deepEqual(resolveDailySongCategoryTagKeys(categories, null, 3), ['1:11', '1:12'])
  assert.deepEqual(resolveDailySongCategoryTagKeys(categories, [], 3), [])
  assert.deepEqual(resolveDailySongCategoryTagKeys(categories, ['2:22', 'bad', '1:11', '2:22'], 3), ['2:22', '1:11'])
})

test('daily song category tag keys default to the first six desktop-style tags', () => {
  const categories = [
    {
      categoryId: '1',
      tags: [
        { categoryId: '1', tagId: '11' },
        { categoryId: '1', tagId: '12' },
        { categoryId: '1', tagId: '13' },
        { categoryId: '1', tagId: '14' },
        { categoryId: '1', tagId: '15' },
        { categoryId: '1', tagId: '16' },
        { categoryId: '1', tagId: '17' },
      ],
    },
    {
      categoryId: '2',
      tags: [
        { categoryId: '2', tagId: '21' },
        { categoryId: '2', tagId: '22' },
        { categoryId: '2', tagId: '23' },
        { categoryId: '2', tagId: '24' },
      ],
    },
  ]

  assert.deepEqual(resolveDailySongCategoryTagKeys(categories, null), ['1:11', '1:12', '1:13', '1:14', '1:15', '1:16'])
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

test('recent play and listening stats discard malformed persisted values', () => {
  const validMusic = {
    id: '1',
    source: 'kw',
    name: 'Song',
    singer: 'Singer',
    meta: { albumName: '' },
  }
  assert.deepEqual(normalizeRecentPlayList([null, validMusic, { ...validMusic }, { id: 2 }]), [validMusic])
  assert.deepEqual(normalizeRecentPlayList({}), [])

  const stats = normalizeListeningTimeStats({
    totalSeconds: '12',
    daily: { '2026-07-21': '5', invalid: 'nope' },
    songs: {
      'kw:1': { id: '1', source: 'kw', name: 'Song', singer: 'Singer', seconds: '7' },
      invalid: { id: '', seconds: 100 },
    },
    updatedAt: 123,
  })
  assert.equal(stats.totalSeconds, 12)
  assert.deepEqual(stats.daily, { '2026-07-21': 5 })
  assert.deepEqual(stats.songs, {
    'kw:1': { id: '1', source: 'kw', name: 'Song', singer: 'Singer', seconds: 7, playCount: 0 },
  })
})

test('listening time accumulates total daily and song stats', () => {
  const stats = createDefaultListeningTimeStats()
  addListeningTime(stats, 65, { id: '1', source: 'wy', name: 'A', singer: 'S' }, new Date(2026, 4, 31, 9, 0, 0))
  addListeningTime(stats, 5, { id: '1', source: 'wy', name: 'A2', singer: 'S2' }, new Date(2026, 4, 31, 9, 1, 0))
  assert.equal(stats.totalSeconds, 70)
  assert.equal(stats.daily['2026-05-31'], 70)
  assert.equal(stats.songs['wy:1'].seconds, 70)
  assert.equal(stats.songs['wy:1'].name, 'A2')
})

test('desktop qr login creates scan-friendly qr artwork', () => {
  const qrurl = 'https://music.163.com/login?codekey=qr-key'
  const qrimg = createLoginQrImage(qrurl, { cellSize: 6, margin: 4 })
  assert.match(qrimg, /^data:image\/gif;base64,/)

  const spec = createLoginQrRenderSpec(qrurl, { maxSize: 220, margin: 4 })
  assert.equal(spec.margin, 4)
  assert.equal(Number.isInteger(spec.cellSize), true)
  assert.equal(spec.renderSize, spec.size * spec.cellSize)
  assert.ok(spec.renderSize <= 220)
  assert.equal(spec.modules.length, spec.size)
  assert.equal(spec.modules.every(row => row.length == spec.size), true)
  assert.equal(spec.modules[0].some(Boolean), false)
  assert.equal(spec.modules.at(-1).some(Boolean), false)
  assert.equal(spec.modules.some(row => row[0]), false)
  assert.equal(spec.modules.some(row => row.at(-1)), false)
})

const loginQrUrl = `https://example.com/login?key=${'a'.repeat(50)}`

test('a 45-cell login qr uses 12 physical pixels per cell at 2.625 px/dp', () => {
  const { size, cellSize, renderSize } = createLoginQrRenderSpec(loginQrUrl, { maxSize: 220, margin: 4, pixelRatio: 2.625 })
  assert.equal(size, 45)
  assert.equal(Math.round(cellSize * 2.625), 12)
  assert.ok(Math.abs(cellSize * 2.625 - 12) < 1e-9)
  assert.ok(renderSize <= 220)
  assert.equal(renderSize, size * cellSize)
})

test('login qr cells occupy whole physical pixels across screen densities', () => {
  for (const pixelRatio of [1, 1.5, 2, 2.625, 2.75, 3, 3.5]) {
    const { cellSize, renderSize } = createLoginQrRenderSpec(loginQrUrl, { maxSize: 220, margin: 4, pixelRatio })
    const cellPx = cellSize * pixelRatio
    assert.ok(Math.round(cellPx) >= 1)
    assert.ok(Math.abs(cellPx - Math.round(cellPx)) < 1e-9, `pixelRatio ${pixelRatio}`)
    assert.ok(renderSize <= 220)
  }
})

test('login qr keeps whole-dp sizing when pixelRatio is missing or invalid', () => {
  const options = { maxSize: 220, margin: 4 }
  const spec = createLoginQrRenderSpec(loginQrUrl, options)
  assert.equal(spec.cellSize, Math.floor(220 / spec.size))
  assert.equal(spec.renderSize, 180)
  for (const pixelRatio of [0, -1, NaN, Infinity, 'x', '2.625']) {
    assert.deepEqual(createLoginQrRenderSpec(loginQrUrl, { ...options, pixelRatio }), spec)
  }
})
