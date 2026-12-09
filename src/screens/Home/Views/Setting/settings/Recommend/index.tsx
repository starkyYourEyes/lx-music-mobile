import { memo, useRef, useState } from 'react'
import { SettingRow } from '@/components/ui'
import Popup, { type PopupType } from '@/components/common/Popup'
import { useI18n } from '@/lang'
import SectionOrder from './SectionOrder'
import DailySongTags from './DailySongTags'

export default memo(() => {
  const t = useI18n()
  const popup = useRef<PopupType>(null)
  const [editor, setEditor] = useState<'order' | 'tags' | null>(null)
  const open = (next: 'order' | 'tags') => {
    setEditor(next)
    popup.current?.setVisible(true)
  }
  return <>
    <SettingRow title={t('setting_recommend_order')} control={{ type: 'link', onPress: () => { open('order') } }} />
    <SettingRow title={t('setting_recommend_styles')} description={t('recommend_daily_tag_tip')}
      control={{ type: 'link', onPress: () => { open('tags') } }} />
    <Popup ref={popup} title={t(editor == 'order' ? 'setting_recommend_order' : 'setting_recommend_styles')} onHide={() => { setEditor(null) }}>
      {editor == 'order' && <SectionOrder />}
      {editor == 'tags' && <DailySongTags />}
    </Popup>
  </>
})
