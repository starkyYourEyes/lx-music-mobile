import { log } from '@/utils/log'
import { getNeteaseAccountData, saveNeteaseAccountData } from '@/utils/data'
import { formatPlayCount } from '@/utils'
import settingState from '@/store/setting/state'
import { mergeSetCookie, parseCookie, serializeCookie } from '@/shared/platform-api/cookie'
import { createNeteaseLoginQrUrl, parseNeteaseQrCheck, parseNeteaseQrKey } from '@/shared/platform-api/netease/account'
import {
  checkNeteaseLoginQr,
  createNeteaseHomepageBlockPageBatchEntry,
  createNeteaseLoginQrKey,
  createNeteasePcCustomizeBlockPageBatchEntry,
  formatNeteaseClientTime,
  getNeteaseBatch,
  getNeteaseDailyRcmdBlock,
  getNeteaseDailySongCategoryConfig,
  getNeteaseDailySongCategorySongs,
  getNeteaseHomepageBlockPage,
  getNeteaseLoginStatus,
  getNeteasePersonalFm,
  getNeteasePersonalFmByMode,
  getNeteasePersonalizedNewSongs,
  getNeteasePersonalizedPlaylists,
  getNeteasePlaylistSummaryV3,
  getNeteasePlaylistTrackIdsV3,
  getNeteasePlaylistTracksV3,
  getNeteaseRecommendResource,
  getNeteaseRecommendSongs,
  getNeteaseSongDetail,
  getNeteaseToplistDetail,
  getNeteaseUserPlaylistPage,
  likeNeteaseSong,
  logoutNetease,
  NETEASE_HOMEPAGE_BATCH_API as HOMEPAGE_BATCH_API,
  NETEASE_PC_CUSTOMIZE_BATCH_API as PC_CUSTOMIZE_BATCH_API,
  NETEASE_SONG_DETAIL_LIMIT,
  removeNeteasePlaylistTracks,
  saveNeteaseDailySongCategoryTag,
  trashNeteasePersonalFmSong,
} from '@/shared/platform-api/netease/endpoints'
import { assertNeteaseOk, getNeteaseResponseMessage } from '@/shared/platform-api/netease/response'
import { callNetease, neteaseClient } from './client'
import {
  createLoginQrImage,
  DAILY_RECOMMEND_CARD_ID,
  collectDailySongSeedCards,
  getDailySongCategoryPlaylistId,
  getDailySongCategoryTagKey,
  normalizeHomepagePlaylistResource,
  normalizeNeteaseSong,
  mergeNeteasePlaylists,
  applyPlaylistSummary,
  parseDailySongCategoryTagKey,
  PRIVATE_RADAR_PLAYLIST_ID,
  resolveDailySongCategoryTagKeys,
} from './helpers'

type AnyObject = Record<string, any>

const successCode = 200
let accountGeneration = 0
let accountWriteTail: Promise<unknown> = Promise.resolve()
const loginQrGenerations = new Map<string, number>()
export const getNeteaseAccountGeneration = () => accountGeneration
export const cancelLoginQr = () => { accountGeneration++; loginQrGenerations.clear() }
const playlistDetailLimit = 1000
const playlistDetailPageLimit = 30
const HOME_BLOCK_CODES = {
  radarPlaylists: 'PC_CUSTOMIZE_PLAYLIST_SLIDE_PAPE',
  styleSongs: 'HOMEPAGE_BLOCK_STYLE_RCMD',
  similarSongs: 'HOMEPAGE_BLOCK_RED_SIMILAR_SONG',
  legacyRadarPlaylists: 'HOMEPAGE_BLOCK_MGC_PLAYLIST',
  legacyRecommendPlaylists: 'HOMEPAGE_BLOCK_PLAYLIST_RCMD',
}
const fallbackRadarPlaylistIds = ['2829883282', '5320167908', '5362359247', '5327906368', '5300458264']
const specialPlaylistIds = new Set([PRIVATE_RADAR_PLAYLIST_ID, ...fallbackRadarPlaylistIds])
const publicPrivateRadarPlaylistIds = new Set([PRIVATE_RADAR_PLAYLIST_ID])

const asOptionalObject = (value: unknown): AnyObject | null => {
  return typeof value == 'object' && value != null && !Array.isArray(value)
    ? value as AnyObject
    : null
}

const asObject = (value: unknown): AnyObject => {
  return asOptionalObject(value) ?? {}
}

const asObjectArray = (value: unknown): AnyObject[] => {
  return Array.isArray(value)
    ? value.filter((item): item is AnyObject => typeof item == 'object' && item != null)
    : []
}

const normalizeProfile = (profile: any): LX.Netease.Profile | null => {
  if (!profile?.userId) return null
  return {
    userId: Number(profile.userId),
    nickname: profile.nickname ?? '',
    avatarUrl: profile.avatarUrl ?? '',
    backgroundUrl: profile.backgroundUrl,
    signature: profile.signature,
  }
}

const createEmptyAccount = (): LX.Netease.NeteaseAccountData => ({
  cookie: '',
  status: {
    isLoggedIn: false,
    profile: null,
  },
  updatedAt: 0,
})

export const getAccountData = async() => {
  await accountWriteTail
  const account = await getNeteaseAccountData()
  return account ? { ...account, cookie: serializeCookie(parseCookie(account.cookie)) } : createEmptyAccount()
}

export const saveAccountData = async(data: LX.Netease.NeteaseAccountData | null, expected = accountGeneration) => {
  const task = accountWriteTail.then(async() => {
    if (expected != accountGeneration) throw new Error('账号请求已取消')
    const previous = await getNeteaseAccountData()
    if (expected != accountGeneration) throw new Error('账号请求已取消')
    await saveNeteaseAccountData(data)
    if (expected != accountGeneration) {
      await saveNeteaseAccountData(previous)
      throw new Error('账号请求已取消')
    }
  })
  accountWriteTail = task.catch(() => {})
  await task
}

