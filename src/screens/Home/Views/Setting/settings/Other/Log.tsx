import { memo, useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { getLogs, clearLogs } from '@/utils/log'
import { clipboardWriteText, toast } from '@/utils/tools'
import { EmptyState, PillButton, SettingRow, Sheet, font, space } from '@/components/ui'
import Text from '@/components/ui/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [log, setLog] = useState<string | null>(null)
  const mounted = useRef(false)
  const [syncLog, setSyncLog] = useState(global.lx.isEnableSyncLog)
  const [userApiLog, setUserApiLog] = useState(global.lx.isEnableUserApiLog)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const open = async() => {
    try {
      const text = await getLogs()
      if (mounted.current) setLog(text.split(/^----lx log----\n|\n----lx log----\n|\n----lx log----$/).reverse().join('\n\n').trim())
    } catch (error: any) { toast(String(error.message), 'long') }
  }
  const clear = async() => {
    try {
      await clearLogs()
      toast(t('setting_other_log_tip_clean_success'))
      await open()
    } catch (error: any) { toast(String(error.message), 'long') }
  }

  return <SettingGroup>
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
    <SettingRow title={t('setting_other_log_btn_show')} control={{ type: 'link', onPress: () => { void open() } }} />
    {log != null && <Sheet height={0.85} title={t('setting_other_log_btn_show')} onClose={() => { setLog(null) }}>
      {log
        ? <>
            <ScrollView style={styles.log} contentContainerStyle={styles.text}>
              <Text selectable size={font.caption} color={theme['c-text']}>{log}</Text>
            </ScrollView>
            <View style={styles.footer}>
              <PillButton label={t('setting_other_log_btn_clean')} onPress={() => { void clear() }} />
              <PillButton primary icon="copy" label={t('setting_basic_share_type_clipboard')} onPress={() => {
                clipboardWriteText(log)
                toast(t('copy_name_tip'))
              }} />
            </View>
          </>
        : <EmptyState icon="file" title={t('setting_other_log_tip_null')} />}
    </Sheet>}
  </SettingGroup>
})

const styles = StyleSheet.create({
  log: { flex: 1 },
  text: { paddingHorizontal: space.gutter, paddingBottom: space.small },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.small, paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
