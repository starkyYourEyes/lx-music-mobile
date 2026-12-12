import { getDailyRecommendPlaylistDetail, getDailySongCategoryPlaylistDetail, getRecommendSongs } from '@/core/netease'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { parseDailySongCategoryPlaylistId } from '@/shared/platform-api/netease/dailyCategory'
import neteaseState from '@/store/netease/state'
import state from './state'
import { LIST_IDS } from '@/config/constant'

export const DAILY_RECOMMEND_TEMP_LIST_ID = 'wy_daily_recommend'
let loadedAccount: number | undefined
let pending: { account: number | undefined, request: Promise<LX.Music.MusicInfoOnline[]> } | undefined
const currentAccount = () => neteaseState.accountStatus.profile?.userId

export const loadDailyRecommendSongs = async(force = false) => {
  const account = currentAccount()
  if (pending && pending.account == account) return pending.request
  if (!force && account != null && loadedAccount == account) return state.dailyRecommendList
  state.isLoadingDailyRecommend = true
  const request = getRecommendSongs().then(list => {
    if (currentAccount() != account || pending?.request != request) return []
    state.dailyRecommendList = list
    loadedAccount = account
    return list
  }).finally(() => {
    if (pending?.request == request) {
      pending = undefined
      state.isLoadingDailyRecommend = false
    }
  })
  pending = { account, request }
  return request
}

export const syncDailyRecommendTempList = async(force = false) => {
  const list = await loadDailyRecommendSongs(force)
  await setTempList(DAILY_RECOMMEND_TEMP_LIST_ID, list)
  return list
}

export const playDailyRecommend = async(index = 0) => {
  await syncDailyRecommendTempList()
  await playList(LIST_IDS.TEMP, index)
}

export const getDailyRecommendDetail = async(page = 1) => {
  return getDailyRecommendPlaylistDetail(page)
}

export const getVirtualDailyPlaylistDetail = async(id: string, page = 1) => {
  if (id == DAILY_RECOMMEND_TEMP_LIST_ID) return getDailyRecommendPlaylistDetail(page)
  const parsed = parseDailySongCategoryPlaylistId(id)
  if (!parsed) return null
  return getDailySongCategoryPlaylistDetail(parsed.categoryId, parsed.tagId, page)
}

export default {
  DAILY_RECOMMEND_TEMP_LIST_ID,
  loadDailyRecommendSongs,
  syncDailyRecommendTempList,
  playDailyRecommend,
  getDailyRecommendDetail,
  getVirtualDailyPlaylistDetail,
}
