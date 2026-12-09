import { memo } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { openUrl } from '@/utils/tools'
import { useI18n } from '@/lang'
import SourceName from '../Basic/SourceName'
import PrimarySource from './PrimarySource'
import PlatformSources from './PlatformSources'
import FallbackSources from './FallbackSources'
import SourceManagement from './SourceManagement'

export default memo(() => {
  const t = useI18n()
  return <>
    <PrimarySource />
    <PlatformSources />
    <FallbackSources />
    <SourceManagement />
    <SourceName />
    <SettingRow title={t('source_sync_gd_about')}
      description={[t('source_sync_gd_notice'), t('source_sync_preload_notice')].join('\n\n')}
      control={{ type: 'link', detail: t('source_sync_provider'), onPress: () => { void openUrl('https://music-api.gdstudio.xyz/') } }} />
  </>
})
