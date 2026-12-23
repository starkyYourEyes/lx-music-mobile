import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { TextField, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import musicSdk from '@/utils/musicSdk'
import { toast } from '@/utils/tools'

export interface ModalType { show: (source: LX.OnlineSource) => void }
interface Props { onOpenId: (id: string, source: LX.OnlineSource) => void }

export default forwardRef<ModalType, Props>(({ onOpenId }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const sourceNames = useSettingValue('common.sourceNameType')
  const alert = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const pending = useRef<symbol>()
  const [source, setSource] = useState<LX.OnlineSource>('kw')
  const [text, setText] = useState('')
  useImperativeHandle(ref, () => ({
    show(platform) {
      pending.current = undefined
      setSource(platform)
      setText('')
      alert.current?.setVisible(true)
      // The keyboard only comes up for a window that is already shown.
      setTimeout(() => { input.current?.focus() }, 300)
    },
  }), [])

  const confirm = async() => {
    const raw = text.trim().slice(0, 500)
    if (!raw || pending.current) return
    const request = Symbol('open playlist')
    pending.current = request
    try {
      // NetEase's authenticated detail endpoint expects a playlist ID, including for shared links.
      const id: string = source == 'wy' && /^https?:\/\//i.test(raw) ? (await musicSdk.wy.songList.getListId(raw)).id : raw
      if (pending.current != request) return
      alert.current?.setVisible(false)
      onOpenId(id, source)
    } catch {
      if (pending.current == request) toast(t('load_failed'))
    } finally {
      if (pending.current == request) pending.current = undefined
    }
  }

  return <ConfirmAlert ref={alert} title={t('ui_open_playlist_id')} confirmText={t('songlist_open')} disabledConfirm={!text.trim()}
    onConfirm={() => { void confirm() }} onHide={() => { pending.current = undefined }}>
    <View style={styles.content}>
      <TextField ref={input} label={t(`source_${sourceNames}_${source}`)} clearBtn={!!text} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false}
        placeholder={t('songlist_open_input_placeholder')} returnKeyType="go" onSubmitEditing={() => { void confirm() }} />
      <Text size={font.secondary} color={theme['c-text-sub']}>{t('songlist_open_input_tip')}</Text>
    </View>
  </ConfirmAlert>
})

const styles = StyleSheet.create({
  content: { gap: space.medium },
})
