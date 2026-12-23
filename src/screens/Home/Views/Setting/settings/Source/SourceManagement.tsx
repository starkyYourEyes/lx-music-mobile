import { memo, useRef } from 'react'
import { SettingRow } from '@/components/ui/SettingRow'
import { useI18n } from '@/lang'
import SettingGroup from '../../components/Section'
import SourceName from '../Basic/SourceName'
import UserApiEditModal, { type UserApiEditModalType } from '../Basic/UserApiEditModal'

export default memo(() => {
  const t = useI18n()
  const modal = useRef<UserApiEditModalType>(null)

  return <SettingGroup title={t('source_sync_management')}>
    <SettingRow title={t('setting_basic_source_user_api_btn')}
      control={{ type: 'link', onPress: () => { modal.current?.show() } }} />
    <SourceName />
    <UserApiEditModal ref={modal} />
  </SettingGroup>
})
