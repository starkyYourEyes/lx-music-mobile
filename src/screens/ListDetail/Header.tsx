import { useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { GradientView, IconButton, PlayButton, font, size, space } from '@/components/ui'
import { Cover } from '@/components/ui/Cover'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import type { DetailLayout } from './layout'

interface Props {
  title: string
  byline: string
  description?: string
  cover?: string
  color: string
  layout: DetailLayout
  meta: string
  shuffle: boolean
  onMenu: () => void
  onPlay: () => void
  onShuffle: () => void
  onEdit?: () => void
  onCollect?: () => void
}
export default function Header({ title, byline, description, cover, color, layout, meta, shuffle, onMenu, onPlay, onShuffle, onEdit, onCollect }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const [expanded, setExpanded] = useState(false)
  const artwork = <Cover uri={cover} size={layout.coverSize} />
  const summary = <Text numberOfLines={layout.horizontal || !expanded ? 2 : undefined} size={font.secondary}
    style={layout.horizontal && styles.compactDescription} color={theme['c-text-sub']}>{description}</Text>
  const info = <>
    <Text accessibilityRole="header" numberOfLines={layout.horizontal ? 1 : 2} size={layout.horizontal ? font.pageTitle : font.largeTitle} style={styles.title}>{title}</Text>
    <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{byline}</Text>
    {!!description && (layout.horizontal ? summary : <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} style={styles.description}
      onPress={() => { setExpanded(value => !value) }}>{summary}</TouchableOpacity>)}
    <Text numberOfLines={layout.horizontal ? 1 : undefined} size={font.caption} color={theme['c-text-sub']}>{meta}</Text>
    <View style={styles.controls}>
      {onCollect && <IconButton icon="love" accessibilityLabel={t('collect_songlist')} onPress={onCollect} />}
      {onEdit && <IconButton icon="slider" accessibilityLabel={t('phase1_profile_edit')} onPress={onEdit} />}
      <IconButton icon="dots-vertical" accessibilityLabel={t('ui_playlist_more')} onPress={onMenu} />
      <View style={styles.spacer} />
      <IconButton icon="list-random" accessibilityLabel={t('play_list_random')} selected={shuffle} onPress={onShuffle} />
      <PlayButton playing={false} accessibilityLabel={t('play_all')} onPress={onPlay} />
    </View>
  </>
  return <GradientView colors={[color, theme['c-bg']]} style={layout.horizontal
    ? [styles.horizontalHeader, { maxHeight: layout.maxHeaderHeight }] : styles.header}>
    {layout.horizontal ? artwork : <View style={styles.cover}>{artwork}</View>}
    {layout.horizontal ? <View style={styles.horizontalInfo}>{info}</View> : info}
  </GradientView>
}

const styles = StyleSheet.create({
  header: { paddingTop: size.header, paddingHorizontal: space.gutter, paddingBottom: space.small, gap: space.small },
  // The back button occupies the left gutter alongside the artwork.
  horizontalHeader: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.header, paddingRight: space.gutter, paddingVertical: space.small, gap: space.gutter },
  horizontalInfo: { flex: 1, gap: space.tiny },
  compactDescription: { flexShrink: 1 },
  cover: { alignSelf: 'center', marginBottom: space.medium },
  title: { fontWeight: font.bold },
  description: { minHeight: size.touch, justifyContent: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center' },
  spacer: { flex: 1 },
})
