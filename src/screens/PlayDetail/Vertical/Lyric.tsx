import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { font, IconButton, Marquee, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { toggleRoma, toggleTranslation } from '@/core/lyric'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useFontSize } from '@/store/common/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'
import SettingPopup, { type SettingPopupType } from '../components/SettingPopup'
import { lyricIndexAtOffset, lyricListPadding } from './lyricPosition'

function Toggle({ label, checked, onPress }: { label: string, checked: boolean, onPress: () => void }) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onPress}
    style={[styles.toggle, { backgroundColor: theme[checked ? 'c-accent' : 'c-surface-2'] }]}>
    <Text size={font.secondary} color={theme[checked ? 'c-on-accent' : 'c-text']}>{label}</Text>
  </TouchableOpacity>
}

const LyricRow = memo(({ item, active, fontSize, align, height, onMeasure }: {
  item: Line
  active: boolean
  fontSize: number
  align: LX.AppSetting['playDetail.style.align']
  height: number
  onMeasure: (height: number) => void
}) => {
  const theme = useTheme()
  return <View style={[styles.line, { height, opacity: active ? 1 : 0.52 }]}>
    <View style={styles.lineText} onLayout={({ nativeEvent }) => { onMeasure(Math.ceil(nativeEvent.layout.height)) }}>
      <Text size={fontSize} color={theme['c-text']} style={{ fontWeight: font.bold, textAlign: align }}>{item.text}</Text>
      {item.extendedLyrics.map((text, i) => <Text key={i} size={fontSize * 0.8} style={{ textAlign: align }}>{text}</Text>)}
    </View>
  </View>
})