const assertOk = (body: AnyObject, message: string, options?: { requireCode: boolean }) => {
  try {
    assertNeteaseOk(body, message, options)
  } catch (error) {
    throw new Error((error as Error).message)
  }
}

export class TransientLoginStatusError extends Error {
  readonly kind = 'transient'
}

const transientLoginError = (status?: number, body: AnyObject | null = null) => {
  const code = body?.code
  const safeCode = typeof code == 'number' ? code : code === undefined ? 'unknown' : 'invalid'
  log.warn(`Netease login status: status=${status ?? 'unknown'} code=${safeCode} bodyIsObject=${body != null}`)
  return new TransientLoginStatusError(global.i18n.t('netease_login_status_retry'))
}

const savedStatus = ({ cookie, status }: LX.Netease.NeteaseAccountData): LX.Netease.AccountStatus =>
  cookie && status?.isLoggedIn && status.profile ? status : { isLoggedIn: false, profile: null }

export const getSavedAccountStatus = async() => savedStatus(await getAccountData())

export const refreshLoginStatus = async(cookie: string, expected = accountGeneration): Promise<LX.Netease.AccountStatus> => {
  if (!cookie) return { isLoggedIn: false, profile: null }

  const response = await callNetease(async() => getNeteaseLoginStatus(neteaseClient, cookie)).catch(() => { throw transientLoginError() })
  const { status: statusCode } = response
  const object = asOptionalObject(response.body)
  const prototype: unknown = object && Object.getPrototypeOf(object)
  const body = prototype == null || prototype === Object.prototype ? object : null
  if (!body || statusCode < 200 || statusCode >= 300 || (body.code !== undefined && body.code !== successCode)) {
    throw transientLoginError(statusCode, body)
  }
  const rawProfile = body.profile ?? body.data?.profile
  const profile = normalizeProfile(rawProfile)
  if (rawProfile != null && !profile) throw transientLoginError(statusCode, body)
  const nextCookie = mergeSetCookie(cookie, response.setCookie)
  const status = {
    isLoggedIn: !!profile,
    profile,
  }
  await saveAccountData({
    cookie: nextCookie,
    status,
    updatedAt: Date.now(),
  }, expected)
  return status
}

export const getAccountStatus = async(): Promise<LX.Netease.AccountStatus> => {
  const expected = accountGeneration
  const account = await getAccountData()
  if (expected != accountGeneration) throw new Error('账号已改变')
  const saved = savedStatus(account)
  if (!account.cookie || (saved.isLoggedIn && Date.now() - account.updatedAt < 5 * 60 * 1000)) return saved

  return refreshLoginStatus(account.cookie, expected).catch(error => {
    if (expected != accountGeneration) throw error
    return saved
  })
}

export const createLoginQr = async(): Promise<LX.Netease.LoginQr> => {
  cancelLoginQr()
  const expected = accountGeneration
  const response = await callNetease(async() => createNeteaseLoginQrKey(neteaseClient))
  if (expected != accountGeneration) throw new Error('登录已取消')
  const key = parseNeteaseQrKey(response.body)
  if (!key) throw new Error(getNeteaseResponseMessage(response.body, 'Failed to create login QR key'))
  loginQrGenerations.set(String(key), expected)
  const qrurl = createNeteaseLoginQrUrl(key)

  return {
    key,
    qrurl,
    qrimg: createLoginQrImage(qrurl),
  }
}

export const checkLoginQr = async(key: string): Promise<LX.Netease.LoginQrCheck> => {
  const expected = loginQrGenerations.get(key)
  if (expected == null || expected != accountGeneration) throw new Error('登录已取消')
  const response = await callNetease(async() => checkNeteaseLoginQr(neteaseClient, key))
  if (expected != accountGeneration) throw new Error('登录已取消')
  const body = asObject(response.body)
  const { code, message } = parseNeteaseQrCheck(body)
  if (code != 803) {
    return {
      code,
      message,
      isLoggedIn: false,
      profile: null,
    }
  }

  const cookie = mergeSetCookie('', response.setCookie)
  if (!cookie) throw transientLoginError(undefined, body)
  const status = await refreshLoginStatus(cookie, expected)
  if (expected != accountGeneration) throw new Error('登录已取消')
  if (status.isLoggedIn) cancelLoginQr()
  return {
    code,
    message,
    cookie,
    ...status,
  }
}

export const logout = async() => {
  cancelLoginQr()
  const previous = getNeteaseAccountData()
  // Queue clearing synchronously. A login started after logout must commit after this erase.
  const clear = accountWriteTail.then(async() => { await saveNeteaseAccountData(createEmptyAccount()) })
  accountWriteTail = clear.catch(() => {})
  await clear
  const account = await previous
  const cookie = serializeCookie(parseCookie(account?.cookie ?? ''))
  if (cookie) {
    await callNetease(async() => logoutNetease(neteaseClient, cookie)).catch(() => null)
  }
}

