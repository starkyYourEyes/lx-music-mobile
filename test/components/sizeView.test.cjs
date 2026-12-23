const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('the status bar height follows a rotation on phones whose bar has another height in landscape', async t => {
  const { EventEmitter } = require('node:events')
  const previous = global.state_event
  global.state_event = new EventEmitter()
  t.after(() => { global.state_event = previous })
  let raw
  let rotated
  const heights = []
  const setting = { 'common.alwaysKeepStatusbarHeight': false }
  const native = { Dimensions: { get: () => ({ scale: 2 }), addEventListener: (_, listener) => { rotated = listener; return { remove() {} } } }, StatusBar: { currentHeight: 52 } }
  const tools = load('src/utils/windowSizeTools.ts', { 'react-native': native, './nativeModules/utils': { getWindowSize: async() => ({ ...raw }) } })
  const refs = []
  let index = 0
  const SizeView = load('src/components/SizeView.tsx', {
    react: { memo: component => component, useCallback: fn => fn, useEffect: effect => { effect() }, useRef: current => refs[index++] ??= { current } },
    'react-native': { ...native, StyleSheet: { absoluteFill: {} }, View: 'View' },
    '@/store/common/state': { statusbarHeight: 0 }, '@/store/setting/state': { setting },
    '@/core/common': { setStatusbarHeight: height => { heights.push(height) } }, '@/utils/windowSizeTools': tools,
  }).default
  const view = SizeView()
  const layout = async(width, height) => {
    view.props.onLayout({ nativeEvent: { layout: { width, height } } })
    await new Promise(resolve => setImmediate(resolve))
  }
  // The app draws behind the status bar: the layout is higher than the window that Android reports.
  raw = { width: 822, height: 1676, statusBar: 104 }
  await tools.windowSizeTools.init()
  assert.equal(tools.windowSizeTools.statusBar, 52, 'known before the first screen is there')
  assert.deepEqual(tools.windowSizeTools.getSize(), { width: 411, height: 838 })
  await layout(411, 890)
  assert.deepEqual(heights, [52])
  assert.deepEqual(tools.windowSizeTools.getSize(), { width: 411, height: 890 })
  rotated()
  raw = { width: 1676, height: 774, statusBar: 48 }
  await layout(890, 411)
  assert.deepEqual(heights, [52, 24], 'not the height that was valid in portrait')
  // The window can be without insets for a moment.
  rotated()
  raw = { width: 822, height: 1676 }
  await layout(411, 890)
  assert.deepEqual(heights, [52, 24, 52])
  rotated()
  raw = { width: 822, height: 1780, statusBar: 104 }
  await layout(411, 890)
  assert.equal(heights.at(-1), 0, 'a window that ends below the status bar needs no space for it')
  setting['common.alwaysKeepStatusbarHeight'] = true
  global.state_event.emit('configUpdated', ['common.alwaysKeepStatusbarHeight'])
  assert.equal(heights.at(-1), 52)
})
