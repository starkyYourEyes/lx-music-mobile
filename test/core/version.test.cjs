const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const loadVersion = ({ httpGet, downloadFile, supportedAbis = ['arm64-v8a'], installs = [], stops = [], unlinked = [] } = {}) => load('src/utils/version.ts', {
  'react-native-background-timer': { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: id => clearTimeout(id) },
  '@/utils/request': { httpGet: httpGet ?? ((_url, _opts, cb) => cb(new Error('offline'))) },
  '@/utils/fs': {
    downloadFile: downloadFile ?? (() => ({ jobId: 1, promise: Promise.resolve({ statusCode: 200, bytesWritten: 1 }) })),
    stopDownload: id => stops.push(id),
    unlink: async path => { unlinked.push(path) },
    temporaryDirectoryPath: '/cache',
  },
  '@/utils/nativeModules/utils': {
    getSupportedAbis: async() => supportedAbis,
    installApk: async(...args) => { installs.push(args) },
  },
  '@/config/constant': { UPDATE_REPO: 'starkyYourEyes/lx-music-mobile', APP_PROVIDER_NAME: 'p' },
})

test('update urls point at the fork releases', () => {
  const v = loadVersion()
  assert.equal(v.VERSION_INFO_URL, 'https://github.com/starkyYourEyes/lx-music-mobile/releases/latest/download/version.json')
  assert.equal(v.getApkUrl('2.1.0', 'arm64-v8a'), 'https://github.com/starkyYourEyes/lx-music-mobile/releases/download/v2.1.0/lx-music-mobile-v2.1.0-arm64-v8a.apk')
})

test('pickAbi follows the device preference order and falls back to universal', () => {
  const v = loadVersion()
  assert.equal(v.pickAbi(['arm64-v8a', 'armeabi-v7a', 'armeabi']), 'arm64-v8a')
  // x86_64 emulators also list arm64-v8a for binary translation; the native ABI comes first.
  assert.equal(v.pickAbi(['x86_64', 'arm64-v8a']), 'x86_64')
  assert.equal(v.pickAbi(['armeabi', 'armeabi-v7a']), 'armeabi-v7a')
  assert.equal(v.pickAbi(['riscv64']), 'universal')
  assert.equal(v.pickAbi([]), 'universal')
})

test('parseVersionInfo rejects html, empty and malformed versions', () => {
  const v = loadVersion()
  for (const bad of ['<html>404</html>', '', null, { version: '2.1', desc: '' }, { version: 'v2.1.0', desc: '' }, { version: '2.1.0' }]) {
    assert.throws(() => v.parseVersionInfo(bad))
  }
  assert.deepEqual(v.parseVersionInfo('{"version":"2.1.0","desc":"d","history":[{"version":"2.0.1","desc":"x"},{"bad":1}],"sizes":{"x86_64":5,"x86":"7"}}'),
    { version: '2.1.0', desc: 'd', history: [{ version: '2.0.1', desc: 'x' }], sizes: { x86_64: 5 } })
})

test('getVersionInfo retries once and rejects non-200', async() => {
  const urls = []
  let calls = 0
  const flaky = loadVersion({
    httpGet: (url, opts, cb) => {
      urls.push([url, opts.timeout])
      if (++calls == 1) cb(new Error('reset'))
      else cb(null, { statusCode: 200 }, { version: '2.1.0', desc: 'd' })
    },
  })
  assert.deepEqual(await flaky.getVersionInfo(), { version: '2.1.0', desc: 'd', history: [] })
  assert.deepEqual(urls, Array(2).fill([flaky.VERSION_INFO_URL, 10000]))

  let missing = 0
  const notFound = loadVersion({ httpGet: (_url, _opts, cb) => { missing++; cb(null, { statusCode: 404 }, 'Not Found') } })
  await assert.rejects(notFound.getVersionInfo())
  assert.equal(missing, 2)
})

test('downloadNewVersion rejects a non-200 response', async() => {
  const installs = []
  const v = loadVersion({
    installs,
    downloadFile: () => ({ jobId: 1, promise: Promise.resolve({ statusCode: 404, bytesWritten: 9 }) }),
  })
  await assert.rejects(v.downloadNewVersion('2.1.0', 'x86_64', () => {}))
  await assert.rejects(v.updateApp())
  assert.equal(installs.length, 0)
})

test('a finished download is installed with the app provider', async() => {
  const installs = []
  const stops = []
  const requests = []
  const progress = []
  let job = 0
  const v = loadVersion({
    installs,
    stops,
    downloadFile: (url, path, opts) => {
      requests.push([url, path])
      opts.begin({ contentLength: 10 })
      opts.progress({ contentLength: 10, bytesWritten: 4 })
      return { jobId: ++job, promise: Promise.resolve({ statusCode: 200, bytesWritten: 10 }) }
    },
  })
  await v.downloadNewVersion('2.1.0', 'x86_64', (total, current) => progress.push([total, current]))
  assert.deepEqual(requests, [[v.getApkUrl('2.1.0', 'x86_64'), '/cache/lx-music-mobile-1.apk']])
  assert.deepEqual(progress, [[10, 0], [10, 4]])
  await v.updateApp()
  assert.deepEqual(installs, [['/cache/lx-music-mobile-1.apk', 'p']])
  assert.deepEqual(stops, [])
})

