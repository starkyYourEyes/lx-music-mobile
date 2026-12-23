import { memo, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Badge } from './Badge'
import { Cover } from './Cover'
import { MediaRow } from './MediaRow'
import { font, radius, size, space } from './tokens'

interface Props {
  /** The place in a chart. */
  rank?: number
  cover?: string
  artwork?: ReactNode
  title: string
  subtitle: string
  badges?: string[]
  duration?: string
  selected?: boolean
  active: boolean
  playing: boolean
  onPress: () => void
  onLongPress?: () => void
  onMore: () => void
}

/** Marks the current song on its cover: bars while it plays, the play sign while it is paused. */
export const PlayingMark = ({ playing }: { playing: boolean }) => (
  <View style={styles.mark}><Icon name={playing ? 'playing' : 'play'} rawSize={size.icon} color="#FFFFFF" /></View>
)

export const TrackRow = memo(({ rank, cover, artwork, title, subtitle, badges, duration, active, playing, selected, onPress, onLongPress, onMore }: Props) => {
  const theme = useTheme()
  const t = useI18n()
  const isPlaying = active && playing
  const leading = <>
    {selected != null
      ? <Icon style={styles.check} name={selected ? 'checkbox-marked' : 'checkbox-blank-outline'} rawSize={size.icon} color={theme[selected ? 'c-accent' : 'c-text-sub']} />
      : rank != null && <Text numberOfLines={1} style={styles.rank} size={font.secondary} color={theme[rank <= 3 ? 'c-accent' : 'c-text-sub']}>{rank}</Text>}
    <View>{artwork ?? <Cover uri={cover} size={size.cover} />}{active && <PlayingMark playing={isPlaying} />}</View>
  </>
  return (
    <MediaRow leading={leading} label={[title, subtitle, duration, isPlaying && t('phase1_queue_current')].filter(Boolean).join(' · ')}
      selected={selected} active={active} onPress={onPress} onLongPress={onLongPress ?? onMore}
      onMore={selected == null ? onMore : undefined} moreLabel={t('ui_song_more') + ' · ' + title}>
      <Text style={active && styles.active} numberOfLines={1} size={font.title} color={theme[active ? 'c-accent' : 'c-text']}>{title}</Text>
      <View style={styles.line}>
        {badges?.map(badge => <Badge key={badge} label={badge} />)}
        <Text style={styles.text} numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{subtitle}</Text>
        {duration ? <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{duration}</Text> : null}
      </View>
    </MediaRow>
  )
})

const styles = StyleSheet.create({
  rank: { minWidth: 26, marginLeft: -space.tiny, marginRight: space.small, textAlign: 'center', fontWeight: font.medium },
  check: { marginRight: space.medium },
  mark: { ...StyleSheet.absoluteFillObject, borderRadius: radius.cover, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  active: { fontWeight: font.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.tiny, marginTop: 2 },
  text: { flex: 1, includeFontPadding: false },
})
