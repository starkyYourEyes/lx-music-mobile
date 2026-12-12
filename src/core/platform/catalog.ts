import { createAtomicSnapshot } from '@/utils/atomicSnapshot'
import { collectPages, playlistIdentity } from './session'
import { accountCall, assertGeneration, generation, getPlatformPlaylistPage, getPlatformPlaylists, platformAccountId, type Provider } from './index'

// liked：平台"我喜欢"的完整歌曲；没有这个字段表示这个账号还没拉取过
interface CatalogSnapshot { version: 1, directories: Partial<Record<LX.PlatformPlaylistKind, LX.PlatformPlaylistSummary[]>>, details: Record<string, LX.Music.MusicInfo[]>, liked?: LX.Music.MusicInfo[] }
const stores = new Map<string, ReturnType<typeof createAtomicSnapshot<CatalogSnapshot>>>()
const flights = new Map<string, Promise<any>>()
const writes = new Map<string, Promise<unknown>>()
const scope = async(provider: Provider) => `${provider}:${encodeURIComponent(await platformAccountId(provider) ?? 'public')}`
const store = (key: string) => {
  let storage = stores.get(key)
  if (!storage) { storage = createAtomicSnapshot<CatalogSnapshot>(`@platform_catalog_v1:${key}`); stores.set(key, storage) }
  return storage
}
const read = async(key: string): Promise<CatalogSnapshot> => await store(key).read() ?? { version: 1, directories: {}, details: {} }
const write = async(key: string, provider: Provider, expected: number, update: (previous: CatalogSnapshot) => CatalogSnapshot) => {
  const task = (writes.get(key) ?? Promise.resolve()).catch(() => {}).then(async() => {
    assertGeneration(provider, expected)
    const previous = await read(key)
    assertGeneration(provider, expected)
    await store(key).write(update(previous))
    assertGeneration(provider, expected)
  })
  writes.set(key, task)
  await task
}
const once = async<T>(key: string, task: () => Promise<T>): Promise<T> => {
  const existing = flights.get(key)
  if (existing) return existing
  const promise = task()
  flights.set(key, promise)
  try { return await promise } finally { if (flights.get(key) == promise) flights.delete(key) }
}
export const cachedPlatformPlaylists = async(provider: Provider, kind: LX.PlatformPlaylistKind) => {
  const expected = generation(provider)
  const value = (await read(await scope(provider))).directories[kind] ?? []
  assertGeneration(provider, expected)
  return value
}
export const refreshPlatformPlaylists = async(provider: Provider, kind: LX.PlatformPlaylistKind) => {
  const expected = generation(provider)
  const key = await scope(provider)
  return once(`${key}:${expected}:${kind}`, async() => {
    const items = await getPlatformPlaylists(provider, kind)
    assertGeneration(provider, expected)
    const unique = [...new Map(items.map(item => [playlistIdentity(item), item])).values()]
    await write(key, provider, expected, previous => ({ ...previous, directories: { ...previous.directories, [kind]: unique } }))
    return unique
  })
}
export const cachedPlatformSongs = async(provider: Provider, id: string): Promise<LX.Music.MusicInfo[]> => {
  const expected = generation(provider)
  const value = (await read(await scope(provider))).details[id] ?? []
  assertGeneration(provider, expected)
  return value
}
export const refreshPlatformSongs = async(provider: Provider, id: string): Promise<LX.Music.MusicInfo[]> => {
  const expected = generation(provider)
  const key = await scope(provider)
  return once(`${key}:${expected}:songs:${id}`, async() => accountCall(provider, async() => {
    const list = await collectPages(async page => {
      const data = await getPlatformPlaylistPage(provider, id, page)
      return { items: data.list, total: data.total }
    }, item => `${item.source}:${item.id}`, () => generation(provider) == expected)
    await write(key, provider, expected, previous => ({ ...previous, details: { ...previous.details, [id]: list } }))
    return list
  }))
}

const likedListeners = new Set<(provider: Provider) => void>()
export const subscribeLikedSongs = (listener: (provider: Provider) => void) => { likedListeners.add(listener); return () => { likedListeners.delete(listener) } }
const likedChanged = (provider: Provider) => { for (const listener of likedListeners) listener(provider) }
// 平台"我喜欢"拉取一次后存起来，之后只读缓存；null 表示这个账号还没拉取过
export const cachedLikedSongs = async(provider: Provider): Promise<LX.Music.MusicInfo[] | null> => {
  const expected = generation(provider)
  const value = (await read(await scope(provider))).liked ?? null
  assertGeneration(provider, expected)
  return value
}
export const refreshLikedSongs = async(provider: Provider, fetch: () => Promise<LX.Music.MusicInfo[]>): Promise<LX.Music.MusicInfo[]> => {
  const expected = generation(provider)
  const key = await scope(provider)
  return once(`${key}:${expected}:liked`, async() => {
    const list = await fetch()
    assertGeneration(provider, expected)
    await write(key, provider, expected, previous => ({ ...previous, liked: list }))
    likedChanged(provider)
    return list
  })
}
// 本地操作同步到平台后直接改缓存；还没拉取过就不建缓存，留给第一次打开时完整拉取
export const patchLikedSongs = async(provider: Provider, update: (list: LX.Music.MusicInfo[]) => LX.Music.MusicInfo[]) => {
  const expected = generation(provider)
  const key = await scope(provider)
  let changed = false
  await write(key, provider, expected, previous => {
    if (!previous.liked) return previous
    const liked = update(previous.liked)
    changed = liked != previous.liked
    return changed ? { ...previous, liked } : previous
  })
  if (changed) likedChanged(provider)
}
