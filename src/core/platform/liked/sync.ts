import type { Provider } from '@/core/platform'
import { likedKeys, likedProvider } from './keys'
import type { LikedAction, LikedReport, LikedResult, LikedService } from './types'

export interface LikedSyncDeps {
  isLoggedIn: (p: Provider) => boolean | Promise<boolean> // 手机端要先确保账号已从存储读出，所以允许异步
  generation: (p: Provider) => number // 账号代数；登录、退出、切换账号都会改变
  service: (p: Provider) => LikedService
  run: <T>(p: Provider, task: () => Promise<T>) => Promise<T> // 线上传 accountCall
  report: (reports: LikedReport[]) => void // 一次本地操作最多调用一次，带上所有失败平台的报告
  onSynced?: (p: Provider) => void // 某平台这一批里有 done 时调用；手机端不用，桌面端用它刷新复制列表
  onApplied?: (p: Provider, action: LikedAction, songs: LX.Music.MusicInfo[]) => void // 平台上已是目标状态的歌（done + skipped），手机端用它更新"我喜欢"缓存
}

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error)

// 用户切换或退出账号导致的中止，不报错
const isStaleAccount = (error: unknown) => (error as Error | null)?.name == 'StaleAccountError'

const groupByProvider = (songs: LX.Music.MusicInfo[]) => {
  const groups = new Map<Provider, LX.Music.MusicInfo[]>()
  for (const song of songs) {
    const provider = likedProvider(song)
    if (!provider) continue
    const group = groups.get(provider)
    if (group) group.push(song)
    else groups.set(provider, [song])
  }
  return groups
}

// 与 sameLikedSong 同一规则（同平台且有相同的键），先建索引，避免大列表逐对比较
const indexSongs = (songs: LX.Music.MusicInfo[]) => {
  const keys = new Set<string>()
  for (const song of songs) {
    const provider = likedProvider(song)
    if (provider) for (const key of likedKeys(song)) keys.add(`${provider}|${key}`)
  }
  return (song: LX.Music.MusicInfo) => {
    const provider = likedProvider(song)
    return !!provider && likedKeys(song).some(key => keys.has(`${provider}|${key}`))
  }
}

export const createLikedSync = ({ isLoggedIn, generation, service, run, report, onSynced, onApplied }: LikedSyncDeps) => {
  // 每个平台一条链，按到达顺序执行；不同平台互不阻塞
  const tails = new Map<Provider, Promise<void>>()

  const enqueue = async<T>(provider: Provider, task: () => Promise<T>): Promise<T | null> => {
    const next = (tails.get(provider) ?? Promise.resolve()).then(task)
    tails.set(provider, next.then(() => {}, () => {}))
    return next.catch(error => {
      console.log(error)
      return null
    })
  }

  // 读不出登录状态时按没登录处理
  const loggedIn = async(provider: Provider) => {
    try {
      return await isLoggedIn(provider)
    } catch {
      return false
    }
  }

  // 返回这个平台要报的失败，没有就返回 null。expected 是排队时的账号代数
  const execute = async(provider: Provider, action: LikedAction, songs: LX.Music.MusicInfo[], expected: number): Promise<LikedReport | null> => {
    // 没登录就跳过，不报错，不排队补发
    if (!await loggedIn(provider)) return null
    // 排队期间换了账号：这是上一个账号的操作，不能落到新账号上，静默丢弃
    if (generation(provider) != expected) return null
    let result: LikedResult
    try {
      result = await run(provider, async() => {
        const target = service(provider)
        return action == 'add' ? target.add(songs) : target.remove(songs)
      })
    } catch (error) {
      if (isStaleAccount(error)) return null
      // 登录失效等整批失败：这一批都算失败
      const message = errorMessage(error)
      return { provider, action, failed: songs.map(song => ({ song, error: message })) }
    }
    if (result.done.length) onSynced?.(provider)
    const applied = [...result.done, ...result.skipped]
    if (applied.length) onApplied?.(provider, action, applied)
    return result.failed.length ? { provider, action, failed: result.failed } : null
  }

  // 等这次操作涉及的平台都结束后再一起报，一次操作只弹一个框
  const dispatch = async(action: LikedAction, songs: LX.Music.MusicInfo[]) => {
    const results = await Promise.all([...groupByProvider(songs)].map(async([provider, group]) => {
      const expected = generation(provider)
      return enqueue(provider, async() => execute(provider, action, group, expected))
    }))
    const failed = results.filter((item): item is LikedReport => !!item)
    if (failed.length) report(failed)
  }

  // 两个入口都不会 reject，调用方可以直接 void
  const added = async(songs: LX.Music.MusicInfo[]) => {
    try {
      await dispatch('add', songs)
    } catch (error) {
      console.log(error)
    }
  }

  // remaining：本地删除之后的"我喜欢"，里面还有同一首的歌不从平台移除
  const removed = async(songs: LX.Music.MusicInfo[], remaining: LX.Music.MusicInfo[]) => {
    try {
      const kept = indexSongs(remaining)
      await dispatch('remove', songs.filter(song => !kept(song)))
    } catch (error) {
      console.log(error)
    }
  }

  return { added, removed }
}
