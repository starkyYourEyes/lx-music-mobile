const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

// 同一版本的所有安装包必须同一个 versionCode：通用包和分 ABI 包可以互相覆盖安装。
// 以前通用包是 versionCode 原值、分 ABI 包是 ×1000+ABI 号，通用包装在分 ABI 包上被当成降级，只能卸载重装，数据全丢。
test('every apk of a release, universal and per-ABI, gets the same versionCode', () => {
  const gradle = fs.readFileSync(path.join(__dirname, '../../android/app/build.gradle'), 'utf8')
  const block = gradle.slice(gradle.indexOf('applicationVariants.all'))
  assert.match(block, /output\.versionCodeOverride\s*=\s*defaultConfig\.versionCode\s*\*\s*1000\s*\n/)
  assert.doesNotMatch(block, /versionCodes\.get\(abi\)/)
  // ×1000 要大于已发布的 3.0.0 分 ABI 包（201003），下一版 202 → 202000
  assert.ok(202 * 1000 > 201 * 1000 + 4)
})
