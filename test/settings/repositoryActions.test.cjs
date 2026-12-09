const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const messages = require('../../src/lang/zh-cn.json')
const { getGitHubUserApiRepo } = require('../../src/core/userApiSync/repos')
const repo = getGitHubUserApiRepo('guoyue2010/lxmusic-')
const t = (key, values = {}) => messages[key].replace(/\{(\w+)\}/g, (_, field) => values[field])

function fixture(confirmed, error) {
  const calls = []
  let question
  const { runRepositoryAction } = load('src/screens/Home/Views/Setting/settings/Basic/UserApiEditModal/action.ts', {
    '@/core/userApi': {
      async testGitHubUserApiRepository(repository) {
        calls.push(['test', repository])
        if (error) throw error
        return { version: 'V120609', count: 5 }
      },
      async prepareGitHubUserApiUpdate(repository) {
        calls.push(['prepare', repository])
        return {
          repository, version: 'V120609', localCount: 2, remoteCount: 5,
          async commit() {
            calls.push(['commit'])
            return { imported: 4, skipped: ['bad.js: missing source header'] }
          },
        }
      },
    },
    '@/utils/tools': { async confirmDialog({ message }) { calls.push(['confirm']); question = message; return confirmed } },
    '@/utils/fs': {},
    '@/utils/log': {},
  })
  return { run: action => runRepositoryAction(repo, action, t), calls, question: () => question }
}

test('testing a repository reports its version and count without preparing an update', async() => {
  const f = fixture()
  const result = await f.run('test')
  assert.deepEqual(f.calls, [['test', 'guoyue2010/lxmusic-']])
  assert.match(result, /V120609.*5/)
})

test('cancelling a repository preview leaves the prepared update uncommitted', async() => {
  const f = fixture(false)
  assert.equal(await f.run('update'), undefined)
  assert.deepEqual(f.calls, [['prepare', 'guoyue2010/lxmusic-'], ['confirm']])
  assert.match(f.question(), /guoyue.*2.*V120609.*5/)
})

test('confirming a repository preview reports the imported count and skipped script reasons', async() => {
  const f = fixture(true)
  const result = await f.run('update')
  assert.deepEqual(f.calls, [['prepare', 'guoyue2010/lxmusic-'], ['confirm'], ['commit']])
  assert.match(result, /V120609.*4/)
  assert.match(result, /bad\.js: missing source header/)
})

test('repository rate limits produce a localized retry message', async() => {
  const f = fixture(false, Object.assign(new Error('HTTP 403'), { code: 'GITHUB_RATE_LIMIT' }))
  assert.match(await f.run('test'), /稍后重试/)
})
