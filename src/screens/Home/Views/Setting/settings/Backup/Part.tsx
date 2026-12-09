import { memo, useRef } from 'react'
import { SettingRow } from '@/components/ui'
import { useI18n } from '@/lang'
import ListImportExport, { type ListImportExportType } from './ListImportExport'

export default memo(() => {
  const t = useI18n()
  const chooser = useRef<ListImportExportType>(null)
  return <>
    <SettingRow title={t('setting_backup_part_import_list')} description={t('setting_backup_part_import_list_desc')}
      control={{ type: 'link', onPress: () => chooser.current?.import() }} />
    <SettingRow title={t('setting_backup_part_export_list')} description={t('setting_backup_part_export_list_desc')}
      control={{ type: 'link', onPress: () => chooser.current?.export() }} />
    <ListImportExport ref={chooser} />
  </>
})
