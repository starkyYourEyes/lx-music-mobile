import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { assertGeneration, generation, getPlatformRecommendation, platformFeedback, recommendationModules, type Provider } from '@/core/platform'
import { enterPlatformRadio } from '@/store/privateFm/action'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { favoriteSong } from './components/SongSection'
import { platformHomeCache } from './platformHome'
import type { HomeSection } from './homeShelf'

const groups: Record<string, LX.RecommendHomeSectionId> = {
  guess: 'similarSongs',
  brush: 'styleSongs',
  daily: 'dailySongCategories',
  home: 'recommendPlaylists',
  public: 'recommendPlaylists',
  rank: 'charts',
  style: 'styleSongs',
  fm: 'radarPlaylists',
}
const titles = {
  guess: 'home_guess',
  brush: 'home_continuous',
  daily: 'home_daily',
  home: 'home_qq_home',
  public: 'recommend_playlists',
  rank: 'recommend_charts',
  style: 'recommend_style_songs',
  fm: 'home_fm',
} as const

export function usePlatformHome(provider: Provider, account: string, loggedIn: boolean, order: LX.RecommendHomeSectionId[]) {
  const t = useI18n()
  const cache = platformHomeCache(provider, account)
  const modules = useMemo(() => {
    const modules = recommendationModules(provider).filter(module => !module.private || loggedIn)
    if (provider == 'qq_music' && !loggedIn) modules.push({ id: 'public', title: '', private: false })
    return modules.sort((a, b) => order.indexOf(groups[a.id]) - order.indexOf(groups[b.id]))
  }, [provider, loggedIn, order])
  const data = useSyncExternalStore(cache.subscribe, cache.snapshot)
  useEffect(() => {
    for (const module of modules) void cache.load(module.id)
  }, [cache, modules])

  const radio = async(id: string) => {
    const expected = generation(provider)
    await cache.load(id)
    assertGeneration(provider, expected)
    const songs = cache.snapshot()[id]?.songs ?? []
    if (!songs.length) { toast(t('no_item')); return }
    await enterPlatformRadio({
      provider,
      current: () => generation(provider) == expected,
      load: async() => {
        assertGeneration(provider, expected)
        return (await getPlatformRecommendation(provider, id, true)).songs as LX.Music.MusicInfoOnline[]
      },
      dislike: provider == 'qq_music' ? async song => platformFeedback(provider, song, true) : undefined,
    }, songs as LX.Music.MusicInfoOnline[])
  }
  const sections: HomeSection[] = modules.map(module => {
    const id = module.id
    const value = data[id]
    return {
      id,
      title: t(provider == 'qq_music' && id == 'daily' ? 'home_qq_daily' : titles[id as keyof typeof titles]),
      queueId: 'platform_' + provider + '_' + id,
      songs: value?.songs,
      playlists: value?.playlists.map(item => ({ ...item, platformDetail: !(provider == 'qq_music' && id == 'public'), author: '', source: provider == 'qq_music' ? 'tx' : 'kg' })),
      loading: !value || value.loading,
      error: value?.error,
      onRefresh: () => { void cache.load(id, true) },
      onRadio: module.continuous ? () => { void radio(id).catch(error => { toast(String(error)) }) } : undefined,
      onFeedback: provider == 'qq_music' && loggedIn ? async(song, dislike) => {
        const expected = generation(provider)
        if (!dislike) await favoriteSong(song)
        assertGeneration(provider, expected)
        try { await platformFeedback(provider, song, dislike) } catch (error) {
          if (!dislike) throw new Error(t('home_qq_sync_failed', { error: String(error) }))
          throw error
        }
        if (dislike) cache.removeSong(id, song.id)
        toast(t(dislike ? 'home_qq_skipped' : 'home_qq_saved'))
      } : undefined,
    }
  })
  return { sections, radio, cache, refresh: async() => Promise.all(modules.map(async module => cache.load(module.id, true))) }
}
