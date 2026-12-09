import { memo, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Text from './Text'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { Cover } from './Cover'
import { MediaRow } from './MediaRow'
import { font, radius, size, space } from './tokens'

interface Props {
  index?: number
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

export const TrackRow = memo(({ index, cover, artwork, title, subtitle, badges, duration, active, playing, selected, onPress, onLongPress, onMore }: Props) => {
  const theme = useTheme()
  const t = useI18n()
  const leading = artwork ?? (!cover && index != null
    ? <Text numberOfLines={1} style={styles.index} size={font.secondary} color={theme['c-text-sub']}>{index + 1}</Text>
    : <Cover uri={cover} size={size.cover} />)
  const isPlaying = active && playing
  return (
    <MediaRow leading={leading} label={[title, subtitle, duration, isPlaying && t('phase1_queue_current')].filter(Boolean).join(' · ')}
      selected={selected} onPress={onPress} onLongPress={onLongPress ?? onMore} onMore={onMore} moreLabel={t('ui_song_more') + ' · ' + title}>
      <View style={styles.line}>
        {selected != null && <Icon name={selected ? 'checkbox-marked' : 'checkbox-blank-outline'} rawSize={size.iconSmall} color={theme[selected ? 'c-accent' : 'c-text-sub']} />}
        {isPlaying && <Icon name="volume-higt" rawSize={size.iconSmall} color={theme['c-accent']} />}
        <Text style={styles.text} numberOfLines={1} size={font.title} color={theme[active ? 'c-accent' : 'c-text']}>{title}</Text>
      </View>
      <View style={styles.line}>
        {badges?.length ? <View style={styles.badges}>
          {badges.map((badge, i) => <Text key={i} numberOfLines={1} size={font.caption} color={theme['c-text-sub']}
            style={[styles.badge, { backgroundColor: theme['c-surface-2'] }]}>{badge}</Text>)}
        </View> : null}
        <Text style={styles.text} numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{subtitle}</Text>
        {duration ? <Text numberOfLines={1} size={font.caption} color={theme['c-text-sub']}>{duration}</Text> : null}
      </View>
    </MediaRow>
  )
})

const styles = StyleSheet.create({
  index: { width: size.cover, textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.tiny },
  text: { flex: 1, includeFontPadding: false },
  badges: { maxWidth: '48%', flexDirection: 'row', gap: space.tiny, overflow: 'hidden' },
  badge: { flexShrink: 1, borderRadius: radius.cover, paddingHorizontal: space.tiny, includeFontPadding: false },
})
