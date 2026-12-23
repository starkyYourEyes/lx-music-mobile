const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('a cover is asked for once and is then known everywhere', async() => {
  const effects = []
  const asked = []
  const { default: TrackArtwork, knownCover } = load('src/components/TrackArtwork.tsx', {
    react: { memo: component => component, useState: value => [value, () => {}], useEffect: effect => { effects.push(effect) } },
    './ui/Cover': { Cover: 'Cover' },
    '@/core/music': { getPicPath: async({ musicInfo }) => { asked.push(musicInfo.id); return musicInfo.id == 'none' ? '' : 'found' } },
  })
  const show = async musicInfo => {
    const { props } = TrackArtwork({ musicInfo })
    for (const effect of effects.splice(0)) effect()
    await new Promise(resolve => setImmediate(resolve))
    return props.uri
  }
  const song = { source: 'kw', id: '1', meta: {} }
  assert.equal(knownCover(song), undefined)
  assert.equal(await show(song), undefined)
  assert.equal(knownCover({ ...song }), 'found', 'the menu of the song has the cover too')
  assert.equal(await show(song), 'found')
  assert.equal(knownCover({ ...song, source: 'kg' }), undefined, 'the same number on another platform is another song')
  assert.deepEqual(asked, ['1'])
  await show({ source: 'kw', id: 'none', meta: {} })
  assert.equal(knownCover({ source: 'kw', id: 'none', meta: {} }), undefined)
  assert.equal(knownCover({ source: 'tx', id: '2', meta: { picUrl: 'https://cover' } }), 'https://cover')
  // Pictures on the WebDAV server are fetched into a file first.
  const cloud = { source: 'webdav', id: '3', meta: { picUrl: 'webdav:/a.jpg' } }
  assert.equal(knownCover(cloud), undefined)
  await show(cloud)
  assert.equal(knownCover(cloud), 'found')
})
