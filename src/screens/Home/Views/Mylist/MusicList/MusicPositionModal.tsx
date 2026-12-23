import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { TextField, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'

export interface SelectInfo {
  musicInfo: LX.Music.MusicInfo
  selectedList: LX.Music.MusicInfo[]
  index: number
  listId: string
  single: boolean
}

interface MusicPositionModalProps {
  onUpdatePosition: (info: SelectInfo, position: number) => void
}

export interface MusicPositionModalType {
  show: (listInfo: SelectInfo) => void
}

export default forwardRef<MusicPositionModalType, MusicPositionModalProps>(({ onUpdatePosition }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const dialog = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const [info, setInfo] = useState<SelectInfo | null>(null)
  const [text, setText] = useState('')
  useImperativeHandle(ref, () => ({
    show(listInfo) {
      setInfo(listInfo)
      setText('')
      dialog.current?.setVisible(true)
      // The keyboard only comes up for a window that is already shown.
      setTimeout(() => { input.current?.focus() }, 300)
    },
  }), [])

  const position = parseInt(text)
  const save = () => {
    if (!info || !(position > 0)) return
    dialog.current?.setVisible(false)
    onUpdatePosition(info, position - 1)
  }
  return <ConfirmAlert ref={dialog} title={t('change_position')} disabledConfirm={!(position > 0)} onConfirm={save}>
    <View style={styles.content}>
      {info && <Text size={font.secondary} color={theme['c-text-sub']}>
        {info.selectedList.length
          ? t('change_position_music_multi_title', { num: info.selectedList.length })
          : t('change_position_music_title', { name: info.musicInfo.name })}
      </Text>}
      <TextField ref={input} value={text} onChangeText={text => { setText(text.replace(/\D/g, '')) }} inputMode="numeric" maxLength={6}
        placeholder={t('change_position_tip')} returnKeyType="done" onSubmitEditing={save} />
    </View>
  </ConfirmAlert>
})

const styles = StyleSheet.create({ content: { gap: space.medium } })
