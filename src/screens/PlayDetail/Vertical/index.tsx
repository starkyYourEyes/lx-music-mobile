import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useSourceNames } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import type { LayoutProps } from '..'
import Header from './components/Header'
import Pic from './Pic'
import Player from './Player'

function LyricCard({ color, visible, onPress }: { color: string, visible: boolean, onPress: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const lines = useLrcSet()
  const { line } = useLrcPlay(visible)
  const start = Math.max(0, Math.min(line - 1, lines.length - 3))
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('player_full_lyrics')} onPress={onPress} style={[styles.card, { backgroundColor: color }]}>
    <View style={styles.cardHeader}>
      <Text size={font.sectionTitle} style={styles.title}>{t('player_lyrics')}</Text>
      <Icon name="chevron-right" rawSize={size.icon} color={theme['c-text']} />
    </View>
    {lines.length ? lines.slice(start, start + 3).map((entry, i) =>
      <Text key={start + i} size={font.title} numberOfLines={1} style={[styles.bold, { opacity: start + i == line ? 1 : 0.55 }]}>{entry.text}</Text>)
      : <Text size={font.secondary}>{t('player_no_lyrics')}</Text>}
  </TouchableOpacity>
}

export default function Vertical({ componentId, visible, info, song, sourceName, scrollProps, color, onOpenLyrics }: LayoutProps & {
  color: string
  onOpenLyrics: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
  const names = useSourceNames()
  const platform = song?.source == 'webdav' ? 'WebDAV' : song?.source == 'local' ? t('player_local') : song && names[song.source]

  return <>
    <Header componentId={componentId} />
    <ScrollView {...scrollProps} contentContainerStyle={styles.content}>
      <Pic uri={info.pic} />
      <Player info={info} song={song} sourceName={sourceName} visible={visible} />
      <LyricCard color={color} visible={visible} onPress={onOpenLyrics} />
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_song_comments')} disabled={!song}
        style={[styles.card, styles.cardHeader, { backgroundColor: theme['c-surface-1'] }]} onPress={() => { navigations.pushCommentScreen(componentId) }}>
        <Text size={font.sectionTitle} style={styles.title}>{t('player_comments')}</Text>
        <Icon name="chevron-right" rawSize={size.icon} color={theme['c-text']} />
      </TouchableOpacity>
      <View style={[styles.card, { backgroundColor: theme['c-surface-1'] }]}>
        <Text size={font.sectionTitle} style={styles.bold}>{t('player_song_info')}</Text>
        <Text size={font.secondary} numberOfLines={2}>{t('player_album', { name: info.album || '—' })}</Text>
        <Text size={font.secondary} numberOfLines={1}>{t('player_platform', { name: info.fromCache ? sourceName : platform ?? '—' })}</Text>
      </View>
    </ScrollView>
  </>
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.large, paddingBottom: space.large, gap: space.large },
  card: { padding: space.gutter, borderRadius: radius.card, gap: space.small },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: font.bold },
  title: { flex: 1, fontWeight: font.bold },
})
