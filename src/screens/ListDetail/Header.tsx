import { useState } from 'react'
import { Animated, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Backdrop, IconButton, PillButton, RecordSleeve, font, size, space } from '@/components/ui'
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
  /** Height of the status bar and the page bar above the content. */
  top: number
  scrollY: Animated.Value
  meta: string
  /** This list is what the player has on. */
  current: boolean
  playing: boolean
  /** There is nothing to play. */
  empty: boolean
  collected: boolean
  onPlay: () => void
  onShuffle: () => void
  onEdit?: () => void
  onCollect?: () => void
}

export default function Header({ title, byline, description, cover, color, layout, top, scrollY, meta, current, playing, empty, collected, onPlay, onShuffle, onEdit, onCollect }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const [expanded, setExpanded] = useState(false)
  const { horizontal, coverSize } = layout
  // This moves under the page bar, and is gone before it reaches the buttons and the clock there.
  // It fades as one picture, otherwise the record would shine through its sleeve.
  const opacity = scrollY.interpolate({ inputRange: [coverSize * 0.25, coverSize * 0.7], outputRange: [1, 0], extrapolate: 'clamp' })
  const heading = <>
    <Text accessibilityRole="header" numberOfLines={horizontal ? 1 : 3} size={font.pageTitle} style={styles.title}>{title}</Text>
    {!!byline && <Text numberOfLines={1} size={font.secondary} color={theme['c-text-sub']}>{byline}</Text>}
    {!!meta && <Text numberOfLines={horizontal ? 1 : 2} size={font.secondary} color={theme['c-text-sub']}>{meta}</Text>}
  </>
  const about = <Text numberOfLines={horizontal || !expanded ? 2 : undefined} size={font.secondary}
    style={horizontal && styles.compactAbout} color={theme['c-text-sub']}>{description}</Text>
  const actions = <View style={styles.actions}>
    <PillButton primary disabled={empty} icon={playing ? 'pause' : 'play'} label={t(playing ? 'pause' : current ? 'detail_resume' : 'play_all')} onPress={onPlay} />
    <PillButton disabled={empty} icon="list-random" label={t('play_list_random')} onPress={onShuffle} />
    <View style={styles.spacer} />
    {onCollect && <IconButton icon={collected ? 'love-fill' : 'love'} selected={collected} accessibilityLabel={t('collect_songlist')} onPress={onCollect} />}
    {onEdit && <IconButton icon="pencil" accessibilityLabel={t('phase1_profile_edit')} onPress={onEdit} />}
  </View>
  const sleeve = <RecordSleeve uri={cover} size={coverSize} out={current} />

  if (horizontal) {
    return <View style={[styles.horizontal, { paddingTop: top - size.header + space.small, maxHeight: layout.maxHeaderHeight + top - size.header }]}>
      <Backdrop color={color} />
      <Animated.View needsOffscreenAlphaCompositing style={{ opacity }}>{sleeve}</Animated.View>
      <View style={styles.horizontalInfo}>
        <Animated.View style={[styles.heading, { opacity }]}>
          {heading}
          {!!description && about}
        </Animated.View>
        {actions}
      </View>
    </View>
  }
  return <View style={[styles.vertical, { paddingTop: top + space.small }]}>
    <Backdrop color={color} />
    <Animated.View needsOffscreenAlphaCompositing style={[styles.top, { opacity }]}>
      {sleeve}
      <View style={styles.info}>{heading}</View>
    </Animated.View>
    {!!description && <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} style={styles.about}
      onPress={() => { setExpanded(value => !value) }}>{about}</TouchableOpacity>}
    {actions}
  </View>
}

const styles = StyleSheet.create({
  vertical: { paddingHorizontal: space.gutter, paddingBottom: space.medium, gap: space.medium },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  info: { flex: 1, gap: space.tiny },
  // The buttons of the page bar stay free on both sides.
  horizontal: { flexDirection: 'row', alignItems: 'center', paddingLeft: size.header, paddingRight: 2 * size.touch + space.gutter + space.small, paddingBottom: space.small, gap: space.medium },
  horizontalInfo: { flex: 1, gap: space.tiny },
  heading: { flexShrink: 1, gap: space.tiny },
  compactAbout: { flexShrink: 1 },
  title: { fontWeight: font.bold },
  about: { minHeight: size.touch, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.small },
  spacer: { flex: 1 },
})