export const getUserPlaylists = async(kinds: readonly LX.PlatformPlaylistKind[] = ['created', 'collected']): Promise<LX.PlatformPlaylistSummary[]> => {
  const expected = accountGeneration
  const account = await getAccountData()
  const accountKey = String(account.status.profile?.userId ?? '')
  if (!account.cookie || !accountKey) throw new Error('请先登录网易云音乐')
  const result = new Map<string, LX.PlatformPlaylistSummary>()
  const seen = new Set<string>()
  for (let offset = 0; offset < 100000; offset += 100) {
    const response = await callNetease(async() => getNeteaseUserPlaylistPage(neteaseClient, { uid: accountKey, limit: 100, offset }, account.cookie))
    const body = asObject(response.body)
    if (expected != accountGeneration) throw new Error('账号已改变')
    assertOk(body, '网易云歌单读取失败')
    if (!Array.isArray(body.playlist)) throw new Error('网易云歌单响应无效')
    const before = seen.size
    for (const row of body.playlist) {
      const id = String(row.id ?? '')
      if (!id) throw new Error('网易云歌单缺少标识')
      seen.add(id)
      const kind = String(row.creator?.userId) == accountKey ? 'created' : 'collected'
      if (!kinds.includes(kind)) continue
      const summary: LX.PlatformPlaylistSummary = { provider: 'netease', accountKey, kind, id, sourceListId: id, name: String(row.name ?? ''), coverUrl: String(row.coverImgUrl ?? '') }
      // 我喜欢的音乐：自己创建且 specialType == 5
      if (kind == 'created' && Number(row.specialType) == 5) summary.liked = true
      result.set(`${kind}:${id}`, summary)
    }
    if (!body.more) return [...result.values()]
    if (before == seen.size) throw new Error('网易云歌单分页未完整返回，已保留上次内容')
  }
  throw new Error('网易云歌单分页超过上限')
}

const getCookie = async(required = false) => {
  const account = await getAccountData()
  if (required && !account.cookie) throw new Error('Not logged in')
  return account.cookie
}

const getSongId = (musicInfo: LX.Music.MusicInfo | AnyObject) => {
  const info = musicInfo as AnyObject
  const rawId = info?.meta?.songId ?? info?.songId ?? info?.id
  return String(rawId).replace(/^wy_/, '')
}

const normalizeSongs = (songs: AnyObject[] = [], privileges: AnyObject[] = [], extraMeta?: (song: AnyObject, index: number) => AnyObject) => {
  return songs.map((song, index) => normalizeNeteaseSong(song, privileges[index], extraMeta?.(song, index)) as LX.Music.MusicInfoOnline)
}

const normalizePlaylist = (playlist: AnyObject): LX.Netease.Playlist | null => {
  return normalizeHomepagePlaylistResource(playlist, formatPlayCount) as LX.Netease.Playlist | null
}

const normalizePlaylistList = (playlists: AnyObject[] = []): LX.Netease.Playlist[] => {
  return mergeNeteasePlaylists(playlists
    .map(normalizePlaylist)
    .filter((playlist): playlist is LX.Netease.Playlist => !!playlist)) as LX.Netease.Playlist[]
}

const getHomeBlock = (blocks: AnyObject[], blockCode: string) => {
  return blocks.find(block => block?.blockCode == blockCode) ?? null
}

const getHomeBlockTitle = (blocks: AnyObject[], blockCode: string) => {
  return getHomeBlock(blocks, blockCode)?.uiElement?.subTitle?.title ?? ''
}

const getHomeBlockResources = (blocks: AnyObject[], blockCode: string): AnyObject[] => {
  const block = getHomeBlock(blocks, blockCode)
  return asObjectArray(block?.creatives).flatMap(creative => {
    const resources = asObjectArray(creative.resources)
    return resources.length ? resources : [creative]
  })
}

const parseHomepagePlaylistBlock = (blocks: AnyObject[], blockCode: string, limit: number): LX.Netease.Playlist[] => {
  return (mergeNeteasePlaylists(
    getHomeBlockResources(blocks, blockCode)
      .map(resource => normalizeHomepagePlaylistResource(resource, formatPlayCount) as LX.Netease.Playlist | null)
      .filter((playlist): playlist is LX.Netease.Playlist => !!playlist && !!playlist.name && !!playlist.img),
  ) as LX.Netease.Playlist[]).slice(0, limit)
}

const parseBatchBlocks = (result: AnyObject, apiPath: string, errorMessage: string): AnyObject[] => {
  const body = asObject(result?.[apiPath] ?? result)
  assertOk(body, errorMessage)
  return asObjectArray(body.data?.blocks)
}

const requestBatch = async(query: Record<string, string>, cookie: string) => {
  const response = await callNetease(async() => getNeteaseBatch(neteaseClient, query, cookie))
  return asObject(response.body)
}

