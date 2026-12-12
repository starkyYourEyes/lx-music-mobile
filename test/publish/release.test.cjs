const test = require('node:test')
const assert = require('node:assert/strict')
const lib = require('../../publish/releaseLib.js')

test('parseReleaseArgs rejects malformed versions', () => {
  for (const bad of [[], ['2.1'], ['v2.1.0'], ['2.1.0', '--bogus'], ['2.1.0', '2.2.0']]) assert.throws(() => lib.parseReleaseArgs(bad))
  assert.deepEqual(lib.parseReleaseArgs(['2.1.0', '--dry-run']), { version: '2.1.0', resume: false, dryRun: true })
  assert.deepEqual(lib.parseReleaseArgs(['--resume', '2.1.0']), { version: '2.1.0', resume: true, dryRun: false })
})

test('isNewerVersion', () => {
  assert.equal(lib.isNewerVersion('2.0.1', '2.0.0'), true)
  assert.equal(lib.isNewerVersion('2.0.10', '2.0.9'), true)
  assert.equal(lib.isNewerVersion('3.0.0', '2.9.9'), true)
  assert.equal(lib.isNewerVersion('2.0.0', '2.0.0'), false)
  assert.equal(lib.isNewerVersion('1.9.9', '2.0.0'), false)
})

test('bumpFiles bumps version, versionCode, history and changelog without mutating input', () => {
  const input = {
    pkg: { version: '2.0.0', versionCode: 200 },
    versionJson: { version: '2.0.0', desc: '', history: [] },
    changelog: '# log\n\nintro\n\n## [1.8.0](x) - 2025-11-29\n\nold\n',
    notesMarkdown: '### 新增\n\n- 自动更新\n',
    version: '2.0.1',
    date: '2026-12-11',
  }
  const out = lib.bumpFiles(input)
  assert.deepEqual(out.pkg, { version: '2.0.1', versionCode: 201 })
  assert.deepEqual(out.versionJson, { version: '2.0.1', desc: '新增\n\n- 自动更新', history: [] })
  assert.ok(out.changelog.includes('## 2.0.1 - 2026-12-11\n\n### 新增\n\n- 自动更新\n\n## [1.8.0]'))
  assert.ok(out.changelog.startsWith('# log\n\nintro\n\n'))
  assert.deepEqual(input.pkg, { version: '2.0.0', versionCode: 200 })
  assert.deepEqual(input.versionJson, { version: '2.0.0', desc: '', history: [] })

  const next = lib.bumpFiles({ ...input, pkg: out.pkg, versionJson: out.versionJson, changelog: out.changelog, version: '2.0.2', notesMarkdown: '- fix' })
  assert.deepEqual(next.versionJson.history, [{ version: '2.0.1', desc: '新增\n\n- 自动更新' }])
  assert.equal(next.pkg.versionCode, 202)
  assert.ok(next.changelog.indexOf('## 2.0.2') < next.changelog.indexOf('## 2.0.1'))

  assert.ok(lib.bumpFiles({ ...input, changelog: '# log\n' }).changelog.endsWith('# log\n\n## 2.0.1 - 2026-12-11\n\n### 新增\n\n- 自动更新\n'))
})

test('version asset carries sizes', () => {
  assert.deepEqual(lib.buildVersionAsset({ version: '2.0.1', desc: 'd', history: [] }, { x86_64: 5 }),
    { version: '2.0.1', desc: 'd', history: [], sizes: { x86_64: 5 } })
})

test('apk names and cert parsing', () => {
  assert.deepEqual(lib.apkNames('2.0.1'), [
    'lx-music-mobile-v2.0.1-arm64-v8a.apk',
    'lx-music-mobile-v2.0.1-armeabi-v7a.apk',
    'lx-music-mobile-v2.0.1-x86_64.apk',
    'lx-music-mobile-v2.0.1-x86.apk',
    'lx-music-mobile-v2.0.1-universal.apk',
  ])
  assert.deepEqual(lib.parseCertDigests('Signer #1 certificate SHA-256 digest: 7EB4\nSigner #1 certificate SHA-1 digest: aa\nSigner #2 certificate SHA-256 digest: 0f\n'), ['7eb4', '0f'])
  assert.equal(lib.EXPECTED_CERT_SHA256, '7eb490da17106734701587f44631e5ccbbc37dd2d9ced02614d002d69850d020')
})

test('only the changelog may be dirty', () => {
  assert.deepEqual(lib.dirtyFilesBlockingRelease(''), [])
  assert.deepEqual(lib.dirtyFilesBlockingRelease(' M publish/changeLog.md\n'), [])
  assert.deepEqual(lib.dirtyFilesBlockingRelease(' M publish/changeLog.md\n?? foo.txt\n M src/a.ts\n'), ['foo.txt', 'src/a.ts'])
})

test('notes must be new and non-empty', () => {
  assert.equal(lib.normalizeNotes('## 修复\n- a\n'), '修复\n- a')
  assert.equal(lib.notesProblem('', ''), 'empty')
  assert.equal(lib.notesProblem('   \n', 'x'), 'empty')
  assert.equal(lib.notesProblem('## 修复\n- a\n', '修复\n- a'), 'unchanged')
  assert.equal(lib.notesProblem('- b', '修复\n- a'), null)
})

test('a --dry-run swallowed by npm (no --) still makes a dry run', () => {
  assert.deepEqual(lib.parseReleaseArgs(['2.0.1'], { npm_config_dry_run: 'true' }), { version: '2.0.1', resume: false, dryRun: true })
  assert.deepEqual(lib.parseReleaseArgs(['2.0.1'], {}), { version: '2.0.1', resume: false, dryRun: false })
  assert.throws(() => lib.parseReleaseArgs(['2.0.1', '--resume'], { npm_config_dry_run: 'true' }))
})
