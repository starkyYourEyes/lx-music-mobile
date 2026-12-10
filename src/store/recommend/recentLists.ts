import { useEffect, useSyncExternalStore } from 'react'
import { getRecentPlaylists, saveRecentPlaylists } from '@/utils/data'
import { log } from '@/utils/log'
import { addPlaylistPlay, selectRecentPlaylists, type PlaylistPlay, type RecentPlaylist } from './recentPlaylists'

let rows: PlaylistPlay[] = []
let initialLoad: Promise<void> | undefined
let writes = Promise.resolve()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
const snapshot = () => rows
const publish = (next: PlaylistPlay[]) => {
  rows = next
  for (const listener of listeners) listener()
}

export const loadRecentPlaylists = async() => {
  initialLoad ??= getRecentPlaylists().then(publish).catch(error => {
    initialLoad = undefined
    throw error
  })
  await initialLoad
}

export const recordPlaylistPlay = async(list: RecentPlaylist, account = 'public') => {
  const now = Date.now()
  const write = writes.then(async() => {
    await loadRecentPlaylists()
    const next = addPlaylistPlay(rows, list, account, now)
    await saveRecentPlaylists(next)
    publish(next)
  })
  writes = write.catch(() => {})
  await write
}

export function useRecentPlaylists(source: string, account: string) {
  const current = useSyncExternalStore(subscribe, snapshot)
  useEffect(() => { void loadRecentPlaylists().catch(error => { log.warn('Recent playlists', error) }) }, [])
  return selectRecentPlaylists(current, source, account, Date.now())
}
