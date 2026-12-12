// 这里报 TS2305（找不到导出）说明共享库改了名，src/types/qq_music.d.ts 或 src/types/platform.d.ts 里对应的别名也要一起改。
import type {
  QQProfile,
  QQRadioMode,
  QQGuessLikeRequest,
  QQBrushMode,
  QQRecommendPlaylist,
  QQHomeRecommendation,
  QQPlaylistDetailInfo,
  PlatformPlaylistProvider,
  PlatformPlaylistKind,
  PlatformPlaylistSummary,
} from '@/shared/platform-api/types'

// 用元组同时识别普通 any 和 skipLibCheck 跳过的 .d.ts 导入错误类型。
type IsAny<T> = [0] extends [1 & T] ? true : false
type Assert<T extends true> = T

// 增减可选字段仍可能双向可赋值，用条件类型再比较一次形状。
type SameShape<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false

// 交换元组的两项来同时检查两个赋值方向，避免联合类型被拆开比较。
type Matches<Alias, Shared> = IsAny<Alias> extends true
  ? false
  : [Alias, Shared] extends [Shared, Alias] ? SameShape<Alias, Shared> : false

export type PlatformApiTypeChecks = [
  Assert<Matches<LX.QQMusic.Profile, QQProfile>>,
  Assert<Matches<LX.QQMusic.RadioMode, QQRadioMode>>,
  Assert<Matches<LX.QQMusic.GuessLikeRequest, QQGuessLikeRequest>>,
  Assert<Matches<LX.QQMusic.BrushMode, QQBrushMode>>,
  Assert<Matches<LX.QQMusic.RecommendPlaylist, QQRecommendPlaylist>>,
  Assert<Matches<LX.QQMusic.HomeRecommendation, QQHomeRecommendation>>,
  Assert<Matches<LX.QQMusic.PlaylistDetailInfo, QQPlaylistDetailInfo>>,
  Assert<Matches<LX.PlatformPlaylistProvider, PlatformPlaylistProvider>>,
  Assert<Matches<LX.PlatformPlaylistKind, PlatformPlaylistKind>>,
  Assert<Matches<LX.PlatformPlaylistSummary, PlatformPlaylistSummary>>,
]
