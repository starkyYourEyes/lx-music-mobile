import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, Modal, View, type ScrollViewProps } from 'react-native'
import { useNavigationComponentDidAppear, useNavigationComponentDidDisappear } from '@/navigation'
import { useHorizontalMode } from '@/utils/hooks'
import PageContent from '@/components/PageContent'
import StatusBar from '@/components/common/StatusBar'
import { GradientView } from '@/components/ui'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { useI18n } from '@/lang'
import { useStatusbarHeight } from '@/store/common/hook'
import { usePlayerMusicInfo, usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useUserApiList } from '@/store/userApi/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useCoverColor } from '@/utils/useCoverColor'
import Horizontal from './Horizontal'
import Vertical from './Vertical'
import Lyric from './Vertical/Lyric'
import { getPlaybackSourceName } from './Vertical/playbackSource'

export interface LayoutProps {
  componentId: string
  visible: boolean
  info: LX.Player.MusicInfo
  song: LX.Music.MusicInfo | null
  sourceName: string
  scrollProps: Pick<ScrollViewProps, 'contentOffset' | 'onScroll' | 'scrollEventThrottle'>
}

export default ({ componentId }: { componentId: string }) => {
  const horizontal = useHorizontalMode()
  const direction = horizontal ? 'horizontal' : 'vertical'
  const [focused, setFocused] = useState(true)
  const [foreground, setForeground] = useState(AppState.currentState == 'active')
  const [lyricsOpen, setLyricsOpen] = useState(false)
  const visible = focused && foreground
  const theme = useTheme()
  const statusHeight = useStatusbarHeight()
  const info = usePlayerMusicInfo()
  const { musicInfo } = usePlayMusicInfo()
  const song = musicInfo && getTargetMusicInfo(musicInfo)
  const sourceName = getPlaybackSourceName(info, song?.source, useUserApiList(), useI18n())
  const color = useCoverColor(info.pic, visible)

  const offsets = useRef({ vertical: 0, horizontal: 0 })
  const scrollProps = useMemo<LayoutProps['scrollProps']>(() => ({
    contentOffset: { x: 0, y: offsets.current[direction] },
    onScroll: ({ nativeEvent }) => { offsets.current[direction] = nativeEvent.contentOffset.y },
    scrollEventThrottle: 16,
  }), [direction])
  const layoutProps = { componentId, info, song, sourceName, visible: visible && !lyricsOpen, scrollProps }
  const pageStyle = { flex: 1, paddingTop: statusHeight }
  const closeLyrics = () => { setLyricsOpen(false) }
  const keepAwake = visible && (lyricsOpen || horizontal)

  useEffect(() => {
    if (!keepAwake) return
    screenkeepAwake()
    return screenUnkeepAwake
  }, [keepAwake])

  useNavigationComponentDidAppear(componentId, useCallback(() => { setFocused(true) }, []))
  useNavigationComponentDidDisappear(componentId, useCallback(() => { setFocused(false) }, []))
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { setForeground(state == 'active') })
    return () => { sub.remove() }
  }, [])

  useEffect(() => {
    setComponentId(COMPONENT_IDS.playDetail, componentId)
  }, [componentId])

  return (
    <PageContent>
      <StatusBar />
      <GradientView colors={[color, theme['c-bg']]} style={pageStyle}>
        {horizontal
          ? <Horizontal {...layoutProps} statusHeight={statusHeight} />
          : <Vertical {...layoutProps} color={color} onOpenLyrics={() => { setLyricsOpen(true) }} />}
      </GradientView>
      {lyricsOpen && <Modal visible animationType="none" statusBarTranslucent supportedOrientations={['portrait', 'landscape']} onRequestClose={closeLyrics}>
        <View style={[pageStyle, { backgroundColor: color }]}>
          <Lyric visible={visible} direction={direction} onClose={closeLyrics} />
        </View>
      </Modal>}
    </PageContent>
  )
}
