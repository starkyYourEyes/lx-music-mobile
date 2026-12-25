const test = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const Renderer = require('react-shallow-renderer')
const load = require('../helpers/load-ts-module.cjs')

const song = (id, singer = '') => ({ id, source: 'kw', name: `Song ${id}`, singer, meta: {} })
const member = (clientId, extra = {}) => ({ clientId, displayName: clientId, isOnline: true, isHost: false, ...extra })
/** 三首歌，正在放第二首 */
const makeRoom = ({ playback, members, settings, ...extra } = {}) => ({
  roomId: 'room', roomCode: 'ABCD', name: '', ownerClientId: 'host',
  settings: { controlMode: 'all', maxMembers: 8, hasPassword: false, ...settings },
  members: members ?? [member('host', { isHost: true }), member('me')],
  playback: {
    queue: ['1', '2', '3'].map(id => ({ id: `q${id}`, musicInfo: song(id), requestedBy: member('host') })),
    currentMusic: song('2'), currentIndex: 1, nextIndex: 2, playing: true, waiting: false, operator: member('host'), songVersion: 4, ...playback,
  },
  ...extra,
})

function setup(room, { selfClientId = 'me', isConnected = true, hasSync = isConnected } = {}) {
  const state = { room }
  const calls = []
  const toasts = []
  const ui = { menu: null, confirmed: true, closed: 0 }
  const record = name => async(...args) => { calls.push([name, ...args]) }
  const kit = Object.fromEntries(['ChipBar', 'EmptyState', 'IconButton', 'PillButton', 'PlayingMark', 'SettingRow', 'Sheet', 'TextField'].map(name => [name, name]))
  const PartySheet = load('src/components/party/PartySheet.tsx', {
    'react-native': { FlatList: 'FlatList', ScrollView: 'ScrollView', TouchableOpacity: 'Touchable', View: 'View', StyleSheet: { create: styles => styles } },
    '@/components/TrackArtwork': 'Artwork', '@/components/common/Icon': { Icon: 'Icon' }, '@/components/ui/Text': 'Text',
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), ...kit, ActionSheet: { show: options => { ui.menu = options } } },
    '@/core/party': {
      copyPartyRoomCode() {}, createPartyRoom: record('create'), joinPartyRoom: record('join'), getPartyErrorMessage: error => error.message,
      partyConnection: Object.fromEntries(['update', 'dismiss', 'leave', 'transferOwner', 'removeMember', 'appendQueue', 'removeQueueItems', 'moveQueueItem'].map(name => [name, record(name)])),
    },
    '@/core/player/party': { partyPlayer: { resume: record('resume'), playQueueItem: record('playQueueItem') } },
    '@/core/player/queue': { getTargetMusicInfo: info => info }, '@/navigation': {}, '@/shared/party/room': load('src/shared/party/room.ts'),
    '@/lang': { useI18n: () => (key, values) => values ? `${key}(${Object.values(values).join(',')})` : key },
    '@/store/common/state': {}, '@/store/party/hook': { useParty: () => ({ room: state.room, selfClientId, isConnected }) }, '@/store/party/state': state,
    '@/store/player/state': { playMusicInfo: { musicInfo: song('own') } }, '@/store/sync/hook': { useStatus: () => ({ status: hasSync, message: '' }) },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/utils/syncText': {},
    '@/utils/tools': { confirmDialog: async options => { ui.confirm = options; return ui.confirmed }, toast: text => { toasts.push(text) } },
  }).default
  const outer = new Renderer()
  outer.render(React.createElement(PartySheet, { onClose: () => { ui.closed++ } }))
  /** 面板的内容。每次都是最新的 */
  let inner
  const content = () => {
    const element = outer.getRenderOutput().props.children
    if (inner?.type != element.type) inner = { type: element.type, renderer: new Renderer() }
    inner.renderer.render(element)
    const output = inner.renderer.getRenderOutput()
    const [list] = find(output, 'FlatList')
    if (!list) return output
    const { data, renderItem, ListHeaderComponent, ListFooterComponent } = list.props
    return React.createElement('Page', null, ListHeaderComponent, ...data.map((item, index) => React.createElement('Row', { key: index }, renderItem({ item, index }))), ListFooterComponent, output)
  }
  const press = async(type, label) => {
    const target = find(content(), type).find(node => (node.props.accessibilityLabel ?? node.props.label) == label)
    assert.ok(target, `没有 ${label}`)
    assert.ok(!target.props.disabled, `${label} 不能按`)
    target.props.onPress()
    await tick()
  }
  const choose = async id => { ui.menu.onSelect(id); await tick() }
  return { sheet: () => outer.getRenderOutput(), content, press, choose, change: next => { state.room = next }, calls, toasts, ui }
}
const tick = async() => new Promise(resolve => setImmediate(resolve))
const find = (node, type) => {
  if (!React.isValidElement(node)) return []
  // 文件里自己的组件按函数名找
  return [...((node.type.name ?? node.type) === type ? [node] : []), ...React.Children.toArray(node.props.children).flatMap(child => find(child, type))]
}
const texts = node => find(node, 'Text').map(text => [text.props.children].flat().join(''))
const labels = (node, type) => find(node, type).map(({ props }) => props.accessibilityLabel ?? props.label)

