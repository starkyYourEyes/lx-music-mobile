import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from 'react-native'
import { font, IconButton, Marquee, radius, size, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { toggleRoma, toggleTranslation } from '@/core/lyric'
import { updateSetting } from '@/core/common'
import { seek } from '@/core/player/player'
import { useI18n } from '@/lang'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { useFontSize } from '@/store/common/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { formatPlayTime2 } from '@/utils'
import SettingPopup, { type SettingPopupType } from '../components/SettingPopup'
import { lyricGuide, lyricIndexAt, lyricOffsets, lyricScrollTarget } from './lyricPosition'
import ControlBtn from './Player/components/ControlBtn'
import PlayInfo from './Player/components/PlayInfo'

const faded = 0.42

function Toggle({ label, text, checked, onPress }: { label: string, text: string, checked: boolean, onPress: () => void }) {
  const theme = useTheme()
  return <TouchableOpacity accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked }} onPress={onPress} style={styles.toggleTouch}>
    <View style={[styles.toggle, { backgroundColor: theme[checked ? 'c-text' : 'c-panel'] }]}>
      <Text size={font.secondary} color={theme[checked ? 'c-bg' : 'c-text']} style={styles.bold}>{text}</Text>
    </View>
  </TouchableOpacity>
}

const LyricRow = memo(({ index, item, active, fontSize, align, onMeasure }: {
  index: number
  item: Line
  active: boolean
  fontSize: number
  align: LX.AppSetting['playDetail.style.align']
  onMeasure: (index: number, height: number) => void
}) => {
  const theme = useTheme()
  const opacity = useRef(new Animated.Value(active ? 1 : faded)).current
  const shown = useRef(active)
  useEffect(() => {
    if (shown.current == active) return
    shown.current = active
    Animated.timing(opacity, { toValue: active ? 1 : faded, duration: 240, useNativeDriver: true, isInteraction: false }).start()
  }, [active, opacity])
  return <Animated.View style={[styles.line, { opacity }]} onLayout={({ nativeEvent }) => { onMeasure(index, nativeEvent.layout.height) }}>
    <Text size={fontSize} color={theme['c-text']} style={[styles.bold, { textAlign: align }]}>{item.text}</Text>
    {item.extendedLyrics.map((text, i) => <Text key={i} size={fontSize * 0.72} color={theme['c-text']} style={[styles.extended, { textAlign: align }]}>{text}</Text>)}
  </Animated.View>
})

function LyricsList({ lines, fontSize, active }: { lines: Line[], fontSize: number, active: boolean }) {
  const t = useI18n()
  const theme = useTheme()
  const { line } = useLrcPlay(active)
  const align = useSettingValue('playDetail.style.align')
  const canSeek = useSettingValue('playDetail.isShowLyricProgressSetting')
  const [height, setHeight] = useState(0)
  const [preview, setPreview] = useState<number | null>(null)
  const heights = useRef(new Map<number, number>()).current
  const [measured, setMeasured] = useState(heights)
  const pending = useRef<number>()
  const browsing = useRef(false)
  const resume = useRef<ReturnType<typeof setTimeout>>()
  const list = useRef<FlatList<Line>>(null)
  const offset = useRef(0)
  // Rows above a new position are measured only now: until then every correction has to be immediate.
  const settling = useRef(Date.now() + 800)
  const estimate = fontSize * 1.5 + space.gutter
  const offsets = useMemo(() => lyricOffsets(lines.length, measured, estimate), [lines, measured, estimate])
  const target = preview == null ? null : lines[preview]

  const measure = useCallback((index: number, height: number) => {
    if (heights.get(index) == height) return
    heights.set(index, height)
    // One update for all rows of a frame.
    pending.current ??= requestAnimationFrame(() => {
      pending.current = undefined
      setMeasured(new Map(heights))
    })
  }, [heights])
  useEffect(() => () => { if (pending.current != null) cancelAnimationFrame(pending.current) }, [])

  const clearResume = () => { clearTimeout(resume.current) }
  const follow = () => {
    clearResume()
    browsing.current = false
    setPreview(null)
  }
  const beginDrag = () => {
    clearResume()
    browsing.current = true
    setPreview(lyricIndexAt(offsets, offset.current))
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
    if (!active || !height || !lines.length) return
    if (following) {
      const position = lyricScrollTarget(offsets, Math.max(0, Math.min(line, lines.length - 1)))
      const distance = Math.abs(position - offset.current)
      if (distance < 1) return
      if (distance > height * 1.5) settling.current = Date.now() + 800
      list.current?.scrollToOffset({ offset: position, animated: Date.now() > settling.current })
    } else if (browsing.current) {
      setPreview(lyricIndexAt(offsets, offset.current))
    }
  }, [line, lines, height, offsets, following, active])

  return <View style={styles.list} onLayout={({ nativeEvent }) => { setHeight(nativeEvent.layout.height) }}>
    {height > 0 && <FlatList ref={list} data={lines} showsVerticalScrollIndicator={false}
      keyExtractor={(_, i) => String(i)} initialNumToRender={12} windowSize={5} extraData={measured}
      ListHeaderComponent={<View style={{ height: height * lyricGuide }} />} ListFooterComponent={<View style={{ height: height * (1 - lyricGuide) }} />}
      getItemLayout={(_, index) => ({ index, length: offsets[index + 1] - offsets[index], offset: height * lyricGuide + offsets[index] })}
      renderItem={({ item, index }) => <LyricRow index={index} item={item} active={index == line} align={align} fontSize={fontSize} onMeasure={measure} />}
      onScrollBeginDrag={beginDrag} onScrollEndDrag={endDrag} onMomentumScrollBegin={clearResume} onMomentumScrollEnd={() => { if (browsing.current) endDrag() }}
      scrollEventThrottle={16} onScroll={({ nativeEvent }) => {
        offset.current = nativeEvent.contentOffset.y
        if (browsing.current) setPreview(lyricIndexAt(offsets, offset.current))
      }} />}
    {target && canSeek && <View pointerEvents="box-none" style={[styles.guide, { top: height * lyricGuide - size.touch / 2 }]}>
      <View pointerEvents="none" style={[styles.rule, { backgroundColor: theme['c-text-sub'] }]} />
      <View style={[styles.seek, { backgroundColor: theme['c-surface-1'] }]}>
        <Text size={font.caption}>{formatPlayTime2(target.time / 1000)}</Text>
        <IconButton icon="play" accessibilityLabel={t('player_seek_line', { time: formatPlayTime2(target.time / 1000) })} onPress={() => {
          seek(target.time / 1000)
          follow()
        }} />
      </View>
    </View>}
  </View>
}

