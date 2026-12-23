const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')

/** The hook and the native view, with a record of the springs that bring the panel back. */
function pullDown() {
  const springs = []
  const loaded = load('src/components/ui/PullDown.tsx', {
    react: { useMemo: create => create(), useRef: current => ({ current }) },
    'react-native': {
      Animated: {
        createAnimatedComponent: component => component,
        event: (mapping, options) => ({ mapping, options }),
        spring: (value, options) => ({ start() { springs.push([value, options.toValue, options.delay]) } }),
      },
      requireNativeComponent: name => name,
    },
    './tokens': load('src/components/ui/tokens.ts'),
  })
  return { ...loaded, springs }
}

test('the panel follows the finger without a detour through JavaScript', () => {
  const { usePullDown, PullView } = pullDown()
  assert.equal(PullView, 'LXPullView')
  const { onPull } = usePullDown('offset', () => {})
  assert.deepEqual(onPull, { mapping: [{ nativeEvent: { y: 'offset' } }], options: { useNativeDriver: true } })
})

test('a long pull or a short quick one closes, everything else goes back at once', () => {
  const { usePullDown, springs } = pullDown()
  let closed = 0
  const { onPullEnd } = usePullDown('offset', () => { closed++ })
  for (const [y, velocity, closes] of [
    [97, 0, true], [300, 0.1, true], [40, 0.8, true],
    [96, 0, false], [40, 0.1, false], [20, 2, false], [0, 0, false],
    [200, -0.8, false], // the finger went back up again
  ]) {
    const before = closed
    onPullEnd({ nativeEvent: { y, velocity } })
    assert.equal(closed - before, closes ? 1 : 0, `${y} dp, ${velocity} dp/ms`)
    const [value, toValue, delay] = springs.at(-1)
    assert.deepEqual([value, toValue], ['offset', 0])
    // While it closes it stays where it was let go of. If its owner refuses, it comes back a moment later.
    assert.equal(delay > 0, closes)
  }
})

test('a pull calls the latest close handler', () => {
  const refs = []
  const loaded = load('src/components/ui/PullDown.tsx', {
    react: { useMemo: (create, deps) => refs[1] ??= create(deps), useRef: current => refs[0] ??= { current } },
    'react-native': {
      Animated: { createAnimatedComponent: component => component, event: () => {}, spring: () => ({ start() {} }) }, requireNativeComponent: name => name,
    },
    './tokens': load('src/components/ui/tokens.ts'),
  })
  const calls = []
  loaded.usePullDown('offset', () => { calls.push('first') })
  loaded.usePullDown('offset', () => { calls.push('second') }).onPullEnd({ nativeEvent: { y: 200, velocity: 0 } })
  assert.deepEqual(calls, ['second'])
})
