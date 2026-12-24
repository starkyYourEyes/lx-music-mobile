import { isPlayingFavorite, setFavorite } from '@/core/favorite'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { updateMetaData } from '@/plugins/player'
import { state } from '@/plugins/player/playList'
import playerState from '@/store/player/state'

// The heart that the system shows for the playing song, such as on the island and the lock screen of vivo phones.
// The system only looks at it when it gets the song information, so that is sent again after every change.
const sendSongInfo = async() => updateMetaData(playerState.musicInfo, playerState.isPlay, playerState.lastLyric, true)

/** The heart of the system was tapped. It gets the song information again even if this failed, or it would stay wrong. */
export const setPlayingFavorite = async(favorite: boolean) => {
  const { musicInfo } = playerState.playMusicInfo
  if (!musicInfo) return
  // The system shows the tapped heart by itself, so the change of the list does not have to send the information as well.
  state.favorite = favorite
  await setFavorite(getTargetMusicInfo(musicInfo), favorite, { isQuiet: true })
  await sendSongInfo()
}

/** Keeps the heart of the system right when the song is liked in the app or by a sync. */
export const watchPlayingFavorite = () => {
  global.app_event.on('myListMusicUpdate', async() => {
    // Before the first song information there is no heart yet, and sending it would bring up the media controls.
    if (state.favorite != null && await isPlayingFavorite() != state.favorite) void sendSongInfo()
  })
}
