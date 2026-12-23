import { getHomeRecommendation } from '@/core/netease'
import { RECOMMEND_HOME_SECTION_IDS } from '@/config/constant'
import { loadErrorText } from '@/utils/errorText'
import state from './state'

const emitRecommendHome = () => {
  global.state_event.recommendHomeUpdated(state.homeRecommendation)
}

const createEmptyHomeRecommendation = (): LX.Netease.HomeRecommendation => ({
  radarPlaylists: [],
  styleSongsTitle: '',
  styleSongs: [],
  dailySongCategoryPlaylists: [],
  similarSongs: [],
  recommendPlaylists: [],
  charts: [],
  updatedAt: Date.now(),
})

const hasHomeContent = (home: LX.Netease.HomeRecommendation | null) => {
  if (!home) return false
  return [
    home.radarPlaylists,
    home.styleSongs,
    home.dailySongCategoryPlaylists,
    home.similarSongs,
    home.recommendPlaylists,
    home.charts,
  ].some(list => list.length > 0)
}

const getSectionPatch = (
  section: LX.RecommendHomeSectionId,
  data: LX.Netease.HomeRecommendation,
): Partial<LX.Netease.HomeRecommendation> => {
  switch (section) {
    case 'radarPlaylists':
      return { radarPlaylists: data.radarPlaylists }
    case 'styleSongs':
      return { styleSongsTitle: data.styleSongsTitle, styleSongs: data.styleSongs }
    case 'dailySongCategories':
      return { dailySongCategoryPlaylists: data.dailySongCategoryPlaylists }
    case 'similarSongs':
      return { similarSongs: data.similarSongs }
    case 'recommendPlaylists':
      return { recommendPlaylists: data.recommendPlaylists }
    case 'charts':
      return { charts: data.charts }
  }
}

const mergeRecommendHome = (partial: Partial<LX.Netease.HomeRecommendation>) => {
  state.homeRecommendation = {
    ...(state.homeRecommendation ?? createEmptyHomeRecommendation()),
    ...partial,
    updatedAt: Date.now(),
  }
  if (hasHomeContent(state.homeRecommendation)) state.homeRecommendationError = null
  emitRecommendHome()
}

const setSectionLoading = (section: LX.RecommendHomeSectionId, loading: boolean) => {
  state.loadingSections = {
    ...state.loadingSections,
    [section]: loading,
  }
  emitRecommendHome()
}

const waitLazyTick = async() => new Promise<void>(resolve => {
  setTimeout(resolve, 0)
})

export const setRecommendHome = (homeRecommendation: LX.Netease.HomeRecommendation | null) => {
  state.homeRecommendation = homeRecommendation
  emitRecommendHome()
}

export const setRecommendHomeScrollPosition = (position: number) => {
  state.scrollPosition = Math.max(0, position)
}

let pageRequest: Promise<void> | undefined
let refreshingPage = false
const sectionRequests = new Map<LX.RecommendHomeSectionId, Promise<void>>()

export const selectRecommendAccount = (account: string) => {
  if (state.account == account) return
  state.account = account
  state.requestId++
  state.homeRecommendation = null
  state.homeRecommendationError = null
  state.sectionErrors = {}
  state.loadingSections = {}
  state.loadedSections = {}
  state.isLoadingHomeRecommendation = false
  state.scrollPosition = 0
  pageRequest = undefined
  sectionRequests.clear()
  emitRecommendHome()
}

const loadSection = async(section: LX.RecommendHomeSectionId, forceRefresh: boolean) => {
  const pending = sectionRequests.get(section)
  if (pending) return pending
  const requestId = state.requestId
  const task = async() => {
    delete state.sectionErrors[section]
    setSectionLoading(section, true)
    try {
      const data = await getHomeRecommendation({ forceRefresh, sections: [section] })
      if (requestId != state.requestId) return
      mergeRecommendHome(getSectionPatch(section, data))
    } catch (error) {
      if (requestId == state.requestId) state.sectionErrors[section] = loadErrorText(error)
    } finally {
      if (requestId == state.requestId) {
        state.loadedSections[section] = true
        sectionRequests.delete(section)
        setSectionLoading(section, false)
      }
    }
  }
  const request = task()
  sectionRequests.set(section, request)
  return request
}

export const refreshRecommendHomeSection = async(section: LX.RecommendHomeSectionId) => loadSection(section, true)

export const loadRecommendHome = async(forceRefresh = false) => {
  if (pageRequest) {
    if (!forceRefresh || refreshingPage) return pageRequest
    const accountRequestId = state.requestId
    await pageRequest
    if (accountRequestId == state.requestId) await loadRecommendHome(true)
    return
  }
  const sections = RECOMMEND_HOME_SECTION_IDS.filter(section => forceRefresh || !state.loadedSections[section])
  if (!sections.length) return
  const requestId = state.requestId
  refreshingPage = forceRefresh
  state.isLoadingHomeRecommendation = true
  state.homeRecommendationError = null
  if (!state.homeRecommendation) state.homeRecommendation = createEmptyHomeRecommendation()
  emitRecommendHome()

  pageRequest = (async() => {
    for (const section of sections) {
      await waitLazyTick()
      if (requestId != state.requestId) return
      await loadSection(section, forceRefresh)
    }
    if (requestId != state.requestId) return
    state.isLoadingHomeRecommendation = false
    if (!hasHomeContent(state.homeRecommendation)) state.homeRecommendationError = Object.values(state.sectionErrors)[0] ?? global.i18n.t('home_load_failed')
    pageRequest = undefined
    emitRecommendHome()
  })()
  return pageRequest
}
