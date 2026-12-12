const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const load = require('../../helpers/load-ts-module.cjs')

test('加载 runtime.ts 时注入了 md5、sha256Hex、randomInt', () => {
  const crypto = { md5: () => 'md5', sha256Hex: () => 'sha256', randomInt: () => 2 }
  const calls = []
  load('src/core/platform/runtime.ts', {
    '@/shared/platform-api/runtime': { configurePlatformRuntime: runtime => calls.push(runtime) },
    './crypto': crypto,
  })
  assert.deepEqual(calls, [crypto])
})

test('index.ts 的第一条 import 是 ./runtime', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../../../src/core/platform/index.ts'), 'utf8')
  assert.equal(source.match(/^\s*import\b.*$/m)?.[0].trim(), "import './runtime'")
})
