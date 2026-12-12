declare namespace LX {
  namespace Netease {
    type Profile = import('../../shared/platform-api/netease/types').NeteaseProfile
    type AccountStatus = import('../../shared/platform-api/netease/types').NeteaseAccountStatus

    interface NeteaseAccountData {
      cookie: string
      status: AccountStatus
      updatedAt: number
    }

    type LoginQr = import('../../shared/platform-api/netease/types').NeteaseLoginQr
    type LoginQrCheck = import('../../shared/platform-api/netease/types').NeteaseLoginQrCheck & { cookie?: string }

    interface PrivateFmTrashParams {
      musicInfo: LX.Music.MusicInfo
      time?: number
    }

    type PlaylistDetailParams = import('../../shared/platform-api/netease/types').NeteasePlaylistDetailParams
    type HomeRecommendationParams = import('../../shared/platform-api/netease/types').NeteaseHomeRecommendationParams
    type PrivateFmModeId = import('../../shared/platform-api/netease/types').NeteasePrivateFmModeId
    type PrivateFmParams = import('../../shared/platform-api/netease/types').NeteasePrivateFmParams
    type Playlist = import('../../shared/platform-api/netease/types').NeteasePlaylist
    type DailySongTag = import('../../shared/platform-api/netease/types').NeteaseDailySongTag
    type DailySongCategory = import('../../shared/platform-api/netease/types').NeteaseDailySongCategory
    type HomeChartSong = import('../../shared/platform-api/netease/types').NeteaseHomeChartSong
    type HomeChart = import('../../shared/platform-api/netease/types').NeteaseHomeChart
    type HomeRecommendation = import('../../shared/platform-api/netease/types').NeteaseHomeRecommendation & { updatedAt: number }
    type PlaylistDetailInfo = import('../../shared/platform-api/netease/types').NeteasePlaylistDetailInfo

    interface ListeningTimeSongStat {
      playCount: number
      id: string
      source: LX.Source
      name: string
      singer: string
      seconds: number
    }

    interface ListeningTimeStats {
      schemaVersion: number
      countStartedAt: number
      totalPlayCount: number
      dailyPlayCount: Record<string, number>
      activeSession: { id: string, identity: string, accepted: boolean } | null
      totalSeconds: number
      daily: Record<string, number>
      songs: Record<string, ListeningTimeSongStat>
      updatedAt: number
    }
  }
}
