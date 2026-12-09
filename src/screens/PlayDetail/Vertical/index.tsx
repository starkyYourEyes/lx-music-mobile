import { useCallback, useEffect, useState } from 'react'
import { AppState, Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { GradientView, font, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { useI18n } from '@/lang'
import { navigations, useNavigationComponentDidAppear, useNavigationComponentDidDisappear } from '@/navigation'
import { useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useSourceNames, useStatusbarHeight } from '@/store/common/hook'
import { usePlayerMusicInfo, usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useUserApiList } from '@/store/userApi/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useCoverColor } from '@/utils/useCoverColor'
import Header from './components/Header'
import Lyric from './Lyric'
import Pic from './Pic'
import Player from './Player'
import { getPlaybackSourceName } from './playbackSource'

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

export default function Vertical({ componentId }: { componentId: string }) {
  const t = useI18n()
  const theme = useTheme()
  const info = usePlayerMusicInfo()
  const { musicInfo } = usePlayMusicInfo()
  const song = musicInfo && getTargetMusicInfo(musicInfo)
  const scripts = useUserApiList()
  const sourceName = getPlaybackSourceName(info, song?.source, scripts, t)
  const names = useSourceNames()
  const platform = song?.source == 'webdav' ? 'WebDAV' : song?.source == 'local' ? t('player_local') : song && names[song.source]
  const statusHeight = useStatusbarHeight()
  const [lyricsOpen, setLyricsOpen] = useState(false)
  const [focused, setFocused] = useState(true)
  const [foreground, setForeground] = useState(AppState.currentState == 'active')
  const visible = focused && foreground
  const color = useCoverColor(info.pic, visible)
  const closeLyrics = () => { setLyricsOpen(false) }

  useNavigationComponentDidAppear(componentId, useCallback(() => { setFocused(true) }, []))
  useNavigationComponentDidDisappear(componentId, useCallback(() => { setFocused(false) }, []))
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { setForeground(state == 'active') })
    return () => { sub.remove() }
  }, [])
  useEffect(() => {
    if (!lyricsOpen || !visible) return
    screenkeepAwake()
    return screenUnkeepAwake
  }, [lyricsOpen, visible])

  return <GradientView colors={[color, theme['c-bg']]} style={[styles.page, { paddingTop: statusHeight }]}>
    <Header componentId={componentId} />
    <ScrollView contentContainerStyle={styles.content}>
      <Pic uri={info.pic} />
      <Player info={info} song={song} sourceName={sourceName} visible={visible && !lyricsOpen} />
      <LyricCard color={color} visible={visible && !lyricsOpen} onPress={() => { setLyricsOpen(true) }} />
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
    {lyricsOpen && <Modal visible animationType="none" statusBarTranslucent onRequestClose={closeLyrics}>
      <View style={[styles.page, { paddingTop: statusHeight, backgroundColor: color }]}>
        <Lyric visible={visible} onClose={closeLyrics} />
      </View>
    </Modal>}
  </GradientView>
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { paddingHorizontal: space.large, paddingBottom: space.large, gap: space.large },
  card: { padding: space.gutter, borderRadius: radius.card, gap: space.small },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: font.bold },
  title: { flex: 1, fontWeight: font.bold },
})
