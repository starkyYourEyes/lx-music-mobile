import { Alert } from 'react-native'
import { Navigation } from 'react-native-navigation'
import { ALERT_SCREEN } from './screenNames'

export interface AlertProps {
  title: string
  message: string
  labels: string[]
  cancelable: boolean
  onResult: (index: number | null) => void
}

export function showAlert(title: string, message: string, buttons: Array<{ text: string, onPress?: () => void }>,
  options?: { cancelable?: boolean, onDismiss?: () => void }) {
  let settled = false
  const onResult = (index: number | null) => {
    if (settled) return
    settled = true
    if (index == null) options?.onDismiss?.()
    else buttons[index].onPress?.()
  }
  const passProps: AlertProps = { title, message, labels: buttons.map(button => button.text), cancelable: !!options?.cancelable, onResult }
  void Navigation.showOverlay({
    component: {
      name: ALERT_SCREEN,
      passProps,
      options: { layout: { componentBackgroundColor: 'transparent' }, overlay: { interceptTouchOutside: true } },
    },
  }).catch(() => { if (!settled) Alert.alert(title, message, buttons, options) })
}
