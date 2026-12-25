const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

const dir = 'content://provider/tree/37/document/37'
const song = { id: 'wy_42', source: 'wy', name: '月光', singer: '歌手', interval: '03:21', meta: { songId: 42, albumName: '夜' } }
const entry = { key: 'wy_42_320k_user_api_first', quality: '320k', musicInfo: song }
const baseName = '月光 - 歌手.m4a'

function fixture() {
  const records = new Map()
  const files = new Map()
  const temp = new Map()
  const lists = []
  const added = []
  const notices = []
  const exports = []
  const checks = []
  const hashes = []
  const config = { 'player.audioCache.enable': true, 'player.audioCache.autoArchive': true, 'player.audioCache.archiveDir': dir,
    'download.fileName': '歌名 - 歌手', 'list.addMusicLocationType': 'bottom' }
  const options = { ext: 'm4a', content: 'abcd', complete: true, allowed: true }
  let id = 0
  function put(name, content) {
    const path = dir.replace('/document/37', '/document/' + ++id)
    const file = { path, name, content, isFile: true, canRead: true, size: content.length }
    files.set(path, file)
    return file
  }
  const fs = {
    temporaryDirectoryPath: '/cache',
    async stat(path) {
      if (path == dir) return { isDirectory: true, canRead: !options.revoked, name: 'Music', path }
      return files.get(path)
    },
    async readDir(path) {
      assert.equal(path, dir)
      if (options.revoked) throw Error('permission denied')
      return [...files.values()]
    },
    async hash(path, algorithm) {
      assert.equal(algorithm, 'sha256')
      hashes.push(path)
      return temp.get(path) ?? files.get(path).content
    },
    async copyFile(from, to) {
      assert.ok(to.startsWith(dir + '/'))
      assert.ok(temp.has(from))
      const displayName = to.slice(dir.length + 1) + (options.providerExtension || '')
      put(displayName, options.copyFailure || options.revokeDuringCopy ? 'a' : temp.get(from))
      if (options.revokeDuringCopy) {
        options.revoked = true
        throw Error('permission denied')
      }
      if (options.copyFailure) throw Error('write failed')
    },
    async rename(path, name) {
      const file = files.get(path)
      assert.ok(file, 'rename the actual provider URI')
      files.delete(path)
      if (options.collidingWriter) {
        put(name, 'WXYZ')
        name = name.replace(/(\.\w+)$/, ' (2)$1')
      }
      put(name, file.content)
      return true
    },
    async unlink(path) {
      if (temp.delete(path)) return true
      assert.ok(!path.startsWith(dir + '/') && path != dir, 'unlink only an actual document URI')
      return files.delete(path)
    },
  }
  const cache = {
    async isComplete(key) { checks.push(key); return options.complete },
    async exportToFile(key, path) {
      assert.ok(path.startsWith('/cache/'))
      exports.push(key)
      temp.set(path, options.content)
      if (options.exportFailure) throw Error('evicted')
      return { ext: options.ext, bytes: options.content.length }
    },
  }
  global.i18n = { t: key => require('../../../src/lang/en-us.json')[key] }
  const listApi = {
    async createUserList(index, infos) { lists.splice(index, 0, ...infos) },
    async addListMusics(id, songs, location) {
      assert.equal(id, 'archive')
      assert.equal(location, 'bottom')
      if (options.listFailure) throw Error('list write failed')
      added.push(...songs)
    },
  }
  const mocks = {
    '@/utils/fs': fs, '@/plugins/player/audioCache': { audioCache: cache }, '@/store/setting/state': { setting: config },
    '@/core/music/audioCacheKey': load('src/core/music/audioCacheKey.ts'),
    '@/core/music/audioCachePolicy': { audioCachePolicy: {}, shouldWriteAudioCache: async info => { assert.equal(info, song); return options.allowed } },
    '@/core/common': { updateSetting: patch => Object.assign(config, patch) },
    '@/utils/tools': { toast: text => notices.push(text) }, '@/core/list': listApi, '@/store/list/state': { userList: lists },
    '@/plugins/storage': { getData: async key => records.get(key), removeData: async key => records.delete(key), saveDataMultiple: async rows => {
      if (options.dbFailure) throw Error('database unavailable')
      for (const [key, value] of rows) records.set(key, value)
    } },
    '@/utils/music': load('src/utils/music.ts', { './fs': fs }),
  }
  const open = () => load('src/core/music/audioArchive.ts', mocks)
  return { ...open(), open, options, config, lists, added, records, notices, exports, checks, hashes, files, temp, put }
}

