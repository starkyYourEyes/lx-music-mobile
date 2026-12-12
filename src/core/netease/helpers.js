const qrcode = require('qrcode-generator')

const DAILY_RECOMMEND_CARD_ID = 'wy_daily_recommend'
const PRIVATE_FM_CARD_ID = 'wy_private_fm_card'
// 仅供 buildRecommendSpecialCards 使用。此文件要能由 Node 直接 require，不能加载 TypeScript 副本。
const PRIVATE_RADAR_PLAYLIST_ID = '3136952023'

const RECOMMEND_HOME_SECTION_IDS = [
  'radarPlaylists',
  'styleSongs',
  'dailySongCategories',
  'similarSongs',
  'recommendPlaylists',
  'charts',
]

const getDailySongCategoryTagKey = (categoryId, tagId) => `${categoryId}:${tagId}`

const getDailySongCategoryTagKeySet = categories => {
  const keys = new Set()
  if (!Array.isArray(categories)) return keys
  for (const category of categories) {
    if (!Array.isArray(category?.tags)) continue
    for (const tag of category.tags) {
      if (!tag?.categoryId || !tag?.tagId) continue
      keys.add(getDailySongCategoryTagKey(tag.categoryId, tag.tagId))
    }
  }
  return keys
}

const getDefaultDailySongCategoryTagKeys = (categories, defaultLimit = 6) => {
  const limit = Math.max(0, Math.floor(Number(defaultLimit) || 0))
  return (Array.isArray(categories?.[0]?.tags) ? categories[0].tags : [])
    .filter(tag => tag?.categoryId && tag?.tagId)
    .slice(0, limit)
    .map(tag => getDailySongCategoryTagKey(tag.categoryId, tag.tagId))
}

const resolveDailySongCategoryTagKeys = (categories, rawKeys, defaultLimit = 6) => {
  const validKeys = getDailySongCategoryTagKeySet(categories)
  if (!validKeys.size) return []

  if (rawKeys == null) {
    return getDefaultDailySongCategoryTagKeys(categories, defaultLimit).filter(key => validKeys.has(key))
  }
  if (!Array.isArray(rawKeys)) return []

  const seen = new Set()
  const keys = []
  for (const key of rawKeys) {
    if (!validKeys.has(key) || seen.has(key)) continue
    seen.add(key)
    keys.push(key)
  }
  return keys
}

const normalizeRecommendHomeSectionOrder = rawOrder => {
  const seen = new Set()
  const order = []
  if (Array.isArray(rawOrder)) {
    for (const item of rawOrder) {
      if (!RECOMMEND_HOME_SECTION_IDS.includes(item) || seen.has(item)) continue
      seen.add(item)
      order.push(item)
    }
  }
  for (const item of RECOMMEND_HOME_SECTION_IDS) {
    if (seen.has(item)) continue
    order.push(item)
  }
  return order
}

const moveRecommendHomeSection = (rawOrder, section, direction) => {
  const order = normalizeRecommendHomeSectionOrder(rawOrder)
  const index = order.indexOf(section)
  const targetIndex = index + direction
  if (index < 0 || targetIndex < 0 || targetIndex >= order.length) return order
  const target = order[targetIndex]
  order[targetIndex] = order[index]
  order[index] = target
  return order
}

const createMusicIdentity = musicInfo => `${musicInfo.source}:${musicInfo.id}`

const createRecentPlayList = (list, musicInfo, limit = 520) => {
  const safeList = Array.isArray(list) ? list : []
  const safeLimit = Math.max(1, Math.floor(Number(limit) || 520))
  const targetIdentity = createMusicIdentity(musicInfo)
  return [
    musicInfo,
    ...safeList.filter(item => createMusicIdentity(item) != targetIdentity),
  ].slice(0, safeLimit)
}

const normalizeRecentPlayList = (list, limit = 520) => {
  if (!Array.isArray(list)) return []
  const safeLimit = Math.max(1, Math.floor(Number(limit) || 520))
  const identities = new Set()
  const result = []
  for (const musicInfo of list) {
    if (!musicInfo || typeof musicInfo != 'object' || typeof musicInfo.id != 'string' || !musicInfo.id ||
      typeof musicInfo.source != 'string' || !musicInfo.source || typeof musicInfo.name != 'string' ||
      typeof musicInfo.singer != 'string' || !musicInfo.meta || typeof musicInfo.meta != 'object') continue
    const identity = createMusicIdentity(musicInfo)
    if (identities.has(identity)) continue
    identities.add(identity)
    result.push(musicInfo)
    if (result.length >= safeLimit) break
  }
  return result
}

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

