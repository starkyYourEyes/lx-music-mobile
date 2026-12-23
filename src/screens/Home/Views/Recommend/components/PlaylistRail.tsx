import { StyleSheet, View } from 'react-native'
import { CoverCard, PlayButton, PlaylistRow, size, space } from '@/components/ui'
import { useI18n } from '@/lang'
import { useIsPlay, usePlayInfo } from '@/store/player/hook'
import listState from '@/store/list/state'
import { LIST_IDS } from '@/config/constant'
import { pause, play } from '@/core/player/player'
import { playSonglist } from '@/core/init/deeplink/playSonglist'
import { NETEASE_PRIVATE_RADAR_PLAYLIST_ID } from '@/shared/platform-api/netease/playlist'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'
import type { RecentPlaylist } from '@/store/recommend/recentPlaylists'

interface Props {
  item: RecentPlaylist
  full: boolean
  onOpen: (item: RecentPlaylist) => void
}

export default function PlaylistItem({ item, full, onOpen }: Props) {
  const t = useI18n()
  const playing = useIsPlay()
  const info = usePlayInfo()
  const current = info.playerListId == LIST_IDS.TEMP && listState.tempListMeta.id == item.source + '__' + item.id
  const radar = !item.platformDetail && item.source == 'wy' && item.id == NETEASE_PRIVATE_RADAR_PLAYLIST_ID
  const subtitle = item.author.length ? item.author : item.play_count ?? ''
  const open = () => { onOpen(item) }
  const toggle = () => {
    if (!current) void playSonglist(item.source, item.id, 1, item).catch(error => { toast(errorText(error)) })
    else if (playing) void pause()
    else play()
  }
  const control = radar && <PlayButton playing={current && playing} size={size.playSmall}
    accessibilityLabel={t(current && playing ? 'pause' : 'play') + ' · ' + item.name} onPress={toggle} />
  return full
    ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}>
        <PlaylistRow title={item.name} cover={item.img} subtitle={subtitle}
          onPress={open} onLongPress={open} /></View>{control}</View>
    : <View>
        <CoverCard title={item.name} uri={item.img} subtitle={subtitle} shape="square" size={size.shelfCard} reserveSubtitle={false} onPress={open} />
        {control && <View pointerEvents="box-none" style={styles.coverControl}>{control}</View>}
      </View>
}

const styles = StyleSheet.create({
  coverControl: {
    position: 'absolute',
    top: 0,
    right: space.tiny,
    height: size.shelfCard,
    justifyContent: 'flex-end',
    paddingBottom: space.tiny,
  },
})
