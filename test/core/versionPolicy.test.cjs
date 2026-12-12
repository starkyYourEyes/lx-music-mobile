const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

const { compareVer } = load('src/utils/index.ts', { './common': {}, he: {}, '@/utils/simplify-chinese-main': {} })
const p = load('src/core/versionPolicy.ts', { '@/utils': { compareVer } })

const H = 3600000
const info = (patch = {}) => ({
  version: '2.0.0',
  newVersion: { version: '2.1.0', desc: 'notes', history: [] },
  showModal: false,
  isUnknown: false,
  isLatest: false,
  reCheck: false,
  status: 'idle',
  apkSize: null,
  ...patch,
})
const states = {
  checking: info({ status: 'checking', newVersion: null }),
  checkFailed: info({ status: 'error', isUnknown: true, newVersion: null }),
  latest: info({ isLatest: true, newVersion: { version: '2.0.0', desc: '' } }),
  downloading: info({ status: 'downloading' }),
  downloaded: info({ status: 'downloaded' }),
  downloadFailed: info({ status: 'error' }),
  available: info(),
}
const actionIds = view => view.actions.map(action => action.id)
const primaryIds = view => view.actions.filter(action => action.primary).map(action => action.id)

test('shouldAutoPrompt respects ignore only for the same version', () => {
  const base = { currentVersion: '2.0.0', newVersion: '2.1.0', ignoreVersion: null, dialogVisible: false }
  assert.equal(p.shouldAutoPrompt(base), true)
  assert.equal(p.shouldAutoPrompt({ ...base, ignoreVersion: '2.1.0' }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, ignoreVersion: '2.0.5' }), true)
  assert.equal(p.shouldAutoPrompt({ ...base, dialogVisible: true }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, newVersion: '2.0.0' }), false)
  assert.equal(p.shouldAutoPrompt({ ...base, newVersion: null }), false)
})

test('foreground recheck waits six hours and never interrupts a download', () => {
  assert.equal(p.RECHECK_INTERVAL_MS, 6 * H)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: null, now: 10 * H, status: 'idle' }), false)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * H - 1, status: 'idle' }), false)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * H, status: 'idle' }), true)
  assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 6 * H, status: 'error' }), true)
  for (const status of ['downloading', 'downloaded', 'checking']) {
    assert.equal(p.shouldRecheckOnForeground({ lastAutoCheckAt: 0, now: 7 * H, status }), false)
  }
})

test('changelog lists the new version first, then newer history only', () => {
  const sections = p.getChangelogSections('2.0.0', {
    version: '2.2.0',
    desc: 'c',
    history: [{ version: '2.0.0', desc: 'a' }, { version: '2.2.0', desc: 'dup' }, { version: '2.1.0', desc: 'b' }, { version: '1.9.0', desc: 'z' }],
  })
  assert.deepEqual(sections, [{ version: '2.2.0', desc: 'c' }, { version: '2.1.0', desc: 'b' }])
  assert.deepEqual(p.getChangelogSections('2.0.0', { version: '2.0.1', desc: 'x' }), [{ version: '2.0.1', desc: 'x' }])
})

test('dialog view follows the state table', () => {
  const expected = {
    checking: ['version_title_checking', null, false, false, ['close'], []],
    checkFailed: ['version_title_unknown', 'version_tip_unknown', false, false, ['close', 'retry_check'], ['retry_check']],
    latest: ['version_title_latest', null, false, false, ['close'], []],
    downloading: ['version_title_downloading', null, true, true, ['background', 'downloading'], ['downloading']],
    downloaded: ['version_title_downloaded', null, true, false, ['later', 'install'], ['install']],
    downloadFailed: ['version_title_failed', 'version_tip_failed', true, false, ['later', 'retry_download'], ['retry_download']],
    available: ['version_title_new', null, true, false, ['ignore', 'later', 'update'], ['update']],
  }
  for (const [name, [title, tip, showChangelog, showProgress, ids, primary]] of Object.entries(expected)) {
    const view = p.getVersionDialogView(states[name], null)
    assert.deepEqual([view.title, view.tip, view.showChangelog, view.showProgress, actionIds(view), primaryIds(view)],
      [title, tip, showChangelog, showProgress, ids, primary], name)
  }
  const downloading = p.getVersionDialogView(states.downloading, null).actions.find(action => action.id == 'downloading')
  assert.equal(downloading.disabled, true)
  assert.deepEqual(actionIds(p.getVersionDialogView(states.available, '2.1.0')), ['unignore', 'later', 'update'])
  assert.deepEqual(actionIds(p.getVersionDialogView(states.available, '2.0.9')), ['ignore', 'later', 'update'])
})

test('dialog actions use the agreed labels', () => {
  const labels = {}
  for (const state of Object.values(states)) {
    for (const ignore of [null, '2.1.0']) {
      for (const action of p.getVersionDialogView(state, ignore).actions) labels[action.id] = action.label
    }
  }
  assert.deepEqual(labels, {
    close: 'version_btn_close',
    retry_check: 'version_btn_failed',
    background: 'version_btn_min',
    downloading: 'version_btn_downloading',
    later: 'version_btn_later',
    install: 'version_btn_update',
    retry_download: 'version_btn_failed',
    ignore: 'version_btn_ignore',
    unignore: 'version_btn_ignore_cancel',
    update: 'version_btn_new',
  })
})

test('settings row text', () => {
  const progress = { total: 0, current: 0 }
  assert.deepEqual(p.getVersionRowText(states.checking, progress), { key: 'version_row_checking' })
  assert.deepEqual(p.getVersionRowText(states.checkFailed, progress), { key: 'version_row_check_failed' })
  assert.deepEqual(p.getVersionRowText(states.latest, progress), { key: 'version_row_latest' })
  assert.deepEqual(p.getVersionRowText(states.downloading, progress), { key: 'version_row_downloading', values: { progress: 0 } })
  assert.deepEqual(p.getVersionRowText(states.downloading, { total: 200, current: 50 }), { key: 'version_row_downloading', values: { progress: 25 } })
  assert.deepEqual(p.getVersionRowText(states.downloaded, progress), { key: 'version_row_downloaded' })
  assert.deepEqual(p.getVersionRowText(states.downloadFailed, progress), { key: 'version_row_download_failed' })
  assert.deepEqual(p.getVersionRowText(states.available, progress), { key: 'version_row_new', values: { version: '2.1.0' } })
})

test('every label key exists in all three languages', () => {
  const keys = new Set(['version_label_size'])
  for (const state of Object.values(states)) {
    for (const ignore of [null, '2.1.0']) {
      const view = p.getVersionDialogView(state, ignore)
      keys.add(view.title)
      if (view.tip) keys.add(view.tip)
      for (const action of view.actions) keys.add(action.label)
    }
    keys.add(p.getVersionRowText(state, { total: 1, current: 1 }).key)
  }
  for (const lang of ['zh-cn', 'zh-tw', 'en-us']) {
    const messages = require(`../../src/lang/${lang}.json`)
    for (const key of keys) {
      assert.equal(typeof messages[key], 'string', `${lang} misses ${key}`)
      assert.doesNotMatch(messages[key], /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, `${lang} ${key} has an emoji`)
    }
  }
})
