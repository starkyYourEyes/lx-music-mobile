import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { TextField } from '@/components/ui'
import { updateUserList } from '@/core/list'
import { createNamedList } from '@/core/listProfile/createList'
import { useI18n } from '@/lang'
import { errorText } from '@/utils/errorText'
import { toast } from '@/utils/tools'

export interface ListNameEditType {
  showCreate: (position: number) => void
  show: (listInfo: LX.List.UserListInfo) => void
}

export default forwardRef<ListNameEditType, {}>((props, ref) => {
  const t = useI18n()
  const dialog = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const [target, setTarget] = useState<LX.List.UserListInfo | number>(0)
  const [name, setName] = useState('')

  const open = (target: LX.List.UserListInfo | number, name: string) => {
    setTarget(target)
    setName(name)
    dialog.current?.setVisible(true)
    // The keyboard only comes up for a window that is already shown.
    setTimeout(() => { input.current?.focus() }, 300)
  }
  useImperativeHandle(ref, () => ({
    showCreate(position) { open(position, '') },
    show(listInfo) { open(listInfo, listInfo.name) },
  }), [])

  const create = typeof target == 'number'
  const save = () => {
    const label = name.trim()
    if (!label) return
    dialog.current?.setVisible(false)
    void (create ? createNamedList(label, target) : updateUserList([{ ...target, name: label }]))
      .catch((error: any) => { toast(errorText(error)) })
  }

  return <ConfirmAlert ref={dialog} title={t(create ? 'list_create' : 'list_rename_title')} disabledConfirm={!name.trim()}
    confirmText={t(create ? 'list_create_done' : 'metadata_edit_modal_confirm')} onConfirm={save}>
    <TextField ref={input} value={name} onChangeText={setName} maxLength={100} selectTextOnFocus returnKeyType="done" onSubmitEditing={save}
      placeholder={create ? t('list_create_input_placeholder') : target.name} accessibilityLabel={t('list_create_input_placeholder')} />
  </ConfirmAlert>
})
