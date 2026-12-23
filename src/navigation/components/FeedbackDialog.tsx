import { useEffect, useRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import DialogActions from '@/components/common/DialogActions'
import Text from '@/components/ui/Text'
import { font, space } from '@/components/ui/tokens'
import { useTheme } from '@/store/theme/hook'
import type { AlertProps } from '../showAlert'

export default function FeedbackDialog({ title, message, labels, danger, cancelable, onResult, dismiss }: AlertProps & { dismiss: () => boolean }) {
  const theme = useTheme()
  const dialog = useRef<DialogType>(null)
  const selected = useRef<number | null>(null)
  useEffect(() => {
    dialog.current?.setVisible(true)
  }, [])
  return <Dialog ref={dialog} title={title} closeBtn={false} bgHide={cancelable} keyHide={cancelable} onHide={() => {
    if (dismiss()) onResult(selected.current)
  }}>
    <ScrollView style={styles.message} contentContainerStyle={styles.content}>
      <Text size={title ? font.title - 1 : font.title} color={theme[title ? 'c-text-sub' : 'c-text']} selectable>{message}</Text>
    </ScrollView>
    <DialogActions actions={labels.map((label, index) => ({
      label,
      primary: index == labels.length - 1,
      danger: danger && index == labels.length - 1,
      onPress: () => {
        selected.current = index
        dialog.current?.setVisible(false)
      },
    }))} />
  </Dialog>
}

const styles = StyleSheet.create({
  message: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: space.panel },
})
