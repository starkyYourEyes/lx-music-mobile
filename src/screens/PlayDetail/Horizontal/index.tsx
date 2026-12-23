import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { space } from '@/components/ui'
import { navigations } from '@/navigation'
import { useTheme } from '@/store/theme/hook'
import type { LayoutProps } from '..'
import Header from '../Vertical/components/Header'
import Lyric from '../Vertical/Lyric'
import Pic from '../Vertical/Pic'
import Player from '../Vertical/Player'

export default function Horizontal({ componentId, visible, info, song, sourceName, scrollProps, statusHeight }: LayoutProps & { statusHeight: number }) {
  const theme = useTheme()
  const { width, height } = useWindowDimensions()
  const coverSize = Math.min(width * 0.15, (height - statusHeight) * 0.28)

  return <View style={styles.page}>
    <View style={styles.pane}>
      <Header componentId={componentId} />
      <ScrollView {...scrollProps} contentContainerStyle={styles.controls}>
        <Player info={info} song={song} sourceName={sourceName} visible={visible}
          artwork={<Pic uri={info.pic} size={coverSize} visible={visible} />} onComment={() => { navigations.pushCommentScreen(componentId) }} />
      </ScrollView>
    </View>
    <View style={[styles.pane, styles.lyrics, { borderColor: theme['c-divider'] }]}>
      {visible && <Lyric visible direction="horizontal" />}
    </View>
  </View>
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row' },
  pane: { flex: 1, minWidth: 0 },
  controls: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.gutter, paddingVertical: space.small },
  lyrics: { borderLeftWidth: StyleSheet.hairlineWidth },
})
