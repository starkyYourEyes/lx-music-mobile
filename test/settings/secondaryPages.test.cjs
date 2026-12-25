const assert = require('node:assert/strict')
const test = require('node:test')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const root = 'src/screens/Home/Views/Setting/'
const common = {
  'react-native': { FlatList: 'List', ScrollView: 'Scroll', TouchableOpacity: 'Button', View: 'View', StyleSheet: { create: value => value } },
  '@/components/ui': { ...load('src/components/ui/tokens.ts'), SettingRow: 'Row', EmptyState: 'Empty', PillButton: 'Pill', Sheet: 'Sheet', TextField: 'Field' },
  '@/components/ui/Text': 'Text', '../../components/Section': 'Group',
  '@/components/common/ConfirmAlert': 'Dialog',
  '@/store/theme/hook': { useTheme: () => ({}) },
  '@/lang': { useI18n: () => key => key },
}

test('password editor masks its summary, discards cancelled drafts, and saves spaces verbatim', () => {
  const Editor = load(root + 'components/EditableSettingRow.tsx', { ...common, '@/components/common/Input': 'Input' }).default
  const renderer = new Renderer()
  const saved = []
  renderer.render(React.createElement(Editor, { title: 'Password', value: 'secret', secureTextEntry: true, onSave: value => saved.push(value) }))
  const row = () => renderer.getRenderOutput().props.children[0].props
  const dialog = () => renderer.getRenderOutput().props.children[1].props
  assert.equal(row().control.detail, '••••••')
  row().control.onPress()
  assert.equal(dialog().children.props.secureTextEntry, true)
  dialog().children.props.onChangeText('temporary')
  dialog().onHide()
  row().control.onPress()
  assert.equal(dialog().children.props.value, 'secret')
  dialog().children.props.onChangeText(' spaces ')
  assert.deepEqual(saved, [])
  dialog().onConfirm()
  assert.deepEqual(saved, [' spaces '])
})

test('diagnostics copies the displayed log newest first and clears the viewer after removal', async() => {
  const original = global.lx
  global.lx = { isEnableSyncLog: false, isEnableUserApiLog: false }
  try {
    const copies = []
    let log = 'first\n----lx log----\nsecond'
    const Diagnostics = load(root + 'settings/Other/Log.tsx', {
      ...common,
      react: { ...React, memo: value => value, useEffect: fn => { fn() } },
      '@/utils/log': { getLogs: async() => log, clearLogs: async() => { log = '' } },
      '@/utils/tools': { clipboardWriteText: text => copies.push(text), toast() {} },
    }).default
    const renderer = new Renderer()
    renderer.render(React.createElement(Diagnostics))
    const rows = () => renderer.getRenderOutput().props.children
    rows()[0].props.control.onChange(true)
    rows()[1].props.control.onChange(true)
    assert.equal(global.lx.isEnableSyncLog && global.lx.isEnableUserApiLog, true)
    assert.ok(!rows()[3])
    rows()[2].props.control.onPress()
    await new Promise(resolve => setImmediate(resolve))
    const sheet = () => rows()[3].props
    const [viewer, footer] = sheet().children.props.children
    assert.deepEqual([viewer.props.children.props.selectable, viewer.props.children.props.children], [true, 'second\n\nfirst'])
    const [clear, copy] = footer.props.children
    copy.props.onPress()
    assert.deepEqual(copies, ['second\n\nfirst'])
    clear.props.onPress()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(log, '')
    assert.equal(sheet().children.type, 'Empty')
    sheet().onClose()
    assert.ok(!rows()[3])
  } finally { global.lx = original }
})

