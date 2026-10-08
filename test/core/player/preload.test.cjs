const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { createNextPreload } = load('src/core/player/nextPreload.ts')
const { createPreloadScheduler } = load('src/core/player/preloadScheduler.ts')
const { createPreloadFailureState } = load('src/core/player/preloadState.ts')
const song = (id, source = 'kw') => ({ id, source, name: id, meta: {} })
const entry = id => ({ musicInfo: song(id), listId: 'list', isTempPlay: false })
const deferred = () => { let resolve; let reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
const settle = async() => new Promise(resolve => setImmediate(resolve))

test('a reserved URL request is adopted once; warm work is cancelled without cancelling playback', async() => {
  const result = deferred()
  let requests = 0
  let warmSignal
  const service = createNextPreload({ revision: () => 0, warm: async(_, signal) => { warmSignal = signal } })
  const start = service.start(song('B'), async() => { requests++; return result.promise }, new AbortController().signal).catch(() => {})
  await settle()
  service.retain(song('B'))
  service.cancelPending() // consuming the temporary queue / adding random history
  const play = new AbortController()
  const resource = service.take(song('B'), play.signal)
  result.resolve({ url: 'https://test/B', headers: { Authorization: 'fixture' }, quality: 'flac' })
  assert.equal((await resource).quality, 'flac')
  await start
  assert.equal(requests, 1)
  assert.equal(play.signal.aborted, false)
  assert.ok(!warmSignal || warmSignal.aborted)
  assert.equal(service.take(song('B'), play.signal), null)
})

test('replaced or cancelled asynchronous results cannot populate the reservation', async() => {
  const result = deferred()
  const warmed = []
  const service = createNextPreload({ revision: () => 0, warm: async resource => warmed.push(resource.url) })
  const first = service.start(song('B'), async() => result.promise, new AbortController().signal)
  const rejected = assert.rejects(first, /cancel request/)
  await settle()
  await service.start(song('C'), async() => ({ url: 'https://test/C' }), new AbortController().signal)
  result.resolve({ url: 'https://test/B' })
  await rejected
  assert.deepEqual(warmed, ['https://test/C'])
  assert.equal((await service.take(song('C'), new AbortController().signal)).url, 'https://test/C')
})

test('quality/source revision, age and platform identity prevent wrong cache reuse', async() => {
  let revision = 0
  let now = 0
  const service = createNextPreload({ revision: () => revision, now: () => now, warm: async() => {} })
  const prepare = () => service.start(song('same'), async() => ({ url: 'url' }), new AbortController().signal)
  await prepare(); revision++
  assert.equal(service.take(song('same'), new AbortController().signal), null)
  await prepare(); now = 600000
  assert.equal(service.take(song('same'), new AbortController().signal), null)
  await prepare()
  assert.equal(service.take(song('same', 'kg'), new AbortController().signal), null)
})

test('failed preloads remain retryable by foreground playback and are not retained', async() => {
  const service = createNextPreload({ revision: () => 0, warm: async() => { throw Error('media') } })
  await assert.rejects(service.start(song('B'), async() => 'url', new AbortController().signal), /media/)
  assert.equal(service.take(song('B'), new AbortController().signal), null)
})

test('cancelling foreground while it adopts a request aborts that request', async() => {
  const result = deferred()
  let signal
  const service = createNextPreload({ revision: () => 0, warm: async() => {} })
  const start = service.start(song('B'), async value => { signal = value; return result.promise }, new AbortController().signal)
  const rejectedStart = assert.rejects(start, /cancel request/)
  await settle()
  const play = new AbortController()
  const pending = service.take(song('B'), play.signal)
  const rejectedPlay = assert.rejects(pending, /cancel request/)
  play.abort(); result.resolve('url')
  await Promise.all([rejectedStart, rejectedPlay])
  assert.equal(signal.aborted, true)
})

function fixture(overrides = {}) {
  let now = 0
  let online = true
  let enabled = true
  const failures = createPreloadFailureState()
  const calls = []
  const scheduler = createPreloadScheduler({
    now: () => now, online: async() => online, enabled: () => enabled, stopped: () => failures.stopped,
    select: async() => { calls.push('select'); return entry('B') },
    prepare: async info => { calls.push(info.musicInfo.id) }, cancel: () => calls.push('cancel'),
    stable: () => failures.reset(), failure: info => { failures.add(info.musicInfo); return true }, ...overrides,
  })
  return { scheduler, calls, failures, time: value => { now = value }, network: value => { online = value }, enable: value => { enabled = value } }
}

test('five seconds of stable wall time, independent of duration, speed or screen state; no repeated scans', async() => {
  const f = fixture()
  f.scheduler.playing(); f.time(4999); await f.scheduler.tick()
  assert.deepEqual(f.calls, [])
  f.time(5000); await f.scheduler.tick()
  for (let i = 0; i < 100; i++) { f.time(6000 + i * 1000); await f.scheduler.tick() }
  assert.deepEqual(f.calls, ['select', 'B'])
})

test('pause, buffering and seek reset stability; stopped/disabled playback does not prefetch', async() => {
  const f = fixture()
  f.scheduler.playing(); f.time(4000); f.scheduler.unstable(); f.time(9000); await f.scheduler.tick()
  f.scheduler.playing(); f.time(13999); await f.scheduler.tick()
  assert.deepEqual(f.calls, [])
  f.time(14000); f.enable(false); await f.scheduler.tick()
  assert.deepEqual(f.calls, [])
  f.enable(true); await f.scheduler.tick()
  assert.deepEqual(f.calls, ['select', 'B'])
  f.scheduler.stop(); f.time(30000); await f.scheduler.tick()
  assert.deepEqual(f.calls, ['select', 'B', 'cancel'])
})

test('queue changes and rapid song switches reject stale selection and old completion', async() => {
  const selection = deferred()
  let count = 0
  const f = fixture({ select: async() => ++count == 1 ? selection.promise : entry('C') })
  f.scheduler.playing(); f.time(5000)
  const old = f.scheduler.tick(); await settle()
  f.scheduler.changed(); const next = f.scheduler.tick()
  selection.resolve(entry('B'))
  await Promise.all([old, next])
  assert.deepEqual(f.calls, ['cancel', 'C'])
  f.scheduler.musicChanged(); f.time(15000); await f.scheduler.tick()
  assert.deepEqual(f.calls, ['cancel', 'C'])
  f.scheduler.dispose()
})

test('no concurrent selection; late failures cannot affect the new song', async() => {
  const preparation = deferred()
  const f = fixture({ prepare: async() => preparation.promise })
  f.scheduler.playing(); f.time(5000)
  const old = f.scheduler.tick(); await settle()
  await f.scheduler.tick()
  assert.deepEqual(f.calls, ['select'])
  f.scheduler.musicChanged(); preparation.reject(Error('late failure')); await old
  assert.equal(f.failures.failed.size, 0)
})

test('offline prefetch is suspended and connectivity loss does not blacklist songs', async() => {
  const f = fixture({ prepare: async() => { f.network(false); throw Error('offline') } })
  f.scheduler.playing(); f.time(5000); f.network(false); await f.scheduler.tick()
  assert.deepEqual(f.calls, [])
  f.network(true); f.time(8000); await f.scheduler.tick()
  assert.equal(f.failures.failed.size, 0)
  assert.deepEqual(f.calls, ['select'])
  f.time(11000); await f.scheduler.tick()
  assert.deepEqual(f.calls, ['select'])
})

test('five distinct failures stop speculation; failure state resets only after stable playback', async() => {
  let id = 0
  const f = fixture({ select: async() => entry(String(++id)), prepare: async() => { throw Error('unavailable') } })
  f.scheduler.playing(); f.time(5000)
  for (let i = 0; i < 8; i++) await f.scheduler.tick()
  assert.equal(id, 5)
  assert.equal(f.failures.stopped, true)
  f.scheduler.musicChanged(); f.scheduler.playing(); f.time(9999); await f.scheduler.tick()
  assert.equal(f.failures.failed.size, 5)
  f.time(10000); await f.scheduler.tick()
  assert.equal(f.failures.failed.size, 1)
})

test('without automatic skip a failed song is attempted once per queue generation', async() => {
  let count = 0
  const f = fixture({ prepare: async() => { count++; throw Error('media') }, failure: () => false })
  f.scheduler.playing(); f.time(5000)
  await f.scheduler.tick(); await f.scheduler.tick()
  assert.equal(count, 1)
  f.scheduler.changed(); await f.scheduler.tick()
  assert.equal(count, 2)
})

test('cancelling project-source matching stops its candidate search and metadata result', async() => {
  const { resolveProjectSourceResource } = require('../../../src/core/player/helpers')
  const controller = new AbortController()
  const pending = deferred()
  const attempts = []
  const operation = resolveProjectSourceResource({
    signal: controller.signal, matchedList: [song('B'), song('C')], normalizeMusicInfo: info => info,
    canUse: () => true, getResource: async info => { attempts.push(info.id); return pending.promise },
  })
  const rejected = assert.rejects(operation, /cancel request/)
  controller.abort(); pending.reject(Error('aborted'))
  await rejected
  assert.deepEqual(attempts, ['B'])
})

test('native warming preserves headers, cancels work on source invalidation, and ignores local files', async() => {
  const coordinator = load('src/core/music/playbackSession.ts').createPlaybackCoordinator()
  const calls = []
  let complete
  const module = load('src/core/player/preloadResource.ts', {
    'react-native': { NativeModules: { MediaProbe: {
      isNetworkAvailable: async() => false,
      warm: (id, url, headers) => { calls.push([id, url, headers]); return new Promise(resolve => { complete = resolve }) },
      cancel: id => { calls.push(['cancel', id]); complete() },
    } } },
    '@/core/music/playbackSession': { playbackCoordinator: coordinator }, './nextPreload': { createNextPreload },
  })
  assert.equal(await module.isPreloadNetworkAvailable(), false)
  const service = module.nextMusicPreload
  await service.start(song('local'), async() => 'file:///music.mp3', new AbortController().signal)
  assert.deepEqual(calls, [])
  const operation = service.start(song('remote'), async() => ({ url: 'https://test/audio', headers: { Authorization: 'fixture' } }), new AbortController().signal)
  const rejected = assert.rejects(operation, /cancel request/)
  await settle(); coordinator.invalidate(); await rejected
  assert.deepEqual(calls[0].slice(1), ['https://test/audio', { Authorization: 'fixture' }])
  assert.deepEqual(calls[1], ['cancel', calls[0][0]])
})
