import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import Input from '@/components/common/Input'
import Text from '@/components/ui/Text'
import { font, size, space } from '@/components/ui/tokens'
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
  const pending = useRef<symbol>()
  const [source, setSource] = useState<LX.OnlineSource>('kw')
  const [text, setText] = useState('')
  useImperativeHandle(ref, () => ({
    show(platform) {
      pending.current = undefined
      setSource(platform)
      setText('')
      alert.current?.setVisible(true)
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

  return <ConfirmAlert ref={alert} title={t('ui_open_playlist_id')} disabledConfirm={!text.trim()}
    onConfirm={() => { void confirm() }} onHide={() => { pending.current = undefined }}>
    <View style={styles.content}>
      <Text size={font.title} color={theme['c-text']}>{t(`source_${sourceNames}_${source}`)}</Text>
      <Input autoFocus clearBtn value={text} onChangeText={setText}
        placeholder={t('songlist_open_input_placeholder')} accessibilityLabel={t('songlist_open_input_placeholder')}
        style={[styles.input, { backgroundColor: theme['c-surface-2'] }]} returnKeyType="go" onSubmitEditing={() => { void confirm() }} />
      <Text size={font.secondary} color={theme['c-text-sub']}>{t('songlist_open_input_tip')}</Text>
    </View>
  </ConfirmAlert>
})

const styles = StyleSheet.create({
  content: { gap: space.medium },
  input: { minHeight: size.touch, paddingHorizontal: space.small },
})
