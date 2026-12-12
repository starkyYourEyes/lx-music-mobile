const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { imageUri, firstImageUri } = load('src/utils/imageUri.ts')

test('only network and local addresses count as loadable images', () => {
  assert.equal(imageUri('https://y.gtimg.cn/a.jpg'), 'https://y.gtimg.cn/a.jpg')
  assert.equal(imageUri(' http://p1.music.126.net/a.jpg '), 'http://p1.music.126.net/a.jpg')
  assert.equal(imageUri('/storage/emulated/0/cover.jpg'), '/storage/emulated/0/cover.jpg')
  assert.equal(imageUri('file:///data/cover.jpg'), 'file:///data/cover.jpg')
  // QQ 音乐"我喜欢"的 diss_cover
  assert.equal(imageUri('?n=1'), undefined)
  assert.equal(imageUri(''), undefined)
  assert.equal(imageUri(null), undefined)
})

test('the liked card falls back to the latest liked song cover when the playlist has none', () => {
  assert.equal(firstImageUri('?n=1', 'https://y.gtimg.cn/song.jpg'), 'https://y.gtimg.cn/song.jpg')
  assert.equal(firstImageUri('https://p1/list.jpg', 'https://y.gtimg.cn/song.jpg'), 'https://p1/list.jpg')
  assert.equal(firstImageUri('?n=1', undefined), undefined)
})
