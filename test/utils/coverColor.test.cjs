const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

// Expected RGB triples and palettes were computed with the desktop coverColor.ts.
const fixtures = [
  {
    pixels: [34, 34, 34, 255, 118, 118, 118, 255, 240, 240, 240, 0],
    rgb: [76, 76, 76],
    palette: { accent: '115, 115, 115', textLight: '76, 76, 76', textDark: '179, 179, 179' },
  },
  {
    pixels: [255, 0, 0, 255, 224, 12, 0, 255, 180, 180, 180, 255],
    rgb: [240, 6, 0],
    palette: { accent: '218, 27, 22', textLight: '156, 31, 28', textDark: '236, 124, 121' },
  },
  {
    pixels: [255, 0, 0, 255, 10, 40, 240, 255, 0, 20, 200, 255, 255, 0, 0, 120],
    rgb: [5, 30, 220],
    palette: { accent: '21, 43, 209', textLight: '28, 42, 156', textDark: '121, 134, 236' },
  },
]

const cover = samplePixels => load('src/utils/coverColor.ts', {
  './color': load('src/utils/color.ts'),
  'react-native': { NativeModules: { CoverColor: { samplePixels } } },
})

const channels = color => {
  assert.match(color, /^rgb\(\d+,\s*\d+,\s*\d+\)$/)
  return color.match(/\d+/g).map(Number)
}
const lightness = rgb => (Math.min(...rgb) + Math.max(...rgb)) / 510

test('pickAccentFromPixels matches desktop on fixtures', () => {
  const { pickAccentFromPixels, buildCoverPalette } = cover()
  for (const { pixels, rgb, palette } of fixtures) {
    assert.deepEqual(pickAccentFromPixels(pixels), rgb)
    assert.deepEqual(buildCoverPalette(rgb), palette)
  }
  assert.equal(pickAccentFromPixels([255, 0, 0, 124]), null)
})

test('dark mode color is dark enough', async() => {
  const { getCoverColor } = cover(async url => fixtures[url].pixels)
  for (const url of ['0', '1']) {
    const rgb = channels(await getCoverColor(url, 'dark', '#0000ff'))
    assert.ok(lightness(rgb) <= 0.32)
    if (url == '1') assert.ok(rgb[0] > rgb[1] && rgb[1] > rgb[2])
  }
})

test('light mode color is light enough', async() => {
  const { getCoverColor } = cover(async url => fixtures[url].pixels)
  for (const url of ['0', '2']) {
    const rgb = channels(await getCoverColor(url, 'light', '#ff0000'))
    assert.ok(lightness(rgb) >= 0.82)
    if (url == '2') assert.ok(rgb[2] > rgb[1] && rgb[1] > rgb[0])
  }
})

test('falls back to darkened accent when pixels are missing', async() => {
  const calls = []
  const { getCoverColor } = cover(async(url, size) => {
    calls.push([url, size])
    if (url == 'error') throw Error('decode failed')
    return url == 'empty' ? [12, 34, 56, 0] : null
  })
  for (const url of [undefined, '', 'missing', 'error', 'empty']) {
    const [r, g, b] = channels(await getCoverColor(url, 'dark', '#0f0'))
    assert.ok(r == 0 && g > 0 && g <= 163 && b == 0)
  }
  assert.deepEqual(calls, [['missing', 32], ['error', 32], ['empty', 32]])
  assert.equal(await getCoverColor('missing', 'dark', 'rgba(20, 30, 40, 1)'), 'rgb(20, 30, 40)')
  assert.equal(await getCoverColor(null, 'light', '#eeeeee'), 'rgb(238, 238, 238)')
})

test('cache is bounded to 60 entries', async() => {
  const calls = []
  const { getCoverColor } = cover(async(url, size) => {
    calls.push([url, size])
    return fixtures[1].pixels
  })
  const get = (url, mode = 'dark') => getCoverColor(String(url), mode, '#fff')
  for (let i = 0; i < 60; i++) await get(i)
  await get(0, 'light')
  await get(60)
  await get(0)
  await get(1)
  assert.deepEqual(calls.slice(60), [['60', 32], ['1', 32]])
})

test('concurrent requests share sampling and failed covers can be retried', async() => {
  let calls = 0
  const { getCoverColor } = cover(async() => ++calls == 1 ? null : fixtures[1].pixels)
  const dark = () => getCoverColor('cover', 'dark', '#000')
  assert.equal(await dark(), 'rgb(0, 0, 0)')
  const [a, b] = await Promise.all([dark(), getCoverColor('cover', 'light', '#fff')])
  assert.equal(calls, 2)
  assert.ok(lightness(channels(a)) < lightness(channels(b)))
})

test('cover transitions take 200ms and ignore stale or unmounted requests', async t => {
  const frames = new Map()
  let frameId = 0
  global.requestAnimationFrame = fn => {
    frames.set(++frameId, fn)
    return frameId
  }
  global.cancelAnimationFrame = id => frames.delete(id)
  t.after(() => {
    delete global.requestAnimationFrame
    delete global.cancelAnimationFrame
  })
  t.mock.method(performance, 'now', () => 0)
  const frame = time => {
    const callbacks = [...frames.values()]
    frames.clear()
    for (const callback of callbacks) callback(time)
  }
  const requests = new Map()
  const updates = []
  let cleanup
  const { useCoverColor } = load('src/utils/useCoverColor.ts', {
    react: {
      useState: init => [typeof init == 'function' ? init() : init, color => updates.push(color)],
      useRef: current => ({ current }),
      useEffect: effect => { cleanup = effect() },
    },
    '@/store/theme/hook': { useTheme: () => ({ isDark: true, 'c-accent': '#000' }) },
    './color': load('src/utils/color.ts'),
    './coverColor': {
      coverBackground: () => 'rgb(0, 0, 0)',
      getCoverColor: url => new Promise(resolve => requests.set(url, resolve)),
    },
  })
  useCoverColor('old')
  cleanup()
  useCoverColor('current')
  requests.get('old')('rgb(0, 0, 150)')
  await Promise.resolve()
  assert.equal(frames.size, 0)
  requests.get('current')('rgb(150, 0, 0)')
  await Promise.resolve()
  frame(100)
  assert.deepEqual(channels(updates.at(-1)), [75, 0, 0])
  frame(200)
  assert.deepEqual(channels(updates.at(-1)), [150, 0, 0])
  assert.equal(frames.size, 0)
  cleanup()
  useCoverColor('unmounted')
  requests.get('unmounted')('rgb(0, 150, 0)')
  await Promise.resolve()
  assert.equal(frames.size, 1)
  cleanup()
  assert.equal(frames.size, 0)
})
