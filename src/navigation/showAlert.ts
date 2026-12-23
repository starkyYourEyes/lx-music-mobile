import { Alert } from 'react-native'
import { presentDialog } from './dialogHost'

export interface AlertProps {
  title: string
  message: string
  labels: string[]
  /** The last button removes something for good. */
  danger?: boolean
  cancelable: boolean
  onResult: (index: number | null) => void
}

export function showAlert(title: string, message: string, buttons: Array<{ text: string, style?: 'destructive', onPress?: () => void }>,
  options?: { cancelable?: boolean, onDismiss?: () => void }) {
  let settled = false
  const onResult = (index: number | null) => {
    if (settled) return
    settled = true
    if (index == null) options?.onDismiss?.()
    else buttons[index].onPress?.()
  }
  const passProps: AlertProps = {
    title,
    message,
    labels: buttons.map(button => button.text),
    danger: buttons.at(-1)?.style == 'destructive',
    cancelable: !!options?.cancelable,
    onResult,
  }
  if (presentDialog({ type: 'alert', options: passProps }) == null) Alert.alert(title, message, buttons, options)
}
