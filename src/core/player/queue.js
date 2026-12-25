const { createPlayerMusicIdentity, getTargetMusicInfo } = require('./helpers')

const isPlayableRecord = value => !!(value && typeof value.id == 'string' && value.id &&
  ['kw', 'kg', 'tx', 'wy', 'mg', 'local', 'webdav'].includes(value.source) &&
  value.meta && typeof value.meta == 'object')

const findQueueEntry = (list, entry) => list.find(item => item === entry)

const entryIds = new WeakMap()
let nextEntryId = 0
const entryKey = entry => {
  if (!entryIds.has(entry)) entryIds.set(entry, ++nextEntryId)
  return entryIds.get(entry)
}

const buildQueueSections = ({ current, temp, history, playlist, candidates, listId, playerIndex, mode, randomNext, privateFm, party }) => {
  const identity = createPlayerMusicIdentity(current.musicInfo)
  const row = (kind, entry, key) => ({ kind, entry, key: `${kind}:${key}` })
  const sections = []
  const add = (kind, data) => { if (data.length) sections.push({ kind, data }) }
  add('current', current.musicInfo ? [row('current', current, identity)] : [])
  if (party) {
    const partyRow = (musicInfo, key, partyIndex) => ({ ...row('party', { musicInfo, listId: null, isTempPlay: true }, key), partyIndex })
    add('party', party.queue.map(({ id, index, musicInfo }) => partyRow(musicInfo, id, index)))
    if (party.nextMusic) add('pending', [partyRow(party.nextMusic, 'next', -1)])
  }
  add('later', temp.map(entry => row('later', entry, entryKey(entry))))
  const anchor = current.isTempPlay ? createPlayerMusicIdentity(playlist[playerIndex]) : identity
  const historyIndex = history.findIndex(item => createPlayerMusicIdentity(item.musicInfo) == anchor)
  const future = history.slice(historyIndex + 1).filter(entry => entry.listId != listId || playlist.some(music => createPlayerMusicIdentity(music) == createPlayerMusicIdentity(entry.musicInfo)))
  let pending = []
  if (party && !party.isListOwner) {
    // 队列放完以后接着放别人的播放列表，不是本机的
  } else if (!privateFm && randomNext) {
    pending = [row('random', randomNext, `${listId}:${createPlayerMusicIdentity(randomNext.musicInfo)}`)]
  } else if (!privateFm && future.length) {
    pending = future.map(entry => row('history', entry, entryKey(entry)))
  } else if (privateFm || mode == 'list' || mode == 'listLoop') {
    const pendingList = !privateFm && candidates ? candidates.list : playlist
    const found = pendingList.findIndex(item => createPlayerMusicIdentity(item) == anchor)
    const index = !privateFm && candidates ? candidates.index : found < 0 ? playerIndex : found
    const songs = pendingList.slice(index + 1)
    if (!privateFm && mode == 'listLoop' && index >= 0) songs.push(...pendingList.slice(0, index))
    pending = songs.map(musicInfo => row('pending', { musicInfo, listId, isTempPlay: false }, `${listId}:${createPlayerMusicIdentity(musicInfo)}`))
  }
  add('pending', pending)
  add('history', (historyIndex < 0 ? history : history.slice(0, historyIndex)).filter(entry => createPlayerMusicIdentity(entry.musicInfo) != identity).map(entry => row('history', entry, entryKey(entry))))
  return sections
}

module.exports = { isPlayableRecord, findQueueEntry, buildQueueSections, createPlayerMusicIdentity, getTargetMusicInfo }
