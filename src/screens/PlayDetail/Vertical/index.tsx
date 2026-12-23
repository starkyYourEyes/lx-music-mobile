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

function LyricCard({ visible, onPress }: { visible: boolean, onPress: () => void }) {
  const t = useI18n()
  const theme = useTheme()
  const lines = useLrcSet()
  const { line } = useLrcPlay(visible)
  const start = Math.max(0, Math.min(line - 1, lines.length - 3))
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('player_full_lyrics')} onPress={onPress} style={[styles.card, { backgroundColor: theme['c-panel'] }]}>
    <View style={styles.cardHeader}>
      <Text size={font.secondary} color={theme['c-text-sub']} style={styles.cardTitle}>{t('player_lyrics')}</Text>
      <Icon name="chevron-right" rawSize={size.icon} color={theme['c-text-sub']} />
    </View>
    {lines.length ? lines.slice(start, start + 3).map((entry, i) =>
      <Text key={start + i} size={17} numberOfLines={1} style={[styles.lyric, { opacity: start + i == line ? 1 : 0.45 }]}>{entry.text}</Text>)
      : <Text size={font.title} color={theme['c-text-sub']}>{t('player_no_lyrics')}</Text>}
  </TouchableOpacity>
}

function Info({ label, value }: { label: string, value: string }) {
  const theme = useTheme()
  return <View style={styles.info}>
    <Text size={font.secondary} color={theme['c-text-sub']} style={styles.infoLabel}>{label}</Text>
    <Text size={font.secondary} numberOfLines={2} style={styles.infoValue}>{value}</Text>
  </View>
}

export default function Vertical({ componentId, visible, info, song, sourceName, scrollProps, onOpenLyrics }: LayoutProps & {
  onOpenLyrics: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
  const names = useSourceNames()
  const platform = song?.source == 'webdav' ? 'WebDAV' : song?.source == 'local' ? t('player_local') : song && names[song.source]

  return <>
    <Header componentId={componentId} />
    <ScrollView {...scrollProps} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <Pic uri={info.pic} visible={visible} onPress={onOpenLyrics} />
      <Player info={info} song={song} sourceName={sourceName} visible={visible} onComment={() => { navigations.pushCommentScreen(componentId) }} />
      <LyricCard visible={visible} onPress={onOpenLyrics} />
      <View style={[styles.card, { backgroundColor: theme['c-panel'] }]}>
        <Text size={font.secondary} color={theme['c-text-sub']} style={styles.cardTitle}>{t('player_song_info')}</Text>
        <Info label={t('player_album')} value={info.album || '—'} />
        <Info label={t('player_platform')} value={info.fromCache ? sourceName : platform ?? '—'} />
      </View>
    </ScrollView>
  </>
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.large, paddingBottom: space.large, gap: space.gutter },
  card: { padding: space.gutter, borderRadius: radius.card, gap: space.small },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { flex: 1, fontWeight: font.medium },
  lyric: { fontWeight: font.bold },
  info: { flexDirection: 'row', gap: space.medium },
  infoLabel: { minWidth: 56 },
  infoValue: { flex: 1 },
})
