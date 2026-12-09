import { memo } from 'react'

import Section from '../../components/Section'
import ResourceCache from './ResourceCache'
import MetaCache from './MetaCache'
import DislikeList from './DislikeList'
import Log from './Log'
import WebDAV from './WebDAV'
import { useI18n } from '@/lang'

export default memo(() => {
  const t = useI18n()

  return (
    <>
      <Section title={t('setting__other_storage_cache')}>
        <ResourceCache />
        <MetaCache />
      </Section>
      <Section title={t('setting_other')}>
        <WebDAV />
        <DislikeList />
        <Log />
      </Section>
    </>
  )
})
