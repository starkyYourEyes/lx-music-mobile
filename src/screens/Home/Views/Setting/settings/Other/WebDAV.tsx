import { memo, useState } from 'react'
import EditableSettingRow from '../../components/EditableSettingRow'
import SettingGroup from '../../components/Section'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { refreshWebDAVList } from '@/core/list'
import { testWebDAV } from '@/core/webdav'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { log } from '@/utils/log'
import { toast } from '@/utils/tools'

export default memo(() => {
  const t = useI18n()
  const url = useSettingValue('webdav.url')
  const username = useSettingValue('webdav.username')
  const password = useSettingValue('webdav.password')
  const autoRefresh = useSettingValue('webdav.autoRefresh')
  const [testing, setTesting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const handleAutoRefreshChange = (enabled: boolean) => {
    updateSetting({ 'webdav.autoRefresh': enabled })
  }
  const handleTest = () => {
    if (testing) return
    setTesting(true)
    void testWebDAV({ url, username, password }).then(() => {
      toast(t('setting_webdav_test_success'))
    }).catch((err: any) => {
      log.error(err)
      toast(`${t('setting_webdav_test_failed')}: ${err.message as string}`)
    }).finally(() => {
      setTesting(false)
    })
  }
  const handleRefresh = () => {
    if (refreshing) return
    setRefreshing(true)
    void refreshWebDAVList().then(() => {
      toast(t('list_webdav_refresh_success'))
    }).catch((err: any) => {
      log.error(err)
      toast(`${t('list_webdav_refresh_failed')}: ${err.message as string}`)
    }).finally(() => {
      setRefreshing(false)
    })
  }

  return <>
    <SettingGroup>
      <EditableSettingRow title={t('setting_webdav_url')} placeholder={t('setting_webdav_url_placeholder')}
        inputMode="url" value={url} onSave={value => { updateSetting({ 'webdav.url': value.trim() }) }} />
      <EditableSettingRow title={t('setting_webdav_username')} placeholder={t('setting_webdav_username_placeholder')}
        value={username} onSave={value => { updateSetting({ 'webdav.username': value.trim() }) }} />
      <EditableSettingRow title={t('setting_webdav_password')} placeholder={t('setting_webdav_password_placeholder')}
        secureTextEntry value={password} onSave={value => { updateSetting({ 'webdav.password': value }) }} />
      <SettingRow title={t('setting_webdav_test')} disabled={testing}
        control={{ type: 'link', act: true, detail: testing ? t('loading') : undefined, onPress: handleTest }} />
    </SettingGroup>
    <SettingGroup>
      <SettingRow title={t('setting_webdav_auto_refresh')} control={{ type: 'switch', value: autoRefresh, onChange: handleAutoRefreshChange }} />
      <SettingRow title={t('setting_webdav_refresh')} disabled={refreshing}
        control={{ type: 'link', act: true, detail: refreshing ? t('loading') : undefined, onPress: handleRefresh }} />
    </SettingGroup>
  </>
})
