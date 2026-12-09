import { memo, useRef, useState } from 'react'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { SettingRow } from '@/components/ui/SettingRow'
import { pullUserApiFromServer, pushUserApiToServer } from '@/core/userApiSync'
import { useI18n } from '@/lang'
import { confirmDialog, toast } from '@/utils/tools'
import UserApiEditModal, { type UserApiEditModalType } from '../Basic/UserApiEditModal'

export default memo(() => {
  const t = useI18n()
  const [syncMode, setSyncMode] = useState<LX.Sync.UserApi.SyncMode>('merge')
  const [syncing, setSyncing] = useState<'pull' | 'push' | null>(null)
  const running = useRef(false)
  const modal = useRef<UserApiEditModalType>(null)

  const sync = async(action: 'pull' | 'push') => {
    if (running.current) return
    running.current = true
    setSyncing(action)
    try {
      if (syncMode === 'overwrite') {
        const confirmed = await confirmDialog({
          message: t(action === 'pull' ? 'setting_basic_source_sync_pull_overwrite_confirm' : 'setting_basic_source_sync_push_overwrite_confirm'),
          confirmButtonText: t('confirm_button_text'),
        })
        if (!confirmed) return
      }
      if (action === 'pull') {
        const data = await pullUserApiFromServer(syncMode)
        toast(t('setting_basic_source_sync_pull_success', { count: data.apis.length }))
      } else {
        const meta = await pushUserApiToServer(syncMode)
        toast(t('setting_basic_source_sync_push_success', { count: meta.count }))
      }
    } catch (error: any) {
      const message = error.message ?? String(error)
      toast(message.includes('user_api_push_not_allowed') ? t('source_sync_push_denied') : t('setting_basic_source_sync_failed', { message }), 'long')
    } finally {
      running.current = false
      setSyncing(null)
    }
  }

  return <>
    <SectionHeader title={t('source_sync_management')} />
    <SettingRow title={t('setting_basic_source_user_api_btn')} disabled={!!syncing}
      control={{ type: 'link', onPress: () => { modal.current?.show() } }} />
    <SettingRow title={t('setting_basic_source_sync_mode')} disabled={!!syncing} control={{
      type: 'segmented',
      value: syncMode,
      options: [
        { id: 'merge', label: t('setting_basic_source_sync_mode_merge') },
        { id: 'overwrite', label: t('setting_basic_source_sync_mode_overwrite') },
      ],
      onChange: id => { setSyncMode(id as LX.Sync.UserApi.SyncMode) },
    }} />
    {(['pull', 'push'] as const).map(action => <SettingRow key={action} disabled={!!syncing}
      title={t(action === 'pull' ? 'setting_basic_source_sync_pull_btn' : 'setting_basic_source_sync_push_btn')}
      control={{ type: 'link', detail: syncing === action ? t('setting_basic_source_sync_running') : undefined, onPress: () => { void sync(action) } }} />)}
    <UserApiEditModal ref={modal} />
  </>
})
