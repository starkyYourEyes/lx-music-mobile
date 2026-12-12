// 由 lx-platform-api 同步生成，请勿手改。到 lx-platform-api 仓库修改后运行 npm run sync。
export type Quality = '128k' | '320k' | 'flac' | 'flac24bit' | '192k' | 'ape' | 'wav'

export type MusicQualityType = { // {"type": "128k", size: "3.56M"}
  type: Quality
  size: string | null
}

interface MusicQualityTypeKg { // {"type": "128k", size: "3.56M"}
  type: Quality
  size: string | null
  hash: string
}

export type MusicQualityTypeMap = Partial<Record<Quality, {
  size: string | null
}>>

type MusicQualityTypeKgMap = Partial<Record<Quality, {
  size: string | null
  hash: string
}>>

interface MusicInfoMetaBase {
  songId: string | number // 歌曲ID，mg源为copyrightId，local为文件路径
  albumName: string // 歌曲专辑名称
  picUrl?: string | null // 歌曲图片链接
  toggleMusicInfo?: MusicInfoOnline | null
  recommendTag?: string | null
}

interface MusicInfoMetaOnline extends MusicInfoMetaBase {
  qualitys: MusicQualityType[]
  _qualitys: MusicQualityTypeMap
  albumId?: string | number // 歌曲专辑ID
}

interface MusicInfoBase<S> {
  id: string
  name: string // 歌曲名
  singer: string // 艺术家名
  source: S // 源
  interval: string | null // 格式化后的歌曲时长，例：03:55
  meta: MusicInfoMetaBase
}

interface MusicInfoOnlineCommon extends MusicInfoBase<'kw' | 'wy'> {
  meta: MusicInfoMetaOnline
}

interface MusicInfoMetaKg extends MusicInfoMetaOnline {
  qualitys: MusicQualityTypeKg[]
  _qualitys: MusicQualityTypeKgMap
  hash: string // 歌曲hash
}

interface MusicInfoKg extends MusicInfoBase<'kg'> {
  meta: MusicInfoMetaKg
}

interface MusicInfoMetaTx extends MusicInfoMetaOnline {
  songType?: number
  strMediaMid: string // 歌曲strMediaMid
  id?: number // 歌曲songId
  albumMid?: string // 歌曲albumMid
}

export interface MusicInfoTx extends MusicInfoBase<'tx'> {
  meta: MusicInfoMetaTx
}

interface MusicInfoMetaMg extends MusicInfoMetaOnline {
  copyrightId: string // 歌曲copyrightId
  lrcUrl?: string // 歌曲lrcUrl
  mrcUrl?: string // 歌曲mrcUrl
  trcUrl?: string // 歌曲trcUrl
}

interface MusicInfoMg extends MusicInfoBase<'mg'> {
  meta: MusicInfoMetaMg
}

type MusicInfoOnline = MusicInfoOnlineCommon | MusicInfoKg | MusicInfoTx | MusicInfoMg

export type PlatformPlaylistProvider = 'netease' | 'qq_music' | 'kugou'
export type PlatformPlaylistKind = 'created' | 'collected'
export interface PlatformPlaylistSummary {
  provider: PlatformPlaylistProvider
  kind: PlatformPlaylistKind
  id: string
  sourceListId: string
  name: string
  coverUrl: string
  accountKey: string
  liked?: boolean
}

export interface QQProfile {
  uin: string
  nickname: string
}

type QQGuessLikeApiVersion = 'new' | 'legacy'
export type QQRadioMode = 'guessLike' | 'brush'

export interface QQGuessLikeRequest {
  continuation?: boolean
  apiVersion?: QQGuessLikeApiVersion
  radioMode?: QQRadioMode
}

export interface QQBrushMode {
  id: '99'
  title: string
  description: string
}

export interface QQRecommendPlaylist {
  id: string
  source: 'tx'
  name: string
  img: string
  description: string
  author: string
  playCount: string
}

export interface QQHomeRecommendation {
  title: string
  brushMode: QQBrushMode | null
  featuredPlaylists: QQRecommendPlaylist[]
  privatePlaylists: QQRecommendPlaylist[]
  relatedSongTitle: string
  relatedSongGroups: MusicInfoTx[][]
  guidePlaylists: QQRecommendPlaylist[]
}

export interface QQPlaylistDetailInfo {
  list: MusicInfoTx[]
  source: 'tx'
  desc: string | null
  total: number
  page: number
  limit: number
  key: string | null
  id: string
  info: {
    name?: string
    img?: string
    desc?: string | null
    author?: string
    play_count?: string
  }
  noItemLabel: string
}
