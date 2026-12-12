import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { Cover } from '@/components/ui/Cover'
import Text from '@/components/ui/Text'
import { PlayButton, font, radius, size, space } from '@/components/ui'
import { radioCardCover } from '@/components/ui/cardLayout'
import { LIST_IDS } from '@/config/constant'
import { pause, play } from '@/core/player/player'
import { useI18n } from '@/lang'
import listState from '@/store/list/state'
import { useIsPlay, usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { PRIVATE_FM_TEMP_LIST_ID } from '@/store/privateFm/action'
import { usePrivateFmState } from '@/store/privateFm/hook'
import { useTheme } from '@/store/theme/hook'

interface Props {
  title: string
  radioId: string
  preview?: LX.Music.MusicInfo
  loading?: boolean
  error?: string
  onStart: () => void
  onRetry?: () => void
}

// 电台卡片：左边封面，右边小标题、歌名、歌手。没在播时显示预取的第一首，播放中显示当前这首
export default function RadioCard({ title, radioId, preview, loading, error, onStart, onRetry }: Props) {
  const theme = useTheme()
  const t = useI18n()
  const fm = usePrivateFmState()
  const playing = useIsPlay()
  const playInfo = usePlayInfo()
  const music = usePlayerMusicInfo()
  const active = fm.isPrivateFmActive && fm.radioId == radioId &&
    playInfo.playerListId == LIST_IDS.TEMP && listState.tempListMeta.id == PRIVATE_FM_TEMP_LIST_ID
  const current = active && fm.privateFmList.some(song => song.id == music.id)
    ? { name: music.name, singer: music.singer, cover: music.pic ?? undefined }
    : active && fm.privateFmList[0]
      ? { name: fm.privateFmList[0].name, singer: fm.privateFmList[0].singer, cover: fm.privateFmList[0].meta.picUrl ?? undefined }
      : preview ? { name: preview.name, singer: preview.singer, cover: preview.meta.picUrl ?? undefined } : null
  const press = () => {
    if (active) {
      if (playing) void pause()
      else play()
    } else if (!preview && error && onRetry) onRetry()
    else onStart()
  }
  const status = current ? current.name : error ?? t(loading ? 'recommend_loading' : 'no_item')
  const label = t(active && playing ? 'pause' : 'play') + ' · ' + title
  return <View style={styles.wrap}>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={[title, current?.name, current?.singer].filter(Boolean).join(' · ')}
      onPress={press} style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
      {current?.cover ? <Cover size={radioCardCover} uri={current.cover} />
        : <View style={[styles.icon, { backgroundColor: theme['c-surface-2'] }]}>
          <Icon name="volume-higt" rawSize={size.iconLarge} color={theme['c-accent']} />
        </View>}
      <View style={styles.text}>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{title}</Text>
        <Text numberOfLines={1} size={font.title} style={styles.name}>{status}</Text>
        <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{current?.singer ?? ' '}</Text>
      </View>
      <PlayButton playing={active && playing} size={size.playSmall} accessibilityLabel={label} onPress={press} />
    </TouchableOpacity>
  </View>
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, paddingVertical: space.small },
  card: { flexDirection: 'row', alignItems: 'center', padding: space.medium, borderRadius: radius.card },
  icon: { width: radioCardCover, height: radioCardCover, borderRadius: radius.cover, justifyContent: 'center', alignItems: 'center' },
  text: { flex: 1, marginHorizontal: space.medium, justifyContent: 'center' },
  name: { fontWeight: font.bold, marginVertical: space.tiny },
})
