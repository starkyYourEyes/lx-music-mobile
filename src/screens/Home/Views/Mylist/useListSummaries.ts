import { useEffect, useState } from 'react'
import { getListMusics } from '@/core/list'

interface Summary { count: number, cover?: string, local: boolean }

// The local filter needs membership for the whole collection. Other views only request visible playlists.
export function useListSummaries(ids: string[]) {
  const [summaries, setSummaries] = useState<Record<string, Summary>>({})
  useEffect(() => {
    let active = true
    const requested = new Set(ids)
    const revisions = new Map<string, number>()
    const refresh = async(changed: string[]) => {
      const updates = await Promise.all(changed.filter(id => requested.has(id)).map(async id => {
        const revision = (revisions.get(id) ?? 0) + 1
        revisions.set(id, revision)
        const songs = await getListMusics(id)
        return {
          id,
          revision,
          summary: {
            count: songs.length,
            cover: songs[0]?.meta.picUrl ?? undefined,
            local: songs.some(song => song.source == 'local' && !!song.meta.filePath),
          },
        }
      }))
      if (!active) return
      const current = updates.filter(update => update.revision == revisions.get(update.id))
      if (current.length) setSummaries(previous => ({ ...previous, ...Object.fromEntries(current.map(({ id, summary }) => [id, summary])) }))
    }
    const update = (changed: string[]) => { void refresh(changed).catch(console.warn) }
    update(ids)
    global.app_event.on('myListMusicUpdate', update)
    return () => {
      active = false
      global.app_event.off('myListMusicUpdate', update)
    }
  }, [ids])
  return summaries
}
