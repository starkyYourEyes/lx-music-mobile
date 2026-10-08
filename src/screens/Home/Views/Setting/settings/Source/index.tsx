import { memo } from 'react'

import Section from '../../components/Section'
import PrimarySource from './PrimarySource'
import PlatformSources from './PlatformSources'
import FallbackSources from './FallbackSources'
import SourceManagement from './SourceManagement'
import SubTitle from '../../components/SubTitle'
import Text from '@/components/common/Text'
import Button from '../../components/Button'
import { openUrl } from '@/utils/tools'
import SourceName from '../Basic/SourceName'
import { useI18n } from '@/lang/i18n'

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_basic_source')}>
      <PrimarySource />
      <PlatformSources />
      <FallbackSources />
      <SourceManagement />
      <SourceName />
      <SubTitle title={t('source_sync_gd_about')}>
        <Text size={12}>{t('source_sync_gd_notice')}</Text>
        <Text size={12} style={{ marginTop: 8 }}>{t('source_sync_preload_notice')}</Text>
        <Button onPress={() => { void openUrl('https://music-api.gdstudio.xyz/') }}>{t('source_sync_provider')}</Button>
      </SubTitle>
    </Section>
  )
})
