import { NativeModules } from 'react-native'
import BackgroundTimer from 'react-native-background-timer'
import settingState from '@/store/setting/state'
import { getAvailableSourceIds, getSourceAdapter } from './sourceRegistry'
import { getOrderedSourceIds } from './sourceSettings'
import { qualityOrder } from '@/utils/musicSdk/gdstudio'
import { getOtherSource } from './utils'
import { assertPlaybackCurrent, playbackCoordinator, resolveInOrder, type ResolvedAudio } from './playbackSession'
import { buildAudioCacheKey, getAudioCacheSongId } from './audioCacheKey'

export type SourcePurpose = 'play' | 'recovery' | 'preload' | 'download'

const SOURCE_ATTEMPT_BUDGET_MS = 10_000
interface SourceClock {
  now: () => number
  setTimeout: (callback: () => void, ms: number) => number
  clearTimeout: (timer: number) => void
}
const sourceClock: SourceClock = {
  now: () => performance.now(),
  setTimeout: (callback, ms) => BackgroundTimer.setTimeout(callback, ms),
  clearTimeout: timer => { BackgroundTimer.clearTimeout(timer) },
}
const sourceTimeout = () => Object.assign(new Error('音源解析超时'), { kind: 'timeout', scope: 'source' })

const createSourceBudget = (clock: SourceClock, signal?: AbortSignal) => {
  const deadlineAt = clock.now() + SOURCE_ATTEMPT_BUDGET_MS
  const remainingMs = () => {
    if (signal?.aborted) throw new Error('cancel request')
    const remaining = Math.ceil(deadlineAt - clock.now())
    if (remaining <= 0) throw sourceTimeout()
    return remaining
  }
  const withinBudget = async <T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    const remaining = remainingMs()
    const controller = new AbortController()
    let cancel!: () => void
    let timer!: number
    const interrupted = new Promise<never>((_resolve, reject) => {
      const stop = (error: Error) => { reject(error); controller.abort() }
      cancel = () => { stop(new Error('cancel request')) }
      signal?.addEventListener('abort', cancel, { once: true })
      timer = clock.setTimeout(() => { stop(sourceTimeout()) }, remaining)
    })
    let result: T
    try {
      result = await Promise.race([interrupted, run(controller.signal)])
    } catch (error) {
      remainingMs()
      throw error
    } finally {
      clock.clearTimeout(timer)
      signal?.removeEventListener('abort', cancel)
    }
    // The native response can reach JS before an overdue timer callback.
    remainingMs()
    return result
  }
  return { withinBudget, remainingMs }
}

