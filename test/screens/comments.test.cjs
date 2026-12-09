const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const { initialComments, reduceComments } = load('src/screens/Comment/utils.ts', { '@/utils': {}, '@/utils/musicSdk': {} })
const received = (maxPage, ...ids) => ({ type: 'received', maxPage, comments: ids.map(id => ({ id })) })

test('comment pagination deduplicates pages and stops loading at the last page', () => {
  const first = reduceComments(initialComments, received(2, 'a', 'a', 'b'))
  const next = reduceComments(first, { type: 'more' })
  assert.equal(next.page, 2)
  assert.strictEqual(reduceComments(next, { type: 'more' }), next)
  const last = reduceComments(next, received(2, 'b', 'c'))
  assert.deepEqual(last.comments.map(row => row.id), ['a', 'b', 'c'])
  assert.strictEqual(reduceComments(last, { type: 'more' }), last)
})

test('comment retry repeats the failed page and refresh replaces the old results', () => {
  const first = reduceComments(initialComments, received(4, 'old'))
  const next = reduceComments(first, { type: 'more' })
  const failed = reduceComments(next, { type: 'failed' })
  assert.equal(failed.status, 'error')
  assert.strictEqual(reduceComments(failed, { type: 'more' }), failed)
  assert.equal(reduceComments(failed, { type: 'retry' }).page, 2)
  const refresh = reduceComments(failed, { type: 'refresh' })
  assert.equal(refresh.page, 1)
  assert.equal(refresh.status, 'refreshing')
  const empty = reduceComments(refresh, received(0))
  assert.deepEqual(empty.comments, [])
  assert.equal(empty.status, 'end')
})

test('collapsed comments expose only the two visible lines to text selection', () => {
  const { commentPreview } = load('src/screens/Comment/utils.ts', { '@/utils': {}, '@/utils/musicSdk': {} })
  assert.equal(commentPreview([{ text: 'First line\n' }, { text: 'second line' }, { text: 'hidden reply' }]), 'First line\nsecond line')
  assert.equal(commentPreview([{ text: 'Short comment' }]), 'Short comment')
})

test('late Migu comments cannot replace the next-song pagination cursor', async() => {
  const calls = []
  const sdk = load('src/utils/musicSdk/mg/comment.js', {
    '../../request': { httpFetch: address => {
      const url = new URL(address)
      const promise = new Promise(resolve => { calls.push({ params: url.searchParams, resolve }) })
      return { promise }
    } },
    './songId': {}, '../../index': { dateFormat2: () => '' },
  }).default
  const { getNewComment } = load('src/screens/Comment/utils.ts', {
    '@/utils': { toOldMusicInfo: song => ({ songId: song.id }) }, '@/utils/musicSdk': { mg: { comment: sdk } },
  })
  const finish = (call, id) => call.resolve({
    statusCode: 200, body: { code: '000000', data: {
      commentNums: 50, comments: [{ commentId: id, user: {}, opNumItem: {}, replyComments: [] }],
    } },
  })
  const song = id => ({ id, source: 'mg' })
  const cursors = new Map()
  const firstA = getNewComment(song('A'), 1, 15, new Map())
  const firstB = getNewComment(song('B'), 1, 15, cursors)
  finish(calls[1], 'cursorB')
  await firstB
  finish(calls[0], 'cursorA')
  await firstA
  const secondB = getNewComment(song('B'), 2, 15, cursors)
  assert.equal(calls[2].params.get('commentId'), 'cursorB')
  finish(calls[2], 'cursorC')
  await secondB
})

test('late NetEase comments cannot replace the cursor of a refreshed first page', async() => {
  const calls = []
  const sdk = load('src/utils/musicSdk/wy/comment.js', {
    './utils/crypto': { weapi: data => data }, '../../index': {},
    '../../request': { httpFetch: (_, options) => {
      const promise = new Promise(resolve => { calls.push({ form: options.form, resolve }) })
      return { promise }
    } },
  }).default
  const { getNewComment } = load('src/screens/Comment/utils.ts', {
    '@/utils': { toOldMusicInfo: song => ({ songmid: song.id }) }, '@/utils/musicSdk': { wy: { comment: sdk } },
  })
  const finish = (call, cursor) => call.resolve({ statusCode: 200, body: { code: 200, data: { cursor, totalCount: 50, comments: [] } } })
  const song = { id: 'A', source: 'wy' }
  const cursors = new Map()
  const old = getNewComment(song, 1, 15, new Map())
  const refresh = getNewComment(song, 1, 15, cursors)
  finish(calls[1], 'new')
  await refresh
  finish(calls[0], 'old')
  await old
  const next = getNewComment(song, 2, 15, cursors)
  assert.equal(calls[2].form.cursor, 'new')
  finish(calls[2], 'end')
  await next
})
