const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')

const verifyPlatformApiCopy = dir => {
  const manifestPath = path.join(dir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) return ['找不到 manifest.json']

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const remaining = new Map(Object.entries(manifest.files))
  const problems = []
  if (manifest.dirty) problems.push('副本是带着未提交改动同步的（dirty）')

  const walk = folder => {
    for (const entry of fs.readdirSync(path.join(dir, folder), { withFileTypes: true })) {
      const file = path.posix.join(folder, entry.name)
      if (file === 'manifest.json') continue
      if (entry.isDirectory()) {
        walk(file)
      } else if (!remaining.has(file)) {
        problems.push(`多出文件：${file}`)
      } else {
        const hash = entry.isFile() && createHash('sha256').update(fs.readFileSync(path.join(dir, file))).digest('hex')
        if (hash !== remaining.get(file)) problems.push(`内容被改：${file}`)
        remaining.delete(file)
      }
    }
  }
  walk('')
  for (const file of remaining.keys()) problems.push(`缺少文件：${file}`)
  return problems
}

module.exports = { verifyPlatformApiCopy }
