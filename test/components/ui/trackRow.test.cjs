const test = require('node:test')
const assert = require('node:assert/strict')
const { Children, isValidElement } = require('react')
const load = require('../../helpers/load-ts-module.cjs')

const elements = node => Children.toArray(node).flatMap(child => isValidElement(child) ? [child, ...elements(child.props.children)] : [])

test('a chart shows the place of a song, unless songs are being selected', () => {
  const { TrackRow } = load('src/components/ui/TrackRow.tsx', {
    react: { ...require('react'), memo: component => component },
    'react-native': { StyleSheet: { create: styles => styles, absoluteFillObject: {} }, View: 'View' },
    './Text': 'Text', './Badge': { Badge: 'Badge' }, './Cover': { Cover: 'Cover' }, './MediaRow': { MediaRow: 'MediaRow' },
    '@/components/common/Icon': { Icon: 'Icon' }, './tokens': load('src/components/ui/tokens.ts'),
    '@/lang': { useI18n: () => key => key },
    '@/store/theme/hook': { useTheme: () => ({ 'c-accent': 'accent', 'c-text-sub': 'sub', 'c-text': 'text' }) },
  })
  const leading = props => elements(TrackRow({ title: 'Song', subtitle: 'Singer', active: false, playing: false, ...props }).props.leading)
  const rank = props => leading(props).filter(node => node.type == 'Text').map(node => [node.props.children, node.props.color])
  assert.deepEqual([1, 3, 4, 100].map(place => rank({ rank: place })[0]), [[1, 'accent'], [3, 'accent'], [4, 'sub'], [100, 'sub']])
  assert.deepEqual(rank({}), [], 'other lists have no places')
  assert.deepEqual(rank({ rank: 1, selected: true }), [])
  assert.equal(leading({ rank: 1, selected: true }).find(node => node.type == 'Icon').props.name, 'checkbox-marked')
  // The place of the cover is there before its address is known.
  assert.equal(leading({}).some(node => node.type == 'Cover' && node.props.uri === undefined), true)
})