function LyricsList({ lines, fontSize, active }: { lines: Line[], fontSize: number, active: boolean }) {
  const t = useI18n()
  const theme = useTheme()
  const { line } = useLrcPlay(active)
  const align = useSettingValue('playDetail.style.align')
  const canSeek = useSettingValue('playDetail.isShowLyricProgressSetting')
  const [height, setHeight] = useState(0)
  const [rowHeight, setRowHeight] = useState<number>(size.touch)
  const [preview, setPreview] = useState<number | null>(null)
  const browsing = useRef(false)
  const resume = useRef<ReturnType<typeof setTimeout>>()
  const list = useRef<FlatList<Line>>(null)
  const offset = useRef(0)
  const pad = lyricListPadding(height, rowHeight)
  const target = preview == null ? null : lines[preview]

  // Keep every row the same height, including wrapped text and enabled translations.
  const measure = useCallback((height: number) => { setRowHeight(previous => Math.max(previous, height)) }, [])
  const clearResume = () => { clearTimeout(resume.current) }
  const follow = () => {
    clearResume()
    browsing.current = false
    setPreview(null)
  }
  const beginDrag = () => {
    clearResume()
    browsing.current = true
    setPreview(lyricIndexAtOffset(offset.current, rowHeight, lines.length, height))
  }
  const endDrag = () => {
    clearResume()
    resume.current = setTimeout(follow, 3000)
  }
  useEffect(() => {
    if (!active) {
      browsing.current = false
      setPreview(null)
    }
    return clearResume
  }, [active])
  const following = preview == null
  useEffect(() => {
    if (!active) return
    if (following && height && lines.length) {
      const index = Math.max(0, Math.min(line, lines.length - 1))
      list.current?.scrollToOffset({ offset: pad + (index + 0.5) * rowHeight - height / 2, animated: false })
    } else if (browsing.current) {
      setPreview(lyricIndexAtOffset(offset.current, rowHeight, lines.length, height))
    }
  }, [line, lines, height, rowHeight, pad, following, active])

  return <View style={styles.list} onLayout={({ nativeEvent }) => { setHeight(nativeEvent.layout.height) }}>
    {height > 0 && <FlatList ref={list} data={lines} showsVerticalScrollIndicator={false}
      keyExtractor={(_, i) => String(i)} initialNumToRender={10} windowSize={7}
      ListHeaderComponent={<View style={{ height: pad }} />} ListFooterComponent={<View style={{ height: pad }} />}
      getItemLayout={(_, index) => ({ index, length: rowHeight, offset: pad + rowHeight * index })}
      renderItem={({ item, index }) => <LyricRow item={item} active={index == line} align={align} height={rowHeight} fontSize={fontSize} onMeasure={measure} />}
      onScrollBeginDrag={beginDrag} onScrollEndDrag={endDrag} onMomentumScrollBegin={clearResume} onMomentumScrollEnd={() => { if (browsing.current) endDrag() }}
      scrollEventThrottle={16} onScroll={({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y
        if (browsing.current) setPreview(lyricIndexAtOffset(offset.current, rowHeight, lines.length, height))
      }} />}
    {target && canSeek && <View pointerEvents="box-none" style={styles.guide}>
      <View pointerEvents="none" style={[styles.rule, { backgroundColor: theme['c-text-sub'] }]} />
      <View style={[styles.seek, { backgroundColor: theme['c-surface-1'] }]}>
        <Text size={font.caption}>{formatPlayTime2(target.time / 1000)}</Text>
        <IconButton icon="play" accessibilityLabel={t('player_seek_line', { time: formatPlayTime2(target.time / 1000) })} onPress={() => {
          global.app_event.setProgress(target.time / 1000)
          follow()
        }} />
      </View>
    </View>}
  </View>
}

export default function Lyric({ visible, direction = 'vertical', onClose }: {
  visible: boolean
  direction?: 'vertical' | 'horizontal'
  onClose?: () => void
}) {
  const t = useI18n()
  const info = usePlayerMusicInfo()
  const lines = useLrcSet()
  const fontSize = useSettingValue(`playDetail.${direction}.style.lrcFontSize`) / 10
  const translation = useSettingValue('player.isShowLyricTranslation')
  const roma = useSettingValue('player.isShowLyricRoma')
  const appScale = useFontSize()
  const { width, fontScale } = useWindowDimensions()
  const settings = useRef<SettingPopupType>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)

  return <>
    <View style={styles.header}>
      {onClose && <IconButton icon="chevron-left" accessibilityLabel={t('phase1_back')} onPress={onClose} />}
      <View style={styles.heading}>
        <Marquee center size={font.title} style={styles.bold}>{info.name || t('player_lyrics')}</Marquee>
        <Text size={font.secondary} numberOfLines={1}>{info.singer}</Text>
      </View>
      <IconButton icon="slider" accessibilityLabel={t('player_lyric_settings')} onPress={() => {
        setSettingsOpen(true)
        settings.current?.show()
      }} />
    </View>
    <View style={styles.toggles}>
      <Toggle label={t('player_translation')} checked={translation} onPress={() => {
        updateSetting({ 'player.isShowLyricTranslation': !translation })
        void toggleTranslation(!translation)
      }} />
      <Toggle label={t('player_roma')} checked={roma} onPress={() => {
        updateSetting({ 'player.isShowLyricRoma': !roma })
        void toggleRoma(!roma)
      }} />
    </View>
    {visible && (lines.length
      ? <LyricsList key={[info.id, width, fontScale, appScale, fontSize, translation, roma].join(':')} lines={lines} fontSize={fontSize} active={!settingsOpen} />
      : <Text size={font.title} style={styles.empty}>{t('player_no_lyrics')}</Text>)}
    <SettingPopup direction={direction} position={direction == 'horizontal' ? 'right' : 'bottom'} section="lyrics" ref={settings} onHide={() => { setSettingsOpen(false) }} />
  </>
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: size.header, paddingHorizontal: space.small },
  heading: { flex: 1, alignItems: 'center' },
  bold: { fontWeight: font.bold },
  toggles: { flexDirection: 'row', gap: space.small, paddingHorizontal: space.large, paddingVertical: space.small },
  toggle: { minWidth: size.touch, minHeight: size.touch, borderRadius: radius.pill, paddingHorizontal: space.gutter, justifyContent: 'center', alignItems: 'center' },
  list: { flex: 1 },
  line: { justifyContent: 'center' },
  lineText: { position: 'absolute', left: space.large, right: space.large, paddingVertical: space.tiny },
  guide: { position: 'absolute', top: '50%', marginTop: -size.touch / 2, height: size.touch, left: space.small, right: space.small, flexDirection: 'row', alignItems: 'center' },
  rule: { height: StyleSheet.hairlineWidth, flex: 1 },
  seek: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.small, borderRadius: radius.pill },
  empty: { margin: space.large, textAlign: 'center' },
})
