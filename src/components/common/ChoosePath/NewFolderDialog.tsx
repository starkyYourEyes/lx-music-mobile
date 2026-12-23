import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { TextField } from '@/components/ui'
import { useI18n } from '@/lang'
import { mkdir } from '@/utils/fs'
import { toast } from '@/utils/tools'

export interface NewFolderType {
  show: (path: string) => void
}

export default forwardRef<NewFolderType, { onCreated: (name: string) => void }>(({ onCreated }, ref) => {
  const t = useI18n()
  const dialog = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const [parent, setParent] = useState('')
  const [text, setText] = useState('')
  useImperativeHandle(ref, () => ({
    show(path) {
      setParent(path)
      setText('')
      dialog.current?.setVisible(true)
      // The keyboard only comes up for a window that is already shown.
      setTimeout(() => { input.current?.focus() }, 300)
    },
  }), [])

  const name = text.trim()
  const create = () => {
    if (!name) return
    if (/[\\/:*?#"<>|]/.test(name)) {
      toast(t('create_new_folder_error_tip'), 'long')
      return
    }
    dialog.current?.setVisible(false)
    void mkdir(`${parent}/${name}`).then(() => { onCreated(name) })
      .catch((err: any) => { toast(t('folder_create_failed', { message: err.message })) })
  }
  return <ConfirmAlert ref={dialog} title={t('create_new_folder')} disabledConfirm={!name} confirmText={t('list_create_done')} onConfirm={create}>
    <TextField ref={input} value={text} onChangeText={setText} placeholder={t('create_new_folder_tip')} returnKeyType="done" onSubmitEditing={create} />
  </ConfirmAlert>
})