export default function Lyric({ visible, direction = 'vertical', onClose }: {
  visible: boolean
  direction?: 'vertical' | 'horizontal'
  /** Set when the lyrics have a page of their own; in landscape they stand next to the player. */
  onClose?: () => void
}) {
  const t = useI18n()
  const theme = useTheme()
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
    {onClose && <View style={styles.header}>
      <IconButton icon="chevron-down" accessibilityLabel={t('phase1_back')} onPress={onClose} />
      <View style={styles.heading}>
        <Marquee center size={font.title} style={styles.bold}>{info.name || t('player_lyrics')}</Marquee>
        {info.singer ? <Text size={font.caption} numberOfLines={1} color={theme['c-text-sub']}>{info.singer}</Text> : null}
      </View>
      <View style={styles.balance} />
    </View>}
    {visible && lines.length
      ? <LyricsList key={[info.id, width, fontScale, appScale, fontSize, translation, roma].join(':')} lines={lines} fontSize={fontSize} active={!settingsOpen} />
      : <View style={styles.empty}><Text size={font.title} color={theme['c-text-sub']}>{lines.length ? '' : t('player_no_lyrics')}</Text></View>}
    <View style={styles.options}>
      <Toggle label={t('player_translation')} text={t('player_translation_short')} checked={translation} onPress={() => {
        updateSetting({ 'player.isShowLyricTranslation': !translation })
        void toggleTranslation(!translation)
      }} />
      <Toggle label={t('player_roma')} text={t('player_roma_short')} checked={roma} onPress={() => {
        updateSetting({ 'player.isShowLyricRoma': !roma })
        void toggleRoma(!roma)
      }} />
      <View style={styles.list} />
      <IconButton icon="text-size" accessibilityLabel={t('player_lyric_settings')} onPress={() => {
        setSettingsOpen(true)
        settings.current?.show()
      }} />
    </View>
    {onClose && direction == 'vertical' && <View style={styles.player}>
      <PlayInfo key={info.id} visible={visible} />
      <ControlBtn />
    </View>}
    <SettingPopup direction={direction} section="lyrics" ref={settings} onHide={() => { setSettingsOpen(false) }} />
  </>
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: size.header, paddingHorizontal: space.small },
  heading: { flex: 1, alignItems: 'center' },
  balance: { width: size.touch },
  bold: { fontWeight: font.bold },
  list: { flex: 1 },
  line: { paddingHorizontal: space.large, paddingVertical: space.small + 1 },
  extended: { marginTop: 3, fontWeight: font.medium },
  guide: { position: 'absolute', height: size.touch, left: space.gutter, right: space.gutter, flexDirection: 'row', alignItems: 'center' },
  rule: { height: StyleSheet.hairlineWidth, flex: 1 },
  seek: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.medium, borderRadius: radius.pill },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  options: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.large - space.tiny, paddingRight: space.medium },
  toggleTouch: { width: size.touch, height: size.touch, justifyContent: 'center', alignItems: 'center' },
  toggle: { minWidth: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  player: { paddingHorizontal: space.large, paddingBottom: space.gutter },
})
