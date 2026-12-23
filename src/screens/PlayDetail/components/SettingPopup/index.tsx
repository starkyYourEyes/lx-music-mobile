import { forwardRef, useImperativeHandle, useState } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { Sheet, space } from '@/components/ui'
import { useI18n } from '@/lang'

import SettingArtwork from './settings/SettingArtwork'
import SettingLyricProgress from './settings/SettingLyricProgress'
import SettingVolume from './settings/SettingVolume'
import SettingPlaybackRate from './settings/SettingPlaybackRate'
import SettingLrcFontSize from './settings/SettingLrcFontSize'
import SettingLrcAlign from './settings/SettingLrcAlign'

export interface SettingPopupProps {
  section: 'playback' | 'lyrics'
  direction: 'vertical' | 'horizontal'
  onHide?: () => void
}

export interface SettingPopupType {
  show: () => void
}

export default forwardRef<SettingPopupType, SettingPopupProps>(({ direction, section, onHide }, ref) => {
  const [visible, setVisible] = useState(false)
  const t = useI18n()
  useImperativeHandle(ref, () => ({ show() { setVisible(true) } }), [])

  if (!visible) return null
  return <Sheet onClose={() => {
    setVisible(false)
    onHide?.()
  }} title={t(section == 'lyrics' ? 'player_lyric_settings' : 'setting_player')}>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {section == 'playback'
        ? <>
            <SettingVolume />
            <SettingPlaybackRate />
            <SettingArtwork />
          </>
        : <>
            <SettingLrcFontSize direction={direction} />
            <SettingLrcAlign />
            <SettingLyricProgress />
          </>}
    </ScrollView>
  </Sheet>
})

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  content: { paddingBottom: space.large },
})
