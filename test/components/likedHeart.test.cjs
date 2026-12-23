const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../..')
const selectionPath = path.join(root, 'src/resources/fonts/selection.json')
const fontPaths = [
  path.join(root, 'src/resources/fonts/icomoon.ttf'),
  path.join(root, 'android/app/src/main/assets/fonts/icomoon.ttf'),
]

const readDirectory = (buffer, offset) => ({
  tag: buffer.toString('ascii', offset, offset + 4),
  checksum: buffer.readUInt32BE(offset + 4),
  tableOffset: buffer.readUInt32BE(offset + 8),
  length: buffer.readUInt32BE(offset + 12),
})

const readCmap = buffer => {
  const numTables = buffer.readUInt16BE(4)
  let cmap
  for (let index = 0; index < numTables; index++) {
    const directory = readDirectory(buffer, 12 + index * 16)
    if (directory.tag == 'cmap') {
      cmap = directory
      break
    }
  }
  assert.ok(cmap, 'font has a cmap table')
  const table = cmap.tableOffset
  const numSubtables = buffer.readUInt16BE(table + 2)
  for (let index = 0; index < numSubtables; index++) {
    const offset = table + 4 + index * 8
    const subtableOffset = table + buffer.readUInt32BE(offset + 4)
    const format = buffer.readUInt16BE(subtableOffset)
    if (format == 4) {
      const segCount = buffer.readUInt16BE(subtableOffset + 6) / 2
      const endCodes = subtableOffset + 14
      const startCodes = endCodes + segCount * 2 + 2
      const idDeltas = startCodes + segCount * 2
      const idRangeOffsets = idDeltas + segCount * 2
      return codepoint => {
        for (let segment = 0; segment < segCount; segment++) {
          const end = buffer.readUInt16BE(endCodes + segment * 2)
          if (codepoint > end) continue
          const start = buffer.readUInt16BE(startCodes + segment * 2)
          if (codepoint < start) return undefined
          const delta = buffer.readInt16BE(idDeltas + segment * 2)
          const rangeOffset = buffer.readUInt16BE(idRangeOffsets + segment * 2)
          if (rangeOffset == 0) return (codepoint + delta) & 0xffff
          const glyphOffset = idRangeOffsets + segment * 2 + rangeOffset + (codepoint - start) * 2
          const glyph = buffer.readUInt16BE(glyphOffset)
          return glyph == 0 ? 0 : (glyph + delta) & 0xffff
        }
        return undefined
      }
    }
  }
  throw new Error('font has no format 4 cmap subtable')
}

test('love-fill is the next unique glyph and is present in both font copies', () => {
  const selection = JSON.parse(fs.readFileSync(selectionPath, 'utf8'))
  const entries = selection.icons.map(icon => icon.properties)
  const filled = entries.find(icon => icon.name == 'love-fill')

  assert.ok(filled, 'selection.json declares love-fill')
  assert.equal(filled.code, 0xe934)
  assert.equal(entries.filter(icon => icon.code == filled.code).length, 1)
  assert.deepEqual(fs.readFileSync(fontPaths[0]), fs.readFileSync(fontPaths[1]))
  for (const fontPath of fontPaths) {
    const glyphId = readCmap(fs.readFileSync(fontPath))(filled.code)
    assert.ok(glyphId > 0, `${fontPath} maps love-fill`)
  }
})

test('liked-heart renderers use love-fill only for saved songs', () => {
  const sources = {
    playerBar: 'src/components/player/PlayerBar/components/ControlBtn.tsx',
    playerPage: 'src/screens/PlayDetail/Vertical/Player/index.tsx',
  }
  const contents = Object.fromEntries(Object.entries(sources).map(([name, file]) => [name, fs.readFileSync(path.join(root, file), 'utf8')]))
  assert.match(contents.playerBar, /name=\{saved \? 'love-fill' : 'love'\}/)
  assert.match(contents.playerPage, /icon=\{favorite \? 'love-fill' : 'love'\}/)
  // The menus of the home page, the lists and the search results are all made here.
  const { buildMusicActionItems } = load('src/components/ui/musicActionItems.ts')
  const icon = favorite => buildMusicActionItems({ favorite }).find(item => item.id == 'favorite')?.icon
  assert.deepEqual([true, false, undefined].map(icon), ['love-fill', 'love', undefined])
})
