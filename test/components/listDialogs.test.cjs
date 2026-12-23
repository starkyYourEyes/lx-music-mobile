const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const loadFunctions = require('../helpers/load-functions.cjs')

const songs = ids => ids.map(id => ({ id, meta: { picUrl: id + '.jpg' } }))

test('a playlist that already has all chosen songs says so', () => {
  const { listSummary } = loadFunctions('src/components/AddToListSheet.tsx')
  const list = songs(['a', 'b', 'c'])
  assert.deepEqual(listSummary(list, songs(['b'])), { count: 3, cover: 'a.jpg', hasAll: true })
  assert.equal(listSummary(list, songs(['b', 'd'])).hasAll, false)
  assert.deepEqual(listSummary([], songs(['a'])), { count: 0, cover: undefined, hasAll: false })
})

test('a second playlist with the same name needs a confirmation', async() => {
  const created = []
  const questions = []
  let answer = false
  const { createNamedList } = load('src/core/listProfile/createList.ts', {
    '@/core/list': { createUserList: async(position, lists) => { created.push([position, lists[0].name]) } },
    '@/store/list/state': { userList: [{ id: 'userlist_1', name: 'Road songs' }] },
    '@/utils/tools': { confirmDialog: async options => { questions.push(options); return answer } }, '.': { applyListProfiles: async() => {} },
  })
  const previous = global.i18n
  global.i18n = { t: key => key }
  try {
    assert.match(await createNamedList('Night drive', 0), /^userlist_\d+$/)
    assert.equal(questions.length, 0)
    assert.equal(await createNamedList('Road songs', 1), null)
    answer = true
    assert.match(await createNamedList('Road songs', 1), /^userlist_\d+$/)
  } finally { global.i18n = previous }
  assert.deepEqual(created, [[0, 'Night drive'], [1, 'Road songs']])
  assert.deepEqual(questions.map(question => question.confirmButtonText), ['list_create_done', 'list_create_done'])
})

test('a song that has no duplicate left disappears from the panel', async() => {
  const { filterDuplicateMusic, withoutDuplicates } = load('src/screens/Home/Views/Mylist/MyList/utils.ts', { '@/utils': {} })
  const list = await filterDuplicateMusic(['One', 'One (Live)', 'Two', 'Two (Live)', 'Two (Acoustic)', 'Three'].map((name, id) => ({ id: String(id), name })))
  assert.deepEqual(list.map(item => item.id), ['0', '1', '2', '3', '4'])
  const without = (...ids) => withoutDuplicates(list, list.filter(item => ids.includes(item.id))).map(item => item.id)
  assert.deepEqual(without('1'), ['2', '3', '4'])
  assert.deepEqual(without('3'), ['0', '1', '2', '4'])
  assert.deepEqual(without('0', '2', '3'), [])
})

test('file names offer their parts as title and artist', () => {
  const { splitFileName } = loadFunctions('src/components/MetadataEditModal/MetadataSheet.tsx')
  assert.deepEqual(splitFileName('Night drive - The Band.flac'), ['Night drive', 'The Band'])
  assert.deepEqual(splitFileName('01. Night drive.live.mp3'), ['01. Night drive.live'])
  assert.deepEqual(splitFileName('.mp3'), [''])
})

test('the queue of a room marks the song that plays, also for servers that do not tell its place', () => {
  const { currentQueueIndex } = loadFunctions('src/components/party/PartySheet.tsx')
  const queue = [{ musicInfo: { id: '1', source: 'kw' } }, { musicInfo: { id: '1', source: 'wy' } }]
  assert.equal(currentQueueIndex({ currentIndex: 0, currentMusic: queue[1].musicInfo, queue }), 0)
  assert.equal(currentQueueIndex({ currentIndex: -1, currentMusic: { id: '1', source: 'wy' }, queue }), 1)
  assert.equal(currentQueueIndex({ currentIndex: -1, currentMusic: null, queue }), -1)
})

test('only playlists can be replaced as a whole when two devices sync for the first time', () => {
  const { syncModeAnswer } = loadFunctions('src/navigation/components/SyncModeModal.tsx')
  assert.deepEqual(syncModeAnswer('list', 'overwrite_local_remote', true), { type: 'list', mode: 'overwrite_local_remote_full' })
  assert.deepEqual(syncModeAnswer('list', 'overwrite_remote_local', false), { type: 'list', mode: 'overwrite_remote_local' })
  assert.deepEqual(syncModeAnswer('list', 'merge_local_remote', true), { type: 'list', mode: 'merge_local_remote' })
  assert.deepEqual(syncModeAnswer('list', 'cancel', true), { type: 'list', mode: 'cancel' })
  assert.deepEqual(syncModeAnswer('dislike', 'overwrite_local_remote', true), { type: 'dislike', mode: 'overwrite_local_remote' })
})
