import type { SheetOptions } from '@/components/ui/ActionSheet'
import type { AlertProps } from './showAlert'

type DialogRequest = { type: 'sheet', options: SheetOptions } | { type: 'alert', options: AlertProps } | { type: 'version', onClosed: () => void }

export interface HostedDialog {
  key: number
  request: DialogRequest
  dismiss: (onRemoved?: () => void) => boolean
}

let present: ((request: DialogRequest) => number) | undefined

export const presentDialog = (request: DialogRequest) => present?.(request)

// Home owns the dialogs for the lifetime of the navigation stack. Removing a
// dialog here lets RN drop its native host while the React root is still alive.
export function attachDialogHost(render: (dialogs: HostedDialog[], onCommit?: () => void) => void) {
  let dialogs: HostedDialog[] = []
  let nextKey = 1
  const show = (request: DialogRequest) => {
    const dialog: HostedDialog = {
      key: nextKey++,
      request,
      dismiss(onRemoved) {
        if (!dialogs.includes(dialog)) return false
        dialogs = dialogs.filter(entry => entry !== dialog)
        render(dialogs, onRemoved)
        return true
      },
    }
    dialogs = [...dialogs, dialog]
    render(dialogs)
    return dialog.key
  }
  present = show
  return () => {
    if (present === show) present = undefined
    const pending = dialogs
    dialogs = []
    for (const { request } of pending) {
      if (request.type === 'alert') request.options.onResult(null)
      else if (request.type === 'version') request.onClosed()
    }
  }
}