const createDefaultListeningTimeStats = () => ({
  schemaVersion: 2,
  countStartedAt: Date.now(),
  totalPlayCount: 0,
  dailyPlayCount: {},
  activeSession: null,
  totalSeconds: 0,
  daily: {},
  songs: {},
  updatedAt: Date.now(),
})

const normalizeListeningTimeStats = stats => {
  const nextStats = createDefaultListeningTimeStats()
  if (!stats || typeof stats != 'object') return nextStats
  nextStats.countStartedAt = Number(stats.countStartedAt) || Date.now()
  nextStats.totalPlayCount = Math.max(0, Math.floor(Number(stats.totalPlayCount) || 0))
  if (stats.dailyPlayCount && typeof stats.dailyPlayCount == 'object') {
    for (const [day, count] of Object.entries(stats.dailyPlayCount)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) nextStats.dailyPlayCount[day] = Math.max(0, Math.floor(Number(count) || 0))
    }
  }
  if (typeof stats.activeSession?.id == 'string' && typeof stats.activeSession?.identity == 'string') nextStats.activeSession = { ...stats.activeSession, accepted: !!stats.activeSession.accepted }
  nextStats.totalSeconds = Math.max(0, Math.floor(Number(stats.totalSeconds) || 0))
  if (stats.daily && typeof stats.daily == 'object' && !Array.isArray(stats.daily)) {
    for (const [date, seconds] of Object.entries(stats.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
      const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0))
      if (safeSeconds) nextStats.daily[date] = safeSeconds
    }
  }
  if (stats.songs && typeof stats.songs == 'object' && !Array.isArray(stats.songs)) {
    for (const song of Object.values(stats.songs)) {
      if (!song || typeof song != 'object' || typeof song.id != 'string' || !song.id) continue
      const seconds = Math.max(0, Math.floor(Number(song.seconds) || 0))
      const playCount = Math.max(0, Math.floor(Number(song.playCount) || 0))
      if (!seconds && !playCount) continue
      const source = typeof song.source == 'string' ? song.source : 'unknown'
      nextStats.songs[`${source}:${song.id}`] = {
        id: song.id,
        source,
        name: typeof song.name == 'string' ? song.name : '',
        singer: typeof song.singer == 'string' ? song.singer : '',
        seconds,
        playCount,
      }
    }
  }
  nextStats.updatedAt = Number(stats.updatedAt) || Date.now()
  return nextStats
}

const addListeningTime = (stats, seconds, song, date = new Date()) => {
  const safeSeconds = Math.max(0, Math.floor(Number(seconds) || 0))
  if (!safeSeconds) return stats
  const dayKey = getLocalDateKey(date)
  stats.totalSeconds += safeSeconds
  stats.daily[dayKey] = (stats.daily[dayKey] ?? 0) + safeSeconds
  stats.updatedAt = Date.now()
  if (song?.id) {
    const songKey = `${song.source ?? 'unknown'}:${song.id}`
    const songStat = stats.songs[songKey] ?? {
      id: song.id,
      name: song.name,
      singer: song.singer,
      source: song.source,
      seconds: 0,
      playCount: 0,
    }
    songStat.name = song.name
    songStat.singer = song.singer
    songStat.source = song.source
    songStat.seconds += safeSeconds
    stats.songs[songKey] = songStat
  }
  return stats
}

const beginListeningSession = (stats, song, restore = false, id = `${Date.now()}:${Math.random()}`) => {
  const target = song && ('progress' in song ? song.metadata.musicInfo : song)
  const identity = target ? `${target.source}:${target.id}` : ''
  if (restore && stats.activeSession?.identity == identity) return stats.activeSession
  stats.activeSession = identity ? { id, identity, accepted: false } : null
  return stats.activeSession
}

