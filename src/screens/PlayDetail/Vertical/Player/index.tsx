import { useEffect, useState, type ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'
import { IconButton, Marquee, font, radius, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import PlayQueueModal from '@/components/player/PlayQueueModal'
import { LIST_IDS, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { collectMusic, uncollectMusic } from '@/core/player/player'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import settingState from '@/store/setting/state'
import { shareMusic } from '@/utils/tools'
import TimeoutExitBtn from '../components/TimeoutExitBtn'
import ControlBtn from './components/ControlBtn'
import PlayInfo from './components/PlayInfo'

function Favorite({ songId }: { songId: string }) {
  const [favorite, setFavorite] = useState<boolean | null>(null)
  const t = useI18n()
  useEffect(() => {
    let active = true
    const update = (ids: string[]) => {
      if (ids.includes(LIST_IDS.LOVE)) {
        void getListMusics(LIST_IDS.LOVE).then(list => {
          if (active) setFavorite(list.some(song => song.id == songId))
        })
      }
    }
    global.app_event.on('myListMusicUpdate', update)
    update([LIST_IDS.LOVE])
    return () => {
      active = false
      global.app_event.off('myListMusicUpdate', update)
    }
  }, [songId])
  return <IconButton icon={favorite ? 'love-fill' : 'love'} disabled={favorite == null} selected={favorite === true}
    accessibilityLabel={t(favorite ? 'player_unfavorite' : 'ui_favorite_song')} onPress={favorite ? uncollectMusic : collectMusic} />
}

interface Props {
  info: LX.Player.MusicInfo
  song: LX.Music.MusicInfo | null
  sourceName: string
  visible: boolean
  artwork?: ReactElement
  onComment?: () => void
}

export default function Player({ info, song, sourceName, visible, artwork, onComment }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const [queue, setQueue] = useState(false)

  return <View nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
    <View style={[styles.row, artwork && styles.withArtwork]}>
      {artwork}
      <View style={styles.text}>
        <Marquee size={font.pageTitle} style={styles.title}>{info.name || t('ui_player_empty')}</Marquee>
        <Text size={font.title} numberOfLines={1} color={theme['c-text-sub']}>{info.singer}</Text>
      </View>
      {song && <Favorite key={song.id} songId={song.id} />}
    </View>
    <PlayInfo key={info.id} visible={visible} />
    <ControlBtn />
    <View style={styles.row}>
      {song && <View style={[styles.badge, { borderColor: theme['c-divider'] }]}>
        <Text size={font.caption}>{info.qualityVerified && info.quality ? info.quality.toUpperCase() : t('player_quality_unknown')}</Text>
      </View>}
      <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']} style={styles.text}>{sourceName}</Text>
      {onComment && <IconButton icon="comment" disabled={!song} accessibilityLabel={t('ui_song_comments')} onPress={onComment} />}
      <TimeoutExitBtn />
      <IconButton icon="share" disabled={!song} accessibilityLabel={t('share_title_music')} onPress={() => {
        if (song) shareMusic(settingState.setting['common.shareType'], settingState.setting['download.fileName'], song)
      }} />
      <IconButton icon="list-order" accessibilityLabel={t('ui_play_queue')} onPress={() => { setQueue(true) }} />
    </View>
    {queue && <PlayQueueModal visible onClose={() => { setQueue(false) }} />}
  </View>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  withArtwork: { gap: space.small },
  text: { flex: 1, minWidth: 0 },
  title: { fontWeight: font.bold },
  badge: { borderWidth: 1, borderRadius: radius.cover, paddingHorizontal: space.tiny, marginRight: space.small },
})
