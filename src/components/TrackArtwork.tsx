import { memo, useEffect, useState } from 'react'
import { Cover } from './ui/Cover'
import { getPicPath } from '@/core/music'

const resolved = new Map<string, string>()
const pending = new Map<string, Promise<string>>()

const songKey = (musicInfo: LX.Music.MusicInfo) => `${musicInfo.source}:${musicInfo.id}`
const directCover = (musicInfo: LX.Music.MusicInfo) => {
  const url = musicInfo.meta?.picUrl
  return url && !url.startsWith('webdav:') ? url : undefined
}

/** The address of a song's cover, as far as it is known by now. */
export const knownCover = (musicInfo: LX.Music.MusicInfo) => directCover(musicInfo) ?? resolved.get(songKey(musicInfo))

/** The cover of a song whose list does not come with the address of its picture. */
export default memo(({ musicInfo, size = 40, borderRadius = 10 }: { musicInfo: LX.Music.MusicInfo, size?: number, borderRadius?: number }) => {
  const directUrl = directCover(musicInfo)
  const key = songKey(musicInfo)
  const [loaded, setLoaded] = useState<{ key: string, url: string } | null>(null)
  const url = directUrl ?? (loaded?.key == key ? loaded.url : resolved.get(key))
  useEffect(() => {
    if (directUrl != null || resolved.has(key) || !musicInfo.meta) return
    let active = true
    let request = pending.get(key)
    if (!request) {
      request = getPicPath({ musicInfo }).then(value => {
        if (value) {
          if (resolved.size >= 520) resolved.delete(resolved.keys().next().value!)
          resolved.set(key, value)
        }
        return value
      }).finally(() => { pending.delete(key) })
      pending.set(key, request)
    }
    void request.then(value => { if (active) setLoaded({ key, url: value }) }).catch(() => {})
    return () => { active = false }
  }, [key, directUrl, musicInfo])
  return <Cover uri={url} size={size} corner={borderRadius} />
})
