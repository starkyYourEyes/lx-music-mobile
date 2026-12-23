import { LIST_IDS } from '@/config/constant'
import { addListMusics, getListMusics, removeListMusics } from '@/core/list'
import settingState from '@/store/setting/state'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'

export const isFavorite = async(song: LX.Music.MusicInfo) =>
  (await getListMusics(LIST_IDS.LOVE)).some(item => item.source == song.source && item.id == song.id)

/** Puts a song into the liked songs or takes it out. The accounts of the platforms follow the list by themselves. */
export const setFavorite = async(song: LX.Music.MusicInfo, favorite: boolean) => {
  try {
    if (favorite) await addListMusics(LIST_IDS.LOVE, [song], settingState.setting['list.addMusicLocationType'])
    else await removeListMusics(LIST_IDS.LOVE, [song.id])
    toast(global.i18n.t(favorite ? 'ui_favorited' : 'ui_unfavorited'))
  } catch (error) {
    toast(errorText(error))
  }
}
