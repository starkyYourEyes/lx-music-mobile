import { useCallback, useState } from 'react'
import { View } from 'react-native'
import Progress, { ProgressPlain } from '@/components/player/Progress'
import Status from './Status'
import { useProgress } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'
import { COMPONENT_IDS } from '@/config/constant'
import { usePageVisible } from '@/store/common/hook'
import { useBufferProgress } from '@/plugins/player'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeH } from '@/utils/pixelRatio'

export default ({ isHome }: { isHome: boolean }) => {
  const [autoUpdate, setAutoUpdate] = useState(true)
  const { progress, maxPlayTime } = useProgress(autoUpdate)
  const buffered = useBufferProgress()
  const theme = useTheme()
  const allowProgressBarSeek = useSettingValue('common.allowProgressBarSeek')

  usePageVisible([COMPONENT_IDS.home], useCallback((visible) => {
    if (isHome) setAutoUpdate(visible)
  }, [isHome]))

  return (
    <View style={styles.container}>
      <Status autoUpdate={autoUpdate} />
      <View style={styles.progressTouchArea}>
        <View style={[styles.track, { backgroundColor: theme['c-primary-background'] }]} pointerEvents="none" />
        {allowProgressBarSeek
          ? <Progress progress={progress} duration={maxPlayTime} buffered={buffered} paddingTop={scaleSizeH(28)} />
          : <ProgressPlain progress={progress} duration={maxPlayTime} buffered={buffered} paddingTop={scaleSizeH(28)} />}
      </View>
    </View>
  )
}

const styles = createStyle({
  container: { paddingHorizontal: 2, height: 32 },
  progressTouchArea: { position: 'absolute', top: 0, bottom: 0, left: 2, right: 2 },
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, borderRadius: 2 },
})
