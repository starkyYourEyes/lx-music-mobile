const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { imageUri, firstImageUri, scaledUri } = load('src/utils/imageUri.ts')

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

test('NetEase covers are asked for in the size that is shown, other addresses stay as they are', () => {
  const cover = 'https://p3.music.126.net/abc==/109951163.jpg'
  assert.equal(scaledUri(cover, 126), cover + '?param=200y200')
  assert.equal(scaledUri(cover, 220), cover + '?param=200y200', 'a tenth too small')
  assert.equal(scaledUri(cover, 357), cover + '?param=500y500')
  assert.equal(scaledUri(cover, 900), cover + '?param=1000y1000')
  assert.equal(scaledUri(cover, 2000), cover + '?param=1000y1000')
  assert.equal(scaledUri(cover.replace('https', 'http'), 48), cover.replace('https', 'http') + '?param=200y200')
  for (const other of [cover + '?param=300y300', 'https://y.gtimg.cn/music/photo_new/T002R500x500M000a.jpg', 'https://music.126.net.example.com/a.jpg',
    'file:///data/p1.music.126.net/a.jpg', '/storage/a.jpg']) assert.equal(scaledUri(other, 48), other)
})

test('a picture falls back to its original and says when nothing is left', () => {
  const React = require('react')
  const renderer = new (require('react-shallow-renderer'))()
  const { usePicture } = load('src/utils/hooks/usePicture.ts', {
    'react-native': { PixelRatio: { getPixelSizeForLayoutSize: size => Math.round(size * 2.625) } }, '../imageUri': { scaledUri },
  })
  const Probe = ({ uri }) => React.createElement('Image', usePicture(uri, 48))
  const show = uri => { renderer.render(React.createElement(Probe, { uri })); return renderer.getRenderOutput().props }
  const cover = 'https://p1.music.126.net/a.jpg'
  assert.equal(show(cover).picture, cover + '?param=200y200')
  assert.equal(show(cover).fail(), false)
  assert.equal(show(cover).picture, cover, 'the original may be stored on the phone')
  assert.equal(show(cover).fail(), true)
  assert.equal(show(cover).picture, undefined)
  const other = 'https://y.gtimg.cn/a.jpg'
  assert.equal(show(other).picture, other)
  assert.equal(show(other).fail(), true)
  assert.equal(show(other).picture, undefined)
  assert.equal(show(undefined).picture, undefined)
})
