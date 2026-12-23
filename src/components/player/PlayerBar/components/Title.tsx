import { StyleSheet, View } from 'react-native'
import Text from '@/components/ui/Text'
import { font } from '@/components/ui/tokens'
import { qualityLabel } from '@/components/ui/quality'
import { useI18n } from '@/lang'
import playerState from '@/store/player/state'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'

export default function Title({ music, preview }: { music: LX.Player.MusicInfo, preview: number | null }) {
  const t = useI18n()
  const theme = useTheme()
  const { maxPlayTime, maxPlayTimeStr } = playerState.progress
  const details = preview == null
    ? [music.singer, music.qualityVerified && qualityLabel(music.quality)].filter(Boolean).join(' · ')
    : `${formatPlayTime2(preview * maxPlayTime)} / ${maxPlayTimeStr}`
  return <View style={styles.text}>
    <Text size={15} numberOfLines={1} color={theme[music.id ? 'c-text' : 'c-text-sub']} style={styles.name}>{music.id ? music.name : t('ui_player_empty')}</Text>
    {music.id && details ? <Text size={font.caption} numberOfLines={1} color={theme[preview == null ? 'c-text-sub' : 'c-accent']}>{details}</Text> : null}
  </View>
}

const styles = StyleSheet.create({
  text: { flex: 1, minWidth: 0 },
  name: { fontWeight: font.medium },
})
