import { memo, useCallback, useRef, useState } from 'react'

import { View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import Button from '../../components/Button'
import UserApiEditModal, { type UserApiEditModalType } from '../Basic/UserApiEditModal'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { pullUserApiFromServer, pushUserApiToServer } from '@/core/userApiSync'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [syncMode, setSyncMode] = useState<LX.Sync.UserApi.SyncMode>('merge')
  const [syncing, setSyncing] = useState(false)
  const modalRef = useRef<UserApiEditModalType>(null)
  const handleShow = () => {
    modalRef.current?.show()
  }
  const handleSetSyncMode = useCallback((mode: LX.Sync.UserApi.SyncMode) => {
    setSyncMode(mode)
  }, [])
  const confirmOverwrite = useCallback(async(action: 'pull' | 'push') => {
    if (syncMode != 'overwrite') return true
    return confirmDialog({
      message: t(action == 'pull' ? 'setting_basic_source_sync_pull_overwrite_confirm' : 'setting_basic_source_sync_push_overwrite_confirm'),
      confirmButtonText: t('confirm_button_text'),
    })
  }, [syncMode, t])
  const handlePull = useCallback(() => {
    void (async() => {
      if (!await confirmOverwrite('pull')) return
      setSyncing(true)
      try {
        const data = await pullUserApiFromServer(syncMode)
        toast(t('setting_basic_source_sync_pull_success', { count: data.apis.length }))
      } catch (err: any) {
        toast(t('setting_basic_source_sync_failed', { message: err.message ?? String(err) }), 'long')
      } finally {
        setSyncing(false)
      }
    })()
  }, [confirmOverwrite, syncMode, t])
  const handlePush = useCallback(() => {
    void (async() => {
      if (!await confirmOverwrite('push')) return
      setSyncing(true)
      try {
        const meta = await pushUserApiToServer(syncMode)
        toast(t('setting_basic_source_sync_push_success', { count: meta.count }))
      } catch (err: any) {
        toast(String(err.message).includes('user_api_push_not_allowed') ? t('source_sync_push_denied') : t('setting_basic_source_sync_failed', { message: err.message ?? String(err) }), 'long')
      } finally {
        setSyncing(false)
      }
    })()
  }, [confirmOverwrite, syncMode, t])

  return (
    <SubTitle title={t('source_sync_management')}>
      <View style={styles.btn}>
        <Button disabled={syncing} onPress={handleShow}>{t('setting_basic_source_user_api_btn')}</Button>
      </View>
      <View style={styles.sync}>
        <Text style={styles.syncTitle} size={13} color={theme['c-500']}>{t('setting_basic_source_sync_mode')}</Text>
        <View style={styles.syncModes}>
          <CheckBox marginBottom={5} check={syncMode == 'merge'} label={t('setting_basic_source_sync_mode_merge')} onChange={() => { handleSetSyncMode('merge') }} need />
          <CheckBox marginBottom={5} check={syncMode == 'overwrite'} label={t('setting_basic_source_sync_mode_overwrite')} onChange={() => { handleSetSyncMode('overwrite') }} need />
        </View>
        <View style={styles.btn}>
          <Button disabled={syncing} onPress={handlePull}>{syncing ? t('setting_basic_source_sync_running') : t('setting_basic_source_sync_pull_btn')}</Button>
          <Button disabled={syncing} onPress={handlePush}>{t('setting_basic_source_sync_push_btn')}</Button>
        </View>
      </View>
      <UserApiEditModal ref={modalRef} />
    </SubTitle>
  )
})

const styles = createStyle({
  list: {
    flexGrow: 0,
    flexShrink: 1,
    // flexDirection: 'row',
    // flexWrap: 'wrap',
  },
  btn: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sync: {
    marginTop: 12,
  },
  syncTitle: {
    marginBottom: 6,
  },
  syncModes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  sourceLabel: {

  },
  sourceDesc: {

  },
  sourceStatus: {

  },
})