const getHomepageBlocks = async(cookie: string, forceRefresh = false, blockCodes?: string[]) => {
  const response = await callNetease(async() => getNeteaseHomepageBlockPage(neteaseClient, { refresh: forceRefresh, blockCodes }, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load homepage blocks')
  return asObjectArray(body.data?.blocks)
}

const getHomepageBatchBlocks = async(cookie: string, forceRefresh = false, blockCodes: string[] = []) => {
  const result = await requestBatch({
    [HOMEPAGE_BATCH_API]: createNeteaseHomepageBlockPageBatchEntry(blockCodes, forceRefresh),
  }, cookie)
  return parseBatchBlocks(result, HOMEPAGE_BATCH_API, 'Failed to load homepage batch blocks')
}

const getPcCustomizeBatchBlocks = async(cookie: string, forceRefresh = false, showType?: string) => {
  const result = await requestBatch({
    [PC_CUSTOMIZE_BATCH_API]: createNeteasePcCustomizeBlockPageBatchEntry(forceRefresh, showType),
  }, cookie)
  return parseBatchBlocks(result, PC_CUSTOMIZE_BATCH_API, 'Failed to load pc customize batch blocks')
}

const getHomeBatchBlocks = async(
  cookie: string,
  forceRefresh = false,
  blockCodes: string[] = [],
  includePcCustomize = false,
) => {
  const query: Record<string, string> = {}
  if (blockCodes.length) query[HOMEPAGE_BATCH_API] = createNeteaseHomepageBlockPageBatchEntry(blockCodes, forceRefresh)
  if (includePcCustomize) query[PC_CUSTOMIZE_BATCH_API] = createNeteasePcCustomizeBlockPageBatchEntry(forceRefresh)
  const result = await requestBatch(query, cookie)
  return {
    homepageBlocks: blockCodes.length
      ? (() => {
          try {
            return parseBatchBlocks(result, HOMEPAGE_BATCH_API, 'Failed to load homepage batch blocks')
          } catch {
            return []
          }
        })()
      : [],
    pcCustomizeBlocks: includePcCustomize
      ? (() => {
          try {
            return parseBatchBlocks(result, PC_CUSTOMIZE_BATCH_API, 'Failed to load pc customize batch blocks')
          } catch {
            return []
          }
        })()
      : [],
  }
}

export const getRecommendSongs = async(): Promise<LX.Music.MusicInfoOnline[]> => {
  const cookie = await getCookie(true)
  const response = await callNetease(async() => getNeteaseRecommendSongs(neteaseClient, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load daily recommendations')
  const songs = asObjectArray(body.data?.dailySongs ?? body.recommend)
  const privileges = asObjectArray(body.data?.privileges ?? body.privileges)
  return normalizeSongs(songs, privileges, song => ({
    recommendTag: song.reason ?? song.recommendReason ?? null,
  }))
}

export const getPrivateFm = async(params: LX.Netease.PrivateFmParams = {}): Promise<LX.Music.MusicInfoOnline[]> => {
  const cookie = await getCookie(true)
  const mode = params.mode ?? 'DEFAULT'
  const response = await callNetease(async() => mode == 'DEFAULT'
    ? getNeteasePersonalFm(neteaseClient, cookie)
    : getNeteasePersonalFmByMode(neteaseClient, { mode, limit: params.limit ?? 3 }, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load private FM')
  return normalizeSongs(asObjectArray(body.data ?? body.songs), asObjectArray(body.privileges))
}

export const getPrivateFmSongs = getPrivateFm

export const getDailySongCategories = async(): Promise<LX.Netease.DailySongCategory[]> => {
  const cookie = await getCookie(true)
  const response = await callNetease(async() => getNeteaseDailySongCategoryConfig(neteaseClient, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load daily song categories')
  const categories = asObjectArray(body.data?.categorys ?? body.data?.categories ?? body.categorys)
  return categories.map(category => {
    const categoryId = String(category.categoryId ?? category.id ?? '')
    const categoryName = category.categoryName ?? category.name ?? ''
    const tags = asObjectArray(category.tagVOList ?? category.tags).map(tag => ({
      categoryId,
      categoryName,
      tagId: String(tag.tagId ?? tag.id ?? ''),
      tagName: tag.tagName ?? tag.name ?? '',
    })).filter((tag: LX.Netease.DailySongTag) => tag.categoryId && tag.tagId)
    return { categoryId, categoryName, tags }
  }).filter((category: LX.Netease.DailySongCategory) => category.categoryId && category.tags.length)
}

const getDailySongCategorySeedMap = async(cookie: string): Promise<Map<string, string>> => {
  const seedMap = new Map<string, string>()
  const response = await callNetease(async() => getNeteaseDailyRcmdBlock(neteaseClient, formatNeteaseClientTime(new Date()), cookie))
  const body = asObject(response.body)
  collectDailySongSeedCards(body.data ?? body, seedMap)
  return seedMap
}

const normalizeDailySongCategorySongBody = (body: AnyObject, message = 'Failed to load daily song category') => {
  assertOk(body, message)
  if (body.data?.demote) throw new Error('Daily song category returned demoted songs')
  const songs = asObjectArray(body.data?.dailySongs ?? body.data?.songs ?? body.songs)
  const privileges = asObjectArray(body.data?.privileges ?? body.privileges)
  return normalizeSongs(songs, privileges, () => ({
    recommendTag: body.data?.title ?? null,
  }))
}

const getSavedDailySongCategorySongs = async(
  tag: Pick<LX.Netease.DailySongTag, 'categoryId' | 'tagId'>,
  cookie: string,
): Promise<LX.Music.MusicInfoOnline[]> => {
  await callNetease(async() => saveNeteaseDailySongCategoryTag(neteaseClient, tag, cookie))
  const response = await callNetease(async() => getNeteaseDailySongCategorySongs(neteaseClient, undefined, cookie))
  const body = asObject(response.body)
  return normalizeDailySongCategorySongBody(body)
}

const getDailySongCategorySongsByTag = async(
  tag: LX.Netease.DailySongTag | Pick<LX.Netease.DailySongTag, 'categoryId' | 'tagId'>,
  cookie: string,
  seedMap?: Map<string, string>,
): Promise<LX.Music.MusicInfoOnline[]> => {
  const songId = seedMap?.get(getDailySongCategoryTagKey(tag.categoryId, tag.tagId)) ?? ''
  if (!songId) return getSavedDailySongCategorySongs(tag, cookie)

  const seed = { categoryId: tag.categoryId, tagId: tag.tagId, songId }
  const response = await callNetease(async() => getNeteaseDailySongCategorySongs(neteaseClient, seed, cookie))
  const body = asObject(response.body)
  if (body.data?.demote) return getSavedDailySongCategorySongs(tag, cookie)
  return normalizeDailySongCategorySongBody(body)
}

export const getDailySongCategorySongs = async(categoryId: string, tagId: string): Promise<LX.Music.MusicInfoOnline[]> => {
  const cookie = await getCookie(true)
  const tag = { categoryId, tagId }
  const seedMap = await getDailySongCategorySeedMap(cookie).catch(() => new Map<string, string>())
  return getDailySongCategorySongsByTag(tag, cookie, seedMap)
}

export const getDailySongCategoryPlaylists = async(): Promise<LX.Netease.Playlist[]> => {
  const cookie = await getCookie(true)
  const categories = await getDailySongCategories()
  const keys: string[] = resolveDailySongCategoryTagKeys(categories, settingState.setting['recommend.dailySongCategoryTagKeys'])
  const tagMap = new Map<string, LX.Netease.DailySongTag>()

  for (const category of categories) {
    for (const tag of category.tags) {
      tagMap.set(getDailySongCategoryTagKey(tag.categoryId, tag.tagId), tag)
    }
  }

  const seedMap = await getDailySongCategorySeedMap(cookie).catch(() => new Map<string, string>())
  const list: LX.Netease.Playlist[] = []
  for (const key of keys) {
    const parsed = parseDailySongCategoryTagKey(key)
    if (!parsed) continue
    const tag = tagMap.get(key)
    if (!tag) continue
    const songs = await getDailySongCategorySongsByTag(tag, cookie, seedMap).catch(() => [])
    if (!songs.length) continue
    list.push({
      id: getDailySongCategoryPlaylistId(parsed.categoryId, parsed.tagId),
      name: `${tag.tagName}日推`,
      img: songs[0]?.meta.picUrl ?? '',
      author: tag.categoryName,
      play_count: '每日更新',
      desc: tag.categoryName,
      source: 'wy',
      total: songs.length ? String(songs.length) : undefined,
    })
  }

  return list
}

const getPlaylistSummary = async(id: string, cookie: string): Promise<LX.Netease.Playlist | null> => {
  const response = await callNetease(async() => getNeteasePlaylistSummaryV3(neteaseClient, id, cookie)).catch(() => null)
  const body = asObject(response?.body)
  const playlist = asOptionalObject(body?.playlist)
  return normalizePlaylistList(playlist ? [playlist] : [])[0] ?? null
}

const hydratePlaylistCovers = async(playlists: LX.Netease.Playlist[], cookie: string): Promise<LX.Netease.Playlist[]> => {
  const details = await Promise.all(playlists.map(async playlist => {
    if (playlist.name && playlist.img) return null
    return getPlaylistSummary(playlist.id, cookie)
  }))
  return playlists.map((playlist, index) => applyPlaylistSummary(playlist, details[index]))
}

const parsePcCustomizePlaylistBlock = async(
  blocks: AnyObject[],
  blockCode: string,
  limit: number,
  cookie: string,
): Promise<LX.Netease.Playlist[]> => {
  const playlists = (mergeNeteasePlaylists(
    getHomeBlockResources(blocks, blockCode)
      .map(resource => normalizeHomepagePlaylistResource(resource, formatPlayCount) as LX.Netease.Playlist | null)
      .filter((playlist): playlist is LX.Netease.Playlist => !!playlist && !!playlist.name),
  ) as LX.Netease.Playlist[]).slice(0, limit)
  return hydratePlaylistCovers(playlists, cookie)
}

const getFallbackRadarPlaylists = async(cookie: string): Promise<LX.Netease.Playlist[]> => {
  const playlists = await Promise.all(fallbackRadarPlaylistIds.map(async id => getPlaylistSummary(id, cookie)))
  return playlists.filter((playlist): playlist is LX.Netease.Playlist => !!playlist)
}

const getHomeRadarPlaylists = async(
  blocks: AnyObject[],
  cookie: string,
  limit: number,
  forceRefresh = false,
): Promise<LX.Netease.Playlist[]> => {
  let radarPlaylists = await parsePcCustomizePlaylistBlock(blocks, HOME_BLOCK_CODES.radarPlaylists, limit, cookie)
  if (!radarPlaylists.length) {
    const pcCustomizeBlocks = await getPcCustomizeBatchBlocks(cookie, forceRefresh, HOME_BLOCK_CODES.radarPlaylists).catch(() => [])
    radarPlaylists = await parsePcCustomizePlaylistBlock(pcCustomizeBlocks, HOME_BLOCK_CODES.radarPlaylists, limit, cookie)
  }
  if (!radarPlaylists.length) {
    const radarBlocks = await getHomepageBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.legacyRadarPlaylists]).catch(() => [])
    radarPlaylists = parseHomepagePlaylistBlock(radarBlocks, HOME_BLOCK_CODES.legacyRadarPlaylists, limit)
  }
  if (!radarPlaylists.length) return getFallbackRadarPlaylists(cookie)
  return radarPlaylists
}

const addHomeSong = (
  songs: LX.Music.MusicInfoOnline[],
  ids: Set<string>,
  song: AnyObject,
  privilege?: AnyObject,
  recommendTag?: string | null,
) => {
  if (!song?.id || !song?.name || ids.has(String(song.id))) return false
  ids.add(String(song.id))
  songs.push(normalizeNeteaseSong(song, privilege, {
    recommendTag: recommendTag ?? null,
  }) as LX.Music.MusicInfoOnline)
  return true
}

const isHomepageSongData = (value: AnyObject) => {
  return !!(
    value?.id != null &&
    value.name &&
    !value.resourceId &&
    !value.resourceType &&
    (Array.isArray(value.ar) || Array.isArray(value.artists)) &&
    (value.al || value.album)
  )
}

const getHomeSongRecommendTag = (value: AnyObject): string | null => {
  const subTitle = value?.uiElement?.subTitle ?? value?.subTitle ?? value?.resourceExtInfo?.uiElement?.subTitle
  if (!subTitle?.title) return null
  return subTitle.titleType == 'songRcmdTag' ? subTitle.title : null
}

const collectHomeSongs = (
  value: unknown,
  songs: LX.Music.MusicInfoOnline[],
  ids: Set<string>,
) => {
  if (!value || typeof value != 'object') return
  if (Array.isArray(value)) {
    for (const item of value) collectHomeSongs(item, songs, ids)
    return
  }

  const data = value as AnyObject
  const recommendTag = getHomeSongRecommendTag(data)
  const embeddedSongs = data.songDatas ?? data.songs ?? data.resourceExtInfo?.songDatas ?? data.resourceExtInfo?.songs
  if (Array.isArray(embeddedSongs) && embeddedSongs.length) {
    const privileges = asObjectArray(data.privileges ?? data.songPrivileges ?? data.resourceExtInfo?.songPrivileges ?? data.resourceExtInfo?.privileges)
    const addedCount = asObjectArray(embeddedSongs).reduce((count: number, song: AnyObject, index: number) => {
      return addHomeSong(songs, ids, song, privileges[index], recommendTag) ? count + 1 : count
    }, 0)
    if (addedCount) return
  }

  const embeddedSong = asOptionalObject(data.songData ?? data.song ?? data.resourceExtInfo?.songData ?? data.resourceExtInfo?.song)
  if (embeddedSong) {
    addHomeSong(
      songs,
      ids,
      embeddedSong,
      asOptionalObject(data.privilege ?? data.resourceExtInfo?.songPrivilege ?? data.resourceExtInfo?.privilege) ?? undefined,
      recommendTag,
    )
    return
  }

  if (isHomepageSongData(data)) {
    addHomeSong(songs, ids, data, asOptionalObject(data.privilege) ?? undefined, recommendTag)
    return
  }

  for (const child of Object.values(data)) collectHomeSongs(child, songs, ids)
}

const parseHomepageSongBlock = (blocks: AnyObject[], blockCode: string, limit: number): LX.Music.MusicInfoOnline[] => {
  const songs: LX.Music.MusicInfoOnline[] = []
  const ids = new Set<string>()
  for (const resource of getHomeBlockResources(blocks, blockCode)) {
    collectHomeSongs(resource, songs, ids)
    if (songs.length >= limit) break
  }
  return songs.slice(0, limit)
}

const getHomeStyleSongs = async(
  blocks: AnyObject[],
  cookie: string,
  limit: number,
  forceRefresh = false,
): Promise<{ title: string, songs: LX.Music.MusicInfoOnline[] }> => {
  let title = getHomeBlockTitle(blocks, HOME_BLOCK_CODES.styleSongs)
  let songs = parseHomepageSongBlock(blocks, HOME_BLOCK_CODES.styleSongs, limit)
  if (!songs.length) {
    const styleSongBlocks = await getHomepageBatchBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.styleSongs]).catch(() => [])
    title ||= getHomeBlockTitle(styleSongBlocks, HOME_BLOCK_CODES.styleSongs)
    songs = parseHomepageSongBlock(styleSongBlocks, HOME_BLOCK_CODES.styleSongs, limit)
  }
  if (!songs.length) {
    const styleSongBlocks = await getHomepageBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.styleSongs]).catch(() => [])
    title ||= getHomeBlockTitle(styleSongBlocks, HOME_BLOCK_CODES.styleSongs)
    songs = parseHomepageSongBlock(styleSongBlocks, HOME_BLOCK_CODES.styleSongs, limit)
  }
  return {
    title: title || '',
    songs,
  }
}

const getHomeSimilarSongs = async(blocks: AnyObject[], cookie: string, limit: number, forceRefresh = false): Promise<LX.Music.MusicInfoOnline[]> => {
  let songs = parseHomepageSongBlock(blocks, HOME_BLOCK_CODES.similarSongs, limit)
  if (!songs.length) {
    const similarBlocks = await getHomepageBatchBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.similarSongs]).catch(() => [])
    songs = parseHomepageSongBlock(similarBlocks, HOME_BLOCK_CODES.similarSongs, limit)
  }
  if (!songs.length) {
    const similarBlocks = await getHomepageBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.similarSongs]).catch(() => [])
    songs = parseHomepageSongBlock(similarBlocks, HOME_BLOCK_CODES.similarSongs, limit)
  }
  if (songs.length) return songs
  if (cookie) {
    const dailySongs = await getRecommendSongs().catch(() => [])
    if (dailySongs.length) return dailySongs.slice(0, limit)
  }
  return getNewSongs(limit).catch(() => [])
}

