const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('a closed screen gives its views back before React Native unmounts it', () => {
  const log = []
  const AppRegistry = { unmountApplicationComponentAtRootTag: tag => { log.push(`unmount ${tag}`) } }
  let rootTag
  let open
  const closing = []
  const { default: ScreenContent, releaseClosedScreens } = load('src/navigation/ScreenContent.tsx', {
    react: {
      ...require('react'),
      useContext: () => rootTag,
      useEffect: effect => { closing.push(effect()) },
      useState: initial => {
        const tag = rootTag
        return [open?.[tag] ?? initial, value => { open = { ...open, [tag]: value }; log.push(`empty ${tag}`) }]
      },
    },
    'react-native': { AppRegistry, RootTagContext: {}, View: 'View', StyleSheet: { create: styles => styles } },
  })
  releaseClosedScreens()
  const show = tag => { rootTag = tag; return ScreenContent({ children: 'content' }) }
  const home = show(21)
  assert.equal(home.props.collapsable, false, 'the views have to leave a parent that exists on the native side')
  assert.equal(home.props.children, 'content')
  show(41)
  AppRegistry.unmountApplicationComponentAtRootTag(41)
  assert.deepEqual(log, ['empty 41', 'unmount 41'], 'only the closed screen, and in this order')
  assert.equal(show(41).props.children, false)
  assert.equal(show(21).props.children, 'content')
  // A root that is not one of the screens, or that is gone already.
  for (const forget of closing) forget()
  AppRegistry.unmountApplicationComponentAtRootTag(41)
  AppRegistry.unmountApplicationComponentAtRootTag(1)
  assert.deepEqual(log.slice(2), ['unmount 41', 'unmount 1'])
})
