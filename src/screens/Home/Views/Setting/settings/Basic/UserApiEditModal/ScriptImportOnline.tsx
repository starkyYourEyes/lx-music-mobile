import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { type InputType } from '@/components/common/Input'
import { TextField } from '@/components/ui'
import { useI18n } from '@/lang'
import { httpFetch } from '@/utils/request'
import { toast } from '@/utils/tools'
import { handleImportScript } from './action'

export interface ScriptImportOnlineType {
  show: () => void
}

export default forwardRef<ScriptImportOnlineType, {}>((props, ref) => {
  const t = useI18n()
  const dialog = useRef<ConfirmAlertType>(null)
  const input = useRef<InputType>(null)
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  useImperativeHandle(ref, () => ({
    show() {
      setText('')
      dialog.current?.setVisible(true)
      // The keyboard only comes up for a window that is already shown.
      setTimeout(() => { input.current?.focus() }, 300)
    },
  }), [])

  const url = text.trim()
  const valid = /^https?:\/\/./i.test(url)
  const load = async() => {
    if (!valid || loading) return
    setLoading(true)
    try {
      const script = await httpFetch(url).promise.then(resp => resp.body) as string
      if (script.length > 9_000_000) throw new Error('Too large script')
      void handleImportScript(script)
      dialog.current?.setVisible(false)
    } catch (err: any) {
      toast(t('user_api_import_failed_tip', { message: err.message }), 'long')
    } finally { setLoading(false) }
  }
  return <ConfirmAlert ref={dialog} title={t('user_api_btn_import_online')} disabledConfirm={!valid || loading} onConfirm={() => { void load() }}
    confirmText={t(loading ? 'user_api_btn_import_online_input_loading' : 'user_api_btn_import_online_input_confirm')}>
    <TextField ref={input} value={text} onChangeText={setText} placeholder={t('user_api_btn_import_online_input_tip')} inputMode="url"
      autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={() => { void load() }} />
  </ConfirmAlert>
})