test('file name follows template and strips illegal characters', () => {
  const { buildArchiveFileName } = fixture()
  const info = { ...song, name: '歌手/天:*?"<>|\\', singer: '$&' }
  assert.equal(buildArchiveFileName(info, '歌手 - 歌名', 'ogg'), '$& - 歌手_天________.ogg')
  const name = buildArchiveFileName({ ...song, name: '🎵月'.repeat(60) }, '歌名', 'm4a')
  assert.ok(Buffer.byteLength(name) <= 200 && Buffer.byteLength(name) >= 196)
  assert.match(name, /^(?:🎵月)*🎵?\.m4a$/u)
})

test('unknown extension falls back by quality', async() => {
  const f = fixture()
  for (const q of ['flac', 'flac24bit', '320k', '192k', '128k']) {
    assert.equal(f.fallbackExtForQuality(q), q.startsWith('flac') ? 'flac' : 'mp3')
  }
  f.options.ext = ''
  await f.archiveIfComplete({ ...entry, quality: 'flac24bit', key: 'wy_42_flac24bit_src' })
  assert.equal(f.added[0].meta.ext, 'flac')
})

test('same name same content skips', async() => {
  const f = fixture()
  const existing = f.put(baseName, f.options.content)
  assert.deepEqual(f.resolveArchiveName({ name: baseName, sameContent: true }, baseName, 2), { action: 'skip' })
  assert.equal(await f.archiveIfComplete(entry), 'skipped')
  assert.deepEqual([...f.files.keys()], [existing.path])
  assert.ok(f.hashes.includes(existing.path))
  assert.equal(f.added[0].meta.filePath, existing.path)
  assert.equal(f.records.get('audioArchive:wy_42_320k').uri, existing.path)
  assert.equal(f.temp.size, 0)
})

test('same name different content gets suffix', async() => {
  const f = fixture()
  assert.deepEqual(f.resolveArchiveName(null, baseName, 2), { action: 'write', name: baseName })
  assert.deepEqual(f.resolveArchiveName({ name: baseName, sameContent: false }, baseName, 2), { action: 'write', name: '月光 - 歌手 (2).m4a' })
  const first = f.put(baseName, 'wxyz')
  const second = f.put('月光 - 歌手 (2).m4a', '1234')
  assert.equal(await f.archiveIfComplete(entry), 'archived')
  assert.equal(f.files.get(first.path).content, 'wxyz')
  assert.equal(f.files.get(second.path).content, '1234')
  assert.equal(f.files.get(f.added[0].meta.filePath).name, '月光 - 歌手 (3).m4a')
  const long = f.buildArchiveFileName({ ...song, name: '音'.repeat(100) }, '歌名', 'm4a')
  const suffixed = f.resolveArchiveName({ name: long, sameContent: false }, long, 12).name
  assert.ok(Buffer.byteLength(suffixed) <= 200 && suffixed.endsWith(' (12).m4a'))
})