const acceptListeningSession = (stats, song, sessionId, date = new Date()) => {
  const target = song && ('progress' in song ? song.metadata.musicInfo : song)
  const session = stats.activeSession
  if (!target || !session || session.id != sessionId || session.accepted || session.identity != `${target.source}:${target.id}`) return false
  session.accepted = true
  stats.totalPlayCount++
  const day = getLocalDateKey(date)
  stats.dailyPlayCount[day] = (stats.dailyPlayCount[day] ?? 0) + 1
  const entry = stats.songs[session.identity] ?? { id: target.id, source: target.source, name: target.name, singer: target.singer, seconds: 0, playCount: 0 }
  entry.playCount = (entry.playCount ?? 0) + 1
  stats.songs[session.identity] = entry
  stats.updatedAt = date.getTime()
  return true
}

const createQr = (value, errorCorrectionLevel = 'M') => {
  const qr = qrcode(0, errorCorrectionLevel)
  qr.addData(String(value))
  qr.make()
  return qr
}

const createLoginQrImage = (value, rawOptions) => {
  const options = rawOptions ?? {}
  const cellSize = Math.max(1, Math.floor(Number(options.cellSize) || 6))
  const margin = Math.max(0, Math.floor(Number(options.margin) || 4))
  return createQr(value, options.errorCorrectionLevel).createDataURL(cellSize, margin)
}

const createLoginQrRenderSpec = (value, rawOptions) => {
  if (!value) {
    return {
      modules: [],
      moduleCount: 0,
      margin: 4,
      size: 0,
      cellSize: 0,
      renderSize: 0,
    }
  }

  const options = rawOptions ?? {}
  const margin = Math.max(0, Math.floor(Number(options.margin) || 4))
  const maxSize = Math.max(1, Math.floor(Number(options.maxSize) || 220))
  const qr = createQr(value, options.errorCorrectionLevel)
  const moduleCount = qr.getModuleCount()
  const size = moduleCount + margin * 2
  const cellSize = Math.max(1, Math.floor(maxSize / size))
  const renderSize = size * cellSize
  const modules = Array.from({ length: size }, (_, row) => {
    return Array.from({ length: size }, (_, col) => {
      const qrRow = row - margin
      const qrCol = col - margin
      return qrRow >= 0 && qrRow < moduleCount && qrCol >= 0 && qrCol < moduleCount
        ? qr.isDark(qrRow, qrCol)
        : false
    })
  })

  return {
    modules,
    moduleCount,
    margin,
    size,
    cellSize,
    renderSize,
  }
}

const buildRecommendSpecialCards = ({
  dailySongs = [],
  privateFmSongs = [],
  recommendPlaylists = [],
} = {}) => {
  const result = []
  const dailySong = dailySongs[0]
  if (dailySong) {
    result.push({
      id: DAILY_RECOMMEND_CARD_ID,
      source: 'wy',
      play_count: '',
      author: dailySong.singer ?? '',
      name: '每日推荐',
      time: '',
      img: dailySong.meta?.picUrl ?? '',
      desc: `从《${dailySong.name ?? ''}》开始`,
      total: String(dailySongs.length),
      isDailyRecommend: true,
    })
  }

  const privateFmSong = privateFmSongs[0]
  if (privateFmSong) {
    result.push({
      id: PRIVATE_FM_CARD_ID,
      source: 'wy',
      play_count: '',
      author: privateFmSong.singer ?? '',
      name: `从《${privateFmSong.name ?? ''}》开始漫游`,
      time: '',
      img: privateFmSong.meta?.picUrl ?? '',
      desc: privateFmSong.singer || '私人 FM',
      total: '',
      isPrivateFm: true,
    })
  }

  const privateRadar = recommendPlaylists.find(playlist => playlist?.id == PRIVATE_RADAR_PLAYLIST_ID)
  if (privateRadar) result.push({ ...privateRadar, isPrivateRadar: true })

  return result
}

module.exports = {
  DAILY_RECOMMEND_CARD_ID,
  PRIVATE_FM_CARD_ID,
  RECOMMEND_HOME_SECTION_IDS,
  resolveDailySongCategoryTagKeys,
  normalizeRecommendHomeSectionOrder,
  moveRecommendHomeSection,
  createMusicIdentity,
  createRecentPlayList,
  normalizeRecentPlayList,
  getLocalDateKey,
  beginListeningSession,
  acceptListeningSession,
  createDefaultListeningTimeStats,
  normalizeListeningTimeStats,
  addListeningTime,
  createLoginQrImage,
  createLoginQrRenderSpec,
  buildRecommendSpecialCards,
}
