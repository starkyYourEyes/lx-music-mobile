const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const library = () => load('src/screens/Home/Views/Mylist/librarySort.ts')
const playlist = (id, name = id) => ({ id, name, kind: 'playlist' })
const ids = items => items.map(item => item.id)

test('liked list names match the library in every language', () => {
  for (const locale of ['zh-cn', 'zh-tw', 'en-us']) {
    const messages = require(`../../src/lang/${locale}.json`)
    assert.equal(messages.list_name_love, messages.library_liked, locale)
  }
})

test('English remove action names the liked list', () => {
  const messages = require('../../src/lang/en-us.json')
  assert.equal(messages.ui_unfavorite_song, `Remove from ${messages.library_liked}`)
})

test('local filter includes archive and lists with local songs', () => {
  const { filterLibraryLists } = library()
  const lists = [playlist('archive'), playlist('online'), playlist('mixed'),
    { id: 'webdav', kind: 'cloud' }, { id: 'account', kind: 'platform' }]
  const ctx = { hasLocalSongs: id => id !== 'archive' && id !== 'online' }
  assert.deepEqual(ids(filterLibraryLists(lists, 'local', ctx)), ['archive', 'mixed'])
  assert.deepEqual(ids(filterLibraryLists(lists, 'playlist', ctx)), ['archive', 'online', 'mixed'])
  assert.deepEqual(ids(filterLibraryLists(lists, 'platform', ctx)), ['account'])
  assert.deepEqual(ids(filterLibraryLists(lists, 'cloud', ctx)), ['webdav'])
  assert.deepEqual(filterLibraryLists(lists, null, ctx), lists)
})

test('custom sort keeps stored order', () => {
  const lists = [playlist('b'), playlist('c'), playlist('a')]
  assert.deepEqual(ids(library().sortLibraryLists(lists, 'custom', { a: { createdAt: 20 } })), ['b', 'c', 'a'])
})

test('created sort puts missing dates last', () => {
  const lists = ['legacy', 'epoch', 'new', 'empty', 'tie'].map(id => playlist(id))
  const profiles = { new: { createdAt: 50 }, epoch: { createdAt: 0 }, tie: { createdAt: 50 }, empty: {} }
  assert.deepEqual(ids(library().sortLibraryLists(lists, 'created', profiles)), ['new', 'tie', 'epoch', 'legacy', 'empty'])
})

test('sorting never mutates stored lists', () => {
  const { sortLibraryLists } = library()
  const lists = Object.freeze([playlist('z', '中'), playlist('a', '安'), playlist('b', '北')].map(Object.freeze))
  assert.deepEqual(ids(sortLibraryLists(lists, 'name', {})), ['a', 'b', 'z'])
  sortLibraryLists(lists, 'created', { b: { createdAt: 20 } })
  assert.deepEqual(ids(sortLibraryLists(lists, 'custom', {})), ['z', 'a', 'b'])
})

test('landscape library sidebar responds to its saved scale within the available width', () => {
  const { librarySidebarWidth } = library()
  assert.equal(typeof librarySidebarWidth, 'function')
  assert.ok(librarySidebarWidth(900, 80) < librarySidebarWidth(900, 100))
  assert.ok(librarySidebarWidth(900, 100) < librarySidebarWidth(900, 140))
  assert.ok(librarySidebarWidth(480, 140) <= 240)
  assert.equal(librarySidebarWidth(900, NaN), librarySidebarWidth(900, 100))
})
