import { useRef, useState } from 'react'
import { SettingRow } from '@/components/ui'
import { useI18n } from '@/lang'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import { confirmDialog, handleReadFile, handleSaveFile, tipDialog, toast } from '@/utils/tools'
import { createFullBackup, restoreFullBackup } from '@/core/backup/full'
import { revertBackup } from '@/core/listeningTimeSync'
import { exitApp } from '@/core/common'

export default () => {
  const t = useI18n()
  const chooser = useRef<ChoosePathType>(null)
  const action = useRef<'import' | 'setting' | 'all'>('all')
  const [busy, setBusy] = useState(false)
  const choose = (next: typeof action.current) => {
    action.current = next
    chooser.current?.show({ title: next == 'import' ? t('setting_backup_restore') : t('setting_backup_all_export_desc'), dirOnly: next != 'import', filter: ['slxmc', 'lxmc', 'json'] })
  }
  const restart = async() => {
    await tipDialog({ message: t('setting_backup_restored'), btnText: t('setting_backup_close_app'), bgClose: false })
    exitApp('backup restored')
  }
  const run = async(path: string) => {
    if (busy) return
    setBusy(true)
    try {
      if (action.current == 'import') {
        const value = await handleReadFile(path)
        if (!await confirmDialog({ message: t('setting_backup_restore_confirm'), confirmButtonText: t('setting_backup_restore_button') })) return
        await restoreFullBackup(value)
        await restart()
      } else {
        const settingsOnly = action.current == 'setting'
        const backup = await createFullBackup(settingsOnly)
        await handleSaveFile(`${path}/lx_${settingsOnly ? 'setting' : 'all_data'}_${Date.now()}.slxmc`, backup)
        toast(t('setting_backup_part_export_list_tip_success'))
      }
    } catch (error: any) { toast(String(error.message), 'long') } finally { setBusy(false) }
  }
  const recover = async() => {
    if (!await confirmDialog({ message: t('setting_backup_revert_confirm'), confirmButtonText: t('setting_backup_revert_button') })) return
    setBusy(true)
    try { await revertBackup(); await restart() } catch (error: any) { toast(String(error.message), 'long') } finally { setBusy(false) }
  }
  return <>
    <SettingRow disabled={busy} title={t('setting_backup_full_export')} description={t('setting_backup_full_contents')}
      control={{ type: 'link', onPress: () => { choose('all') } }} />
    <SettingRow disabled={busy} title={t('setting_backup_part_export_setting')} description={t('setting_backup_part_export_setting_desc')}
      control={{ type: 'link', onPress: () => { choose('setting') } }} />
    <SettingRow disabled={busy} title={t('setting_backup_restore')} description={t('setting_backup_all_import_desc')}
      control={{ type: 'link', onPress: () => { choose('import') } }} />
    <SettingRow disabled={busy} title={t('setting_backup_revert')} control={{ type: 'link', onPress: () => { void recover() } }} />
    <ChoosePath ref={chooser} onConfirm={path => { void run(path) }} />
  </>
}
