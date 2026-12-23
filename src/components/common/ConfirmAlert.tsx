import { forwardRef, useImperativeHandle, useRef } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import Dialog, { type DialogType } from './Dialog'
import DialogActions from './DialogActions'
import Text from '@/components/ui/Text'
import { font, space } from '@/components/ui/tokens'
import { useI18n } from '@/lang/index'
import { useTheme } from '@/store/theme/hook'

export interface ConfirmAlertProps {
  onCancel?: () => void
  onHide?: () => void
  onConfirm?: () => void
  keyHide?: boolean
  bgHide?: boolean
  /** Only where the cancel button does more than closing. */
  closeBtn?: boolean
  title?: string
  text?: string
  cancelText?: string
  confirmText?: string
  showConfirm?: boolean
  disabledConfirm?: boolean
  reverseBtn?: boolean
  children?: React.ReactNode | React.ReactNode[]
}

export interface ConfirmAlertType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<ConfirmAlertType, ConfirmAlertProps>(({
  onHide,
  onCancel,
  onConfirm = () => {},
  keyHide,
  bgHide,
  closeBtn = false,
  title = '',
  text = '',
  cancelText = '',
  confirmText = '',
  showConfirm = true,
  disabledConfirm = false,
  children,
  reverseBtn = false,
}: ConfirmAlertProps, ref) => {
  const t = useI18n()
  const theme = useTheme()

  const dialogRef = useRef<DialogType>(null)

  useImperativeHandle(ref, () => ({
    setVisible(visible: boolean) {
      dialogRef.current?.setVisible(visible)
    },
  }))

  const handleCancel = () => {
    onCancel?.()
    dialogRef.current?.setVisible(false)
  }

  return (
    <Dialog onHide={onHide} keyHide={keyHide} bgHide={bgHide} closeBtn={closeBtn} title={title} ref={dialogRef}>
      <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps={'always'}>
        {children ?? <Text size={font.title - 1} color={theme['c-text']}>{text}</Text>}
      </ScrollView>
      <DialogActions reverse={reverseBtn} actions={[
        { label: cancelText || t('cancel'), primary: !showConfirm, onPress: handleCancel },
        ...(showConfirm ? [{ label: confirmText || t('confirm'), primary: true, disabled: disabledConfirm, onPress: onConfirm }] : []),
      ]} />
    </Dialog>
  )
})

const styles = StyleSheet.create({
  body: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: space.panel, paddingTop: space.tiny },
})
