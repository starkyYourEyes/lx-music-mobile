import { memo, useState } from 'react'
import { SettingRow } from '@/components/ui'
import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'
import SectionOrder from './SectionOrder'
import DailySongTags from './DailySongTags'

export default memo(() => {
  const t = useI18n()
  const [editing, setEditing] = useState(false)
  return <>
    <SectionOrder />
    <SettingGroup>
      <SettingRow title={t('setting_recommend_styles')} description={t('recommend_daily_tag_tip')}
        control={{ type: 'link', onPress: () => { setEditing(true) } }} />
    </SettingGroup>
    {editing && <DailySongTags onClose={() => { setEditing(false) }} />}
  </>
})