const replaceSpecialRecommendResult = async(playlists: LX.Netease.Playlist[], cookie: string) => {
  await Promise.all(playlists.map(async playlist => {
    if (!specialPlaylistIds.has(playlist.id)) return
    const detail = await getPlaylistSummary(playlist.id, cookie)
    if (!detail) return
    if (detail.name) playlist.name = detail.name
    if (detail.img) playlist.img = detail.img
  }))
}

const filterPublicRecommendPlaylists = (playlists: LX.Netease.Playlist[]) => {
  return playlists.filter(playlist => !publicPrivateRadarPlaylistIds.has(playlist.id))
}

const getHomeRecommendPlaylists = async(
  blocks: AnyObject[],
  cookie: string,
  limit: number,
  forceRefresh = false,
): Promise<LX.Netease.Playlist[]> => {
  let recommendPlaylists = parseHomepagePlaylistBlock(blocks, HOME_BLOCK_CODES.legacyRecommendPlaylists, limit)
  if (!recommendPlaylists.length) {
    const recommendBlocks = await getHomepageBatchBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.legacyRecommendPlaylists]).catch(() => [])
    recommendPlaylists = parseHomepagePlaylistBlock(recommendBlocks, HOME_BLOCK_CODES.legacyRecommendPlaylists, limit)
  }
  if (!recommendPlaylists.length) {
    const fallbackBlocks = await getHomepageBlocks(cookie, forceRefresh, [HOME_BLOCK_CODES.legacyRecommendPlaylists]).catch(() => [])
    recommendPlaylists = parseHomepagePlaylistBlock(fallbackBlocks, HOME_BLOCK_CODES.legacyRecommendPlaylists, limit)
  }
  if (recommendPlaylists.length) return recommendPlaylists
  return getRecommendPlaylists(limit, true).catch(() => [])
}

