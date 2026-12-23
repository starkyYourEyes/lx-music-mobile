import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { useI18n } from '@/lang'
import { useVersionDownloadProgressUpdated, useVersionInfo } from '@/store/version/hook'
import { showModal } from '@/core/version'
import { getVersionRowText } from '@/core/versionPolicy'
import SettingGroup from '../components/Section'

const currentVer = process.versions.app
export default memo(() => {
  const t = useI18n()
  const versionInfo = useVersionInfo()
  const progress = useVersionDownloadProgressUpdated()
  const { key, values } = getVersionRowText(versionInfo, progress)
  return <SettingGroup>
    <SettingRow title={t('setting_version')} description={t(key, values)}
      control={{ type: 'link', detail: currentVer, onPress: showModal }} />
  </SettingGroup>
})
