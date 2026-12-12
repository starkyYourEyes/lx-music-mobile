import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { assertGeneration, generation, getPlatformRecommendation, platformFeedback, recommendationModules, type Provider } from '@/core/platform'
import { enterPlatformRadio, platformRadioId } from '@/store/privateFm/action'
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
  brush: 'home_guess',
  daily: 'home_daily',
  home: 'home_qq_home',
  public: 'recommend_playlists',
  rank: 'recommend_charts',
  style: 'recommend_style_songs',
  fm: 'home_fm',
} as const

export function usePlatformHome(provider: Provider, account: string, loggedIn: boolean, order: LX.RecommendHomeSectionId[], selected?: string) {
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
      id: platformRadioId(provider, id),
      provider,
      current: () => generation(provider) == expected,
      load: async() => {
        assertGeneration(provider, expected)
        return (await getPlatformRecommendation(provider, id, true)).songs as LX.Music.MusicInfoOnline[]
      },
      dislike: provider == 'qq_music' ? async song => platformFeedback(provider, song, true) : undefined,
    }, songs as LX.Music.MusicInfoOnline[])
  }
  const fmId = provider == 'qq_music' ? 'guess' : 'fm'
  const queueId = (id: string) => 'platform_' + provider + '_' + id
  const shortcut = (id: string) => modules.some(module => module.id == id)
    ? { id, queueId: queueId(id), songs: data[id]?.songs }
    : undefined
  const sections = modules.flatMap<HomeSection>(module => {
    const id = module.id
    if ((id == 'daily' || id == fmId) && id != selected) return []
    const value = data[id]
    const shared = {
      loading: !value || value.loading,
      error: value?.error,
      onRefresh: () => { void cache.load(id, true) },
    }
    const playlists: HomeSection['playlists'] = value?.playlists.map(item => ({
      ...item,
      platformDetail: !(provider == 'qq_music' && id == 'public'),
      author: '',
      source: provider == 'qq_music' ? 'tx' : 'kg',
    }))
    const onFeedback: HomeSection['onFeedback'] = provider == 'qq_music' && loggedIn ? async(song, dislike) => {
      // ♥ 只收藏到本地"我喜欢"，平台同步由列表事件统一处理
      if (!dislike) {
        await favoriteSong(song)
        toast(t('collect_success'))
        return
      }
      const expected = generation(provider)
      assertGeneration(provider, expected)
      await platformFeedback(provider, song, true)
      cache.removeSong(id, song.id)
      toast(t('home_qq_skipped'))
    } : undefined
    if (provider == 'qq_music' && id == 'home' && selected != id) {
      const rows: HomeSection[] = [
        { ...shared, id: 'home_playlists', title: t('home_qq_playlists'), playlists },
        { ...shared, id: 'home_songs', title: t('home_qq_songs'), songs: value?.songs, queueId: queueId('home_songs'), onFeedback },
      ]
      if (shared.loading || shared.error) return rows
      return rows.filter(row => row.id == selected || !!row.playlists?.length || !!row.songs?.length)
    }
    // QQ 刷歌模式：显示成"猜你喜欢"电台卡片，点一下一首接一首地播
    if (provider == 'qq_music' && id == 'brush' && selected != id) {
      return [{
        ...shared,
        id,
        title: t('home_guess'),
        songs: value?.songs,
        radio: { id: platformRadioId(provider, id), onStart: () => { void radio(id).catch(error => { toast(String(error)) }) } },
      }]
    }
    return [{
      ...shared,
      id,
      title: t(provider == 'qq_music' && id == 'daily' ? 'home_qq_daily' : titles[id as keyof typeof titles]),
      queueId: queueId(id),
      songs: value?.songs,
      playlists,
      onFeedback,
      onRadio: module.continuous ? () => { void radio(id).catch(error => { toast(String(error)) }) } : undefined,
    }]
  })
  return {
    sections,
    daily: shortcut('daily'),
    fm: shortcut(fmId),
    fmRadioId: platformRadioId(provider, fmId),
    radio,
    cache,
    refresh: async() => Promise.all(modules.map(async module => cache.load(module.id, true))),
  }
}