export const getRecommendPlaylists = async(limit = 12, removePrivateRecommend = false): Promise<LX.Netease.Playlist[]> => {
  const cookie = await getCookie()
  const personalizedPromise = callNetease(async() => getNeteasePersonalizedPlaylists(neteaseClient, limit, cookie)).catch(() => null)
  if (!cookie) {
    const personalized = asObject((await personalizedPromise)?.body)
    return normalizePlaylistList(asObjectArray(personalized?.result ?? personalized?.playlists)).slice(0, limit)
  }
  const response = await callNetease(async() => getNeteaseRecommendResource(neteaseClient, Date.now(), cookie)).catch(() => null)
  const privateList = asObject(response?.body)
  const personalized = asObject((await personalizedPromise)?.body)
  let privateRecommend = normalizePlaylistList(asObjectArray(privateList?.recommend))
  if (privateRecommend.length) {
    if (removePrivateRecommend) privateRecommend = privateRecommend.slice(1)
    await replaceSpecialRecommendResult(privateRecommend, cookie)
  }

  return (mergeNeteasePlaylists([
    ...privateRecommend,
    ...filterPublicRecommendPlaylists(normalizePlaylistList(asObjectArray(personalized?.result ?? personalized?.playlists))),
  ]) as LX.Netease.Playlist[]).slice(0, limit)
}

