import { memo } from 'react'
import { SettingRow } from '@/components/ui'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import SettingGroup from '../../components/Section'
import FontSize from '../Basic/FontSize'
import Language from '../Basic/Language'
import Artwork from './Artwork'
import Theme from './Theme'

const modes = ['dark', 'light', 'system'] as const

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('theme.mode')
  return <>
    <SettingGroup>
      <SettingRow title={t('setting_theme_mode')} control={{
        type: 'segmented',
        value,
        options: modes.map(id => ({ id, label: t(`setting_theme_mode_${id}`) })),
        onChange: id => { updateSetting({ 'theme.mode': id }) },
      }} />
      <Theme />
      <Artwork />
    </SettingGroup>
    <SettingGroup>
      <FontSize />
      <Language />
    </SettingGroup>
  </>
})
