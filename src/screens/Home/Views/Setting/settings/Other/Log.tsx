import { memo, useRef, useState, useEffect } from 'react'
import { View } from 'react-native'
import { getLogs, clearLogs } from '@/utils/log'
import { clipboardWriteText, toast } from '@/utils/tools'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { SettingRow, font } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const alertRef = useRef<ConfirmAlertType>(null)
  const [logText, setLogText] = useState('')
  const mounted = useRef(false)
  const [syncLog, setSyncLog] = useState(global.lx.isEnableSyncLog)
  const [userApiLog, setUserApiLog] = useState(global.lx.isEnableUserApiLog)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const read = async() => {
    const log = await getLogs()
    if (mounted.current) setLogText(log.split(/^----lx log----\n|\n----lx log----\n|\n----lx log----$/).reverse().join('\n\n').trim())
  }
  const open = () => {
    void read().catch((error: Error) => { toast(error.message, 'long') })
    alertRef.current?.setVisible(true)
  }
  const clear = async() => {
    try {
      await clearLogs()
      toast(t('setting_other_log_tip_clean_success'))
      await read()
    } catch (error: any) { toast(String(error.message), 'long') }
  }
  const copy = () => {
    clipboardWriteText(logText)
    toast(t('copy_name_tip'))
  }

  return <>
    <SettingRow title={t('setting_other_log_sync_log')} control={{
      type: 'switch',
      value: syncLog,
      onChange(enabled) {
        global.lx.isEnableSyncLog = enabled
        setSyncLog(enabled)
      },
    }} />
    <SettingRow title={t('setting_other_log_user_api_log')} control={{
      type: 'switch',
      value: userApiLog,
      onChange(enabled) {
        global.lx.isEnableUserApiLog = enabled
        setUserApiLog(enabled)
      },
    }} />
    <SettingRow title={t('setting_other_log_btn_show')} control={{ type: 'link', onPress: open }} />
    <ConfirmAlert ref={alertRef} title={t('setting_other_log_btn_show')} cancelText={t('setting_other_log_btn_hide')}
      confirmText={t('setting_other_log_btn_clean')} onConfirm={() => { void clear() }} showConfirm={!!logText} reverseBtn>
      {logText ? <SettingRow title={t('setting_basic_share_type_clipboard')} control={{ type: 'link', onPress: copy }} /> : null}
      <View onStartShouldSetResponder={() => true}>
        <Text selectable size={font.secondary} color={theme['c-text']}>{logText || t('setting_other_log_tip_null')}</Text>
      </View>
    </ConfirmAlert>
  </>
})
