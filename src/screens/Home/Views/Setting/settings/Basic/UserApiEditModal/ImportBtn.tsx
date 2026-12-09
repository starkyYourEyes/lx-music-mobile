import { useRef } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { useI18n } from '@/lang'
import { state } from '@/store/userApi'
import { tipDialog } from '@/utils/tools'
import { countLocalUserApis } from '../../Source/useSources'
import ScriptImportExport, { type ScriptImportExportType } from './ScriptImportExport'
import ScriptImportOnline, { type ScriptImportOnlineType } from './ScriptImportOnline'

export default ({ disabled }: { disabled: boolean }) => {
  const t = useI18n()
  const local = useRef<ScriptImportExportType>(null)
  const online = useRef<ScriptImportOnlineType>(null)

  const handleAction = (action: string) => {
    if (countLocalUserApis(state.list) > 20) {
      void tipDialog({ message: t('user_api_max_tip'), btnText: t('ok') })
      return
    }
    if (action === 'local') local.current?.import()
    else online.current?.show()
  }

  return <>
    <SettingRow title={t('user_api_btn_import')} disabled={disabled} control={{
      type: 'select',
      value: '',
      options: [
        { id: 'local', label: t('user_api_btn_import_local') },
        { id: 'online', label: t('user_api_btn_import_online') },
      ],
      onChange: handleAction,
    }} />
    <ScriptImportExport ref={local} />
    <ScriptImportOnline ref={online} />
  </>
}
