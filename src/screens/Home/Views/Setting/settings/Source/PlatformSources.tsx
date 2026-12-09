import { memo } from 'react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SettingRow } from '@/components/ui/SettingRow'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { updateSetting } from '@/core/common'
import { sourcePlatforms } from '@/core/music/sourceSettings'
import { useI18n } from '@/lang'
import { toSourceMenuItem, useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const mapping = useSettingValue('common.apiSourceByPlatform')
  return <>
    <SectionHeader title={t('source_sync_platforms')} />
    {sourcePlatforms.map((platform, index) => {
      const options = [{ id: '', label: t('source_sync_inherit') }, ...sources
        .filter(source => !source.platforms || source.platforms.includes(platform)).map(toSourceMenuItem)]
      return <SettingRow key={platform} title={t(`source_real_${platform}`)}
        description={index === 0 ? t('source_sync_platform_tip') : undefined} control={{
          type: 'select',
          options,
          value: mapping[platform] ?? '',
          onChange: id => {
            const next = { ...settingState.setting['common.apiSourceByPlatform'] }
            if (id) next[platform] = id
            else delete next[platform]
            updateSetting({ 'common.apiSourceByPlatform': next })
          },
        }} />
    })}
  </>
})
