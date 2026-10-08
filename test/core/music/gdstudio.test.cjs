const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const create = options => load('src/utils/musicSdk/gdstudio.ts').createGdStudioClient(options)
const ok = (data = { url: 'https://audio.test/song.mp3', br: 192 }) => new Response(JSON.stringify(data))
test('requests use numeric NetEase IDs and all five bitrates without credentials', async() => {
  const requests = []
  const client = create({ now: () => 0, fetchImpl: async(url, options) => { requests.push([url, options]); return ok() } })
  for (const quality of ['flac24bit', 'flac', '320k', '192k', '128k']) {
    const result = await client.resolve('12345', quality, { purpose: 'play' })
    assert.equal(result.quality, '192k')
    assert.equal(result.persistentCache, false)
    assert.equal(result.requestedQuality, quality)
  }
  assert.deepEqual(requests.map(([url]) => new URL(url).searchParams.get('br')), ['999', '740', '320', '192', '128'])
  for (const [url, options] of requests) {
    assert.equal(new URL(url).searchParams.get('source'), 'netease')
    assert.equal(new URL(url).searchParams.get('types'), 'url')
    assert.equal(new URL(url).searchParams.get('id'), '12345')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.headers, undefined)
  }
})
test('only empty addresses trigger a descending quality attempt and missing br stays unknown', async() => {
  const attempts = []
  const client = create({ now: () => 0, fetchImpl: async url => { const br = new URL(url).searchParams.get('br'); attempts.push(br); return ok(br == '128' ? { url: 'https://audio.test/a' } : { url: '' }) } })
  const result = await client.resolve('123', '320k', { purpose: 'preload' })
  assert.deepEqual(attempts, ['320', '192', '128'])
  assert.equal(result.quality, null)
  assert.equal(result.requestedQuality, '128k')
})
test('HTTP and invalid response failures never descend or retry', async() => {
  for (const [response, kind] of [[new Response('', { status: 429 }), 'rateLimit'], [new Response('', { status: 403 }), 'http'], [new Response('', { status: 504 }), 'http'], [new Response('bad json'), 'invalidResponse'], [ok({ url: 'https://user:pass@audio.test/a' }), 'invalidResponse'], [ok({ url: 'file:///tmp/a' }), 'invalidResponse'], [ok({}), 'invalidResponse'], [ok({ url: 42 }), 'invalidResponse']]) {
    let calls = 0
    const client = create({ now: () => 0, fetchImpl: async() => { calls++; return response } })
    await assert.rejects(client.resolve('123', 'flac', { purpose: 'play' }), error => error.kind == kind)
    assert.equal(calls, 1)
  }
})
test('background calls reserve last five slots; all purposes share rolling quota', async() => {
  let now = 0; let calls = 0
  const client = create({ now: () => now, fetchImpl: async() => { calls++; return ok() } })
  for (let i = 0; i < 45; i++) await client.resolve('123', '128k', { purpose: i % 2 ? 'preload' : 'download' })
  for (const purpose of ['preload', 'download']) await assert.rejects(client.resolve('123', '128k', { purpose }), error => error.kind == 'rateLimit')
  assert.equal(calls, 45)
  for (let i = 0; i < 5; i++) await client.resolve('123', '128k', { purpose: 'play' })
  await assert.rejects(client.resolve('123', '128k', { purpose: 'play' }), error => error.kind == 'rateLimit')
  assert.equal(calls, 50)
  now = 300000
  await client.resolve('123', '128k', { purpose: 'preload' })
  assert.equal(calls, 51)
})
test('server rate limit blocks new requests across purposes until cooldown expires', async() => {
  let calls = 0; let now = 0
  const client = create({ now: () => now, fetchImpl: async() => ++calls == 1 ? ok({ error: 'too many requests' }) : ok() })
  for (const purpose of ['play', 'preload', 'download']) await assert.rejects(client.resolve('123', '320k', { purpose }), error => error.kind == 'rateLimit')
  assert.equal(calls, 1)
  now = 300000
  await client.resolve('123', '128k', { purpose: 'play' })
  assert.equal(calls, 2)
})
test('abort rejects promptly even when transport ignores it, and late empty response cannot descend', async() => {
  const controller = new AbortController(); let finish; let calls = 0
  const client = create({ now: () => 0, fetchImpl: async() => { calls++; return new Promise(resolve => { finish = resolve }) } })
  const promise = client.resolve('123', '320k', { purpose: 'preload', signal: controller.signal })
  controller.abort()
  await assert.rejects(promise, error => error.kind == 'cancelled')
  finish(ok({ url: '' }))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls, 1)
})
test('8 second deadline includes response body and aborts noncooperative transport', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const client = create({ now: () => 0, fetchImpl: async() => ({ ok: true, status: 200, headers: new Headers(), text: async() => new Promise(() => {}) }) })
  const promise = client.resolve('123', '128k', { purpose: 'play' })
  const check = assert.rejects(promise, error => error.kind == 'timeout')
  await Promise.resolve()
  t.mock.timers.tick(8000)
  await check
})
test('oversized JSON and invalid IDs are rejected', async() => {
  let calls = 0
  const client = create({ now: () => 0, fetchImpl: async() => { calls++; return ok({ url: '', extra: 'x'.repeat(1024 * 1024) }) } })
  await assert.rejects(client.resolve('wy_123', '128k', { purpose: 'play' }), error => error.kind == 'unsupported')
  assert.equal(calls, 0)
  await assert.rejects(client.resolve('123', '128k', { purpose: 'play' }), error => error.kind == 'invalidResponse')
  assert.equal(calls, 1)
})