test('Top 100 tracks update as listening events mutate song records and the sort changes', () => {
  const songs = {
    a: { source: 'wy', id: 'a', seconds: 400, playCount: 0 },
    b: { source: 'wy', id: 'b', seconds: 100, playCount: 2 },
  }
  let stats = { songs, daily: {}, totalSeconds: 500, countStartedAt: 1, totalPlayCount: 2, devices: [] }
  const Listening = load(root + 'settings/ListeningTime.tsx', {
    ...common, react: { ...React, memo: value => value }, '@/store/listeningTime/hook': { useListeningOverview: () => stats },
    '@/core/netease/helpers': { getLocalDateKey: date => date.toISOString().slice(0, 10) }, '@/utils/durationText': load('src/utils/durationText.ts'),
  }).default
  const renderer = new Renderer()
  renderer.render(React.createElement(Listening))
  const list = () => renderer.getRenderOutput().props
  assert.equal(typeof list().ListHeaderComponent.props.onLayout, 'function')
  list().ListHeaderComponent.props.onLayout({ nativeEvent: { layout: { height: 320 } } })
  assert.deepEqual(list().getItemLayout(null, 2), { length: 64, offset: 448, index: 2 })
  assert.deepEqual(list().data.map(song => song.id), ['b'])
  songs.a.playCount = 3
  stats = { ...stats, totalPlayCount: 5 }
  renderer.render(React.createElement(Listening, { revision: 1 }))
  assert.deepEqual(list().data.map(song => song.id), ['a', 'b'])
  songs.c = { source: 'wy', id: 'c', seconds: 999, playCount: 0 }
  const sort = list().ListHeaderComponent.props.children.find(child => child.type === 'Row')
  sort.props.control.onChange('duration')
  assert.deepEqual(list().data.map(song => song.id), ['c', 'a', 'b'])
})

test('听歌时间按设备列出，听得最久的在前；只有本机时不列，合计没算好时不显示数字', () => {
  let stats = null
  const Listening = load(root + 'settings/ListeningTime.tsx', {
    ...common, '@/lang': { useI18n: () => (key, values) => values ? `${key}(${Object.values(values).join(',')})` : key },
    react: { ...React, memo: value => value }, '@/store/listeningTime/hook': { useListeningOverview: () => stats },
    '@/core/netease/helpers': { getLocalDateKey: () => 'today' }, '@/utils/durationText': load('src/utils/durationText.ts'),
  }).default
  const render = devices => {
    stats = devices && { songs: {}, daily: {}, totalSeconds: 6000, countStartedAt: 1, totalPlayCount: 9, devices }
    const renderer = new Renderer()
    renderer.render(React.createElement(Listening))
    const children = renderer.getRenderOutput()?.props.ListHeaderComponent.props.children ?? []
    const list = children.find(child => child?.type?.name == 'DeviceList')
    return [list?.props.devices.map(({ name, seconds }) => [name, seconds]), children.find(child => child?.type == 'Row')?.props.description.split('(')[0], list]
  }
  assert.deepEqual(render(null), [undefined, undefined, undefined])
  assert.deepEqual(render([]).slice(0, 2), [undefined, 'listening_time_record'])
  assert.deepEqual(render([{ name: '还没听过的', seconds: 0 }]).slice(0, 2), [undefined, 'listening_time_record'])
  const [devices, record, list] = render([{ name: '电脑', seconds: 3600 }, { name: '', seconds: 300 }])
  assert.deepEqual([devices, record], [[['电脑', 3600], ['listening_time_this_device', 2100], ['', 300]], 'listening_time_record_all'])

  const card = new Renderer()
  card.render(list)
  const rows = card.getRenderOutput().props.children[1]
  const texts = rows.map(row => row.props.children[0].props.children.map(text => text.props.children))
  assert.deepEqual(texts, [['电脑', 'duration_hours(1)'], ['listening_time_this_device', 'duration_minutes(35)'], ['listening_time_unnamed_device', 'duration_minutes(5)']])
  assert.deepEqual(rows.map(row => Math.round(parseFloat(row.props.children[1].props.children.props.style[1].width))), [100, 58, 8])
})
