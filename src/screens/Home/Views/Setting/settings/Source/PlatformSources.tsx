import { memo } from 'react'
import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import DorpDownMenu from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import { useSettingValue } from '@/store/setting/hook'
import settingState from '@/store/setting/state'
import { updateSetting } from '@/core/common'
import { sourcePlatforms } from '@/core/music/sourceSettings'
import { useI18n } from '@/lang'
import { useSources } from './useSources'

export default memo(() => {
  const t = useI18n()
  const sources = useSources()
  const mapping = useSettingValue('common.apiSourceByPlatform')
  return <SubTitle title={t('source_sync_platforms')}>
    <Text size={12}>{t('source_sync_platform_tip')}</Text>
    {sourcePlatforms.map(platform => {
      const menus = [{ action: '', label: t('source_sync_inherit') }, ...sources.filter(source => !source.platforms || source.platforms.includes(platform)).map(source => ({ action: source.id, label: source.name }))]
      return <View key={platform} style={{ marginTop: 12 }}>
        <Text size={13}>{t(`source_real_${platform}`)}</Text>
        <DorpDownMenu menus={menus} activeId={mapping[platform] ?? ''} btnStyle={{ paddingVertical: 10, paddingHorizontal: 8 }} onPress={({ action }) => {
          const next = { ...settingState.setting['common.apiSourceByPlatform'] }
          if (action) next[platform] = action
          else delete next[platform]
          updateSetting({ 'common.apiSourceByPlatform': next })
        }}>
          <Text>{menus.find(menu => menu.action == mapping[platform])?.label ?? t('source_sync_inherit')} ▾</Text>
        </DorpDownMenu>
      </View>
    })}
  </SubTitle>
})
