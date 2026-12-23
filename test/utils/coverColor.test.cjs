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
  './color': load('src/utils/color.ts'), './imageUri': load('src/utils/imageUri.ts'),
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

test('a page changes its cover colour once per cover and ignores stale or unmounted requests', async() => {
  const requests = new Map()
  const updates = []
  let cleanup
  const { useCoverColor } = load('src/utils/useCoverColor.ts', {
    react: {
      useState: init => [init(), color => { updates.push(color) }],
      useEffect: effect => { cleanup = effect() },
    },
    '@/store/theme/hook': { useTheme: () => ({ isDark: true, 'c-accent': '#000' }) },
    './coverColor': {
      coverBackground: () => 'rgb(0, 0, 0)', knownCoverColor: () => 'rgb(0, 0, 0)',
      getCoverColor: url => new Promise(resolve => requests.set(url, resolve)),
    },
  })
  assert.equal(useCoverColor('old'), 'rgb(0, 0, 0)')
  cleanup()
  useCoverColor('current')
  requests.get('old')('rgb(0, 0, 150)')
  requests.get('current')('rgb(150, 0, 0)')
  await Promise.resolve()
  assert.deepEqual(updates, ['rgb(150, 0, 0)'])
  cleanup()
  useCoverColor('unmounted')
  cleanup()
  requests.get('unmounted')('rgb(0, 150, 0)')
  await Promise.resolve()
  assert.equal(updates.length, 1)
  cleanup = undefined
  useCoverColor('covered', false)
  assert.equal(requests.has('covered'), false, 'a page that is not on screen does not sample')
})

test('no colour that belongs to nothing shows up before the one of the cover is known', async() => {
  const colors = cover(async url => { if (url == 'broken') throw Error('404'); return fixtures[1].pixels })
  let effect
  const updates = []
  const { useCoverColor } = load('src/utils/useCoverColor.ts', {
    react: { useState: init => [init(), color => { updates.push(color) }], useEffect: run => { effect = run } },
    '@/store/theme/hook': { useTheme: () => ({ isDark: true, 'c-accent': '#00FF00', 'c-surface-1': '#1E1E1E' }) },
    './coverColor': colors,
  })
  const settle = async() => { effect(); await new Promise(resolve => setImmediate(resolve)); return updates.at(-1) }
  assert.equal(useCoverColor('cover'), '#1E1E1E')
  const color = await settle()
  assert.equal(channels(color)[1] < channels(color)[0], true)
  assert.equal(useCoverColor('cover'), color, 'the next page has the colour from its first frame on')
  // Without a cover: the accent, or what the caller wants instead.
  assert.equal(useCoverColor(null), 'rgb(0, 162, 0)')
  assert.equal(await settle(), 'rgb(0, 162, 0)')
  assert.equal(useCoverColor(null, true, '#1E1E1E'), 'rgb(30, 30, 30)')
  assert.equal(await settle(), 'rgb(30, 30, 30)')
  useCoverColor('broken', true, '#1E1E1E')
  assert.equal(await settle(), 'rgb(30, 30, 30)')
})

test('a background fades on the native side and drops the old layer once it is covered', () => {
  const React = require('react')
  const Renderer = require('react-shallow-renderer')
  const fades = []
  const effects = []
  const { CrossFade } = load('src/components/ui/CrossFade.tsx', {
    react: { ...React, useEffect: (effect, deps) => React.useMemo(() => { effects.push(effect) }, deps) },
    'react-native': {
      Animated: {
        View: 'Fade', Value: class { constructor(value) { this.value = value } },
        timing: (value, options) => ({ start: done => { fades.push({ value, options, done }) }, stop() {} }),
      },
      StyleSheet: { absoluteFill: {} }, View: 'View',
    },
  })
  const renderer = new Renderer()
  const layers = value => {
    if (value) renderer.render(React.createElement(CrossFade, { value }, color => color))
    for (const effect of effects.splice(0)) effect()
    return React.Children.toArray(renderer.getRenderOutput().props.children).map(layer => layer.props.children)
  }
  assert.deepEqual(layers('red'), ['red'])
  assert.equal(fades.length, 0)
  assert.deepEqual(layers('blue'), ['red', 'blue'])
  assert.deepEqual([fades[0].value.value, fades[0].options.toValue, fades[0].options.useNativeDriver], [0, 1, true])
  fades[0].done({ finished: true })
  assert.deepEqual(layers(), ['blue'])
  // The next cover arrives before the fade has ended.
  layers('green')
  assert.deepEqual(layers('white'), ['green', 'white'])
  fades[1].done({ finished: true })
  assert.deepEqual(layers(), ['green', 'white'], 'the end of an old fade does not touch the current one')
  fades[2].done({ finished: true })
  assert.deepEqual(layers(), ['white'])
  renderer.unmount()
})