test('archives each song quality once', async() => {
  const f = fixture()
  const other = { ...entry, key: 'wy_42_320k_other' }
  assert.deepEqual(await Promise.all([f.archiveIfComplete(entry), f.archiveIfComplete(other)]), ['archived', 'skipped'])
  assert.equal(await f.open().archiveIfComplete(other), 'skipped')
  f.options.ext = 'ogg'
  assert.equal(await f.archiveIfComplete({ ...entry, quality: '192k', key: 'wy_42_192k_src' }), 'archived')
  assert.deepEqual(f.exports, [entry.key, 'wy_42_192k_src'])
  assert.deepEqual([...f.records.keys()], ['audioArchive:wy_42_320k', 'audioArchive:wy_42_192k'])
  const record = f.records.get('audioArchive:wy_42_320k')
  assert.equal(record.name, baseName)
  assert.ok(record.archivedAt > 0)
  assert.deepEqual(f.lists.map(({ id, name }) => [id, name]), [['archive', 'Archived']])
  assert.equal(f.added[0].source, 'local')
  assert.equal(f.added[0].meta.filePath, record.uri)
  assert.equal(f.added[0].name, song.name)
  assert.equal(f.files.get(record.uri).content, f.options.content)
  assert.equal(f.temp.size, 0)
})

test('revoked folder pauses archiving without recording', async() => {
  const f = fixture()
  f.options.revoked = true
  assert.equal(await f.archiveIfComplete(entry), 'folder-unavailable')
  assert.equal(f.config['player.audioCache.autoArchive'], false)
  assert.equal(f.notices.length, 1)
  assert.ok(f.notices[0])
  assert.equal(await f.archiveIfComplete(entry), 'disabled')
  assert.equal(f.temp.size + f.files.size + f.records.size + f.added.length, 0)
})

test('failure removes temp and partial files', async() => {
  const f = fixture()
  const original = f.put(baseName, '1234')
  f.options.exportFailure = true
  await assert.rejects(f.archiveIfComplete(entry), /evicted/)
  assert.equal(f.config['player.audioCache.autoArchive'], true)
  f.options.exportFailure = false
  f.options.copyFailure = true
  await f.archiveIfComplete(entry).catch(() => {})
  assert.deepEqual([...f.files.keys()], [original.path])
  assert.equal(f.temp.size + f.records.size + f.added.length, 0)
  f.config['player.audioCache.autoArchive'] = true
  f.config['player.audioCache.archiveDir'] = dir
  f.options.copyFailure = false
  f.options.listFailure = true
  await assert.rejects(f.archiveIfComplete(entry), /list write failed/)
  assert.equal(f.temp.size + f.records.size, 0)
  f.options.listFailure = false
  await f.archiveIfComplete(entry)
  assert.equal(f.records.size, 1)
  assert.equal(f.files.size, 2)
})

test('disabled, ineligible and incomplete tracks do not export', async() => {
  const f = fixture()
  for (const [key, off] of [['player.audioCache.enable', false], ['player.audioCache.autoArchive', false], ['player.audioCache.archiveDir', '']]) {
    const before = f.config[key]
    f.config[key] = off
    assert.equal(await f.archiveIfComplete(entry), 'disabled')
    f.config[key] = before
  }
  f.options.allowed = false
  assert.equal(await f.archiveIfComplete(entry), 'disabled')
  assert.deepEqual(f.checks, [])
  f.options.allowed = true
  f.options.complete = false
  assert.equal(await f.archiveIfComplete(entry), 'not-complete')
  assert.deepEqual(f.checks, [entry.key])
  assert.deepEqual(f.exports, [])
})

