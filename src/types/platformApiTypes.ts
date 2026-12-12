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

// skipLibCheck 会跳过 .d.ts 中失效的导入，别名可能退化为 any。
type IsAny<T> = 0 extends (1 & T) ? true : false
type Assert<T extends true> = T

// 交换元组的两项来同时检查两个赋值方向，避免联合类型被拆开比较。
type Matches<Alias, Shared> = IsAny<Alias> extends true
  ? false
  : [Alias, Shared] extends [Shared, Alias] ? true : false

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
