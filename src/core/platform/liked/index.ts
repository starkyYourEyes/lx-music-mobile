import { LIST_IDS } from '@/config/constant'
import { getListMusics, removeListMusics } from '@/core/list'
import { accountCall, generation, getPlatformStatus, initPlatformAccount, qqLikedDeps, type Provider } from '@/core/platform'
import { cachedLikedSongs, patchLikedSongs, refreshLikedSongs } from '@/core/platform/catalog'
import { getPlaylistDetail, getPlaylistTrackIds, getSavedAccountStatus, getUserPlaylists, likeMusic, removeFromPlaylist } from '@/core/netease'
import type { Message } from '@/lang'
import { sameLikedSong } from '@/shared/platform-api/liked/keys'
import { createNeteaseLiked } from '@/shared/platform-api/liked/netease'
import { createQQLiked } from '@/shared/platform-api/liked/qq'
import { createLikedSync } from '@/shared/platform-api/liked/sync'
import type { LikedAction, LikedResult, LikedService } from '@/shared/platform-api/liked/types'
import { tipDialog } from '@/utils/tools'
import { createLikedReporter } from './report'

const services: Partial<Record<Provider, LikedService<LX.Music.MusicInfo>>> = {
  netease: createNeteaseLiked<LX.Music.MusicInfo>({
    // liked 标记只在自建歌单上
    getUserPlaylists: async() => getUserPlaylists(['created']),
    getPlaylistDetail: async(id, page, limit) => getPlaylistDetail(id, page, limit),
    getPlaylistTrackIds: async id => getPlaylistTrackIds(id),
    like: async song => { await likeMusic(song) },
    removeFromPlaylist: async(pid, ids) => removeFromPlaylist(pid, ids),
  }),
  qq_music: createQQLiked<LX.Music.MusicInfo>(qqLikedDeps),
}

// 酷狗这一轮暂缓；likedProvider 不会返回 kugou，走不到这里
export const likedService = (provider: Provider): LikedService<LX.Music.MusicInfo> => {
  const service = services[provider]
  if (!service) throw new Error(`Liked songs sync is not supported for ${provider}`)
  return service
}

// 启动后用户还没打开首页时，getPlatformStatus 可能还没从存储读出登录状态：
// 网易云直接读已保存的账号；QQ 先确保会话初始化过（只读一次存储，之后立即返回）
const isLoggedIn = async(provider: Provider) => {
  if (provider == 'netease') return (await getSavedAccountStatus()).isLoggedIn
  await initPlatformAccount(provider)
  return getPlatformStatus(provider).loggedIn
}

const reportLiked = createLikedReporter(async(title, message) => tipDialog({ title, message }), (key, vars) => global.i18n.t(key as keyof Message, vars))

// 缓存跟着平台改：加入的歌放到最前（平台按加入时间倒序），移除的歌按平台键去掉
export const applyLiked = (list: LX.Music.MusicInfo[], action: LikedAction, songs: LX.Music.MusicInfo[]) => {
  if (action == 'remove') {
    const next = list.filter(item => !songs.some(song => sameLikedSong(item, song)))
    return next.length == list.length ? list : next
  }
  const added = songs.filter((song, index) => !list.some(item => sameLikedSong(item, song)) &&
    songs.findIndex(other => sameLikedSong(other, song)) == index)
  return added.length ? [...added, ...list] : list
}
const patchLikedCache = async(provider: Provider, action: LikedAction, songs: LX.Music.MusicInfo[]) => {
  try {
    await patchLikedSongs(provider, list => applyLiked(list, action, songs))
  } catch (error) {
    console.log(error)
  }
}

export const likedSync = createLikedSync<LX.Music.MusicInfo>({
  isLoggedIn,
  accountToken: generation,
  service: likedService,
  run: async(provider, task) => accountCall(provider, task),
  // 同一批报告同步交给 reporter，落在同一个合并窗口里，只弹一个框
  report: reports => { for (const item of reports) reportLiked(item) },
  onApplied: (provider, action, songs) => { void patchLikedCache(provider, action, songs) },
  onError: error => { console.log(error) },
})

// 平台"我喜欢"第一次打开时完整拉取并存起来，之后直接读缓存；只有用户手动刷新（refresh）才重新拉
export const loadLikedSongs = async(provider: Provider, refresh = false): Promise<LX.Music.MusicInfo[]> => {
  if (!refresh) {
    const cached = await cachedLikedSongs(provider)
    if (cached) return cached
  }
  return refreshLikedSongs(provider, async() => accountCall(provider, async() => (await likedService(provider).list()).map(entry => entry.song)))
}

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)

// 平台页删除：先删平台，平台上已删掉（done）或本来就没有（skipped）的歌，再删本地"我喜欢"里平台键相同的条目。
// 本地这一步跳过平台同步，不会再调用一次平台；失败的歌两边都不删，交给同一个 reporter 合并弹框
export const removeFromPlatformLiked = async(provider: Provider, songs: LX.Music.MusicInfo[]): Promise<LikedResult<LX.Music.MusicInfo>> => {
  let result: LikedResult<LX.Music.MusicInfo>
  try {
    result = await accountCall(provider, async() => likedService(provider).remove(songs))
  } catch (error) {
    // 账号中途切换：不弹框，本地不动，页面会被 AccountScope 关掉
    if ((error as Error | null)?.name == 'StaleAccountError') return { done: [], skipped: [], failed: [] }
    const message = errorMessage(error)
    result = { done: [], skipped: [], failed: songs.map(song => ({ song, error: message })) }
  }
  try {
    const removed = [...result.done, ...result.skipped]
    if (removed.length) {
      await patchLikedCache(provider, 'remove', removed)
      const ids = (await getListMusics(LIST_IDS.LOVE)).filter(item => removed.some(song => sameLikedSong(item, song))).map(item => item.id)
      if (ids.length) await removeListMusics(LIST_IDS.LOVE, ids, { platformSync: false })
    }
  } finally {
    if (result.failed.length) reportLiked({ provider, action: 'remove', failed: result.failed })
  }
  return result
}