test('track changes and playback end archive the loaded resource', async() => {
  global.lx = {}
  const tracks = []
  const queue = load('src/plugins/player/playList.ts', {
    'react-native-track-player': { getCurrentTrack: async() => null, add: async items => tracks.push(...items),
      getQueue: async() => tracks, pause: async() => {}, skip: async() => {}, play: async() => {}, remove: async() => {} },
    'react-native-background-timer': {}, '@/config': {}, '@/core/favorite': {}, '@/store/setting/state': { setting: {} },
    '@/core/music/audioCacheKey': load('src/core/music/audioCacheKey.ts'), './audioCache': {},
  })
  const { AppEvent } = load('src/event/appEvent.ts', {
    './Event': load('src/event/Event.ts'), '@/core/common': {}, '@/store/common/state': {}, '@/plugins/player/playList': queue,
  })
  const events = global.app_event = new AppEvent()
  const archived = []
  load('src/core/init/player/playerEvent.ts', {
    '@/core/music/audioArchive': { archiveIfComplete: async value => archived.push(value) },
    '@/plugins/player/playList': queue, '@/core/music/playbackSession': {}, '@/core/player/helpers': require('../../../src/core/player/helpers'), '@/core/player/player': {}, '@/core/player/party': {},
    '@/store/player/state': { playMusicInfo: { musicInfo: { ...song, id: 'next' } } },
    '@/store/setting/state': { setting: {} }, '@/store/listeningTime/action': {},
    '@/core/player/playInfo': {}, '@/core/player/playStatus': {}, '@/plugins/player': {}, '@/utils/tools': {},
    'react-native-background-timer': {}, '@/core/player/progress': {}, '@/store/recentPlay/action': {},
  }).default()
  const settle = () => new Promise(resolve => setImmediate(resolve))
  queue.playMusic(song, { url: 'https://example.invalid/song', cacheKey: entry.key, quality: null, availableQuality: '320k' }, 0)
  await settle()
  assert.deepEqual(archived, [])
  events.musicToggled()
  queue.resetLoadedMusicIdentity()
  events.playerEnded()
  const other = { ...song, meta: { songId: 55 }, id: 'wy_55' }
  const key = 'wy_55_flac_src'
  queue.playMusic(other, { url: 'https://lx-audio-cache.invalid/' + key, cacheKey: key, quality: 'flac', cacheWrite: false }, 0)
  await settle()
  events.playerEnded()
  queue.resetLoadedMusicIdentity()
  await settle()
  assert.deepEqual(archived, [entry, { musicInfo: other, quality: 'flac', key }])
})

test('restoring folder access cleans an interrupted copy after restart', async() => {
  const f = fixture()
  const unrelated = f.put('my-previous.part', 'keep')
  f.options.revokeDuringCopy = true
  assert.equal(await f.archiveIfComplete(entry), 'folder-unavailable')
  assert.equal(f.config['player.audioCache.autoArchive'], false)
  assert.equal(f.temp.size + f.added.length, 0)
  assert.ok(!f.records.has('audioArchive:wy_42_320k'))
  f.options.revoked = false
  await f.open().recoverArchiveFolder(dir)
  assert.deepEqual([...f.files.keys()], [unrelated.path])
})

test('provider file names and concurrent external writes keep the correct document URI', async() => {
  const f = fixture()
  f.options.providerExtension = '.bin'
  f.options.collidingWriter = true
  assert.equal(await f.archiveIfComplete(entry), 'archived')
  const saved = f.files.get(f.records.get('audioArchive:wy_42_320k').uri)
  assert.equal(saved.content, f.options.content)
  assert.equal(f.added[0].meta.filePath, saved.path)
  assert.equal(saved.name, '月光 - 歌手 (2).m4a')
  assert.deepEqual([...f.files.values()].map(f => f.content).sort(), ['WXYZ', 'abcd'])
})

test('archive bookkeeping failures leave the selected folder available for retry', async() => {
  const f = fixture()
  f.options.dbFailure = true
  await assert.rejects(f.archiveIfComplete(entry), /database unavailable/)
  assert.equal(f.config['player.audioCache.autoArchive'], true)
  assert.equal(f.config['player.audioCache.archiveDir'], dir)
  assert.equal(f.files.size + f.temp.size + f.records.size + f.notices.length, 0)
  f.options.dbFailure = false
  assert.equal(await f.archiveIfComplete(entry), 'archived')
})

test('archive names trim trailing dots and spaces after fitting the template', () => {
  const { buildArchiveFileName } = fixture()
  assert.equal(buildArchiveFileName({ ...song, singer: 'Boney M. .  ' }, '歌名 - 歌手', 'wav'), '月光 - Boney M.wav')
  assert.equal(buildArchiveFileName({ ...song, name: ' .. ' }, '歌名', 'wav'), '_.wav')
  const prefix = 'x'.repeat(195)
  assert.equal(buildArchiveFileName({ ...song, name: prefix + '.end' }, '歌名', 'wav'), prefix + '.wav')
})
