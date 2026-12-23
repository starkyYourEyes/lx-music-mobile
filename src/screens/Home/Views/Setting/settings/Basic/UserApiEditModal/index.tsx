import { forwardRef, useImperativeHandle, useState } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { Sheet } from '@/components/ui/Sheet'
import { useI18n } from '@/lang'
import { openUrl } from '@/utils/tools'
import List from './List'
import ImportBtn from './ImportBtn'

export interface UserApiEditModalType {
  show: () => void
}

export default forwardRef<UserApiEditModalType>((_, ref) => {
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const t = useI18n()
  useImperativeHandle(ref, () => ({ show: () => { setVisible(true) } }))
  const close = () => { if (!busy) setVisible(false) }

  return visible ? <Sheet height={0.92} title={t('user_api_title')} onClose={close}>
    <List onBusyChange={setBusy}>
      <SettingRow title={t('user_api_readme') + 'FAQ'} description={t('user_api_note')} disabled={busy}
        control={{ type: 'link', onPress: () => { void openUrl('https://lyswhut.github.io/lx-music-doc/mobile/custom-source') } }} />
    </List>
    <ImportBtn disabled={busy} />
  </Sheet> : null
})
