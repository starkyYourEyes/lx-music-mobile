import { useEffect } from 'react'
import { NETEASE_PRIVATE_RADAR_PLAYLIST_ID } from '@/shared/platform-api/netease/playlist'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { loadRecommendHome, refreshRecommendHomeSection, selectRecommendAccount } from '@/store/recommend/action'
import { useRecommendHomeState } from '@/store/recommend/hook'
import { chartPlaylists } from './components/ChartRail'
import type { HomeSection } from './homeShelf'

const titles = {
  radarPlaylists: 'recommend_radar',
  dailySongCategories: 'recommend_daily_categories',
  recommendPlaylists: 'recommend_playlists',
  charts: 'recommend_charts',
  styleSongs: 'recommend_style_songs',
  similarSongs: 'recommend_similar_songs',
} as const

export function useNeteaseHome(active: boolean, account: string, loggedIn: boolean, order: LX.RecommendHomeSectionId[], componentId: string) {
  const t = useI18n()
  const state = useRecommendHomeState()
  useEffect(() => {
    if (!active) return
    selectRecommendAccount(account)
    void loadRecommendHome()
  }, [active, account])
  const home = state.account == account ? state.homeRecommendation : null
  const sections: HomeSection[] = order.filter(id => loggedIn || id != 'dailySongCategories').map(id => {
    const section: HomeSection = {
      id,
      title: t(titles[id]),
      // The sections are loaded one after the other: one that has not had its turn yet is not empty.
      loading: !home || !state.loadedSections[id] || !!state.loadingSections[id],
      error: state.sectionErrors[id],
      onRefresh: () => { void refreshRecommendHomeSection(id) },
    }
    switch (id) {
      case 'styleSongs':
        if (home?.styleSongsTitle) section.title = home.styleSongsTitle
        section.songs = home?.styleSongs
        break
      case 'similarSongs': section.songs = home?.similarSongs; break
      case 'charts': section.playlists = chartPlaylists(home?.charts ?? []); break
      default: {
        let lists = home?.[id == 'dailySongCategories' ? 'dailySongCategoryPlaylists' : id] ?? []
        if (id == 'radarPlaylists') {
          const radar = home?.recommendPlaylists.find(item => item.id == NETEASE_PRIVATE_RADAR_PLAYLIST_ID)
          if (radar && !lists.some(item => item.id == radar.id)) lists = [radar, ...lists]
        }
        section.playlists = lists.map(item => ({ ...item, desc: item.desc ?? undefined }))
        if (id == 'dailySongCategories') section.onSettings = () => { navigations.pushSettingScreen(componentId, 'recommend') }
      }
    }
    return section
  })
  return { sections, state }
}