export const getNewSongs = async(limit = 12): Promise<LX.Music.MusicInfoOnline[]> => {
  const cookie = await getCookie()
  const response = await callNetease(async() => getNeteasePersonalizedNewSongs(neteaseClient, limit, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load new songs')
  const songs = asObjectArray(body.result).map(item => asOptionalObject(item.song) ?? item)
  return normalizeSongs(songs, [])
}

export const getCharts = async(limit = 8): Promise<LX.Netease.HomeChart[]> => {
  const cookie = await getCookie()
  const response = await callNetease(async() => getNeteaseToplistDetail(neteaseClient, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load charts')
  return asObjectArray(body.list).slice(0, limit).map(item => ({
    id: String(item.id),
    name: item.name ?? '',
    img: item.coverImgUrl ?? '',
    desc: item.description ?? item.updateFrequency ?? null,
    play_count: formatPlayCount(Number(item.playCount ?? 0)),
    updateFrequency: item.updateFrequency ?? '',
    source: 'wy',
    songs: asObjectArray(item.tracks).map(track => ({
      name: track.first ?? '',
      singer: track.second ?? '',
    })),
  }))
}

export const getHomeRecommendation = async(params: LX.Netease.HomeRecommendationParams = {}): Promise<LX.Netease.HomeRecommendation> => {
  const sectionSet = new Set(params.sections ?? ['radarPlaylists', 'styleSongs', 'dailySongCategories', 'similarSongs', 'recommendPlaylists', 'charts'])
  const needRadarPlaylists = sectionSet.has('radarPlaylists')
  const needStyleSongs = sectionSet.has('styleSongs')
  const needDailySongCategories = sectionSet.has('dailySongCategories')
  const needSimilarSongs = sectionSet.has('similarSongs')
  const needRecommendPlaylists = sectionSet.has('recommendPlaylists')
  const needCharts = sectionSet.has('charts')
  const blockCodes: string[] = []
  if (needStyleSongs) blockCodes.push(HOME_BLOCK_CODES.styleSongs)
  if (needSimilarSongs) blockCodes.push(HOME_BLOCK_CODES.similarSongs)
  if (needRecommendPlaylists) blockCodes.push(HOME_BLOCK_CODES.legacyRecommendPlaylists)
  const playlistLimit = Math.max(6, params.playlistLimit ?? 12)
  const songLimit = Math.max(6, params.songLimit ?? 12)
  const cookie = await getCookie()
  const batchResult = blockCodes.length || needRadarPlaylists
    ? await getHomeBatchBlocks(cookie, !!params.forceRefresh, blockCodes, needRadarPlaylists).catch(() => ({ homepageBlocks: [], pcCustomizeBlocks: [] }))
    : { homepageBlocks: [], pcCustomizeBlocks: [] }

  const [radarPlaylists, styleSongSection, dailySongCategoryPlaylists, recommendPlaylists, similarSongs, charts] = await Promise.all([
    needRadarPlaylists
      ? getHomeRadarPlaylists(batchResult.pcCustomizeBlocks, cookie, playlistLimit, !!params.forceRefresh).catch(() => [])
      : Promise.resolve<LX.Netease.Playlist[]>([]),
    needStyleSongs
      ? getHomeStyleSongs(batchResult.homepageBlocks, cookie, songLimit, !!params.forceRefresh)
      : Promise.resolve({ title: '', songs: [] as LX.Music.MusicInfoOnline[] }),
    needDailySongCategories && cookie
      ? getDailySongCategoryPlaylists().catch(() => [])
      : Promise.resolve<LX.Netease.Playlist[]>([]),
    needRecommendPlaylists
      ? getHomeRecommendPlaylists(batchResult.homepageBlocks, cookie, playlistLimit, !!params.forceRefresh).catch(() => [])
      : Promise.resolve<LX.Netease.Playlist[]>([]),
    needSimilarSongs
      ? getHomeSimilarSongs(batchResult.homepageBlocks, cookie, songLimit, !!params.forceRefresh).catch(() => [])
      : Promise.resolve<LX.Music.MusicInfoOnline[]>([]),
    needCharts
      ? getCharts(8).catch(() => [])
      : Promise.resolve<LX.Netease.HomeChart[]>([]),
  ])
  return {
    radarPlaylists,
    styleSongsTitle: styleSongSection.title,
    styleSongs: styleSongSection.songs,
    dailySongCategoryPlaylists,
    similarSongs,
    recommendPlaylists,
    charts,
    updatedAt: Date.now(),
  }
}

const getSongDetailList = async(ids: string[], cookie: string): Promise<{ songs: AnyObject[], privileges: AnyObject[] }> => {
  const songs: AnyObject[] = []
  const privileges: AnyObject[] = []
  for (let index = 0; index < ids.length; index += NETEASE_SONG_DETAIL_LIMIT) {
    const chunkIds = ids.slice(index, index + NETEASE_SONG_DETAIL_LIMIT)
    const response = await callNetease(async() => getNeteaseSongDetail(neteaseClient, chunkIds, cookie))
    const body = asObject(response.body)
    assertOk(body, 'Failed to load song details')
    songs.push(...asObjectArray(body.songs))
    privileges.push(...asObjectArray(body.privileges))
  }
  return { songs, privileges }
}

// trackCount 是要带回的完整歌曲数；trackIds 不受它影响，总是完整的
const requestPlaylistDetail = async(id: string, cookie: string, trackCount: 0 | typeof playlistDetailLimit = playlistDetailLimit) => {
  const response = await callNetease(async() => trackCount == 0
    ? getNeteasePlaylistTrackIdsV3(neteaseClient, id, cookie)
    : getNeteasePlaylistTracksV3(neteaseClient, id, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load playlist detail')
  const playlist = asObject(body.playlist)
  const trackIds: string[] = asObjectArray(playlist.trackIds)
    .map(track => String(track.id))
    .filter(id => /^\d+$/.test(id))
  return { body, playlist, trackIds }
}

// 只要歌单里全部歌曲的数字 ID：n: 0 时 playlist.trackIds 仍一次给全、不带完整歌曲（实测 1760 首 284 KB，n=1000 为 2.5 MB），不再请求歌曲详情
export const getPlaylistTrackIds = async(id: string): Promise<string[]> => (await requestPlaylistDetail(id, await getCookie(), 0)).trackIds

export const getPlaylistDetail = async(id: string, page = 1, pageLimit = playlistDetailPageLimit): Promise<LX.Netease.PlaylistDetailInfo> => {
  page = Math.max(1, Math.floor(Number(page) || 1))
  pageLimit = Math.max(1, Math.min(playlistDetailLimit, Math.floor(Number(pageLimit) || playlistDetailPageLimit)))
  const cookie = await getCookie()
  const { body, playlist, trackIds } = await requestPlaylistDetail(id, cookie)
  const pageIds = trackIds.slice((page - 1) * pageLimit, page * pageLimit)
  const detail: { songs: AnyObject[], privileges: AnyObject[] } = pageIds.length
    ? await getSongDetailList(pageIds, cookie)
    : { songs: asObjectArray(playlist.tracks), privileges: asObjectArray(body.privileges) }
  const normalizedPlaylist = normalizePlaylist(playlist)

  return {
    list: normalizeSongs(detail.songs, detail.privileges),
    source: 'wy',
    desc: playlist.description ?? null,
    total: trackIds.length || playlist.trackCount || detail.songs.length,
    page,
    limit: pageLimit,
    key: null,
    id: String(id),
    info: {
      name: playlist.name,
      img: playlist.coverImgUrl,
      desc: playlist.description,
      author: playlist.creator?.nickname,
      play_count: normalizedPlaylist?.play_count,
    },
    noItemLabel: '',
  }
}

export const getDailyRecommendPlaylistDetail = async(page = 1): Promise<LX.Netease.PlaylistDetailInfo> => {
  const list = await getRecommendSongs()
  const firstSong = list[0]
  return {
    list,
    source: 'wy',
    desc: null,
    total: list.length,
    page,
    limit: list.length,
    key: null,
    id: DAILY_RECOMMEND_CARD_ID,
    info: {
      name: '每日推荐',
      img: firstSong?.meta.picUrl ?? '',
      desc: null,
      author: firstSong?.singer ?? '',
    },
    noItemLabel: '',
  }
}

export const getDailySongCategoryPlaylistDetail = async(categoryId: string, tagId: string, page = 1): Promise<LX.Netease.PlaylistDetailInfo> => {
  const list = await getDailySongCategorySongs(categoryId, tagId)
  const firstSong = list[0]
  return {
    list,
    source: 'wy',
    desc: null,
    total: list.length,
    page,
    limit: list.length,
    key: null,
    id: getDailySongCategoryPlaylistId(categoryId, tagId),
    info: {
      name: '',
      img: firstSong?.meta.picUrl ?? '',
      desc: null,
    },
    noItemLabel: '',
  }
}

export const likeMusic = async(musicInfo: LX.Music.MusicInfo, like = true) => {
  const cookie = await getCookie(true)
  const id = getSongId(musicInfo)
  const response = await callNetease(async() => likeNeteaseSong(neteaseClient, { trackId: id, like }, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to sync like')
  return body
}

// 从歌单移除歌曲（我喜欢的音乐也用这个；radio/like 传 like=false 实测不会移除）
export const removeFromPlaylist = async(pid: string, songIds: string[]): Promise<void> => {
  const cookie = await getCookie(true)
  const response = await callNetease(async() => removeNeteasePlaylistTracks(neteaseClient, { pid, ids: songIds }, cookie))
  assertOk(asObject(response.body), 'Failed to remove songs from playlist', { requireCode: true })
}

export const trashPrivateFmMusic = async(params: LX.Netease.PrivateFmTrashParams | LX.Music.MusicInfo) => {
  const cookie = await getCookie(true)
  const musicInfo = 'musicInfo' in params ? params.musicInfo : params
  const time = 'time' in params ? params.time ?? Date.now() : Date.now()
  const id = getSongId(musicInfo)
  const response = await callNetease(async() => trashNeteasePersonalFmSong(neteaseClient, { songId: id, time }, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to trash private FM song')
  return body
}

const qualityLevelMap: Partial<Record<LX.Quality, string>> = {
  '128k': 'standard',
  '192k': 'higher',
  '320k': 'exhigh',
  flac: 'lossless',
  flac24bit: 'hires',
}

export const getMusicUrl = async({ musicInfo, quality }: LX.Netease.MusicUrlParams): Promise<string> => {
  const cookie = await getCookie()
  const id = getSongId(musicInfo)
  const level = qualityLevelMap[quality] ?? 'standard'
  const response = await callNetease(async() => neteaseClient.weapi('/weapi/song/enhance/player/url/v1', {
    ids: [Number(id)],
    level,
    encodeType: 'flac',
  }, cookie))
  const body = asObject(response.body)
  assertOk(body, 'Failed to load WY music URL')
  return body.data?.[0]?.url ?? ''
}