test('starting a download stops one that is still running', async() => {
  const stops = []
  let job = 0
  let finishFirst
  const v = loadVersion({
    stops,
    downloadFile: () => ++job == 1
      ? { jobId: 1, promise: new Promise(resolve => { finishFirst = resolve }) }
      : { jobId: 2, promise: Promise.resolve({ statusCode: 200, bytesWritten: 1 }) },
  })
  const first = v.downloadNewVersion('2.1.0', 'x86_64', () => {})
  await v.downloadNewVersion('2.1.0', 'x86_64', () => {})
  assert.deepEqual(stops, [1])
  finishFirst({ statusCode: 200, bytesWritten: 1 })
  await first
})

test('getTargetAbi uses the device abi list', async() => {
  assert.equal(await loadVersion({ supportedAbis: ['x86_64', 'x86'] }).getTargetAbi(), 'x86_64')
})

test('the installer uses the FileProvider authority this build declares', () => {
  const fs = require('node:fs')
  const path = require('node:path')
  const root = path.resolve(__dirname, '../..')
  const applicationId = fs.readFileSync(path.join(root, 'android/app/build.gradle'), 'utf8').match(/applicationId\s+"([^"]+)"/)[1]
  const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8')
  assert.match(manifest, /android:authorities="\$\{applicationId\}\.provider"/)
  assert.equal(load('src/config/constant.ts').APP_PROVIDER_NAME, `${applicationId}.provider`)
})

test('the About page opens the fork: its releases, readme and issues', () => {
  const opened = []
  const about = load('src/screens/Home/Views/Setting/settings/About.tsx', {
    'react-native': { StyleSheet: { create: styles => styles } },
    '@/components/ui': { SettingRow: () => null, font: {}, space: {} },
    '@/components/ui/Text': () => null, '../components/Section': () => null,
    '@/core/common': { showPactModal() {} },
    '@/lang': { useI18n: () => key => key },
    '@/store/theme/hook': { useTheme: () => ({}) },
    '@/utils/tools': { openUrl: async url => { opened.push(url) } },
    '@/utils/version': { RELEASES_BASE: 'https://github.com/starkyYourEyes/lx-music-mobile/releases' },
    '@/config/constant': { UPDATE_REPO: 'starkyYourEyes/lx-music-mobile' },
  }).default
  const rows = about.type().props.children.flatMap(group => group.props.children)
  const fork = 'https://github.com/starkyYourEyes/lx-music-mobile'
  for (const title of ['releases', 'project', 'issue', 'online_pact']) rows.find(row => row.props.title == `setting_about_${title}`).props.control.onPress()
  assert.deepEqual(opened, [`${fork}/releases`, `${fork}#readme`, `${fork}/issues?q=is%3Aissue+`, `${fork}#${encodeURIComponent('项目协议')}`])
})

test('a stalled download is stopped and rejected so the user can retry', async(t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const stops = []
  const installs = []
  let opts
  const v = loadVersion({ stops, installs, downloadFile: (_url, _path, options) => { opts = options; return { jobId: 7, promise: new Promise(() => {}) } } })
  let outcome = 'pending'
  v.downloadNewVersion('2.1.0', 'x86_64', () => {}).then(() => { outcome = 'resolved' }, () => { outcome = 'rejected' })
  const flush = async() => { for (let i = 0; i < 5; i++) await Promise.resolve() }
  t.mock.timers.tick(v.DOWNLOAD_STALL_MS - 1)
  opts.progress({ contentLength: 10, bytesWritten: 3 })
  t.mock.timers.tick(v.DOWNLOAD_STALL_MS - 1)
  await flush()
  assert.equal(outcome, 'pending')
  assert.deepEqual(stops, [])
  t.mock.timers.tick(1)
  await flush()
  assert.equal(outcome, 'rejected')
  assert.deepEqual(stops, [7])
  await assert.rejects(v.updateApp())
  assert.equal(installs.length, 0)
})

test('each attempt downloads to a fresh file and removes the previous one', async() => {
  const unlinked = []
  const paths = []
  const v = loadVersion({ unlinked, downloadFile: (_url, path) => { paths.push(path); return { jobId: paths.length, promise: Promise.resolve({ statusCode: 200, bytesWritten: 1 }) } } })
  await v.downloadNewVersion('2.1.0', 'x86_64', () => {})
  await v.downloadNewVersion('2.1.0', 'x86_64', () => {})
  assert.deepEqual(paths, ['/cache/lx-music-mobile-1.apk', '/cache/lx-music-mobile-2.apk'])
  assert.deepEqual(unlinked, ['/cache/lx-music-mobile-1.apk'])
})
