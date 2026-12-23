import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { ActionSheet } from '@/components/ui/ActionSheet'
import { PillButton } from '@/components/ui/PillButton'
import { space } from '@/components/ui/tokens'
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
  const choose = () => {
    void ActionSheet.show({
      header: { title: t('user_api_btn_import') },
      items: [
        { id: 'local', icon: 'music-folder', label: t('user_api_btn_import_local') },
        { id: 'online', icon: 'link', label: t('user_api_btn_import_online') },
      ],
      onSelect: handleAction,
    })
  }

  return <View style={styles.footer}>
    <PillButton primary icon="import" label={t('user_api_btn_import')} disabled={disabled} onPress={choose} />
    <ScriptImportExport ref={local} />
    <ScriptImportOnline ref={online} />
  </View>
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space.gutter, paddingVertical: space.medium },
})
