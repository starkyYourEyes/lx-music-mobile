const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

test('icon-only press targets outside settings expose accessibility labels', () => {
  const missing = []
  function inspect(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (/^setting/i.test(entry.name)) continue
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) { inspect(file); continue }
      if (!/\.[jt]sx$/.test(file)) continue
      const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      function visit(node) {
        if (ts.isJsxElement(node)) {
          const tag = node.openingElement
          const attrs = tag.attributes.properties.map(prop => prop.name?.getText())
          const children = node.children.filter(child => !ts.isJsxText(child) || child.getText().trim())
          if (attrs.includes('onPress') && !attrs.includes('accessibilityLabel') &&
            children.length == 1 && ts.isJsxSelfClosingElement(children[0]) && ['Icon', 'AccountAvatar'].includes(children[0].tagName.getText())) {
            missing.push(file + ':' + (tree.getLineAndCharacterOfPosition(tag.getStart()).line + 1))
          }
        }
        ts.forEachChild(node, visit)
      }
      visit(tree)
    }
  }
  inspect(path.resolve(__dirname, '../../src/components'))
  inspect(path.resolve(__dirname, '../../src/screens'))
  assert.deepEqual(missing, [])
})
