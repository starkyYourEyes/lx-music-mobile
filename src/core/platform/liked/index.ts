import { accountCall, getPlatformStatus, initPlatformAccount, qqLikedDeps, type Provider } from '@/core/platform'
import { getPlaylistDetail, getSavedAccountStatus, getUserPlaylists, likeMusic, removeFromPlaylist } from '@/core/netease'
import type { Message } from '@/lang'
import { tipDialog } from '@/utils/tools'
import { createNeteaseLiked } from './netease'
import { createQQLiked } from './qq'
import { createLikedReporter } from './report'
import { createLikedSync } from './sync'
import type { LikedService } from './types'

const services: Partial<Record<Provider, LikedService>> = {
  netease: createNeteaseLiked({
    // liked 标记只在自建歌单上
    getUserPlaylists: async() => getUserPlaylists(['created']),
    getPlaylistDetail: async(id, page, limit) => getPlaylistDetail(id, page, limit),
    like: async song => { await likeMusic(song) },
    removeFromPlaylist: async(pid, ids) => removeFromPlaylist(pid, ids),
  }),
  qq_music: createQQLiked(qqLikedDeps),
}

// 酷狗这一轮暂缓；likedProvider 不会返回 kugou，走不到这里
export const likedService = (provider: Provider): LikedService => {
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

export const likedSync = createLikedSync({
  isLoggedIn,
  service: likedService,
  run: async(provider, task) => accountCall(provider, task),
  // 同一批报告同步交给 reporter，落在同一个合并窗口里，只弹一个框
  report: reports => { for (const item of reports) reportLiked(item) },
})

export const loadLikedSongs = async(provider: Provider): Promise<LX.Music.MusicInfo[]> => accountCall(provider, async() => (await likedService(provider).list()).map(entry => entry.song))
