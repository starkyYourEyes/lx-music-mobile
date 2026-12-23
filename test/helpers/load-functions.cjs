const fs = require('node:fs')
const path = require('node:path')
const load = require('./load-ts-module.cjs')

const tokens = load('src/components/ui/tokens.ts')

/** Loads a component file for the plain functions beside its component. Imports that are not given are empty. */
module.exports = (file, mocks = {}, extraExports = []) => {
  const source = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8')
  const imports = Array.from(source.matchAll(/ from '([^']+)'/g), match => match[1]).filter(name => name != 'react')
  return load(file, {
    ...Object.fromEntries(imports.map(name => [name, name.endsWith('/tokens') || name == '@/components/ui' ? tokens : {}])),
    'react-native': { StyleSheet: { create: styles => styles } },
    ...mocks,
  }, extraExports)
}
