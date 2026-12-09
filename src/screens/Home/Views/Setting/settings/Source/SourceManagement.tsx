import { memo, useCallback, useMemo, useRef, useState } from 'react'

import { Alert, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { useI18n } from '@/lang'
import { useUserApiList } from '@/store/userApi'
import Button from '../../components/Button'
import UserApiEditModal, { type UserApiEditModalType } from '../Basic/UserApiEditModal'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { pullUserApiFromServer, pushUserApiToServer } from '@/core/userApiSync'
import { prepareGitHubUserApiUpdate } from '@/core/userApi'
import { IKUN_REPOSITORY } from '@/core/userApiSync/repos'
// import { importUserApi, removeUserApi } from '@/core/userApi'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const [syncMode, setSyncMode] = useState<LX.Sync.UserApi.SyncMode>('merge')
  const [syncing, setSyncing] = useState(false)
  const [githubRunning, setGithubRunning] = useState(false)
  const userApiList = useUserApiList().map(api => ({ ...api, group: api.remote ? api.remote.version + ' / ' + api.remote.group : t('phase1_github_local') }))
  const sourceGroups = useMemo(() => {
    const groups = new Map<string, typeof userApiList>()
    for (const api of userApiList) {
      if (!groups.has(api.group)) groups.set(api.group, [])
      groups.get(api.group)!.push(api)
    }
    return [...groups]
  }, [userApiList])
  const updateGitHub = async() => {
    if (githubRunning) return
    setGithubRunning(true)
    try {
      const update = await prepareGitHubUserApiUpdate(IKUN_REPOSITORY)
      const result = await update.commit()
      Alert.alert(update.version, [t('phase1_github_success', { count: result.imported, skipped: result.skipped.length }), ...result.skipped].join('\n'))
    } catch (error: any) {
      const reasons = error.failures ?? [error]
      const messages = reasons.map((reason: any) => {
        const key = reason.code == 'GITHUB_RATE_LIMIT' ? 'phase1_github_rate_limit'
          : reason.code == 'GITHUB_FORBIDDEN' ? 'phase1_github_forbidden'
            : reason.code == 'GITHUB_NOT_FOUND' ? 'phase1_github_not_found'
              : reason.code == 'GITHUB_TIMEOUT' || reason.status == 504 ? 'phase1_github_timeout'
                : reason.code == 'GITHUB_NETWORK_ERROR' ? 'phase1_github_network' : null
        const reset = typeof reason.resetAt == 'number' ? `\n${t('phase1_github_retry_at')}: ${new Date(reason.resetAt as number).toLocaleString()}` : ''
        return `${key ? t(key) + '\n' : ''}${String(reason.message ?? reason)}${reset}`
      })
      Alert.alert(t('phase1_github_update'), [error.existingSourcesRetained ? t('phase1_github_retained') : '', error.path ?? '', ...messages].filter(Boolean).join('\n\n'))
    } finally { setGithubRunning(false) }
  }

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
      {sourceGroups.map(([group, apis]) => <View key={group} style={{ marginBottom: 8 }}>
        <Text size={13} color={theme['c-500']}>{group}</Text>
        {apis.map(api => <Text key={api.id} size={13}>{api.name} {api.version}</Text>)}
      </View>)}
      <View style={styles.btn}>
        <Button onPress={handleShow}>{t('setting_basic_source_user_api_btn')}</Button>
        <Button disabled={githubRunning || syncing} onPress={() => { void updateGitHub() }}>{t(githubRunning ? 'phase1_github_working' : 'phase1_github_update')}</Button>
      </View>
      <View style={styles.sync}>
        <Text style={styles.syncTitle} size={13} color={theme['c-500']}>{t('setting_basic_source_sync_mode')}</Text>
        <View style={styles.syncModes}>
          <CheckBox marginBottom={5} check={syncMode == 'merge'} label={t('setting_basic_source_sync_mode_merge')} onChange={() => { handleSetSyncMode('merge') }} need />
          <CheckBox marginBottom={5} check={syncMode == 'overwrite'} label={t('setting_basic_source_sync_mode_overwrite')} onChange={() => { handleSetSyncMode('overwrite') }} need />
        </View>
        <View style={styles.btn}>
          <Button disabled={syncing || githubRunning} onPress={handlePull}>{syncing ? t('setting_basic_source_sync_running') : t('setting_basic_source_sync_pull_btn')}</Button>
          <Button disabled={syncing || githubRunning} onPress={handlePush}>{t('setting_basic_source_sync_push_btn')}</Button>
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