test('点一下队列里的歌就放它，菜单里可以排到下一首或者移除', async() => {
  const f = setup(makeRoom())
  await f.press('Touchable', 'Song 3')
  assert.deepEqual(f.calls.pop(), ['playQueueItem', 2])

  // 放过的歌拿走以后，后面的都往前移一位
  await f.press('IconButton', 'ui_song_more · Song 1')
  await f.choose('next')
  assert.deepEqual(f.calls.pop(), ['moveQueueItem', { id: 'q1', position: 1 }])
  await f.press('IconButton', 'ui_song_more · Song 3')
  assert.equal(f.ui.menu.items.find(item => item.id == 'next').disabled, true, '本来就是下一首')
  await f.choose('remove')
  assert.deepEqual(f.calls.pop(), ['removeQueueItems', ['q3']])
  assert.deepEqual(f.toasts, ['party_queue_removed'])
  await f.press('IconButton', 'party_queue_clear')
  assert.deepEqual(f.calls.pop(), ['removeQueueItems', ['q1', 'q2', 'q3']])
  await f.press('PillButton', 'party_queue_add')
  assert.deepEqual(f.calls.pop(), ['appendQueue', [{ musicInfo: song('own') }]])
})

test('菜单开着的时候队列变了，还是对那首歌生效', async() => {
  const f = setup(makeRoom())
  const { queue } = makeRoom().playback
  await f.press('IconButton', 'ui_song_more · Song 3')
  f.change(makeRoom({ playback: { queue: [queue[1], queue[2]], currentIndex: 0, nextIndex: 1 } }))
  await f.choose('play')
  assert.deepEqual(f.calls.pop(), ['playQueueItem', 1])

  // 打开时排在第一首的下一首，现在放到了第三首：放过的歌要排到第三首后面
  f.change(makeRoom({ playback: { currentIndex: 0, nextIndex: 1 } }))
  await f.press('IconButton', 'ui_song_more · Song 3')
  f.change(makeRoom({ playback: { queue: [queue[2], queue[0], queue[1]], currentIndex: 2, nextIndex: -1 } }))
  await f.choose('next')
  assert.deepEqual(f.calls.pop(), ['moveQueueItem', { id: 'q3', position: 2 }])

  f.change(makeRoom({ playback: { queue: [queue[0]], currentIndex: 0, nextIndex: -1 } }))
  f.calls.length = 0
  for (const action of ['play', 'next', 'remove']) {
    f.change(makeRoom())
    await f.press('IconButton', 'ui_song_more · Song 3')
    f.change(makeRoom({ playback: { queue: [queue[0]], currentIndex: 0, nextIndex: -1 } }))
    await f.choose(action)
    assert.equal(f.toasts.pop(), 'party_error_queue_item', action)
  }
  assert.deepEqual(f.calls, [])
})

test('只有房主能切歌时，其他人看得到队列，但不能改', () => {
  const empty = settings => texts(setup(makeRoom({ settings, playback: { queue: [], currentIndex: -1, nextIndex: -1 } })).content())
  assert.ok(empty({ controlMode: 'all' }).includes('party_queue_tip'))
  assert.ok(empty({ controlMode: 'host' }).includes('party_queue_tip_host'), '不说可以从歌曲菜单里加')
  const f = setup(makeRoom({ settings: { controlMode: 'host' } }))
  const page = f.content()
  assert.deepEqual(labels(page, 'IconButton'), [])
  assert.deepEqual(labels(page, 'PillButton'), ['party_copy', 'party_leave'])
  assert.ok(find(page, 'Touchable').every(({ props }) => props.disabled))
  assert.equal(f.sheet().props.actions, false, '也没有房间设置')
})

test('说明房间在不在放；没有跟着放时可以接着听', async() => {
  assert.ok(texts(setup(makeRoom({ playback: { playing: false } })).content()).includes('party_paused'))
  assert.ok(texts(setup(makeRoom({ playback: { waiting: true } })).content()).includes('party_loading'))
  assert.ok(texts(setup(makeRoom()).content()).includes('party_playing'))
  const f = setup(makeRoom({ members: [member('host', { isHost: true }), member('me', { isAway: true })] }))
  await f.press('PillButton', 'party_resume')
  assert.equal(f.calls.pop()[0], 'resume')
})

