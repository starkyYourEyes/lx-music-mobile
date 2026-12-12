const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { verifyPlatformApiCopy } = require('../helpers/platformApiCopy.cjs')

const source = path.resolve(__dirname, '../../src/shared/platform-api')

const createTempCopy = t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lx-platform-api-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.cpSync(source, dir, { recursive: true })
  return dir
}

test('副本与 manifest 一致', () => {
  const problems = verifyPlatformApiCopy(source)
  assert.deepEqual(problems, [], `src/shared/platform-api 由 lx-platform-api 同步生成，不能手改。到 ~/projects/lx-platform-api 修改并提交，再运行 npm run sync:mobile。问题：${problems.join('、')}`)
})

test('能发现改过、多出、缺少的文件和 dirty', t => {
  const check = (mutate, problem) => {
    const dir = createTempCopy(t)
    mutate(dir)
    assert.deepEqual(verifyPlatformApiCopy(dir), [problem])
  }

  check(dir => fs.appendFileSync(path.join(dir, 'qq/song.ts'), '\n'), '内容被改：qq/song.ts')
  check(dir => fs.appendFileSync(path.join(dir, 'README.md'), '改'), '内容被改：README.md')
  check(dir => fs.writeFileSync(path.join(dir, 'qq/extra.ts'), ''), '多出文件：qq/extra.ts')
  check(dir => fs.unlinkSync(path.join(dir, 'qq/auth.ts')), '缺少文件：qq/auth.ts')
  check(dir => {
    const file = path.join(dir, 'manifest.json')
    const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
    manifest.dirty = true
    fs.writeFileSync(file, JSON.stringify(manifest))
  }, '副本是带着未提交改动同步的（dirty）')
  check(dir => fs.unlinkSync(path.join(dir, 'manifest.json')), '找不到 manifest.json')
  check(dir => fs.writeFileSync(path.join(dir, 'manifest.json'), '{'), 'manifest.json 格式不对')
  check(dir => fs.writeFileSync(path.join(dir, 'manifest.json'), '{"files":[]}'), 'manifest.json 格式不对')
})

for (const relative of ['manifest.json', 'qq/song.ts']) {
  test(`${relative} 被换成目录时只报一次内容被改`, t => {
    const dir = createTempCopy(t)
    const file = path.join(dir, relative)
    fs.unlinkSync(file)
    fs.mkdirSync(file)
    assert.deepEqual(verifyPlatformApiCopy(dir), [`内容被改：${relative}`])
  })
}

for (const relative of ['manifest.json', 'runtime.ts', 'linked-qq']) {
  test(`${relative} 是指向目录的符号链接时只报一次内容被改`, t => {
    const dir = createTempCopy(t)
    const file = path.join(dir, relative)
    if (fs.existsSync(file)) fs.unlinkSync(file)
    fs.symlinkSync(path.join(dir, 'qq'), file, process.platform === 'win32' ? 'junction' : 'dir')
    assert.deepEqual(verifyPlatformApiCopy(dir), [`内容被改：${relative}`])
  })
}
