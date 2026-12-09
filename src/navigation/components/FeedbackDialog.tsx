import { useEffect, useRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { Navigation } from 'react-native-navigation'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import DialogActions from '@/components/common/DialogActions'
import Text from '@/components/ui/Text'
import { font, space } from '@/components/ui/tokens'
import type { AlertProps } from '../showAlert'

export default function FeedbackDialog({ componentId, title, message, labels, cancelable, onResult }: AlertProps & { componentId: string }) {
  const dialog = useRef<DialogType>(null)
  const selected = useRef<number | null>(null)
  const closing = useRef(false)
  useEffect(() => {
    dialog.current?.setVisible(true)
    return () => { onResult(selected.current) }
  }, [onResult])
  return <Dialog ref={dialog} title={title} closeBtn={false} bgHide={cancelable} keyHide={cancelable} onHide={() => {
    if (closing.current) return
    closing.current = true
    void Navigation.dismissOverlay(componentId).finally(() => { onResult(selected.current) }).catch(() => {})
  }}>
    <ScrollView style={styles.message}><Text size={font.title} selectable>{message}</Text></ScrollView>
    <DialogActions actions={labels.map((label, index) => ({
      label,
      primary: index == labels.length - 1,
      onPress: () => {
        if (closing.current) return
        selected.current = index
        dialog.current?.setVisible(false)
      },
    }))} />
  </Dialog>
}

const styles = StyleSheet.create({ message: { flexGrow: 0, margin: space.gutter } })