let probeSequence = 0
export const validateAudio = async(url: string, signal?: AbortSignal, headers: Record<string, string> = {}, cacheKey: string | null = null, cacheWrite = true) => {
  if (signal?.aborted) throw new Error('cancel request')
  const id = `audio:${++probeSequence}`
  const cancel = () => { NativeModules.MediaProbe.cancel(id) }
  signal?.addEventListener('abort', cancel, { once: true })
  try { await NativeModules.MediaProbe.validate(id, url, headers, cacheKey, cacheWrite) } finally { signal?.removeEventListener('abort', cancel) }
  if (signal?.aborted) throw new Error('cancel request')
}
export const resolveOrderedSource = async({ musicInfo, quality, signal, cacheWrite, purpose = 'play', isRefresh = false, allowToggleSource = true, onToggleSource, clock = sourceClock }: {
  musicInfo: LX.Music.MusicInfoOnline | LX.Music.MusicInfoLocal
  quality?: LX.Quality
  signal?: AbortSignal
  cacheWrite?: boolean
  purpose?: SourcePurpose
  isRefresh?: boolean
  allowToggleSource?: boolean
  onToggleSource?: (musicInfo?: LX.Music.MusicInfoOnline) => void
  clock?: SourceClock
}): Promise<ResolvedAudio> => {
  const revision = playbackCoordinator.revision()
  const targetQuality = quality ?? settingState.setting['player.playQuality']
  let candidates: LX.Music.MusicInfoOnline[] | null = null
  if (musicInfo.source == 'local') candidates = await getOtherSource(musicInfo)
  const original = musicInfo.source == 'local' ? candidates?.[0] : musicInfo
  assertPlaybackCurrent(signal, revision)
  if (!original) throw new Error('未找到匹配的在线歌曲')
  const availableIds = getAvailableSourceIds()
  const sourceIds = getOrderedSourceIds(settingState.setting, original.source, availableIds)
  if (!sourceIds.length) throw Object.assign(new Error('请选择主音源或启用备用音源'), { kind: 'configuration', scope: 'source' })
  return resolveInOrder(sourceIds, async sourceId => {
    assertPlaybackCurrent(signal, revision)
    const adapter = getSourceAdapter(sourceId)!
    const key = JSON.stringify([adapter.fingerprint, revision, musicInfo.source, musicInfo.id, targetQuality])
    const cacheOptions = (quality: LX.Quality) => {
      if (cacheWrite == null || musicInfo.source == 'local') return {}
      const songId = getAudioCacheSongId(musicInfo)
      return songId ? { cacheKey: buildAudioCacheKey({ platform: musicInfo.source, songId, quality, sourceId }), cacheWrite } : {}
    }
    const cached = !isRefresh && playbackCoordinator.read(key)
    if (cached) return { ...cached, ...cacheOptions(cached.quality ?? cached.availableQuality) }
    const { withinBudget, remainingMs } = createSourceBudget(clock, signal)
    const capabilities = await withinBudget(async requestSignal => adapter.capabilities(requestSignal).catch(error => {
      assertPlaybackCurrent(signal, revision)
      throw Object.assign(error as Error, { kind: 'initialization', scope: 'source' })
    }))
    const attempt = async(song: LX.Music.MusicInfoOnline) => {
      assertPlaybackCurrent(signal, revision)
      const capability = capabilities[song.source]
      if (!capability?.length) throw Object.assign(new Error('音源不支持此平台'), { kind: 'unsupported' })
      const songQualities = song.meta._qualitys
      const supported: LX.Quality[] = songQualities
        ? qualityOrder.slice(Math.max(0, qualityOrder.indexOf(targetQuality)))
        : ['128k']
      const availableQuality = supported.find(item => capability.includes(item) &&
        (item == '128k' || sourceId == 'gdstudio' || songQualities[item]))
      if (!availableQuality) throw new Error('音源不支持目标音质')
      const response = await withinBudget(async requestSignal => adapter.resolve(song, availableQuality, {
        purpose: purpose == 'recovery' ? 'play' : purpose, signal: requestSignal, remainingMs,
      }))
      assertPlaybackCurrent(signal, revision)
      const url = response.url
      if (typeof url != 'string' || !/^https?:\/\//i.test(url)) throw new Error('音源未返回音频地址')
      const options = cacheOptions(response.quality ?? response.requestedQuality)
      await validateAudio(url, signal, response.headers, options.cacheKey, options.cacheWrite)
      assertPlaybackCurrent(signal, revision)
      const resource: ResolvedAudio = { url, headers: response.headers, quality: response.quality, targetQuality, availableQuality: response.requestedQuality, sourceId, validated: true, persistentCache: response.persistentCache }
      playbackCoordinator.commit(key, resource, revision, signal)
      return { ...resource, ...options }
    }
    let lastError: unknown
    const recordCandidateFailure = (error: any) => {
      assertPlaybackCurrent(signal, revision)
      if (!allowToggleSource || error.scope == 'source' || error.kind == 'cancelled') throw error
      remainingMs()
      lastError = error
    }
    try { return await attempt(original) } catch (error) { recordCandidateFailure(error) }
    // Each source attempt is serial within this resolution.
    // eslint-disable-next-line require-atomic-updates
    candidates ??= await withinBudget(async() => getOtherSource(musicInfo).catch(() => []))
    assertPlaybackCurrent(signal, revision)
    for (const candidate of candidates) {
      if (candidate.source == original.source && candidate.id == original.id) continue
      try { onToggleSource?.(candidate); return await attempt(candidate) } catch (error) { recordCandidateFailure(error) }
    }
    throw lastError
  }, signal)
}
