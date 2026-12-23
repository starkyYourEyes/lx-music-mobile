import { memo, useCallback, useState, useEffect, useRef } from 'react'

import { SettingRow, TextField } from '@/components/ui'
import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { connectServer, disconnectServer } from '@/plugins/sync'
import EditableSettingRow from '../../components/EditableSettingRow'
import { getWIFIIPV4Address } from '@/utils/nativeModules/utils'
import { syncStatusText } from '@/utils/syncText'
import { toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { addSyncHostHistory, getSyncHost, setSyncHost } from '@/utils/data'
import { setSyncMessage } from '@/core/sync'
import { useSettingValue } from '@/store/setting/hook'
import { useStatus } from '@/store/sync/hook'
import { SYNC_CODE } from '@/plugins/sync/constants'

const addressRxp = /^https?:\/\/\S+/i

export default memo(({ host, setHost }: {
  host: string
  setHost: (host: string) => void
}) => {
  const t = useI18n()
  const setIsEnableSync = useCallback((enable: boolean) => {
    updateSetting({ 'sync.enable': enable })
  }, [])
  const syncStatus = useStatus()
  const isEnableSync = useSettingValue('sync.enable')
  const isUnmountedRef = useRef(true)
  const [address, setAddress] = useState('')
  const [authCode, setAuthCode] = useState('')
  const confirmAlertRef = useRef<ConfirmAlertType>(null)

  useEffect(() => {
    isUnmountedRef.current = false
    void getSyncHost().then(host => {
      if (isUnmountedRef.current) return
      setHost(host)
    })
    void getWIFIIPV4Address().then(address => {
      if (isUnmountedRef.current) return
      setAddress(address)
    })

    return () => {
      isUnmountedRef.current = true
    }
  }, [setHost])

  useEffect(() => {
    switch (syncStatus.message) {
      case SYNC_CODE.authFailed:
        toast(t('setting_sync_code_fail'))
      case SYNC_CODE.missingAuthCode:
        confirmAlertRef.current?.setVisible(true)
        break
      case SYNC_CODE.msgBlockedIp:
        toast(t('setting_sync_code_blocked_ip'))
        break
      default:
        break
    }
  }, [syncStatus.message, t])

  const handleSetEnableSync = useCallback((enable: boolean) => {
    setIsEnableSync(enable)

    if (enable) void addSyncHostHistory(host)

    // The status line says what went wrong.
    void (enable ? connectServer(host).catch(() => {}) : disconnectServer())
  }, [host, setIsEnableSync])


  const handleUpdateHost = useCallback((h: string) => {
    const address = h.trim()
    if (address && !addressRxp.test(address)) {
      toast(t('setting_sync_host_value_error_tip'), 'long')
      return
    }
    if (address == host) return
    void setSyncHost(address)
    setHost(address)
  }, [host, setHost, t])


  const handleCancelSetCode = useCallback(() => {
    setSyncMessage('')
    confirmAlertRef.current?.setVisible(false)
  }, [])
  const handleSetCode = useCallback(() => {
    void connectServer(host, authCode).catch(() => {})
    setAuthCode('')
    confirmAlertRef.current?.setVisible(false)
  }, [host, authCode])

  return (
    <>
      <EditableSettingRow title={t('setting_sync_host_label')} value={host} inputMode="url"
        placeholder={t('setting_sync_host_value_tip')} disabled={isEnableSync} onSave={handleUpdateHost} />
      <SettingRow title={t('setting_sync_enable')} disabled={!host && !isEnableSync}
        description={[t('setting_sync_status', { status: syncStatusText(syncStatus, t) }), t('setting_sync_address', { address })].join('\n')}
        control={{ type: 'switch', value: isEnableSync, onChange: handleSetEnableSync }} />
      <ConfirmAlert ref={confirmAlertRef} title={t('setting_sync_code_label')} disabledConfirm={!authCode.trim()} onCancel={handleCancelSetCode} onConfirm={handleSetCode}>
        <TextField accessibilityLabel={t('setting_sync_code_label')} placeholder={t('setting_sync_code_input_tip')} value={authCode} onChangeText={setAuthCode}
          autoCapitalize="none" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => { if (authCode.trim()) handleSetCode() }} />
      </ConfirmAlert>
    </>
  )
})
