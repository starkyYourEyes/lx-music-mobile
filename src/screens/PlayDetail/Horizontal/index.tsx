import { useEffect } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { GradientView, space } from '@/components/ui'
import { getTargetMusicInfo } from '@/core/player/helpers'
import { useI18n } from '@/lang'
import { navigations } from '@/navigation'
import { useStatusbarHeight } from '@/store/common/hook'
import { usePlayerMusicInfo, usePlayMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useUserApiList } from '@/store/userApi/hook'
import { screenkeepAwake, screenUnkeepAwake } from '@/utils/nativeModules/utils'
import { useCoverColor } from '@/utils/useCoverColor'
import Header from '../Vertical/components/Header'
import Lyric from '../Vertical/Lyric'
import Pic from '../Vertical/Pic'
import Player from '../Vertical/Player'
import { getPlaybackSourceName } from '../Vertical/playbackSource'

export default function Horizontal({ componentId, visible }: { componentId: string, visible: boolean }) {
  const t = useI18n()
  const theme = useTheme()
  const { width, height } = useWindowDimensions()
  const statusHeight = useStatusbarHeight()
  const info = usePlayerMusicInfo()
  const { musicInfo } = usePlayMusicInfo()
  const song = musicInfo && getTargetMusicInfo(musicInfo)
  const scripts = useUserApiList()
  const sourceName = getPlaybackSourceName(info, song?.source, scripts, t)
  const color = useCoverColor(info.pic, visible)
  const coverSize = Math.min(width * 0.15, (height - statusHeight) * 0.28)

  useEffect(() => {
    if (!visible) return
    screenkeepAwake()
    return screenUnkeepAwake
  }, [visible])

  return <GradientView colors={[color, theme['c-bg']]} style={[styles.page, { paddingTop: statusHeight }]}>
    <View style={styles.pane}>
      <Header componentId={componentId} />
      <ScrollView contentContainerStyle={styles.controls}>
        <Player info={info} song={song} sourceName={sourceName} visible={visible}
          artwork={<Pic uri={info.pic} size={coverSize} />} onComment={() => { navigations.pushCommentScreen(componentId) }} />
      </ScrollView>
    </View>
    <View style={[styles.pane, styles.lyrics, { borderColor: theme['c-divider'] }]}>
      <Lyric visible={visible} direction="horizontal" />
    </View>
  </GradientView>
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row' },
  pane: { flex: 1, minWidth: 0 },
  controls: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.gutter, paddingVertical: space.small },
  lyrics: { borderLeftWidth: StyleSheet.hairlineWidth },
})
