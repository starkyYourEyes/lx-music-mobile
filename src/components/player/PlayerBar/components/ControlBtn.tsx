import { useEffect, useState } from 'react'
import { StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { IconButton } from '@/components/ui/IconButton'
import { PlayButton } from '@/components/ui/PlayButton'
import { size } from '@/components/ui/tokens'
import { LIST_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { collectMusic, playNext, playPrev, togglePlay, uncollectMusic } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useIsPlay, usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import PlayQueueModal from '../../PlayQueueModal'

function Favorite() {
  const t = useI18n()
  const theme = useTheme()
  const { musicInfo } = usePlayMusicInfo()
  const id = musicInfo && ('progress' in musicInfo ? musicInfo.metadata.musicInfo.id : musicInfo.id)
  const [favorite, setFavorite] = useState<{ id: string, saved: boolean } | null>(null)
  useEffect(() => {
    if (!id) return
    let revision = 0
    const refresh = () => {
      const request = ++revision
      void getListMusics(LIST_IDS.LOVE).then(songs => {
        if (request == revision) setFavorite({ id, saved: songs.some(song => song.id == id) })
      })
    }
    const changed = (ids: string[]) => { if (ids.includes(LIST_IDS.LOVE)) refresh() }
    global.app_event.on('myListMusicUpdate', changed)
    refresh()
    return () => {
      revision++
      global.app_event.off('myListMusicUpdate', changed)
    }
  }, [id])

  const saved = favorite?.id == id && favorite?.saved === true
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: saved }} disabled={!id || favorite?.id != id}
    accessibilityLabel={t(saved ? 'ui_unfavorite_song' : 'ui_favorite_song')}
    style={styles.button} onPress={saved ? uncollectMusic : collectMusic}>
    <Icon name={saved ? 'love-fill' : 'love'} rawSize={size.icon} color={theme[saved ? 'c-accent' : 'c-text']} />
  </TouchableOpacity>
}

export default function Controls({ horizontal }: { horizontal: boolean }) {
  const t = useI18n()
  const playing = useIsPlay()
  const { width, fontScale } = useWindowDimensions()
  const [queue, setQueue] = useState(false)
  return <>
    {/* The song name needs the room on a small screen; the play page has the heart too. */}
    {width / fontScale >= 340 && <Favorite />}
    {horizontal && <IconButton icon="prevMusic" accessibilityLabel={t('play_prev')} onPress={() => { void playPrev() }} />}
    <PlayButton tone="plain" playing={playing} size={size.playSmall} onPress={togglePlay} />
    {horizontal && <IconButton icon="nextMusic" accessibilityLabel={t('play_next')} onPress={() => { void playNext() }} />}
    <IconButton icon="queue" accessibilityLabel={t('ui_play_queue')} onPress={() => { setQueue(true) }} />
    {queue && <PlayQueueModal visible onClose={() => { setQueue(false) }} />}
  </>
}
const styles = StyleSheet.create({
  button: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
})
