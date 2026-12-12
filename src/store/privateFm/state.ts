export interface InitState {
  isPrivateFmActive: boolean
  // 正在播的是哪一路电台：网易云私人 FM 是 netease:fm，平台电台是 `${provider}:${模块}`，没在播时为 null
  radioId: string | null
  privateFmMode: LX.Netease.PrivateFmModeId
  privateFmList: LX.Music.MusicInfoOnline[]
  preview: {
    mode: LX.Netease.PrivateFmModeId
    accountGeneration: number
    songs: LX.Music.MusicInfoOnline[]
  } | null
  isLoadingPrivateFm: boolean
}

const state: InitState = {
  isPrivateFmActive: false,
  radioId: null,
  privateFmMode: 'DEFAULT',
  privateFmList: [],
  preview: null,
  isLoadingPrivateFm: false,
}

export default state
