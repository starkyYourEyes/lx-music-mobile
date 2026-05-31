const DAILY_SONG_CATEGORY_TAG_KEY_SEPARATOR = ':'
const DAILY_SONG_CATEGORY_PLAYLIST_ID_PREFIX = 'daily_song_category'

const RECOMMEND_HOME_SECTION_IDS = [
  'radarPlaylists',
  'styleSongs',
  'dailySongCategories',
  'similarSongs',
  'recommendPlaylists',
  'charts',
]

const getDailySongCategoryTagKey = (categoryId, tagId) => {
  return `${categoryId}${DAILY_SONG_CATEGORY_TAG_KEY_SEPARATOR}${tagId}`
}

const parseDailySongCategoryTagKey = key => {
  const [categoryId, tagId] = String(key).split(DAILY_SONG_CATEGORY_TAG_KEY_SEPARATOR)
  if (!categoryId || !tagId) return null
  return { categoryId, tagId }
}

const getDailySongCategoryPlaylistId = (categoryId, tagId) => {
  return `${DAILY_SONG_CATEGORY_PLAYLIST_ID_PREFIX}__${categoryId}__${tagId}`
}

const parseDailySongCategoryPlaylistId = id => {
  const [prefix, categoryId, tagId] = String(id).split('__')
  if (prefix != DAILY_SONG_CATEGORY_PLAYLIST_ID_PREFIX || !categoryId || !tagId) return null
  return { categoryId, tagId }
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

const getLocalDateKey = (date = new Date()) => {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

const createDefaultListeningTimeStats = () => ({
  totalSeconds: 0,
  daily: {},
  songs: {},
  updatedAt: Date.now(),
})

const normalizeListeningTimeStats = stats => {
  const nextStats = createDefaultListeningTimeStats()
  if (!stats) return nextStats
  nextStats.totalSeconds = Math.max(0, Math.floor(Number(stats.totalSeconds) || 0))
  nextStats.daily = { ...(stats.daily ?? {}) }
  nextStats.songs = { ...(stats.songs ?? {}) }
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
    }
    songStat.name = song.name
    songStat.singer = song.singer
    songStat.source = song.source
    songStat.seconds += safeSeconds
    stats.songs[songKey] = songStat
  }
  return stats
}

const formatPlayTime = seconds => {
  const time = Math.max(0, Math.floor(Number(seconds) || 0))
  const m = Math.floor(time / 60)
  const s = time % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const sizeFormate = size => {
  const value = Number(size) || 0
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)}GB`
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(2)}MB`
  if (value >= 1024) return `${(value / 1024).toFixed(2)}KB`
  return `${value.toFixed(2)}B`
}

const getSinger = singers => singers?.map(s => s.name).filter(Boolean).join('\u3001') ?? ''

const pushQuality = (qualitys, _qualitys, type, size) => {
  const formattedSize = size ? sizeFormate(size) : null
  qualitys.push({ type, size: formattedSize })
  _qualitys[type] = { size: formattedSize }
}

const createQualityInfo = (song, privilege) => {
  const qualitys = []
  const _qualitys = {}
  if (privilege?.maxBrLevel == 'hires' || song.hr) pushQuality(qualitys, _qualitys, 'flac24bit', song.hr?.size)
  switch (privilege?.maxbr ?? 320000) {
    case 999000:
      pushQuality(qualitys, _qualitys, 'flac', song.sq?.size)
    case 320000:
      pushQuality(qualitys, _qualitys, '320k', song.h?.size)
    case 192000:
    case 128000:
      pushQuality(qualitys, _qualitys, '128k', song.l?.size)
      break
    default:
      pushQuality(qualitys, _qualitys, '128k', song.l?.size)
  }
  return { qualitys: qualitys.reverse(), _qualitys }
}

const normalizeNeteaseSong = (song, privilege, extraMeta = {}) => {
  const { qualitys, _qualitys } = createQualityInfo(song, privilege)
  return {
    id: `wy_${song.id}`,
    name: song.name ?? '',
    singer: getSinger(song.ar ?? song.artists),
    source: 'wy',
    interval: typeof song.dt == 'number' ? formatPlayTime(song.dt / 1000) : null,
    meta: {
      songId: song.id,
      albumName: song.al?.name ?? song.album?.name ?? '',
      albumId: song.al?.id ?? song.album?.id,
      picUrl: song.al?.picUrl ?? song.album?.picUrl ?? song.album?.blurPicUrl ?? song.picUrl ?? '',
      qualitys,
      _qualitys,
      ...extraMeta,
    },
  }
}

module.exports = {
  DAILY_SONG_CATEGORY_TAG_KEY_SEPARATOR,
  DAILY_SONG_CATEGORY_PLAYLIST_ID_PREFIX,
  RECOMMEND_HOME_SECTION_IDS,
  getDailySongCategoryTagKey,
  parseDailySongCategoryTagKey,
  getDailySongCategoryPlaylistId,
  parseDailySongCategoryPlaylistId,
  normalizeRecommendHomeSectionOrder,
  moveRecommendHomeSection,
  createMusicIdentity,
  createRecentPlayList,
  getLocalDateKey,
  createDefaultListeningTimeStats,
  normalizeListeningTimeStats,
  addListeningTime,
  formatPlayTime,
  sizeFormate,
  normalizeNeteaseSong,
}
