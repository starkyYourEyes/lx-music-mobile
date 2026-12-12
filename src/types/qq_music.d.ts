declare namespace LX {
  namespace QQMusic {
    type Profile = import('../shared/platform-api/types').QQProfile

    interface AccountStatus {
      isLoggedIn: boolean
      profile: Profile | null
      unavailableReason?: 'credential_undecryptable'
    }

    interface LoginQr {
      key: string
      qrimg: string
    }

    type LoginQrState = 'waiting' | 'scanned' | 'expired' | 'success'

    interface LoginQrCheck extends AccountStatus {
      state: LoginQrState
      message: string
    }

    type GuessLikeApiVersion = 'new' | 'legacy'
    type RadioMode = import('../shared/platform-api/types').QQRadioMode
    type GuessLikeRequest = import('../shared/platform-api/types').QQGuessLikeRequest
    type BrushMode = import('../shared/platform-api/types').QQBrushMode
    type RecommendPlaylist = import('../shared/platform-api/types').QQRecommendPlaylist
    type HomeRecommendation = import('../shared/platform-api/types').QQHomeRecommendation
    type PlaylistDetailInfo = import('../shared/platform-api/types').QQPlaylistDetailInfo

    interface PlaylistDetailParams {
      id: string
      page: number
    }

  }
}
