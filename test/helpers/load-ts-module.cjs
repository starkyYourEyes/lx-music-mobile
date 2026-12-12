const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

module.exports = (file, mocks = {}, extraExports = []) => {
  const filename = path.resolve(__dirname, '../..', file)
  const loaded = new Module(filename, module)
  loaded.filename = filename
  loaded.paths = Module._nodeModulePaths(path.dirname(filename))
  loaded.require = request => Object.hasOwn(mocks, request) ? mocks[request] : Module.prototype.require.call(loaded, request)
  let source = fs.readFileSync(filename, 'utf8')
  if (extraExports.length) source += `\nexport { ${extraExports.join(', ')} }\n`
  const code = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
    fileName: filename,
  }).outputText
  loaded._compile(code, filename)
  return loaded.exports
}
