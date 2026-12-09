import { useRef, useState } from 'react'
import { StyleSheet, type TextInputProps } from 'react-native'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import Input from '@/components/common/Input'
import { SettingRow, radius, size, space } from '@/components/ui'
import { useTheme } from '@/store/theme/hook'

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
  const dialog = useRef<ConfirmAlertType>(null)
  const [draft, setDraft] = useState('')
  const theme = useTheme()
  const open = () => {
    setDraft(value)
    dialog.current?.setVisible(true)
  }
  const save = () => {
    onSave(draft)
    dialog.current?.setVisible(false)
  }
  return <>
    <SettingRow title={title} disabled={disabled} description={value ? undefined : placeholder}
      control={{ type: 'link', detail: secureTextEntry && value ? '••••••' : value, onPress: open }} />
    <ConfirmAlert title={title} ref={dialog} onConfirm={save} onHide={() => { setDraft('') }}>
      <Input accessibilityLabel={title} value={draft} onChangeText={setDraft} onSubmitEditing={save}
        inputMode={inputMode} placeholder={placeholder} secureTextEntry={secureTextEntry}
        autoCorrect={false} style={[styles.input, { backgroundColor: theme['c-surface-2'] }]} />
    </ConfirmAlert>
  </>
}

const styles = StyleSheet.create({
  input: { minHeight: size.touch, paddingHorizontal: space.medium, borderRadius: radius.card },
})
