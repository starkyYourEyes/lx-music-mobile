import { memo } from 'react'
import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'
import Part from './Part'
import Full from './Full'

export default memo(() => {
  const t = useI18n()
  return <>
    <SettingGroup title={t('setting_backup_part')} description={t('setting_backup_part_desc')}>
      <Part />
    </SettingGroup>
    <SettingGroup title={t('setting_backup_all')}>
      <Full />
    </SettingGroup>
  </>
})
