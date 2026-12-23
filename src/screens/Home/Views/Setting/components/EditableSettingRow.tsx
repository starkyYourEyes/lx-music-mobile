import { useRef, useState } from 'react'
import { type TextInputProps } from 'react-native'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { SettingRow, TextField } from '@/components/ui'
import { useI18n } from '@/lang'

interface Props {
  title: string
  value: string
  placeholder: string
  onSave: (value: string) => void
  secureTextEntry?: boolean
  inputMode?: TextInputProps['inputMode']
  disabled?: boolean
}

export default function EditableSettingRow({ title, value, placeholder, onSave, secureTextEntry, inputMode, disabled }: Props) {
  const t = useI18n()
  const dialog = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const [draft, setDraft] = useState('')
  const open = () => {
    setDraft(value)
    dialog.current?.setVisible(true)
    // The keyboard only comes up for a window that is already shown.
    setTimeout(() => { input.current?.focus() }, 300)
  }
  const save = () => {
    onSave(draft)
    dialog.current?.setVisible(false)
  }
  return <>
    <SettingRow title={title} disabled={disabled}
      control={{ type: 'link', detail: !value ? t('setting_not_set') : secureTextEntry ? '••••••' : value, onPress: open }} />
    <ConfirmAlert title={title} ref={dialog} confirmText={t('metadata_edit_modal_confirm')} onConfirm={save} onHide={() => { setDraft('') }}>
      <TextField ref={input} accessibilityLabel={title} value={draft} onChangeText={setDraft} onSubmitEditing={save} returnKeyType="done"
        inputMode={inputMode} placeholder={placeholder} secureTextEntry={secureTextEntry} autoCapitalize="none" autoCorrect={false} />
    </ConfirmAlert>
  </>
}