test('断线时说明情况，除了退出都不能操作', async() => {
  const f = setup(makeRoom(), { isConnected: false })
  const page = f.content()
  assert.ok(texts(page).includes('party_disconnected'))
  assert.ok(find(page, 'IconButton').every(({ props }) => props.disabled))
  assert.ok(find(page, 'Touchable').every(({ props }) => props.disabled))
  await f.press('PillButton', 'party_leave')
  assert.equal(f.ui.confirm.message, 'party_leave_tip')
  assert.deepEqual(f.calls, [['leave']])
  assert.equal(f.ui.closed, 1)
})

test('房主可以转交房主、移出成员，动手前先确认', async() => {
  const members = [member('host', { isHost: true }), member('me'), member('gone', { isOnline: false }), member('quiet', { failedSongVersion: 4 })]
  const f = setup(makeRoom({ members }), { selfClientId: 'host' })
  const chips = find(f.content(), 'Touchable').slice(-4)
  assert.deepEqual(chips.map(({ props }) => [props.accessibilityLabel, !!props.disabled]), [
    ['host · party_me · party_host', true], ['me', false], ['gone · party_offline', false], ['quiet · party_state_failed', false],
  ])
  await f.press('Touchable', 'me')
  await f.choose('host')
  assert.deepEqual(f.calls.pop(), ['transferOwner', 'me'])
  assert.equal(f.toasts.pop(), 'party_made_host(me)')
  await f.press('Touchable', 'gone · party_offline')
  assert.equal(f.ui.menu.items[0].disabled, true, '不在线的不能当房主')
  f.ui.confirmed = false
  await f.choose('remove')
  assert.deepEqual(f.calls, [])
  f.ui.confirmed = true
  await f.choose('remove')
  assert.deepEqual(f.calls, [['removeMember', 'gone']])
  await f.press('PillButton', 'party_leave')
  assert.equal(f.ui.confirm.message, 'party_leave_host_tip')
})

test('房主改设置：密码留空就不动，去掉密码要明说', async() => {
  const f = setup(makeRoom({ name: 'Friday', settings: { hasPassword: true } }), { selfClientId: 'host' })
  f.sheet().props.actions.props.onPress()
  assert.equal(f.sheet().props.title, 'party_settings')
  const field = label => find(f.content(), 'TextField').find(({ props }) => props.label == label)
  assert.equal(field('party_name').props.value, 'Friday')
  field('party_max_members').props.onChangeText('4')
  find(f.content(), 'ControlMode')[0].props.onChange('host')
  await f.press('PillButton', 'party_save')
  assert.deepEqual(f.calls.pop(), ['update', { name: 'Friday', maxMembers: 4, controlMode: 'host', password: undefined }])
  assert.equal(f.sheet().props.title, 'Friday', '保存后回到房间')

  f.sheet().props.actions.props.onPress()
  find(f.content(), 'SettingRow')[0].props.control.onChange(true)
  assert.equal(field('party_password_change'), undefined)
  await f.press('PillButton', 'party_save')
  assert.equal(f.calls.pop()[1].password, null)

  f.sheet().props.actions.props.onPress()
  await f.press('PillButton', 'party_dismiss')
  assert.equal(f.ui.confirm.danger, true)
  assert.deepEqual([f.calls.pop(), f.ui.closed], [['dismiss'], 1])
})

test('连上的同步服务没有一起听时直接说明，不让人填了表再报错', () => {
  const state = (...args) => find(setup(null, ...args).sheet(), 'EmptyState').map(({ props }) => props)
  assert.equal(state({ isConnected: false })[0].title, 'party_sync_needed')
  const [unsupported] = state({ isConnected: false, hasSync: true })
  assert.deepEqual([unsupported.title, unsupported.action.label], ['party_sync_unsupported', 'party_open_sync'])
  assert.deepEqual(state(), [])
})

test('创建和加入房间', async() => {
  const f = setup(null)
  const field = label => find(f.content(), 'TextField').find(({ props }) => props.label == label)
  field('party_code').props.onChangeText('ab-12')
  field('party_password').props.onChangeText('secret')
  find(f.content(), 'ControlMode')[0].props.onChange('host')
  await f.press('PillButton', 'party_create')
  assert.deepEqual(f.calls.pop(), ['create', { password: 'secret', displayName: undefined, name: undefined, roomCode: 'AB12', controlMode: 'host' }])
  assert.equal(f.ui.closed, 0, '停在房间页，好把房间号发给别人')
  find(f.content(), 'ChipBar')[0].props.onChange('join')
  await f.press('PillButton', 'party_join')
  assert.deepEqual(f.calls.pop(), ['join', { password: 'secret', displayName: undefined, roomCode: 'AB12' }])
  assert.equal(f.ui.closed, 1)
  field('party_code').props.onChangeText('')
  await f.press('PillButton', 'party_join')
  assert.deepEqual([f.calls.length, f.toasts.pop()], [0, 'party_code_required'])
})
