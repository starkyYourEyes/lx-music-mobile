const { createHash, randomInt } = require('node:crypto')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const load = require('./load-ts-module.cjs')

const root = path.resolve(__dirname, '../../src/shared/platform-api')
const prefix = '@/shared/platform-api/'
const modules = new Map()

// 仅副本内的相对依赖递归加载。共用一份 runtime 和错误类，宿主模块仍按用例隔离。
const loadWithPlatformApi = (file, mocks = {}, extraExports) => {
  const filename = path.resolve(__dirname, '../..', file)
  const dependencies = { ...mocks }
  const { importedFiles } = ts.preProcessFile(readFileSync(filename, 'utf8'))
  for (const { fileName: name } of importedFiles) {
    if (Object.hasOwn(dependencies, name)) continue
    const relative = filename.startsWith(root + path.sep) && name.startsWith('.')
    if (!relative && !name.startsWith(prefix)) continue
    const target = relative ? path.resolve(path.dirname(filename), name) : name.slice(prefix.length)
    // 等编译后的 require 真正访问时再加载，跳过只在类型中互相引用的文件。
    Object.defineProperty(dependencies, name, { get: () => loadPlatformApi(target) })
  }
  return load(filename, dependencies, extraExports)
}

const loadPlatformApi = name => {
  const file = path.resolve(root, `${name}.ts`)
  if (!modules.has(file)) modules.set(file, loadWithPlatformApi(file))
  return modules.get(file)
}

loadPlatformApi('runtime').configurePlatformRuntime({
  md5: text => createHash('md5').update(text).digest('hex'),
  sha256Hex: text => createHash('sha256').update(text).digest('hex'),
  randomInt,
})

module.exports = { loadWithPlatformApi, loadPlatformApi }
