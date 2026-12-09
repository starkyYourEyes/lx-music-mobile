import { useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { GradientView, IconButton, PlayButton, font, size, space } from '@/components/ui'
import { Cover } from '@/components/ui/Cover'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { useCoverColor } from '@/utils/useCoverColor'

interface Props {
  title: string
  byline: string
  description?: string
  cover?: string
  coverSize: number
  meta: string
  shuffle: boolean
  onMenu: () => void
  onPlay: () => void
  onShuffle: () => void
  onEdit?: () => void
  onCollect?: () => void
}
export default function Header({ title, byline, description, cover, coverSize, meta, shuffle, onMenu, onPlay, onShuffle, onEdit, onCollect }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const color = useCoverColor(cover)
  const [expanded, setExpanded] = useState(false)
  return <GradientView colors={[color, theme['c-bg']]} style={styles.header}>
    <View style={styles.cover}><Cover uri={cover} size={coverSize} /></View>
    <Text accessibilityRole="header" numberOfLines={2} size={font.largeTitle} style={styles.title}>{title}</Text>
    <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{byline}</Text>
    {!!description && <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} style={styles.description}
      onPress={() => { setExpanded(value => !value) }}>
      <Text numberOfLines={expanded ? undefined : 2} size={font.secondary} color={theme['c-text-sub']}>{description}</Text>
    </TouchableOpacity>}
    <Text size={font.caption} color={theme['c-text-sub']}>{meta}</Text>
    <View style={styles.controls}>
      {onCollect && <IconButton icon="love" accessibilityLabel={t('collect_songlist')} onPress={onCollect} />}
      {onEdit && <IconButton icon="slider" accessibilityLabel={t('phase1_profile_edit')} onPress={onEdit} />}
      <IconButton icon="dots-vertical" accessibilityLabel={t('ui_playlist_more')} onPress={onMenu} />
      <View style={styles.spacer} />
      <IconButton icon="list-random" accessibilityLabel={t('play_list_random')} selected={shuffle} onPress={onShuffle} />
      <PlayButton playing={false} accessibilityLabel={t('play_all')} onPress={onPlay} />
    </View>
  </GradientView>
}

const styles = StyleSheet.create({
  header: { paddingTop: size.header, paddingHorizontal: space.gutter, paddingBottom: space.small, gap: space.small },
  cover: { alignSelf: 'center', marginBottom: space.medium },
  title: { fontWeight: font.bold },
  description: { minHeight: size.touch, justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  spacer: { flex: 1 },
})
