import { useI18n } from '@/lang'
import { useState } from 'react'
import { TouchableOpacity } from 'react-native'
import { Icon } from '@/components/common/Icon'
import { useIsPlay } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { playNext, playPrev, togglePlay } from '@/core/player/player'
import { createStyle } from '@/utils/tools'
import { useHorizontalMode } from '@/utils/hooks'
import PlayQueueModal from '../../PlayQueueModal'

const BTN_SIZE = 24
const handlePlayPrev = () => {
  void playPrev()
}
const handlePlayNext = () => {
  void playNext()
}

const PlayPrevBtn = () => {
  const theme = useTheme()
  const t = useI18n()

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('play_prev')} style={styles.cotrolBtn} activeOpacity={0.65} onPress={handlePlayPrev}>
      <Icon name='prevMusic' color={theme['c-button-font']} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

const PlayNextBtn = () => {
  const theme = useTheme()
  const t = useI18n()

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('play_next')} style={styles.cotrolBtn} activeOpacity={0.65} onPress={handlePlayNext}>
      <Icon name='nextMusic' color={theme['c-button-font']} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

const TogglePlayBtn = () => {
  const isPlay = useIsPlay()
  const theme = useTheme()
  const t = useI18n()

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t(isPlay ? 'pause' : 'play')} style={[styles.cotrolBtn, { borderRadius: 24, backgroundColor: theme['c-primary-font'] }]} activeOpacity={0.65} onPress={togglePlay}>
      <Icon name={isPlay ? 'pause' : 'play'} color={theme['c-content-background']} size={BTN_SIZE} />
    </TouchableOpacity>
  )
}

const QueueBtn = () => {
  const theme = useTheme()
  const t = useI18n()
  const [visible, setVisible] = useState(false)

  return (
    <>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('ui_play_queue')} style={styles.cotrolBtn} activeOpacity={0.65} onPress={() => { setVisible(true) }}>
        <Icon name='list-order' color={theme['c-button-font']} size={BTN_SIZE} />
      </TouchableOpacity>
      <PlayQueueModal visible={visible} onClose={() => { setVisible(false) }} />
    </>
  )
}

export default () => {
  const isHorizontalMode = useHorizontalMode()
  return (
    <>
      {/* <TouchableOpacity activeOpacity={0.5} onPress={toggleNextPlayMode}>
        <Text style={{ ...styles.cotrolBtn }}>
          <Icon name={playModeIcon} style={{ color: theme.secondary10 }} size={18} />
        </Text>
      </TouchableOpacity>
    */}
      {/* {btnPrev} */}
      { isHorizontalMode ? <PlayPrevBtn /> : null }
      <TogglePlayBtn />
      <PlayNextBtn />
      <QueueBtn />
    </>
  )
}


const styles = createStyle({
  cotrolBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',

    // backgroundColor: '#ccc',
    shadowOpacity: 1,
    textShadowRadius: 1,
  },
})
