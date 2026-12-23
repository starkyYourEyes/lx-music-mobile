const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const loadFunctions = require('../helpers/load-functions.cjs')

const entry = (name, isDirectory = false) => ({ name, path: '/sd/' + name, isDirectory, isFile: !isDirectory, lastModified: 1, size: 2048 })
const files = readDir => load('src/components/common/ChoosePath/files.ts', {
  '@/utils': { sizeFormate: size => size / 1024 + ' KB' }, '@/utils/fs': { externalStorageDirectoryPath: '/sd', readDir },
})

test('folders come first and only the wanted files can be chosen', () => {
  const { toPathItems } = files()
  const entries = [entry('b.mp3'), entry('Zoo', true), entry('A.JSON'), entry('albums', true), entry('note.txt')]
  assert.deepEqual(toPathItems(entries, false).map(item => item.name), ['albums', 'Zoo', 'A.JSON', 'b.mp3', 'note.txt'])
  const wanted = toPathItems(entries, false, ['json', 'mp3'])
  assert.deepEqual(wanted.map(item => item.name), ['albums', 'Zoo', 'A.JSON', 'b.mp3'])
  assert.ok(wanted.every(item => !item.disabled))
  assert.deepEqual(wanted.map(item => item.size), [undefined, undefined, '2 KB', '2 KB'])
  assert.deepEqual(toPathItems(entries, true).map(item => item.disabled), [false, false, true, true, true])
})

test('a folder is read once until it is refreshed', async() => {
  let reads = 0
  const { readFolder } = files(async() => { reads++; return [entry('song' + reads + '.mp3')] })
  const names = async(...args) => (await readFolder(...args)).map(item => item.name)
  assert.deepEqual(await names('/sd', false), ['song1.mp3'])
  assert.deepEqual(await names('/sd', false), ['song1.mp3'])
  assert.deepEqual(await names('/sd', false, undefined, true), ['song2.mp3'])
  assert.deepEqual(await names('/sd', false), ['song2.mp3'])
  assert.deepEqual(await names('/sd', true), ['song3.mp3'], 'choosing a folder has its own list')
})

test('the way up ends at the storage and works for folders of the system picker', () => {
  const { parentOf, rememberParent } = files()
  assert.equal(parentOf('/sd/Music/Live'), '/sd/Music')
  assert.equal(parentOf('/sd/Music'), '/sd')
  assert.equal(parentOf('/sd'), undefined)
  assert.equal(parentOf('/sdcard2/Music'), undefined)
  const tree = 'content://documents/tree/1234%3AMusic'
  assert.equal(parentOf(tree + '%2FLive'), undefined)
  rememberParent(tree + '%2FLive', tree)
  assert.equal(parentOf(tree + '%2FLive'), tree)
  rememberParent('/other', tree)
  assert.equal(parentOf('/other'), undefined)
})

test('storage addresses are checked before opening and shown in a readable form', () => {
  const { isStoragePath, storageLabel } = loadFunctions('src/components/common/ChoosePath/StorageSheet.tsx')
  for (const path of ['/storage/1234-5678', '/', 'content://documents/tree/1234%3AMusic']) assert.equal(isStoragePath(path), true, path)
  for (const path of ['', 'Music', '/a:b', '/a?b', 'C:\\Music']) assert.equal(isStoragePath(path), false, path)
  assert.equal(storageLabel('content://com.android.externalstorage.documents/tree/1234-5678%3AMusic%2FLive'), '1234-5678:Music/Live')
  assert.equal(storageLabel('content://documents/tree/%E0%A4%A'), 'content://documents/tree/%E0%A4%A')
  assert.equal(storageLabel('/storage/1234-5678'), '/storage/1234-5678')
})
