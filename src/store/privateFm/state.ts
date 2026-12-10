export interface InitState {
  isPrivateFmActive: boolean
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
  privateFmMode: 'DEFAULT',
  privateFmList: [],
  preview: null,
  isLoadingPrivateFm: false,
}

export default state
