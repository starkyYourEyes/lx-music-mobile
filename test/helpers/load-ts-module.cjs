const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const compile = (source, filename) => ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
  },
  fileName: filename,
}).outputText

module.exports = (file, mocks = {}, extraExports = [], compileSource = compile) => {
  const filename = path.resolve(__dirname, '../..', file)
  const loaded = new Module(filename, module)
  loaded.filename = filename
  loaded.paths = Module._nodeModulePaths(path.dirname(filename))
  loaded.require = request => Object.hasOwn(mocks, request) ? mocks[request] : Module.prototype.require.call(loaded, request)
  let source = fs.readFileSync(filename, 'utf8')
  if (extraExports.length) source += `\nexport { ${extraExports.join(', ')} }\n`
  loaded._compile(compileSource(source, filename), filename)
  return loaded.exports
}

/** 和发布的安装包一样用 Babel 编译。比如 fn(...args) 会变成 fn.apply(...)，fn 是代理对象时结果就不一样 */
module.exports.compileAsReleased = (source, filename) => require('@babel/core').transformSync(source, {
  filename, babelrc: false, configFile: false, presets: [require.resolve('@react-native/babel-preset')],
}).code
