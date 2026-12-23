import { getPlatformRecommendation, type Provider, type Recommendation } from '@/core/platform'
import { getList } from '@/core/songlist'
import { loadErrorText } from '@/utils/errorText'

interface ModuleState extends Recommendation { loading: boolean, error?: string }

function createCache(provider: Provider, account: string) {
  let modules: Record<string, ModuleState> = {}
  const listeners = new Set<() => void>()
  const requests = new Map<string, { task: Promise<void>, skipped: Set<string> }>()
  const update = (id: string, value: ModuleState) => {
    modules = { ...modules, [id]: value }
    for (const listener of listeners) listener()
  }
  const load = async(id: string, force = false) => {
    const pending = requests.get(id)
    if (pending) return pending.task
    if (modules[id] && !force) return
    const previous = modules[id] ?? { songs: [], playlists: [] }
    update(id, { ...previous, loading: true, error: undefined })
    const request = provider == 'qq_music' && id == 'public'
      ? getList('tx', '', '5', 1, force).then(({ list }) => ({ songs: [], playlists: list.map(item => ({ ...item, img: item.img ?? '' })) }))
      : getPlatformRecommendation(provider, id)
    const skipped = new Set<string>()
    const task = request.then(data => {
      const songs = skipped.size ? data.songs.filter(song => !skipped.has(song.id)) : data.songs
      update(id, { ...data, songs, loading: false })
    })
      .catch(error => { update(id, { ...modules[id], loading: false, error: loadErrorText(error) }) })
      .finally(() => { requests.delete(id) })
    requests.set(id, { task, skipped })
    return task
  }
  return {
    account,
    load,
    offset: 0,
    snapshot: () => modules,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    removeSong(id: string, songId: string) {
      requests.get(id)?.skipped.add(songId)
      const data = modules[id]
      if (data) update(id, { ...data, songs: data.songs.filter(song => song.id != songId) })
    },
  }
}

const caches = new Map<Provider, ReturnType<typeof createCache>>()

export function platformHomeCache(provider: Provider, account: string) {
  let cache = caches.get(provider)
  if (cache?.account != account) {
    cache = createCache(provider, account)
    caches.set(provider, cache)
  }
  return cache
}
