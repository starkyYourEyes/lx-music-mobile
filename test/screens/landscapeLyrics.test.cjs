const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../helpers/load-ts-module.cjs')

test('landscape lyric settings edit the font size used by the right pane', () => {
  const keys = []
  const Lyric = load('src/screens/PlayDetail/Vertical/Lyric.tsx', {
    react: { memo: fn => fn, useRef: () => ({}), useState: initial => [initial, () => {}] },
    'react-native': { View: 'View', StyleSheet: { create: styles => styles }, useWindowDimensions: () => ({ width: 800, fontScale: 1 }) },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), IconButton: 'Button', Marquee: 'Marquee' }, '@/components/ui/Text': 'Text',
    '@/core/lyric': {}, '@/core/common': {}, '@/core/player/player': {}, '@/lang': { useI18n: () => key => key },
    '@/plugins/lyric': { useLrcSet: () => [] }, '@/store/common/hook': { useFontSize: () => 1 },
    '@/store/player/hook': { usePlayerMusicInfo: () => ({}) },
    '@/store/setting/hook': { useSettingValue: key => {
      keys.push(key)
      return 180
    } },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/utils': {}, '../components/SettingPopup': 'Settings', './lyricPosition': {},
    './Player/components/ControlBtn': 'Controls', './Player/components/PlayInfo': 'Progress',
  }).default
  for (const direction of ['horizontal', 'vertical']) {
    keys.length = 0
    // Beside the player the lyrics have no header and no controls of their own.
    for (const onClose of [undefined, () => {}]) {
      const types = Lyric({ visible: true, direction, onClose }).props.children.filter(Boolean).flatMap(element => [element, ...[element.props.children].flat()]).map(element => element?.type)
      assert.equal(types.includes('Controls'), !!onClose && direction == 'vertical')
    }
    const elements = Lyric({ visible: true, direction }).props.children
    const popup = elements.find(element => element?.type == 'Settings')
    assert.equal(popup.props.direction, direction)
    assert.ok(keys.includes('playDetail.' + direction + '.style.lrcFontSize'))
  }
})
