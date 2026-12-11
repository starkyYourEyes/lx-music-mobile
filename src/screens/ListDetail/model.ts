import type { Provider } from '@/core/platform'
import type { ListInfoItem } from '@/store/songlist/state'

export type ListDetailParams =
  | { kind: 'my', listId: string, locateCurrent?: boolean }
  | { kind: 'online', source: LX.OnlineSource, id: string, info?: ListInfoItem }
  | { kind: 'platform', provider: Provider, playlist: { id: string, name: string, img?: string, desc?: string, author?: string } }
  | { kind: 'virtual', id: string, provider?: Provider, source?: LX.OnlineSource, info?: ListInfoItem }
  | { kind: 'leaderboard', source: LX.OnlineSource, boardId: string, info?: ListInfoItem }
  // 平台"我喜欢"：每次打开都从平台完整拉取，可以删除；入口已经知道歌单封面，直接传进来
  | { kind: 'liked', provider: Provider, cover?: string }

export function buildListMeta(songs: LX.Music.MusicInfo[]) {
  let total = 0
  for (const { interval } of songs) {
    if (!interval || !/^\d+(?::[0-5]\d){1,2}$/.test(interval)) continue
    total += interval.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0)
  }
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor(total / 60) % 60
  const seconds = String(total % 60).padStart(2, '0')
  const prefix = hours ? hours + ':' + String(minutes).padStart(2, '0') : minutes
  return { count: songs.length, durationText: prefix + ':' + seconds }
}

type Identity = Pick<LX.Music.MusicInfo, 'source' | 'id'>
export const isActiveRow = (song: Identity, current?: Identity | null) =>
  song.source == current?.source && song.id == current.id

export function locatePlayingTrack(songs: LX.Music.MusicInfo[], current: LX.Music.MusicInfo | null, listId: string | undefined,
  playingListId: string | null, playIndex: number) {
  if (listId && (listId != playingListId || playIndex < 0 || playIndex >= songs.length)) return -1
  return songs.findIndex(song => isActiveRow(song, current))
}

export const trackKey = (song: Identity) => song.source + ':' + song.id

export const personalListId = (params: ListDetailParams) =>
  params.kind == 'my' ? params.listId : params.kind == 'virtual' && params.id == 'love' ? 'love' : undefined

export interface Selection { keys: string[], anchor: string }
export function selectTrack(songs: LX.Music.MusicInfo[], selection: Selection, index: number, range: boolean): Selection {
  const key = trackKey(songs[index])
  if (!range) {
    const keys = selection.keys.includes(key) ? selection.keys.filter(item => item != key) : [...selection.keys, key]
    return { keys, anchor: key }
  }
  const start = songs.findIndex(item => trackKey(item) == selection.anchor)
  if (!selection.keys.length || start < 0) return { keys: [key], anchor: key }
  if (start == index) return { keys: [], anchor: key }
  const keys = songs.slice(Math.min(start, index), Math.max(start, index) + 1).map(trackKey)
  return { keys: index < start ? keys.reverse() : keys, anchor: selection.anchor }
}

export function selectedTracks(songs: LX.Music.MusicInfo[], keys: string[]) {
  const byKey = new Map(songs.map(song => [trackKey(song), song]))
  return keys.map(key => byKey.get(key)).filter((song): song is LX.Music.MusicInfo => song != null)
}

export function restoreOffset(target: number, layout: { header: number, rowsHeight: number, content: number, viewport: number }) {
  if (!layout.header || !layout.viewport || layout.content + 1 < layout.header + layout.rowsHeight) return
  return Math.max(0, Math.min(target, layout.content - layout.viewport))
}
