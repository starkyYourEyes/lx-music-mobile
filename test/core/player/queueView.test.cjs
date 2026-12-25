const test = require('node:test')
const assert = require('node:assert/strict')
const load = require('../../helpers/load-ts-module.cjs')
const { buildQueueSections } = require('../../../src/core/player/queue')
const queueView = load('src/components/player/queueView.ts')
const { buildQueueView } = queueView

const entry = id => ({ musicInfo: { id, name: id, source: 'kg', meta: {} }, listId: 'mix', isTempPlay: false })
const previous = entry('previous')
const current = entry('current')
const future = entry('future')
const sections = buildQueueSections({
  current, history: [previous, current, future], temp: [entry('queued')], playlist: [previous, current, future].map(row => row.musicInfo),
  listId: 'mix', playerIndex: 1, mode: 'list', randomNext: null, privateFm: false, party: null,
})
const itemId = item => item.kind == 'header' ? item.key : item.entry.musicInfo.id

test('queue shows three main sections and keeps recorded future songs out of played history', () => {
  const queue = buildQueueView(sections, false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:later', 'queued', 'section:pending', 'future'])
  assert.strictEqual(queue.at(-1), sections.find(s => s.kind == 'pending').data[0])
  const played = buildQueueView(sections, true)
  assert.deepEqual(played, sections.find(s => s.kind == 'history').data)
  assert.strictEqual(played[0].entry, previous)
})

test('the shared queue of a room comes right after the current song', () => {
  const shared = [{ kind: 'party', key: 'party:q1', partyIndex: 1, entry: entry('shared') }]
  const queue = buildQueueView([...sections, { kind: 'party', data: shared }], false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:party', 'shared', 'section:later', 'queued', 'section:pending', 'future'])
})

test('what the room plays next comes before the own songs that are only waiting', () => {
  const next = [{ kind: 'party', key: 'party:next', partyIndex: -1, entry: entry('room-next') }]
  const queue = buildQueueView([sections[0], { kind: 'pending', data: next }, ...sections.filter(s => s.kind == 'later')], false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:pending', 'room-next', 'section:later', 'queued'])
})

test('says whose list goes on in the room, but not when that member has left', () => {
  const React = require('react')
  const Renderer = require('react-shallow-renderer')
  const party = { room: null }
  const PlayQueueModal = load('src/components/player/PlayQueueModal.tsx', {
    'react-native': { FlatList: 'FlatList', TouchableOpacity: 'Touchable', View: 'View', StyleSheet: { create: styles => styles } },
    '@/components/ui': { ...load('src/components/ui/tokens.ts'), EmptyState: 'EmptyState', IconButton: 'IconButton', Sheet: 'Sheet' }, '@/components/ui/Text': 'Text', '@/components/ui/useVisibleRows': { useVisibleRows: () => ({ visibleKeys: new Set() }) },
    '@/components/TrackArtwork': 'Artwork', '@/lang': { useI18n: () => (key, values) => values ? `${key}(${values.name ?? values.num})` : key },
    '@/store/theme/hook': { useTheme: () => ({}) }, '@/store/setting/hook': { useSettingValue: () => 'list' }, '@/store/party/hook': { useParty: () => party },
    '@/store/player/hook': { useIsPlay: () => true, usePlayInfo: () => ({ playerListId: 'mix' }) }, '@/utils/tools': {}, '@/core/player/tempPlayList': {},
    '@/core/player/party': { partyPlayer: { getUpcoming: () => ({ isListOwner: false }) } }, '@/core/player/queue': { getTargetMusicInfo: info => info },
    '@/core/player/queueActions': { getPlaybackQueue: () => [sections[0], { kind: 'pending', data: [{ kind: 'party', key: 'party:next', partyIndex: -1, entry: entry('room-next') }] }] },
    '@/store/dislikeList/event': { event: {} }, '@/utils/errorText': {}, '../party/PartySheet': { getMemberName: member => member.name },
    './queueView': queueView, './usePlaybackListName': { usePlaybackListName: () => 'My list' },
  }).default
  const headings = room => {
    party.room = room
    const renderer = new Renderer()
    renderer.render(React.createElement(PlayQueueModal, { visible: true, onClose() {} }))
    const list = React.Children.toArray(renderer.getRenderOutput().props.children).find(({ type }) => type == 'FlatList')
    return list.props.data.filter(({ kind }) => kind == 'header').map(item => React.Children.toArray(list.props.renderItem({ item }).props.children)[0].props.children)
  }
  const playback = { leaderClientId: 'b' }
  assert.deepEqual(headings({ playback, members: [{ clientId: 'b', name: 'Bob' }] }), ['queue_now_playing', 'queue_next_from(Bob)'])
  assert.deepEqual(headings({ playback, members: [] }), ['queue_now_playing', 'phase1_queue_pending'])
})

test('omits the empty later header', () => {
  const queue = buildQueueView(sections.filter(s => s.kind != 'later'), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:pending', 'future'])
})

test('omits the empty pending header', () => {
  const queue = buildQueueView(sections.map(s => s.kind == 'pending' ? { ...s, data: [] } : s), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current', 'section:later', 'queued'])
})

test('shows only current when later and pending are empty', () => {
  const queue = buildQueueView(sections.filter(s => s.kind != 'later' && s.kind != 'pending'), false)
  assert.deepEqual(queue.map(itemId), ['section:current', 'current'])
})

test('empty queue and empty history expose their own empty states', () => {
  assert.deepEqual(buildQueueView([], false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind == 'history'), false), [])
  assert.deepEqual(buildQueueView(sections.filter(s => s.kind != 'history'), true), [])
})
